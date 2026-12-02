/**
 * Import Service — อัปโหลดไฟล์แบบทะเบียนครุภัณฑ์ (.xlsx) แล้วเขียนลงฐานข้อมูล
 *
 * หลักการ (ต้องสอดคล้องกับ export และ seed):
 * - ใช้ parser เดียวกับ seed (`register-parse.service.js`) → ได้กลุ่ม/แผ่นที่/บรรทัดเดิม
 * - เขียนทั้ง Asset และโครงเล่ม (RegisterGroup + RegisterPlacement + layoutLines)
 *   เพื่อให้ export ออกมาได้ตรงต้นฉบับ
 * - กลุ่มที่ชื่อเดียวกันมีอยู่แล้ว: ค่าเริ่มต้น "ไม่อัปเดตโครงเล่ม" (อัปเดตเฉพาะ Asset)
 *   จะแทนที่ทั้งกลุ่มเมื่อผู้ใช้เลือก replaceGroups = true
 * - ตรวจพื้นที่พิมพ์ 22 แถว/แผ่นก่อนเขียน DB (เกิน → 422 พร้อมเลขแผ่น)
 * - commit ทั้งไฟล์ใน transaction เดียว (สำเร็จทั้งหมดหรือไม่เขียนอะไรเลย)
 */
const prisma = require('../utils/prisma');
const { parseRegisterWorkbook } = require('./register-parse.service');
const {
  digitsOf,
  cleanCell,
  buildAssetIndex,
  pickCandidate,
  createRefResolver,
  buildAssetFieldsFromItem,
  placeholderAssetNumber,
  itemLineCount,
} = require('./register-asset.service');

const DATA_ROWS_PER_PAGE = 22; // ต้องตรงกับ register-report.service.js (PAGE_BODY_PT = 412.5pt)
const TRANSFER_PART = 3; // เล่มตัดโอน (ไฟล์ 05)
const VALID_PARTS = [1, 2, TRANSFER_PART];

function normalizePart(part) {
  const value = Number(part);
  if (part === undefined || part === null || part === '') return 1;
  if (!VALID_PARTS.includes(value)) {
    const error = new Error('ส่วนของเล่มต้องเป็น 1, 2 หรือ 3 (ตัดโอน) เท่านั้น');
    error.statusCode = 400;
    throw error;
  }
  return value;
}

/**
 * เล่มตัดโอน: บีบเลขแผ่นให้ต่อเนื่อง 1..N ตามลำดับที่ปรากฏในชีต (ทำครั้งเดียวตอน import)
 * หลังจากนี้เลขแผ่นเป็นข้อมูลถาวร ห้าม renumber อีก
 */
function renumberTransferPages(groups) {
  for (const group of groups) {
    const pages = [...group.pages].sort((a, b) => a.page - b.page);
    pages.forEach((page, index) => {
      page.page = index + 1;
    });
    group.pages = pages;
    if (pages.length) {
      group.pageStart = 1;
      group.pageEnd = pages.length;
    }
  }
}

function normalizeReplaceGroups(value) {
  return value === true || value === 'true' || value === '1' || value === 1;
}

