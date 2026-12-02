const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

// ใช้สำเนา DB จริง (dev.db) ในไฟล์ชั่วคราว — เทสต์จะไม่แตะ DB จริง
const DEV_DB = path.join(__dirname, '..', 'prisma', 'dev.db');
const TEST_DB = path.join(os.tmpdir(), `emfrs-placement-${process.pid}.db`);
const hasDevDb = fs.existsSync(DEV_DB);
if (hasDevDb) fs.copyFileSync(DEV_DB, TEST_DB);
process.env.DATABASE_URL = `file:${TEST_DB.replace(/\\/g, '/')}`;
process.env.NODE_ENV = 'development';

const prisma = require('../src/utils/prisma');
const assetService = require('../src/services/asset.service');
const registerService = require('../src/services/register.service');

let category;
let equipmentType;
let location;
let groupA;
let groupB;
let seq = 0;

const nextNumber = () => `TEST-${process.pid}-${(seq += 1)}`;

const assetPayload = (overrides = {}) => ({
  assetNumber: nextNumber(),
  name: 'ครุภัณฑ์ทดสอบ',
  price: 100,
  acquisitionDate: '2024-01-15',
  categoryId: category.id,
  equipmentTypeId: equipmentType.id,
  locationId: location.id,
  groupId: groupA.id,
  ...overrides,
});

test.before(async () => {
  // เริ่มจาก DB ว่างเสมอ (สำเนา dev.db อาจมีข้อมูลจริงอยู่) — เทสต์ไม่แตะ DB จริง
  await prisma.$transaction([
    prisma.registerPlacement.deleteMany(),
    prisma.registerGroup.deleteMany(),
    prisma.asset.deleteMany(),
    prisma.location.deleteMany(),
    prisma.equipmentType.deleteMany(),
    prisma.category.deleteMany(),
  ]);

  category = await prisma.category.create({ data: { name: 'ทดสอบประเภท', code: '7440' } });
  equipmentType = await prisma.equipmentType.create({ data: { name: 'ทดสอบชนิด' } });
  location = await prisma.location.create({ data: { name: 'ทดสอบสถานที่', agency: 'ทดสอบหน่วยงาน' } });
  groupA = await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบกลุ่ม A', pageStart: 1, pageEnd: 1, orderIndex: 0 },
  });
  groupB = await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบกลุ่ม B', pageStart: 2, pageEnd: 2, orderIndex: 1 },
  });
});

test('สร้างครุภัณฑ์ → ได้ placement ต่อท้ายกลุ่มที่เลือกทันที', async () => {
  const created = await assetService.create(assetPayload());
  assert.equal(created.placements.length, 1);
  assert.equal(created.placements[0].group.id, groupA.id);
  assert.equal(created.placements[0].page, 1);
});

test('สร้างครุภัณฑ์โดยไม่เลือกกลุ่ม → 400', async () => {
  await assert.rejects(
    () => assetService.create(assetPayload({ groupId: undefined })),
    (error) => error.statusCode === 400
  );
});

test('แผ่นเต็ม 22 แถว → สร้างแผ่นใหม่ต่อท้ายและขยาย pageEnd', async () => {
  const group = await prisma.registerGroup.create({
    data: { part: 2, label: `ทดสอบเต็ม ${process.pid}`, pageStart: 1, pageEnd: 1, orderIndex: 0 },
  });

  for (let index = 0; index < 22; index += 1) {
    await assetService.create(
      assetPayload({ name: `รายการแถวเดียว ${index + 1}`, groupId: group.id })
    );
  }
  const firstPageCount = await prisma.registerPlacement.count({
    where: { groupId: group.id, page: 1 },
  });
  assert.equal(firstPageCount, 22);

  const extra = await assetService.create(
    assetPayload({ name: 'รายการที่ 23', groupId: group.id })
  );
  assert.equal(extra.placements[0].page, 2);
  const refreshed = await prisma.registerGroup.findUnique({ where: { id: group.id } });
  assert.equal(refreshed.pageEnd, 2);
});

