/**
 * Seed โครงเล่มทะเบียนจากไฟล์ต้นฉบับ (one-time / idempotent)
 *
 * ใช้:  npm run register:seed
 *       npm run register:seed -- --force            (ลบ placement ของกลุ่มนั้นแล้วสร้างใหม่)
 *       npm run register:seed -- --create-missing   (สร้าง Asset ที่ยังไม่มีใน DB จากไฟล์ต้นฉบับ)
 *
 * อ่านไฟล์:
 *   templates/source/03 ... ส่วนที่ 1.xlsx  → part 1
 *   templates/source/04 ... ส่วนที่ 2.xlsx  → part 2
 *
 * ผลลัพธ์:
 *   RegisterGroup + RegisterPlacement (พร้อม layoutLines บรรทัดเดิม)
 *   prisma/seed-unmatched.csv — รายการที่จับคู่กับ Asset ใน DB ไม่ได้
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const prisma = require('../src/utils/prisma');
const { parseRegisterWorkbook } = require('../src/services/register-parse.service');
const {
  digitsOf,
  buildAssetIndex,
  pickCandidate,
  createRefResolver,
  createAssetFromItem,
} = require('../src/services/register-asset.service');

const SOURCE_DIR = path.join(__dirname, '..', 'templates', 'source');
const FILES = [
  { part: 1, file: '03 2568 สบร. (บำรุงรักษา) ส่วนที่ 1.xlsx' },
  { part: 2, file: '04 2568 สบร. (บำรุงรักษา) ส่วนที่ 2.xlsx' },
];
const UNMATCHED_CSV = path.join(__dirname, 'seed-unmatched.csv');

const argv = process.argv.slice(2);
const force = argv.includes('--force');
const createMissing = argv.includes('--create-missing');


async function main() {
  const assets = await prisma.asset.findMany({
    select: { id: true, assetNumber: true, name: true, price: true },
  });
  const index = buildAssetIndex(assets);
  const resolver = createRefResolver();
  console.log(`โหลด Asset ${assets.length} รายการ (create-missing=${createMissing ? 'เปิด' : 'ปิด'})`);

  const summary = {
    groups: 0,
    createdGroups: 0,
    createdPlacements: 0,
    createdAssets: 0,
    skippedGroups: 0,
    duplicates: 0,
    unmatched: 0,
  };
  const unmatchedRows = [['part', 'sheet', 'page', 'assetNumber(col2)', 'name(col3)', 'price', 'tags']];

  for (const source of FILES) {
    const filePath = path.join(SOURCE_DIR, source.file);
    if (!fs.existsSync(filePath)) {
      console.error(`ไม่พบไฟล์ ${filePath}`);
      continue;
    }
    const buffer = await fs.promises.readFile(filePath);
    const { groups } = await parseRegisterWorkbook(buffer);
    console.log(`\n[part ${source.part}] ${source.file} → ${groups.length} กลุ่ม`);

    for (const groupData of groups) {
      const existing = await prisma.registerGroup.findUnique({
        where: { part_label: { part: source.part, label: groupData.label } },
      });

      if (existing && !force) {
        summary.skippedGroups += 1;
        console.log(`  - ข้าม "${groupData.label}" (มีอยู่แล้ว)`);
        continue;
      }

      let group = existing;
      if (existing && force) {
        await prisma.registerPlacement.deleteMany({ where: { groupId: existing.id } });
        group = await prisma.registerGroup.update({
          where: { id: existing.id },
          data: {
            pageStart: groupData.pageStart,
            pageEnd: groupData.pageEnd,
            orderIndex: groupData.orderIndex,
          },
        });
      } else if (!existing) {
        group = await prisma.registerGroup.create({
          data: {
            part: source.part,
            label: groupData.label,
            pageStart: groupData.pageStart,
            pageEnd: groupData.pageEnd,
            orderIndex: groupData.orderIndex,
          },
        });
        summary.createdGroups += 1;
      }

      let createdPlacements = 0;
      const usedAssetIds = new Set();

      for (const page of groupData.pages) {
        for (const item of page.items) {
          let candidate = pickCandidate(index, item, usedAssetIds);

          if (!candidate && createMissing) {
            const assetNumber = (item.lines['2'] || []).join('').trim();
            const alreadyInDb = assetNumber
              ? await prisma.asset.findUnique({ where: { assetNumber } })
              : null;
            try {
              const asset = alreadyInDb || (await createAssetFromItem(item, page.meta, resolver));
              if (asset && !usedAssetIds.has(asset.id)) {
                candidate = { asset, method: alreadyInDb ? 'created-earlier' : 'created' };
                if (!alreadyInDb) {
                  summary.createdAssets += 1;
                  index.byDigits.set(digitsOf(asset.assetNumber), asset);
                }
              }
            } catch (error) {
              unmatchedRows.push([
                source.part,
                groupData.label,
                page.page,
                (item.lines['2'] || []).join(' / '),
                item.name,
                item.price ?? '',
                `สร้าง Asset ไม่สำเร็จ: ${error.code || error.message}`,
              ]);
              summary.unmatched += 1;
              continue;
            }
          }

          if (!candidate) {
            summary.unmatched += 1;
            unmatchedRows.push([
              source.part,
              groupData.label,
              page.page,
              (item.lines['2'] || []).join(' / '),
              item.name,
              item.price ?? '',
              'ไม่พบ Asset ใน DB',
            ]);
            continue;
          }

          usedAssetIds.add(candidate.asset.id);

          try {
            await prisma.registerPlacement.create({
              data: {
                assetId: candidate.asset.id,
                groupId: group.id,
                page: page.page,
                orderInPage: item.orderInPage,
                layoutLines: JSON.stringify(item.lines),
              },
            });
            createdPlacements += 1;
          } catch (error) {
            summary.duplicates += 1;
            unmatchedRows.push([
              source.part,
              groupData.label,
              page.page,
              (item.lines['2'] || []).join(' / '),
              item.name,
              item.price ?? '',
              `บันทึกตำแหน่งไม่สำเร็จ (${error.code || error.message})`,
            ]);
          }
        }
      }

      summary.groups += 1;
      summary.createdPlacements += createdPlacements;
      console.log(`  + "${groupData.label}" หน้า ${groupData.pageStart}-${groupData.pageEnd} → ${createdPlacements} รายการ`);
    }
  }

  const csv = unmatchedRows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  await fs.promises.writeFile(UNMATCHED_CSV, `\uFEFF${csv}`, 'utf8');

  console.log('\n=== สรุป ===');
  console.log(summary);
  console.log(`รายการที่ผูกไม่ได้/ซ้ำ → ${UNMATCHED_CSV}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