/** วิเคราะห์ไฟล์: แกะ + ตรวจพื้นที่พิมพ์ + เติมเลขครุภัณฑ์ที่มี suffix ให้แต่ละ item */
async function analyzeWorkbook(buffer, { part }) {
  const isTransfer = part === TRANSFER_PART;
  let parsed;
  try {
    parsed = await parseRegisterWorkbook(buffer, { mode: isTransfer ? 'transfer' : 'register' });
  } catch (error) {
    const parseError = new Error('ไม่สามารถอ่านไฟล์ Excel ได้ กรุณาตรวจสอบว่าเป็นไฟล์ .xlsx ที่ไม่เสียหาย');
    parseError.statusCode = 400;
    throw parseError;
  }

  const groups = parsed.groups || [];
  if (groups.length === 0) {
    const error = new Error(
      isTransfer
        ? 'ไม่พบชีต "ตัดโอน" ที่มีข้อมูลในไฟล์ — กรุณาตรวจสอบว่าเป็นไฟล์ 03 ที่มีชีตตัดโอน'
        : 'ไม่พบข้อมูลแบบทะเบียนครุภัณฑ์ในไฟล์ — กรุณาตรวจสอบว่าเป็นไฟล์แบบทะเบียนครุภัณฑ์ (.xlsx) ตามฟอร์มกรมประชาสัมพันธ์'
    );
    error.statusCode = 400;
    throw error;
  }

  // เล่มตัดโอน import แล้วบีบเลขแผ่นเป็น 1..N ครั้งเดียว
  if (isTransfer) renumberTransferPages(groups);

  const overflow = [];
  for (const group of groups) {
    for (const page of group.pages) {
      const lines = page.items.reduce((sum, item) => sum + itemLineCount(item), 0);
      if (lines > DATA_ROWS_PER_PAGE) {
        overflow.push({ page: page.page, label: group.label, lines });
      }
    }
  }
  if (overflow.length > 0) {
    overflow.sort((a, b) => a.page - b.page);
    const details = overflow
      .map((item) => `แผ่นที่ ${item.page} (กลุ่ม "${item.label}") ${item.lines}/${DATA_ROWS_PER_PAGE} แถว`)
      .join(', ');
    const error = new Error(
      `ข้อความเกินพื้นที่พิมพ์ต่อแผ่น — ${details} กรุณาแบ่งหน้าในไฟล์ต้นฉบับแล้วนำเข้าใหม่`
    );
    error.statusCode = 422;
    error.pages = overflow.map((item) => item.page);
    throw error;
  }

  // เติมเลขครุภัณฑ์จริง (ซ้ำในไฟล์ → -2, -3) และ mark placeholder
  const warnings = [];
  const duplicates = [];
  const seen = new Map();

  for (const group of groups) {
    for (const page of group.pages) {
      page.items.forEach((item, indexInPage) => {
        const baseNumber = cleanCell((item.lines['2'] || []).join('').trim()) || '';
        const placeholder = !baseNumber;
        let assetNumber = baseNumber;
        let isDuplicate = false;

        if (placeholder) {
          assetNumber = placeholderAssetNumber(part, page.page, indexInPage);
        } else {
          const count = seen.get(baseNumber) || 0;
          seen.set(baseNumber, count + 1);
          if (count > 0) {
            assetNumber = `${baseNumber}-${count + 1}`;
            isDuplicate = true;
            duplicates.push(baseNumber);
          }
        }

        const fields = buildAssetFieldsFromItem(item);
        if (!fields.name) {
          warnings.push(`กลุ่ม "${group.label}" แผ่นที่ ${page.page}: รายการไม่มีชื่อครุภัณฑ์ — ใช้เลขครุภัณฑ์แทน`);
        }

        item.__plan = { baseNumber, assetNumber, placeholder, duplicate: isDuplicate };
      });
    }
  }

  return { groups, sheets: groups.map((group) => group.sheetName), warnings, duplicates };
}

/** วางแผนกลุ่ม: create / replace / keep เมื่อเทียบกับกลุ่มที่มีอยู่ใน DB */
async function planGroups(groups, { part, replaceGroups }, client = prisma) {
  const existing = await client.registerGroup.findMany({
    where: { part },
    select: {
      id: true,
      label: true,
      pageStart: true,
      pageEnd: true,
      orderIndex: true,
      coverTitle: true,
      transferTo: true,
    },
  });
  const existingByLabel = new Map(existing.map((group) => [group.label, group]));

  return groups.map((group) => {
    const current = existingByLabel.get(group.label) || null;
    const action = !current ? 'create' : replaceGroups ? 'replace' : 'keep';
    let placementCount = 0;
    let placeholderCount = 0;
    let lineCount = 0;

    const pages = group.pages.map((page) => {
      const pageLines = page.items.reduce((sum, item) => sum + itemLineCount(item), 0);
      placementCount += page.items.length;
      lineCount += pageLines;
      placeholderCount += page.items.filter((item) => item.__plan.placeholder).length;
      return { page: page.page, items: page.items.length, lines: pageLines };
    });

    return {
      label: group.label,
      pageStart: group.pageStart,
      pageEnd: group.pageEnd,
      orderIndex: group.orderIndex,
      transferTo: group.transferTo || null,
      current,
      action,
      pages,
      placementCount,
      placeholderCount,
      lineCount,
    };
  });
}

