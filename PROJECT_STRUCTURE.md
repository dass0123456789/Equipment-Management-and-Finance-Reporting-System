# 📁 PROJECT_STRUCTURE.md — EMFRS
# ระบบบริหารจัดการครุภัณฑ์และรายงานสรุปสำหรับส่งกองคลัง
# Equipment Management and Finance Reporting System

---

## สารบัญ (Table of Contents)
1. [ภาพรวมโครงสร้างโปรเจกต์](#ภาพรวมโครงสร้างโปรเจกต์)
2. [Backend Structure](#backend-structure)
3. [Frontend Structure](#frontend-structure)
4. [รายละเอียดโฟลเดอร์หลัก](#รายละเอียดโฟลเดอร์หลัก)
5. [Data Flow Architecture](#data-flow-architecture)

---

## ภาพรวมโครงสร้างโปรเจกต์

โปรเจกต์แบ่งออกเป็น 2 ส่วนหลัก:
- **`backend/`** — Node.js + Express.js RESTful API Server
- **`frontend/`** — React + Tailwind CSS SPA Client

```
project/
├── .cursorrules                    # กฎสำหรับ AI Agent (Coding Conventions)
├── .cursorignore                   # ไฟล์ที่ไม่ต้องให้ AI อ่าน
├── AGENTS.md                       # บริบทโปรเจกต์สำหรับ AI Agent
├── PROJECT_STRUCTURE.md            # เอกสารนี้
│
├── backend/                        # ── Backend API Server ──
│   ├── package.json
│   ├── .env                        # Environment variables (ห้าม commit)
│   ├── .env.example                # Template สำหรับ .env
│   ├── .gitignore
│   │
│   ├── prisma/                     # Prisma ORM
│   │   ├── schema.prisma           # Database schema definition
│   │   ├── seed.js                 # Seed script (ข้อมูลเริ่มต้น)
│   │   ├── dev.db                  # SQLite database file (dev only, ห้าม commit)
│   │   └── migrations/             # Database migration files
│   │
│   ├── templates/                   # ไฟล์ต้นแบบ Excel ราชการ
│   │   └── asset-register-template.xlsx  # แบบทะเบียนครุภัณฑ์ สบร. (ต้นแบบจริงจากกองคลัง)
│   │
│   └── src/
│       ├── server.js               # Entry point — เริ่มต้น Express server
│       ├── app.js                  # Express app setup (middleware, routes, error handler)
│       │
│       ├── config/
│       │   └── index.js            # อ่านค่า Environment Variables แบบรวมศูนย์
│       │
│       ├── middleware/
│       │   ├── auth.js             # JWT Authentication — ตรวจสอบ Bearer Token
│       │   ├── authorize.js        # Role-based Authorization — ตรวจสอบสิทธิ์ตามบทบาท
│       │   └── errorHandler.js     # Global Error Handler — จับ error ทั้งหมดแล้วส่ง JSON response
│       │
│       ├── routes/
│       │   ├── index.js            # Route aggregator — รวม route ทั้งหมดเข้าด้วยกัน
│       │   ├── auth.routes.js      # POST /api/auth/login, /register, GET /me
│       │   ├── asset.routes.js     # CRUD /api/assets
│       │   ├── category.routes.js  # CRUD /api/categories
│       │   ├── equipmentType.routes.js  # CRUD /api/equipment-types
│       │   ├── location.routes.js  # CRUD /api/locations
│       │   ├── user.routes.js      # CRUD /api/users (ADMIN only)
│       │   ├── qrcode.routes.js    # GET /api/qrcode/:assetNumber
│       │   └── report.routes.js    # GET /api/reports/preview, /api/reports/export-excel
│       │
│       ├── controllers/
│       │   ├── auth.controller.js         # จัดการ Login/Register/Profile
│       │   ├── asset.controller.js        # จัดการ CRUD ครุภัณฑ์
│       │   ├── category.controller.js     # จัดการประเภทครุภัณฑ์
│       │   ├── equipmentType.controller.js # จัดการชนิดครุภัณฑ์
│       │   ├── location.controller.js     # จัดการสถานที่/หน่วยงาน
│       │   ├── user.controller.js         # จัดการผู้ใช้งาน
│       │   ├── qrcode.controller.js       # สร้าง QR Code สำหรับครุภัณฑ์
│       │   └── report.controller.js       # Preview 12 คอลัมน์ + Export .xlsx (บังคับปี/ประเภท/หน่วยงาน)
│       │
│       ├── services/
│       │   ├── asset.service.js           # Business logic — ค้นหา/กรอง/CRUD ครุภัณฑ์
│       │   ├── category.service.js        # Business logic — จัดการประเภท
│       │   ├── equipmentType.service.js   # Business logic — จัดการชนิด
│       │   ├── location.service.js        # Business logic — จัดการสถานที่
│       │   ├── user.service.js            # Business logic — Auth, Hash password, JWT
│       │   ├── qrcode.service.js          # สร้าง QR Code (base64 / PNG buffer)
│       │   └── report.service.js          # Export Excel จากไฟล์ต้นแบบ (แบบทะเบียนครุภัณฑ์ สบร.) — fit-to-page A4, 17 แถว/หน้า, ปก+หน้าฟอร์ม
│       │
│       ├── validators/
│       │   ├── common.validator.js        # Validation helpers (UUID, pagination)
│       │   ├── auth.validator.js          # Validate login/register input
│       │   └── asset.validator.js         # Validate asset create/update input
│       │
│       ├── utils/
│       │   ├── prisma.js                  # Prisma Client singleton instance
│       │   ├── fiscalYear.js              # คำนวณปีงบประมาณไทย (ต.ค.–ก.ย.) + filter วันที่
│       │   └── apiResponse.js             # Standardized API response helpers
│       │
│       └── generated/
│           └── client/                    # Prisma generated client (auto-generated)
│
└── frontend/                       # ── Frontend React Client ──
    ├── package.json
    ├── vite.config.js              # Vite config — port 3000, proxy /api → localhost:5000
    ├── tailwind.config.js          # Tailwind CSS config + Thai fonts
    ├── postcss.config.js           # PostCSS config
    ├── index.html                  # HTML entry point + Google Fonts (Sarabun)
    │
    └── src/
        ├── main.jsx                # React root — BrowserRouter + AuthProvider
        ├── App.jsx                 # Route definitions + Layout wiring
        ├── index.css               # Tailwind directives + custom scrollbar + print styles
        │
        ├── api/                    # ── Axios API Layer ──
        │   ├── axios.js            # Axios instance — baseURL, JWT interceptor, 401 handler
        │   ├── authApi.js          # Login, profile, logout
        │   ├── assetApi.js         # Asset CRUD + stats + recent
        │   ├── categoryApi.js      # Category CRUD
        │   ├── equipmentTypeApi.js # Equipment Type CRUD
        │   ├── locationApi.js      # Location CRUD
        │   ├── userApi.js          # User management (ADMIN)
        │   ├── qrcodeApi.js        # QR code generation
        │   └── reportApi.js        # Report preview + Excel download
        │
        ├── context/
        │   └── AuthContext.jsx     # Global auth state — token, user, login/logout, isAdmin
        │
        ├── hooks/
        │   └── useAuth.js          # Custom hook สำหรับเข้าถึง AuthContext
        │
        ├── utils/
        │   └── thaiDate.js         # แปลงวันที่เป็น พ.ศ., format สกุลเงินบาท, ปีงบประมาณ
        │
        ├── layouts/
        │   ├── MainLayout.jsx      # Layout หลัก — Sidebar + Topbar + Content (Outlet)
        │   └── AuthLayout.jsx      # Layout หน้า Login — Card กลางจอ + Branding กรมประชาสัมพันธ์
        │
        ├── components/             # ── Reusable UI Components ──
        │   ├── Sidebar.jsx         # เมนูด้านข้าง — Navigation links + User info
        │   ├── Topbar.jsx          # แถบด้านบน — ชื่อหน้า + วันที่ พ.ศ. + User badge
        │   ├── ProtectedRoute.jsx  # Route Guard — ตรวจสอบ auth + role
        │   ├── LoadingSpinner.jsx  # Spinner animation
        │   ├── ConfirmDialog.jsx   # Dialog ยืนยันการลบ
        │   ├── Pagination.jsx      # Pagination controls
        │   ├── SearchInput.jsx     # ช่องค้นหา
        │   ├── StatusBadge.jsx     # Badge สถานะ (สีเขียว/เหลือง/แดง)
        │   └── Modal.jsx           # Modal dialog พื้นฐาน
        │
        └── pages/                  # ── Application Pages ──
            ├── LoginPage.jsx                  # หน้าเข้าสู่ระบบ
            ├── DashboardPage.jsx              # แดชบอร์ด — 5 การ์ดสถิติ + ตัวกรองปีงบประมาณ + รายการล่าสุด
            │
            ├── assets/
            │   ├── AssetListPage.jsx          # รายการครุภัณฑ์ — ค้นหา, กรอง, CRUD
            │   ├── AssetFormModal.jsx          # ฟอร์มเพิ่ม/แก้ไขครุภัณฑ์
            │   └── AssetDetailModal.jsx        # รายละเอียดครุภัณฑ์ + QR Code
            │
            ├── categories/
            │   └── CategoryListPage.jsx        # จัดการประเภทครุภัณฑ์
            │
            ├── equipmentTypes/
            │   └── EquipmentTypeListPage.jsx   # จัดการชนิดครุภัณฑ์
            │
            ├── locations/
            │   └── LocationListPage.jsx        # จัดการสถานที่/หน่วยงาน
            │
            ├── users/
            │   └── UserListPage.jsx            # จัดการผู้ใช้งาน (ADMIN only)
            │
            ├── qrcode/
            │   └── QRCodePage.jsx              # สร้าง QR Code + พิมพ์สติกเกอร์
            │
            └── reports/
                └── ReportExportPage.jsx        # ออกรายงาน Excel ส่งกองคลัง
```

---

## รายละเอียดโฟลเดอร์หลัก

### Backend (`backend/`)

| โฟลเดอร์/ไฟล์ | หน้าที่ |
|---|---|
| `prisma/schema.prisma` | กำหนดโครงสร้างฐานข้อมูล — models: User, Category, EquipmentType, Location, Asset พร้อม relations |
| `prisma/seed.js` | สร้างข้อมูลเริ่มต้น — บัญชีผู้ใช้ (admin/manager/tech), ประเภทครุภัณฑ์ตามรหัสราชการ (7440, 7450, 7460, 7470), สถานที่, และครุภัณฑ์ตัวอย่าง |
| `src/config/` | รวมศูนย์การอ่าน Environment Variables ป้องกันการ hard-code |
| `src/middleware/` | Middleware chain: JWT auth → Role authorization → Error handling |
| `src/routes/` | กำหนด RESTful API endpoints ทั้งหมด พร้อม middleware chain |
| `src/controllers/` | รับ HTTP request, validate, เรียก service, ส่ง HTTP response |
| `src/services/` | Business logic ทั้งหมด — Prisma queries, password hashing, QR generation, Excel export |
| `src/validators/` | Input validation rules ด้วย express-validator |
| `src/utils/` | Utility functions — Prisma client singleton, standardized API response format |

### Frontend (`frontend/`)

| โฟลเดอร์/ไฟล์ | หน้าที่ |
|---|---|
| `src/api/` | Axios API layer — แต่ละไฟล์แมป 1:1 กับ backend resource, JWT auto-attach |
| `src/context/` | React Context — Global auth state (token, user info, role) |
| `src/hooks/` | Custom hooks — `useAuth()` สำหรับเข้าถึง auth state |
| `src/utils/` | Utility functions — แปลงวันที่เป็น พ.ศ., format เงินบาท, ตัวเลือกปีงบประมาณ |
| `src/layouts/` | Page layouts — MainLayout (Sidebar+Topbar), AuthLayout (Login card) |
| `src/components/` | Reusable UI components — Modal, Pagination, StatusBadge, SearchInput ฯลฯ |
| `src/pages/` | Application pages — แต่ละ feature อยู่ในโฟลเดอร์แยก |

---

## Data Flow Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Frontend (React + Tailwind CSS)                                │
│                                                                 │
│  LoginPage → AuthContext ──────────── JWT Token (localStorage)  │
│       ↓                                     ↓                   │
│  Pages ──→ API Layer (Axios) ──→ HTTP Request + Bearer Token   │
│       ↑         ↑                           ↓                   │
│  Components   Hooks              ┌──────────────────────┐      │
│  (Modal,                         │  Vite Proxy (/api)   │      │
│   Table,                         │  port 3000 → 5000    │      │
│   Badge)                         └──────────────────────┘      │
└─────────────────────────────────────────────────────────────────┘
                                          ↓
┌─────────────────────────────────────────────────────────────────┐
│  Backend (Node.js + Express)                                    │
│                                                                 │
│  Routes ──→ Middleware (auth, authorize) ──→ Controllers        │
│                                                    ↓            │
│                                              Services           │
│                                              ↓       ↓         │
│                                         Prisma ORM   Libraries │
│                                            ↓         (exceljs, │
│                                     ┌──────────┐     qrcode)   │
│                                     │ Database │                │
│                                     │ (SQLite/ │                │
│                                     │ Postgres)│                │
│                                     └──────────┘                │
└─────────────────────────────────────────────────────────────────┘
```

---

## Quick Start Commands

```bash
# Backend
cd backend
npm install
npx prisma generate        # สร้าง Prisma Client
npx prisma migrate dev      # สร้างตาราง (production: npx prisma migrate deploy)
node prisma/seed.js         # ใส่ข้อมูลเริ่มต้น
npm run dev                 # เริ่ม server ที่ port 5000

# Frontend
cd frontend
npm install
npm run dev                 # เริ่ม dev server ที่ port 3000
```

## Default Login Credentials

| Username | Password    | Role          | สิทธิ์ |
|----------|-------------|---------------|--------|
| admin    | admin123    | ADMIN         | จัดการทั้งหมด |
| manager  | manager123  | ASSET_MANAGER | จัดการครุภัณฑ์ + รายงาน |
| tech     | tech123     | TECHNICIAN    | ดูข้อมูลอย่างเดียว |