test('แก้ชื่อ → ล้าง layoutLines เฉพาะคอลัมน์ 3', async () => {
  const created = await assetService.create(assetPayload());
  const placement = created.placements[0];
  await prisma.registerPlacement.update({
    where: { id: placement.id },
    data: {
      layoutLines: JSON.stringify({
        2: [created.assetNumber],
        3: ['ชื่อเดิมจากต้นฉบับ'],
        5: ['100.-'],
      }),
    },
  });

  await assetService.update(created.id, { name: 'ชื่อใหม่จากฐานข้อมูล' });
  const updated = await prisma.registerPlacement.findUnique({ where: { id: placement.id } });
  const lines = JSON.parse(updated.layoutLines);
  assert.deepEqual(lines['3'], []);
  assert.deepEqual(lines['2'], [created.assetNumber]);
  assert.deepEqual(lines['5'], ['100.-']);
});

test('แก้ราคา → ล้างเฉพาะคอลัมน์ 5 และวันที่ไม่แตะ layoutLines', async () => {
  const created = await assetService.create(assetPayload());
  const placement = created.placements[0];
  await prisma.registerPlacement.update({
    where: { id: placement.id },
    data: { layoutLines: JSON.stringify({ 3: ['ชื่อเดิม'], 5: ['100.-'] }) },
  });

  await assetService.update(created.id, { price: 250.5, acquisitionDate: '2023-05-01' });
  const updated = await prisma.registerPlacement.findUnique({ where: { id: placement.id } });
  const lines = JSON.parse(updated.layoutLines);
  assert.deepEqual(lines['5'], []);
  assert.deepEqual(lines['3'], ['ชื่อเดิม']);
});

test('เปลี่ยนกลุ่ม → ย้าย placement เดิม (ไม่เพิ่มเป็น 2 รายการ)', async () => {
  const created = await assetService.create(assetPayload());
  const originalPlacementId = created.placements[0].id;

  const moved = await assetService.update(created.id, { groupId: groupB.id });
  assert.equal(moved.placements.length, 1);
  assert.equal(moved.placements[0].group.id, groupB.id);
  const old = await prisma.registerPlacement.findUnique({ where: { id: originalPlacementId } });
  assert.equal(old, null);
});

test('รายการที่ไม่มี placement → อยู่ใน unplaced และตัวกรอง asset list', async () => {
  const unplacedAsset = await prisma.asset.create({
    data: {
      assetNumber: nextNumber(),
      name: 'ครุภัณฑ์ไม่มีเล่ม',
      categoryId: category.id,
      equipmentTypeId: equipmentType.id,
      locationId: location.id,
    },
  });

  const unplaced = await registerService.getUnplacedAssets();
  assert.ok(unplaced.some((asset) => asset.id === unplacedAsset.id));

  const { assets } = await assetService.getAll({ unplaced: 'true', limit: 100 });
  assert.ok(assets.some((asset) => asset.id === unplacedAsset.id));
  assert.ok(assets.every((asset) => asset.placements.length === 0));
});

test('assignUnplaced: เลือกกลุ่มปลายทางแล้วต่อท้าย + รับเฉพาะรายการที่ไม่มีเล่ม', async () => {
  const unplaced = await prisma.asset.create({
    data: {
      assetNumber: nextNumber(),
      name: 'ครุภัณฑ์รอจัดเข้าเล่ม',
      categoryId: category.id,
      equipmentTypeId: equipmentType.id,
      locationId: location.id,
    },
  });

  const result = await registerService.assignUnplaced({ groupId: groupA.id, assetIds: [unplaced.id] });
  assert.equal(result.assigned, 1);

  const placements = await prisma.registerPlacement.findMany({ where: { assetId: unplaced.id } });
  assert.equal(placements.length, 1);
  assert.equal(placements[0].groupId, groupA.id);
});

