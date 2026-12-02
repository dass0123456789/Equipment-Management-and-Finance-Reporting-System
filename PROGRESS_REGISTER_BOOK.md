# PROGRESS — Register Book Export (ส่วนที่ 1/2)

> ไฟล์นี้สำหรับ AI agent ที่ทำงานต่อ: อ่านส่วน "สถานะล่าสุด" ก่อนเสมอ แล้วจึงอ่าน "แผนงาน" และ "ข้อตกลงที่ล็อกแล้ว"
> อัปเดตไฟล์นี้ทุกครั้งที่ทำ milestone เสร็จ (ติ๊ก [x] + บันทึกวันที่/สิ่งที่เหลือ)

อัปเดตล่าสุด: 2026-11-24

---

## 1. เป้าหมาย

ให้ระบบ export `.xlsx` ได้ตรงกับไฟล์จริง 2 ไฟล์:

- `03 {ปีงบ} สบร. (บำรุงรักษา) ส่วนที่ 1.xlsx` — 5 sheet (1-10 วิทยุ เครื่องมือ, 11-20 โต๊ะ เก้าอี้, 21-26 คอมฯ, 27-32 เครื่องมือตรวจสอบ, ตัดโอน)
- `04 {ปีงบ} สบร. (บำรุงรักษา) ส่วนที่ 2.xlsx` — 2 sheet ใช้งาน (1-4 ครุภัณฑ์ในส่วน, 5-39 วิทยุ อส.) + 2 sheet ซ่อนที่ต้องข้าม