/**
 * แกะข้อมูล (dry-run) สำหรับหน้า preview — ไม่เขียน DB
 * @returns {{records, warnings, duplicates, sheets, part, replaceGroups, placeholders, book}}
 */
async function previewImport(buffer, options = {}) {
  const part = normalizePart(options.part);
  const replaceGroups = normalizeReplaceGroups(options.replaceGroups);
  const { groups, sheets, warnings, duplicates } = await analyzeWorkbook(buffer, { part });
  const planned = await planGroups(groups, { part, replaceGroups });

  // จำลองการจับคู่ Asset เดิม เพื่อบอกว่าลิสต์ไหน "จะสร้างใหม่"
  const assets = await prisma.asset.findMany({ select: { id: true, assetNumber: true, name: true, price: true } });
  const index = buildAssetIndex(assets);

  const records = [];
  const placeholders = [];
  let willCreateAssets = 0;
  let willUpdateAssets = 0;
  let willKeepAssets = 0;
  const preserveExisting = part === TRANSFER_PART;

  const plannedByLabel = new Map(planned.map((group) => [group.label, group]));

  for (const parsedGroup of groups) {
    const groupPlan = plannedByLabel.get(parsedGroup.label);
    const usedAssetIds = new Set();
    for (const page of parsedGroup.pages) {
      for (const item of page.items) {
        const plan = item.__plan;
        const fields = buildAssetFieldsFromItem(item);
        let willCreate = plan.placeholder;
        let willUpdate = false;
        let willKeep = false;

        if (!plan.placeholder) {
          const matchItem = { ...item, digitsKey: digitsOf(plan.assetNumber) };
          const candidate = pickCandidate(index, matchItem, usedAssetIds);
          if (candidate) {
            usedAssetIds.add(candidate.asset.id);
            if (preserveExisting) willKeep = true;
            else willUpdate = true;
          } else {
            willCreate = true;
          }
        }

        if (willCreate) willCreateAssets += 1;
        if (willUpdate) willUpdateAssets += 1;
        if (willKeep) willKeepAssets += 1;

        if (plan.placeholder) {
          placeholders.push({
            groupLabel: groupPlan.label,
            page: page.page,
            assetNumber: plan.assetNumber,
            name: fields.name,
          });
        }

        records.push({
          ...fields,
          assetNumber: plan.assetNumber,
          baseNumber: plan.baseNumber,
          placeholder: plan.placeholder,
          duplicate: plan.duplicate,
          groupLabel: groupPlan.label,
          page: page.page,
          orderInPage: item.orderInPage,
          action: groupPlan.action,
          willCreate,
          willUpdate,
          willKeep,
        });
      }
    }
  }

  const book = {
    part,
    replaceGroups,
    groups: planned.map((group) => ({
      label: group.label,
      pageStart: group.pageStart,
      pageEnd: group.pageEnd,
      transferTo: group.transferTo || null,
      action: group.action,
      pages: group.pages,
      placements: group.placementCount,
      placeholders: group.placeholderCount,
    })),
    summary: {
      groups: planned.length,
      pages: planned.reduce((sum, group) => sum + group.pages.length, 0),
      placements: planned.reduce((sum, group) => sum + group.placementCount, 0),
      placeholders: placeholders.length,
      groupsCreated: planned.filter((group) => group.action === 'create').length,
      groupsReplaced: planned.filter((group) => group.action === 'replace').length,
      groupsKept: planned.filter((group) => group.action === 'keep').length,
      assetsToCreate: willCreateAssets,
      assetsToUpdate: willUpdateAssets,
      assetsToKeep: willKeepAssets,
    },
  };

  return { records, warnings, duplicates, sheets, part, replaceGroups, placeholders, book };
}