test('ลบ placement → Asset ยังอยู่', async () => {
  const created = await assetService.create(assetPayload());
  const placementId = created.placements[0].id;

  await registerService.deletePlacement(placementId);
  assert.equal(await prisma.registerPlacement.findUnique({ where: { id: placementId } }), null);
  assert.ok(await prisma.asset.findUnique({ where: { id: created.id } }));
});

const createUnplaced = async (count, prefix) => {
  const assets = [];
  for (let index = 0; index < count; index += 1) {
    assets.push(
      await prisma.asset.create({
        data: {
          assetNumber: nextNumber(),
          name: `${prefix} ${index + 1}`,
          categoryId: category.id,
          equipmentTypeId: equipmentType.id,
          locationId: location.id,
        },
      })
    );
  }
  return assets;
};

const fillPage = async (group, count, prefix) => {
  for (let index = 0; index < count; index += 1) {
    await assetService.create(
      assetPayload({ groupId: group.id, name: `${prefix} ${index + 1}` })
    );
  }
};

test('สร้างครุภัณฑ์เลือกแผ่นกลางของกลุ่ม → ลงแผ่นที่เลือก', async () => {
  const group = await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบเลือกแผ่น', pageStart: 10, pageEnd: 12, orderIndex: 40 },
  });

  const created = await assetService.create(assetPayload({ groupId: group.id, page: 11 }));
  assert.equal(created.placements.length, 1);
  assert.equal(created.placements[0].page, 11);
  assert.equal(created.placements[0].group.id, group.id);
});

test('สร้างครุภัณฑ์เลือกสร้างแผ่นใหม่ → pageEnd+1 และขยาย pageEnd', async () => {
  const group = await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบสร้างแผ่นใหม่', pageStart: 13, pageEnd: 13, orderIndex: 41 },
  });

  const created = await assetService.create(assetPayload({ groupId: group.id, newPage: true }));
  assert.equal(created.placements[0].page, 14);
  const refreshed = await prisma.registerGroup.findUnique({ where: { id: group.id } });
  assert.equal(refreshed.pageEnd, 14);
});

test('สร้างแผ่นใหม่ที่เลขชนกลุ่มถัดไป → 409 และไม่สร้างครุภัณฑ์', async () => {
  const group = await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบชนกลุ่ม A', pageStart: 15, pageEnd: 15, orderIndex: 42 },
  });
  await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบชนกลุ่ม B', pageStart: 16, pageEnd: 16, orderIndex: 43 },
  });

  const number = nextNumber();
  await assert.rejects(
    () => assetService.create(assetPayload({ assetNumber: number, groupId: group.id, newPage: true })),
    (error) => error.statusCode === 409
  );
  assert.equal(await prisma.asset.findUnique({ where: { assetNumber: number } }), null);
});

test('แผ่นที่เลือกเต็ม → 422 พร้อมบอกพื้นที่ใช้ไป/เหลือ', async () => {
  const group = await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบแผ่นเต็ม', pageStart: 20, pageEnd: 20, orderIndex: 44 },
  });
  await fillPage(group, 22, 'เต็มแผ่น');

  await assert.rejects(
    () => assetService.create(assetPayload({ groupId: group.id, page: 20 })),
    (error) => error.statusCode === 422 && /22\/22/.test(error.message) && /ไม่เพียงพอ/.test(error.message)
  );
});

test('ย้ายแผ่นภายในกลุ่มเดิม → placement เดียว และไม่ติดพื้นที่แผ่นเดิม', async () => {
  const group = await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบย้ายแผ่น', pageStart: 30, pageEnd: 31, orderIndex: 45 },
  });
  await fillPage(group, 22, 'ย้ายแผ่น');

  const last = await prisma.asset.findFirst({
    where: { placements: { some: { groupId: group.id, page: 30 } } },
    orderBy: { createdAt: 'desc' },
  });

  const moved = await assetService.update(last.id, { page: 31 });
  assert.equal(moved.placements.length, 1);
  assert.equal(moved.placements[0].page, 31);
  assert.equal(moved.placements[0].group.id, group.id);
});