ต้นฉบับอยู่ใน `C:\Users\bas\Downloads\` (ต้องคัดลอกเข้า `backend/templates/source/`)

---

## 2. ข้อตกลงที่ล็อกแล้ว (ห้ามเปลี่ยนโดยไม่ถามผู้ใช้)

| # | ข้อตกลง |
|---|---|
| 1 | export ได้ทั้งส่วนที่ 1 และ 2 — **ค่าเริ่มต้นใน UI = ส่วนที่ 1** — เก็บ "ส่วน" ของครุภัณฑ์ถาวร (ไม่ derive) |
| 2 | `แผ่นที่` เป็นข้อมูลถาวรใน DB ไม่ generate ใหม่ (ห้าม renumber) |
| 3 | กลุ่มหน้า (1 sheet) กำหนดเอง: ชื่อ + ช่วงแผ่นที่ + ปก (ตาราง `RegisterGroup`) |
| 4 | 1 รายการ = หลายบรรทัดได้, บรรจุจนเต็มหน้า (ไม่ใช่ 17 รายการตายตัว) |
| 5 | ฟอนต์ `TH SarabunIT๙` 14, merge แถวลงนาม `A:Q`, printArea `A1:Q{last}` |
| 6 | คอลัมน์ 3 = ชื่อ+ยี่ห้อ+S/N หลายบรรทัด, คอลัมน์ 4 = serialNumber (ถ้าไม่มี = `-`), คอลัมน์ 12 = remarks + ชื่อผู้ใช้แบบดิบ (ไม่เติม "(ผู้ใช้: …)") |
| 7 | ~~เฟสนี้ **ไม่ทำ** sheet `ตัดโอน`~~ — **ทำแล้วในเฟส 3** (ดูข้อ 3.7 / หัวข้อ "เฟส 3") |
| 8 | ตารางแยก `RegisterGroup` + `RegisterPlacement` (unique ที่ assetId+groupId → รายการเดียวอยู่ 2 เล่มได้) |
| 9 | seed จาก 2 ไฟล์นี้ (idempotent) + CSV รายการที่ผูกไม่ได้; เฟสถัดไปจะเปลี่ยนเป็นอัปโหลดไฟล์ |
| 10 | `.xlsx` = เล่มเต็มเท่านั้น (ตัวกรองใช้แค่ preview บนเว็บ) |
| 11 | รายการที่ยังไม่มี placement → ต่อท้ายเล่ม (ค่าเริ่มต้น) + ปุ่มแทรกแผ่นกลางได้ |
| 12 | หน้าเกินความจุ → บล็อก export + ข้อความไทยบอกเลขแผ่น (ห้ามย่อ/ห้ามเลื่อนเงียบ ๆ) |
| 13 | หน้าใหม่ `/reports/layout` สำหรับ ADMIN/ASSET_MANAGER |
| 14 | golden test เทียบต้นฉบับเป็นเงื่อนไขเสร็จ |
| 15 | เก็บบรรทัดเดิมใน `layoutLines` + wrap อัตโนมัติเมื่อไม่มี |
| 16 | แผ่นที่ไม่มีรายการเหลือ (เช่น export ย้อนปี) → ข้าม ไม่ renumber |
| 17 | ชื่อไฟล์ map `ส่วนที่ 1 → 03`, `ส่วนที่ 2 → 04` ตายตัว |

---

## 3. สถานะล่าสุด (อัปเดตทุก milestone)

- [x] วิเคราะห์ไฟล์ต้นฉบับ + สรุป pattern (ดูข้อ 4)
- [x] ตกลง 17 ข้อกับผู้ใช้
- [x] **A. Schema + migration**
- [x] **B. Parser + seed script**
- [x] **C. Renderer (book → xlsx)**
- [x] **D. Golden test**
- [x] **E. API**
- [x] **F. UI `/reports/layout` + หน้ารายงาน**
- [x] **G. อัปเดต AGENTS.md / PROJECT_STRUCTURE.md**

> อัปเดต 2026-11-25: ครบทุกเฟส (A–G) + golden test ผ่านทั้ง 2 ส่วน (ส่วนที่ 1: 84/88 รายการ — 4 รายการไม่มีเลขครุภัณฑ์อยู่ใน `seed-unmatched.csv`; ส่วนที่ 2: 73/73)
>
> **แก้ปัญหาจากไฟล์ export จริง (2570) — เสร็จแล้ว:**
> - ปิดเส้นตาราง: ใช้ `thin` สีดำ (ต่อเนื่อง) + normalize ขอบละ 1 เส้น (`right` ทุกคอลัมน์, `left` เฉพาะคอลัมน์ 1) เพื่อให้ preview หนาเท่ากันทุกเส้น + `border-top` ที่แถวกลุ่มเลขช่อง + `border-bottom` ที่แถวข้อมูลสุดท้ายของทุก block
> - ไฮไลท์คำ `ชำรุด` ในคอลัมน์ 12: พื้นหลังแดง + ตัวอักษรดำ (Excel และหน้า preview `/reports`)
> - 1 block = 1 หน้ากระดาษ A4 นอน: ใช้ `fitToPage=true` + `fitToWidth=1` + `fitToHeight=0` (ย่อเฉพาะความกว้าง) + manual row break — Excel ยังเคารพ break (ตรวจด้วย Excel COM แล้ว VBreaks=0)
> - ปก sheet ที่ 2 ของส่วนที่ 2: inject `drawing2` (`ส่วนบำรุงรักษา (ส่วนกลาง)(วิทยุ อส.)`) + เว้น 33 แถวปก + break หลังปก
> - **ตารางเต็มแผ่นเสมอ:** พื้นที่ข้อมูลคงที่ 22 แถว (เติมแถวว่างมีเส้นตาราง) + แถวว่างไม่มีเส้น 1 แถว + แถวลงนามท้ายหน้า → block สูง 570pt (ย่อตามความกว้าง ~89%) พอดี A4 นอน
>
> **งานที่ยังเหลือ (ถ้ามีเวลา / เฟสถัดไป):**
> - ตรวจ layout หลังพิมพ์จริง: ตรวจด้วย Excel COM แล้วว่า Pages = จำนวน block + ปก และ VBreaks=0 (1 block = 1 หน้ากว้าง) — เหลือแค่ผู้ใช้กด Ctrl+P ดูด้วยตา
> - ~~เฟส 2: sheet `ตัดโอน`~~ → **เสร็จในเฟส 3** (ด้านล่าง)
> - แก้ข้อมูลวันที่เพี้ยนใน DB (ปี < 2500) ที่สืบทอดจากไฟล์เดิม

> **เฟส 3 — เล่มตัดโอน (part 3 / ไฟล์ 05) เสร็จแล้ว (2026-12-02):**
> - `RegisterGroup.transferTo` (nullable) — `prisma db push` แล้ว
> - Parser โหมด `transfer`: เลือกเฉพาะชีต `ตัดโอน`, จุดเริ่มรายการใหม่ใช้คอลัมน์ 4/5/6/8 (ชีตนี้ไม่มีวันที่คอลัมน์ 1), ดึง `transferTo` จากหัวเรื่อง, รับคำผิด `ทะเทียน` ด้วย
> - Import part 3: บีบเลขแผ่น 1..N ครั้งเดียว, 1 กลุ่มชื่อ `ตัดโอน`, **ไม่เขียนทับ Asset เดิม** (คอลัมน์ 8 = ผู้รับโอน ไม่ใช่สถานที่), preview แสดง `transferTo` + ใช้ข้อมูลเดิม
> - Renderer: หัวเรื่องตัดโอนเฉพาะหน้าแรก ไม่มีบล็อก (2)/(3)/(1) หน้าแรก, แถว `ผู้ตรวจสอบ` 3 ช่องทุกแผ่น + กรรมการเฉพาะหน้าแรก, ชื่อไฟล์ `05 …`
> - UI: `/reports/layout` (ส่วนที่ 3, สร้างกลุ่มใหม่, เพิ่มครุภัณฑ์เข้าเล่ม), `/reports` preview part 3, ฟอร์มครุภัณฑ์ส่วนที่ 3 + `transferTo`, `/imports` ส่วนที่ 3
> - Test: `npm test` 39/39 (เพิ่ม transfer import + render + ชื่อไฟล์)

---

## 4. ข้อเท็จจริงของต้นฉบับ (ใช้แทนการอ่านไฟล์ซ้ำ)

**ไฟล์ 03 (ส่วนที่ 1)**
- sheet: `1-10 วิทยุ เครื่องมือ` (หน้า 1-10), `11-20 โต๊ะ เก้าอี้` (11-20), `21-26 คอมฯ` (21-26), `27-32 เครื่องมือตรวจสอบ` (27-32), `ตัดโอน`
- ปก = text box: `ครุภัณฑ์` / `ส่วนบำรุงรักษา (ส่วนที่ 1)` / `(สบร.)` อยู่บน sheet แรกเท่านั้น (แถว 4-23)
- ฟอนต์ `TH SarabunIT๙` 14 (ข้อมูล), 16 (หัว/ลงนามบางชีต)

**ไฟล์ 04 (ส่วนที่ 2)**
- sheet ใช้งาน: `1-4 ครุภัณฑ์ในส่วน` (หน้า 1-4), `5-39 วิทยุ อส.` (หน้า 5-39)
- sheet ซ่อน: `23-31`, `Sheet4` → **ต้องข้าม**
- ปก: drawing1 = `ส่วนบำรุงรักษา (ส่วนที่ 2)`, drawing2 = `ส่วนบำรุงรักษา (ส่วนกลาง)(วิทยุ อส.)` (เฟส 2)

**ชีต `ตัดโอน` (ไฟล์ 03)**
- หัวเรื่องหน้าแรก: `แบบทะเทียนครุภัณฑ์ สบพ. ตัดโอนให้ สวก.` (ต้นฉบับพิมพ์ "ทะเทียน" ตก "บ" — ระบบแก้เป็น "ทะเบียน")
- หน้าแรกไม่มีบล็อก `ประเภท (2) / ชื่อหรือชนิด (3) / หน่วยงาน (1)`; หน้าถัดไปมีหัวครบเหมือนฟอร์มปกติ
- เลขแผ่นในชีต: 1, 4, 5, 6, 7, 8, 11, 13, 16, 17 (มีหน้าว่างจำนวนมาก; ข้อมูลจริงอยู่หน้า 1 = 3 รายการ)
- ทุกหน้ามีแถว `ผู้ตรวจสอบ` 3 ช่อง; หน้าแรกมีแถวกรรมการ 2 แถวเพิ่ม
- คอลัมน์ 1 (วันที่) ว่างทุกแถว → ใช้คอลัมน์ 4/5/6/8 เป็นตัวบอกจุดเริ่มรายการใหม่
- คอลัมน์ 8 เก็บหน่วยงานผู้รับโอน (`สวก.`, `สสว.`) — ห้ามใช้เป็นสถานที่ใช้งานของ Asset

**ทุกไฟล์**
- **ไม่มี manual row break เลย** — อาศัยความสูงแถว + fitToWidth แล้วให้ Excel ตัดหน้าเอง
- `rowBreaks: []` ทุก sheet, `pageOrder: downThenOver`, A4 นอน (`paperSize 9`)
- printArea = `A1:L{last}` (ไม่รวม M), แถวลงนาม merge `A:L`
- block = 6 แถวหัว + N แถวข้อมูล + 2 แถวลงนาม (บาง sheet มีแถวว่างคั่น)
- 1 รายการ = 2-6 แถว; จำนวนรายการ/หน้า = 1-5 (P2 วิทยุ อส. ส่วนใหญ่ 1-3)
- คอลัมน์ 2 ถูกแยก 2 บรรทัด (8 หลัก + 12 หลัก) → import เก่าต่อกันเป็นเลข 20 หลัก
- วันที่ 2 หลักในต้นฉบับเพี้ยน (Excel ตีเป็น ค.ศ.) เช่น `1956-09-10` ควรเป็น 2556
- หัวคอลัมน์ 12 ในต้นฉบับพิมพ์ผิดเป็น `หมายหตุ` — เราจะสะกดถูก (`หมายเหตุ`)
- คอลัมน์ 4 ส่วนใหญ่ `-` (S/N ไปอยู่ในคอลัมน์ 3)

---

## 5. แผนงานละเอียด + สถานะ

### A. Schema (`backend/prisma/schema.prisma`)
- `RegisterGroup { id, part, label, pageStart, pageEnd, coverTitle?, orderIndex, createdAt }` + `@@unique([part,label])`
- `RegisterPlacement { id, assetId, groupId, page, orderInPage, layoutLines String?, createdAt, updatedAt }` + `@@unique([assetId,groupId])` + `@@index([groupId,page,orderInPage])`
- `Asset.placements RegisterPlacement[]`
- **ไม่มีโฟลเดอร์ migrations ในโปรเจกต์** → ใช้ `npx prisma db push` + `npx prisma generate`
- Prisma client output = `backend/src/generated/client` (ดู `src/utils/prisma.js`)

### B. Parser + seed
- `backend/src/services/register-parse.service.js` — `parseRegisterWorkbook(buffer, { part })` คืน groups/pages/items + `layoutLines` ต่อคอลัมน์
  - ข้าม sheet ที่ `state !== 'visible'`, ข้าม label `ตัดโอน`
  - ต้น block = col A ขึ้นต้น `แบบทะเบียนครุภัณฑ์`; จบ = แถวมี `(ลงชื่อ`
  - รายการใหม่ = แถวที่ col A มีวันที่/มีข้อความ; แถวต่อเนื่อง = col A ว่าง
- `backend/prisma/seed-register.js` + `npm run register:seed`
  - อ่าน `backend/templates/source/03*.xlsx` (part 1) และ `04*.xlsx` (part 2)
  - upsert group ตาม (part, label); ถ้ามีอยู่แล้วข้าม (ใช้ `--force` เพื่อลบ placement ของกลุ่มนั้นแล้วสร้างใหม่)
  - จับคู่ asset: digits(col2 ทั้งหมด) เทียบ equality/suffix กับ `Asset.assetNumber` → ไม่ได้ใช้ `name` ที่ normalize (ตัดช่องว่าง) แบบ contains → ไม่ได้ใช้ price+ชื่อ 20 ตัวแรก
  - ไม่เจอ → เขียน `seed-unmatched.csv` (utf-8-sig)

### C. Renderer
- `backend/src/services/register-report.service.js`
  - ค่าคงที่: `PAGE_BODY_PT = 372`, `LINE_PT = 18.75`, header 6 แถว (24/18.75/24.75/18.75/18.75/18.75), sig 2 แถว × 24
  - `wrapText(text, chars)` วัด กว้างไทย 1.0 / ละติน 0.55
  - `buildPlacementBlock()` → คำนวณ lines ต่อคอลัมน์, rowHeight = 18.75×lines, ตรวจ `sum ≤ PAGE_BODY_PT` ไม่งั้น throw 422 `{pages:[...]}` ข้อความไทย
  - sheet ต่อ group, ชื่อ `"{first}-{last} {label}"`
  - sheet แรกของ part = เว้น 28 แถวทำปก + block เริ่มแถว 29; sheet อื่นเริ่มแถว 1
  - manual row break หลังทุก block
  - inject `drawing1.xml` จาก template ลง sheet แรก + แทน `" 2)"` → `" 1)"` เมื่อ part 1
  - patch `styles.xml` fontId 0 → `TH SarabunIT๙` 14
- ฟังก์ชัน `generateBookExcel({ part, fiscalYear })` → `{ buffer, filename }`

### D. Golden test
- `backend/tests/*.test.js` ด้วย `node:test` (ไม่มี dependency เพิ่ม)
- `backend/scripts/golden-report.js` + `npm run report:golden` — เทียบเชิงความหมายต่อแผ่น

### E. API
- `register.controller.js` / `register.routes.js` / service
  - `GET /api/register/groups?part=`
  - `GET /api/register/groups/:id/pages`
  - `POST|PATCH|DELETE /api/register/groups`
  - `PATCH /api/register/placements/:id`
  - `POST /api/register/groups/:id/pages` (แทรกแผ่น + เลื่อน)
  - `POST /api/register/assign-unplaced`
  - `GET /api/reports/export-book?part=&fiscalYear=`

### F. UI
- `frontend/src/pages/reports/BookLayoutPage.jsx` → route `/reports/layout` + เมนู Sidebar
- ปรับ `ReportExportPage.jsx` ให้เลือกส่วน (default 1) + เรียก `export-book`

---

## 6. กับดักที่เจอแล้ว (อย่าเสียเวลาซ้ำ)

1. `Get-Content` ใน PowerShell แสดงภาษาไทยเป็น mojibake — **ไม่ใช่ไฟล์เสีย** ให้ใช้ read tool หรือ `node -e` อ่าน
2. ไฟล์ `.xlsx` แตก zip ต้องใช้ jszip (Expand-Archive ไม่รับ .xlsx)
3. `cell.text` ของ ExcelJS คืนค่า merged cell ซ้ำทุกคอลัมน์ — เวลานับ "รายการ" อย่าใช้ col B
4. ข้อมูล DB มี assetNumber ที่ถูกต่อจาก 2 บรรทัด (เช่น `7110-007-0019/25/397/40`) → จับคู่ด้วย suffix
5. `fitToHeight` ต้องเป็น 0 เท่านั้น (ไม่งั้น Excel เมิน manual break)
6. ExcelJS ไม่เขียน drawing/text box → ต้อง inject เอง (โค้ดเดิมใน `report.service.js` ใช้ได้)