/** เขียน Asset (สร้างใหม่/อัปเดต) พร้อมข้อมูลอ้างอิงของแผ่นนั้น */
async function writeAssetForItem(tx, item, meta, plan, resolver, index, usedAssetIds, options = {}) {
  const { preserveExisting = false } = options;
  const fields = buildAssetFieldsFromItem(item);
  const categoryName = (meta.categories && meta.categories[0]) || 'ไม่ระบุประเภท';
  const typeCandidates = meta.types || [];
  const lowerName = (fields.name || '').toLowerCase();
  const typeName =
    typeCandidates.find((type) => lowerName.includes(type.toLowerCase())) ||
    typeCandidates[0] ||
    'ไม่ระบุชนิด';
  const locationName = (item.lines && (item.lines['8'] || []).join(' ').trim()) || '-';

  const category = await resolver.resolveCategory(categoryName);
  const equipmentType = await resolver.resolveType(typeName);
  const location = await resolver.resolveLocation(locationName, meta.agency);

  const data = {
    name: fields.name || plan.assetNumber,
    serialNumber: fields.serialNumber,
    price: fields.price,
    acquisitionDate: fields.acquisitionDate,
    acquisitionMethod: fields.acquisitionMethod,
    documentRef: fields.documentRef,
    disbursementProof: fields.disbursementProof,
    changeDetails: fields.changeDetails,
    changeDocumentRef: fields.changeDocumentRef,
    remarks: fields.remarks,
    status: fields.status,
    categoryId: category.id,
    equipmentTypeId: equipmentType.id,
    locationId: location.id,
  };

  // รายการที่ต้นฉบับไม่มีเลขครุภัณฑ์ → เลขตัวแทนคงที่ (BOOK-part-page-seq)
  if (plan.placeholder) {
    const existing = await tx.asset.findUnique({
      where: { assetNumber: plan.assetNumber },
      select: { id: true },
    });
    const asset = existing
      ? await tx.asset.update({ where: { id: existing.id }, data })
      : await tx.asset.create({ data: { assetNumber: plan.assetNumber, ...data } });
    usedAssetIds.add(asset.id);
    return { asset, created: !existing, method: 'placeholder' };
  }

  const matchItem = { ...item, digitsKey: digitsOf(plan.assetNumber) };
  const candidate = pickCandidate(index, matchItem, usedAssetIds);
  if (candidate) {
    usedAssetIds.add(candidate.asset.id);
    // เล่มตัดโอน: ใช้ Asset เดิม "ตามสภาพ" — ห้ามเขียนทับข้อมูลหลัก
    // (ชีตตัดโอนใช้คอลัมน์ 8 เป็นหน่วยงานผู้รับโอน ไม่ใช่สถานที่ใช้งานจริง)
    if (preserveExisting) {
      return { asset: candidate.asset, created: false, method: candidate.method, kept: true };
    }
    const asset = await tx.asset.update({ where: { id: candidate.asset.id }, data });
    return { asset, created: false, method: candidate.method };
  }

  const asset = await tx.asset.create({
    data: { assetNumber: plan.assetNumber, ...data },
  });
  // เพิ่มลง index เพื่อให้รายการถัดไปในไฟล์เดียวกันจับคู่ได้
  index.byDigits.set(digitsOf(asset.assetNumber), asset);
  index.list.push({
    asset,
    name: String(asset.name || '').replace(/\s+/g, '').toLowerCase(),
    price: asset.price === null || asset.price === undefined ? null : Number(asset.price),
  });
  usedAssetIds.add(asset.id);
  return { asset, created: true, method: 'created' };
}