test('getGroupPageSlots: คืนทุกแผ่นในช่วง + พื้นที่ใช้ไป + สถานะสร้างแผ่นใหม่', async () => {
  const group = await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบ slots', pageStart: 80, pageEnd: 82, orderIndex: 46 },
  });
  await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบ slots ถัดไป', pageStart: 83, pageEnd: 83, orderIndex: 47 },
  });
  await assetService.create(assetPayload({ groupId: group.id, page: 81 }));

  const info = await registerService.getGroupPageSlots(group.id);
  assert.equal(info.slots.length, 3);
  const slot81 = info.slots.find((slot) => slot.page === 81);
  assert.equal(slot81.itemCount, 1);
  assert.ok(slot81.usedLines > 0);
  assert.equal(info.lastPageWithItems, 81);
  assert.equal(info.newPage.page, 83);
  assert.equal(info.newPage.canCreate, false);
  assert.ok(info.newPage.reason);
});

test('batch: เริ่มแผ่นที่เลือกแล้วไล่แผ่นถัดไปในกลุ่ม', async () => {
  const group = await prisma.registerGroup.create({
    data: { part: 2, label: 'ทดสอบ batch ไล่แผ่น', pageStart: 50, pageEnd: 51, orderIndex: 40 },
  });
  const assets = await createUnplaced(25, 'batch ไล่แผ่น');

  const result = await registerService.assignUnplaced({
    part: 2,
    groupId: group.id,
    page: 50,
    assetIds: assets.map((asset) => asset.id),
  });
  assert.equal(result.assigned, 25);

  const first = await prisma.registerPlacement.count({ where: { groupId: group.id, page: 50 } });
  const second = await prisma.registerPlacement.count({ where: { groupId: group.id, page: 51 } });
  assert.equal(first, 22);
  assert.equal(second, 3);
});

test('batch: กลุ่มไม่ใช่สุดท้ายและล้น pageEnd → 422 ไม่บันทึกเลย', async () => {
  const group = await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบ batch ชนกลุ่ม', pageStart: 60, pageEnd: 60, orderIndex: 48 },
  });
  await prisma.registerGroup.create({
    data: { part: 1, label: 'ทดสอบ batch กลุ่มถัดไป', pageStart: 61, pageEnd: 61, orderIndex: 49 },
  });
  const assets = await createUnplaced(25, 'batch ชนกลุ่ม');

  await assert.rejects(
    () =>
      registerService.assignUnplaced({
        part: 1,
        groupId: group.id,
        page: 60,
        assetIds: assets.map((asset) => asset.id),
      }),
    (error) => error.statusCode === 422
  );

  const count = await prisma.registerPlacement.count({
    where: { assetId: { in: assets.map((asset) => asset.id) } },
  });
  assert.equal(count, 0);
});

test('createGroup ไม่ระบุช่วงแผ่น → ต่อท้ายส่วน (max pageEnd + 1) และ orderIndex ต่อท้าย', async () => {
  const before = await prisma.registerGroup.aggregate({
    where: { part: 2 },
    _max: { pageEnd: true, orderIndex: true },
  });

  const first = await registerService.createGroup({ part: 2, label: 'กลุ่มใหม่ต่อท้าย' });
  assert.equal(first.pageStart, (before._max.pageEnd ?? 0) + 1);
  assert.equal(first.pageStart, first.pageEnd);
  assert.equal(first.orderIndex, (before._max.orderIndex ?? -1) + 1);

  const second = await registerService.createGroup({ part: 2, label: 'กลุ่มใหม่ถัดไป' });
  assert.equal(second.pageStart, first.pageEnd + 1);
  assert.equal(second.pageStart, second.pageEnd);
  assert.equal(second.orderIndex, first.orderIndex + 1);
});

test.after(async () => {
  await prisma.$disconnect();
  if (hasDevDb) {
    try {
      fs.unlinkSync(TEST_DB);
    } catch {
      // ไฟล์อาจถูกล็อกอยู่ — ปล่อยให้ OS ลบเอง
    }
  }
});
