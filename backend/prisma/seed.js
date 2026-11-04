const { PrismaClient } = require('../src/generated/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('--- Starting Database Seeding ---');

  // 1. Seed Users
  const salt = await bcrypt.genSalt(10);
  const adminPassword = await bcrypt.hash('admin123', salt);
  const managerPassword = await bcrypt.hash('manager123', salt);
  const techPassword = await bcrypt.hash('tech123', salt);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      password: adminPassword,
      fullName: 'ผู้ดูแลระบบสูงสุด (System Admin)',
      role: 'ADMIN',
    },
  });

  const manager = await prisma.user.upsert({
    where: { username: 'manager' },
    update: {},
    create: {
      username: 'manager',
      password: managerPassword,
      fullName: 'นายสมชาย พัสดุดี (Asset Manager)',
      role: 'ASSET_MANAGER',
    },
  });

  const tech = await prisma.user.upsert({
    where: { username: 'tech' },
    update: {},
    create: {
      username: 'tech',
      password: techPassword,
      fullName: 'นายสมศักดิ์ ช่างซ่อม (Technician)',
      role: 'TECHNICIAN',
    },
  });

  console.log('Seeded Users:', { admin: admin.username, manager: manager.username, tech: tech.username });

  // 2. Seed Categories
  const categoriesData = [
    { code: '7440', name: 'ครุภัณฑ์คอมพิวเตอร์' },
    { code: '7450', name: 'ครุภัณฑ์สำนักงาน' },
    { code: '7460', name: 'ครุภัณฑ์สื่อสารและโทรคมนาคม' },
    { code: '7470', name: 'ครุภัณฑ์ยานพาหนะและขนส่ง' },
    { code: '7480', name: 'ครุภัณฑ์การศึกษาและการถ่ายภาพ' },
  ];

  const categories = [];
  for (const cat of categoriesData) {
    let existing = await prisma.category.findFirst({ where: { name: cat.name } });
    if (!existing) {
      existing = await prisma.category.create({ data: cat });
    }
    categories.push(existing);
  }
  console.log(`Seeded ${categories.length} Categories`);

  // 3. Seed Equipment Types
  const equipmentTypesData = [
    'เครื่องคอมพิวเตอร์ประมวลผล',
    'เครื่องคอมพิวเตอร์พกพา (Notebook)',
    'เครื่องพิมพ์แบบเลเซอร์ (Laser Printer)',
    'จอภาพแสดงผล (LED Monitor)',
    'โต๊ะทำงานระดับ 3-6',
    'เก้าอี้สำนักงานปรับระดับ',
    'เครื่องปรับอากาศ แบบแยกส่วน',
    'วิทยุสื่อสารพกพา',
    'เครื่องสำรองไฟ (UPS)',
  ];

  const equipmentTypes = [];
  for (const typeName of equipmentTypesData) {
    let existing = await prisma.equipmentType.findFirst({ where: { name: typeName } });
    if (!existing) {
      existing = await prisma.equipmentType.create({ data: { name: typeName } });
    }
    equipmentTypes.push(existing);
  }
  console.log(`Seeded ${equipmentTypes.length} Equipment Types`);

  // 4. Seed Locations
  const locationsData = [
    'กลุ่มงานเทคโนโลยีสารสนเทศ',
    'กลุ่มงานการเงินและบัญชี',
    'กลุ่มงานบริหารทั่วไป',
    'ฝ่ายประชาสัมพันธ์และเผยแพร่',
    'ห้องปฏิบัติการคอมพิวเตอร์ 1',
    'ห้องประชุมใหญ่ ชั้น 3',
  ];

  const locations = [];
  for (const locName of locationsData) {
    let existing = await prisma.location.findFirst({ where: { name: locName } });
    if (!existing) {
      existing = await prisma.location.create({ data: { name: locName } });
    }
    locations.push(existing);
  }
  console.log(`Seeded ${locations.length} Locations`);

  // Helper mappings
  const compCat = categories.find((c) => c.code === '7440') || categories[0];
  const offCat = categories.find((c) => c.code === '7450') || categories[1];
  const commCat = categories.find((c) => c.code === '7460') || categories[2];

  const pcType = equipmentTypes.find((t) => t.name.includes('ประมวลผล')) || equipmentTypes[0];
  const nbType = equipmentTypes.find((t) => t.name.includes('Notebook')) || equipmentTypes[1];
  const prnType = equipmentTypes.find((t) => t.name.includes('เครื่องพิมพ์')) || equipmentTypes[2];
  const deskType = equipmentTypes.find((t) => t.name.includes('โต๊ะ')) || equipmentTypes[4];
  const radioType = equipmentTypes.find((t) => t.name.includes('วิทยุ')) || equipmentTypes[7];

  const itLoc = locations.find((l) => l.name.includes('เทคโนโลยีสารสนเทศ')) || locations[0];
  const finLoc = locations.find((l) => l.name.includes('การเงิน')) || locations[1];
  const genLoc = locations.find((l) => l.name.includes('บริหารทั่วไป')) || locations[2];

  // 5. Seed Assets
  const assetsData = [
    {
      assetNumber: '7440-001-0001/2567',
      name: 'เครื่องคอมพิวเตอร์ All-in-One Dell OptiPlex 7400 i7/16GB/512GB SSD',
      serialNumber: 'DELL-SN-8941235',
      price: 32500.0,
      acquisitionDate: new Date('2024-01-15T00:00:00.000Z'),
      acquisitionMethod: 'วิธีเฉพาะเจาะจง',
      documentRef: 'บก.0024/2567 ลว. 15 ม.ค. 67',
      status: 'ACTIVE',
      remarks: 'ประจำโต๊ะเจ้าหน้าที่พัฒนาระบบ สภาพดี ใช้งานปกติ',
      categoryId: compCat.id,
      equipmentTypeId: pcType.id,
      locationId: itLoc.id,
    },
    {
      assetNumber: '7440-001-0002/2567',
      name: 'เครื่องคอมพิวเตอร์โน้ตบุ๊ก Lenovo ThinkPad L14 Gen 4 Ryzen 7/16GB',
      serialNumber: 'LNVO-PF489211',
      price: 29800.0,
      acquisitionDate: new Date('2024-02-10T00:00:00.000Z'),
      acquisitionMethod: 'e-Bidding',
      documentRef: 'สัญญาเลขที่ 15/2567 ลว. 10 ก.พ. 67',
      status: 'ACTIVE',
      remarks: 'สำหรับงานปฏิบัติการนอกสถานที่',
      categoryId: compCat.id,
      equipmentTypeId: nbType.id,
      locationId: itLoc.id,
    },
    {
      assetNumber: '7440-002-0001/2567',
      name: 'เครื่องพิมพ์เลเซอร์มัลติฟังก์ชัน HP LaserJet Pro MFP 4103fdw',
      serialNumber: 'HP-VNC3J09214',
      price: 18900.0,
      acquisitionDate: new Date('2024-03-05T00:00:00.000Z'),
      acquisitionMethod: 'วิธีเฉพาะเจาะจง',
      documentRef: 'บก.0058/2567 ลว. 5 มี.ค. 67',
      status: 'ACTIVE',
      remarks: 'เครื่องพิมพ์ส่วนกลางกลุ่มงานการเงิน',
      categoryId: compCat.id,
      equipmentTypeId: prnType.id,
      locationId: finLoc.id,
    },
    {
      assetNumber: '7450-001-0001/2566',
      name: 'โต๊ะทำงานโครงเหล็กหน้าไม้เมลามีน ขนาด 1.50 เมตร พร้อมตู้ลิ้นชัก',
      serialNumber: 'DK-2566-0081',
      price: 6500.0,
      acquisitionDate: new Date('2023-11-20T00:00:00.000Z'),
      acquisitionMethod: 'ตกลงราคา',
      documentRef: 'บก.0112/2566 ลว. 20 พ.ย. 66',
      status: 'ACTIVE',
      remarks: 'สภาพเรียบร้อย',
      categoryId: offCat.id,
      equipmentTypeId: deskType.id,
      locationId: genLoc.id,
    },
    {
      assetNumber: '7460-001-0001/2566',
      name: 'วิทยุสื่อสารมือถือ Motorola GP328 Plus VHF 5W',
      serialNumber: 'MOTO-89213847',
      price: 14500.0,
      acquisitionDate: new Date('2023-08-12T00:00:00.000Z'),
      acquisitionMethod: 'วิธีเฉพาะเจาะจง',
      documentRef: 'บก.0084/2566 ลว. 12 ส.ค. 66',
      status: 'REPAIRING',
      remarks: 'ส่งตรวจเช็คภาครับ-ส่ง และเปลี่ยนแบตเตอรี่',
      categoryId: commCat.id,
      equipmentTypeId: radioType.id,
      locationId: genLoc.id,
    },
    {
      assetNumber: '7440-001-0003/2564',
      name: 'เครื่องคอมพิวเตอร์ตั้งโต๊ะ Acer Veriton Core i5 Gen 10/8GB',
      serialNumber: 'ACER-VT998124',
      price: 21000.0,
      acquisitionDate: new Date('2021-05-18T00:00:00.000Z'),
      acquisitionMethod: 'ตกลงราคา',
      documentRef: 'สัญญาเลขที่ 08/2564 ลว. 18 พ.ค. 64',
      status: 'DISPOSED',
      remarks: 'ชำรุดเมนบอร์ดเสียหาย ซ่อมไม่คุ้มค่า จำหน่ายตามระเบียบพัสดุ',
      categoryId: compCat.id,
      equipmentTypeId: pcType.id,
      locationId: genLoc.id,
    },
  ];

  for (const asset of assetsData) {
    await prisma.asset.upsert({
      where: { assetNumber: asset.assetNumber },
      update: {},
      create: asset,
    });
  }

  console.log(`Seeded ${assetsData.length} Sample Assets`);
  console.log('--- Database Seeding Completed Successfully ---');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