/** เก็บ layoutLines เฉพาะคอลัมน์ 2–12 (คอลัมน์ 1 render จากวันที่ใน DB) */
function layoutLinesOf(item) {
  const lines = {};
  for (let column = 2; column <= 12; column += 1) {
    const value = (item.lines && item.lines[String(column)]) || [];
    if (value.length) lines[String(column)] = value;
  }
  return JSON.stringify(lines);
}

/**
 * แกะ + บันทึกลงฐานข้อมูลจริง ทั้ง Asset และโครงเล่ม — อยู่ใน transaction เดียว
 */
async function commitImport(buffer, options = {}) {
  const part = normalizePart(options.part);
  const replaceGroups = normalizeReplaceGroups(options.replaceGroups);
  const { groups, sheets, warnings, duplicates } = await analyzeWorkbook(buffer, { part });

  return prisma.$transaction(
    async (tx) => {
      const planned = await planGroups(groups, { part, replaceGroups }, tx);
      const plannedByLabel = new Map(planned.map((group) => [group.label, group]));

      const assets = await tx.asset.findMany({
        select: { id: true, assetNumber: true, name: true, price: true },
      });
      const index = buildAssetIndex(assets);
      const resolver = createRefResolver(tx);

      const book = {
        groupsCreated: 0,
        groupsReplaced: 0,
        groupsKept: 0,
        placementsCreated: 0,
        placeholders: 0,
        assetsKept: 0,
      };
      let created = 0;
      let updated = 0;

      for (const parsedGroup of groups) {
        const plan = plannedByLabel.get(parsedGroup.label);
        const usedAssetIds = new Set();
        let groupId = null;

        if (plan.action === 'keep') {
          book.groupsKept += 1;
        } else {
          const groupData = {
            part,
            label: parsedGroup.label,
            pageStart: parsedGroup.pageStart,
            pageEnd: parsedGroup.pageEnd,
            orderIndex: parsedGroup.orderIndex,
            transferTo: parsedGroup.transferTo || null,
          };

          if (plan.action === 'create') {
            const createdGroup = await tx.registerGroup.create({
              data: { ...groupData, coverTitle: parsedGroup.coverTitle || null },
            });
            groupId = createdGroup.id;
            book.groupsCreated += 1;
          } else {
            await tx.registerPlacement.deleteMany({ where: { groupId: plan.current.id } });
            const updatedGroup = await tx.registerGroup.update({
              where: { id: plan.current.id },
              data: {
                pageStart: groupData.pageStart,
                pageEnd: groupData.pageEnd,
                orderIndex: groupData.orderIndex,
                transferTo: groupData.transferTo,
              },
            });
            groupId = updatedGroup.id;
            book.groupsReplaced += 1;
          }
        }

        for (const page of parsedGroup.pages) {
          for (const item of page.items) {
            const itemPlan = item.__plan;
            const result = await writeAssetForItem(
              tx,
              item,
              page.meta,
              itemPlan,
              resolver,
              index,
              usedAssetIds,
              { preserveExisting: part === TRANSFER_PART }
            );
            if (result.created) created += 1;
            else if (result.kept) book.assetsKept += 1;
            else updated += 1;

            // กลุ่มที่มีอยู่เดิม + ไม่ได้เลือกแทนที่ → อัปเดตเฉพาะ Asset ไม่แตะโครงเล่ม
            if (!groupId) continue;

            if (itemPlan.placeholder) book.placeholders += 1;

            await tx.registerPlacement.create({
              data: {
                assetId: result.asset.id,
                groupId,
                page: page.page,
                orderInPage: item.orderInPage,
                layoutLines: layoutLinesOf(item),
              },
            });
            book.placementsCreated += 1;
          }
        }
      }

      return {
        sheets,
        part,
        replaceGroups,
        total: planned.reduce((sum, group) => sum + group.placementCount, 0),
        created,
        updated,
        errors: [],
        warnings,
        duplicates,
        createdReferences: resolver.created,
        book,
      };
    },
    { timeout: 120000, maxWait: 15000 }
  );
}

module.exports = {
  DATA_ROWS_PER_PAGE,
  normalizePart,
  previewImport,
  commitImport,
};
