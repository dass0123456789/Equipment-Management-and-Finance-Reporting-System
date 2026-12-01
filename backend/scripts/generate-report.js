/**
 * สร้างไฟล์รายงานจาก DB ลงโฟลเดอร์ (ใช้ตรวจงาน/ทำ golden test)
 * ใช้: node scripts/generate-report.js [--part 1|2] [--fiscal 2568] [--out ./out]
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const reportService = require('../src/services/register-report.service');
const prisma = require('../src/utils/prisma');

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

(async () => {
  const parts = arg('part') === 'both' ? [1, 2] : [Number(arg('part', '1'))];
  const fiscalYear = arg('fiscal', '2568');
  const outDir = path.resolve(arg('out', path.join(__dirname, '..', 'out')));
  fs.mkdirSync(outDir, { recursive: true });

  for (const part of parts) {
    const { buffer, filename, stats } = await reportService.generateBookExcel({ part, fiscalYear });
    const target = path.join(outDir, filename);
    await fs.promises.writeFile(target, buffer);
    console.log(`✔ ${filename} (${(buffer.length / 1024).toFixed(1)} KB)`, stats);
  }
})()
  .catch((error) => {
    console.error('✘', error.message, error.pages ? `pages=${error.pages.join(',')}` : '');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
