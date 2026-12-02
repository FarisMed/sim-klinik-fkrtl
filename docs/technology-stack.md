# Technology Stack Specification — SIM Klinik Utama FKRTL

> **Document Status:** Approved Draft (Phase 1 — Foundational Design)  
> **Repository:** `sim-klinik-fkrtl`  
> **Reference Documents:** `README.md`, `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`, `docs/database-schema.md`  
> **Last Updated:** December 2026  

---

## 1. Purpose & Stack Selection Philosophy

Dokumen ini menetapkan tumpukan teknologi (*technology stack*) resmi untuk **SIM Klinik Utama FKRTL**. Pemilihan teknologi ini dirancang dengan empat pertimbangan utama:

1. **AI-Friendly & Type-Safe:** Menggunakan **TypeScript** secara penuh (*end-to-end*) dari *backend* hingga *frontend* agar alat AI pengembang dapat menghasilkan kode yang konsisten, minim galat sintaks, dan mudah diverifikasi secara otomatis oleh *compiler*.
2. **Modular Monolith Readiness:** Mendukung pemisahan 9 domain (`CORE`, `PAT`, `REG`, `CLN`, `PHA`, `BIL`, `INT-BPJS`, `INT-SS`, `BI`) secara ketat dalam satu repositori terstruktur (*monorepo* / *modular monolith*).
3. **Cost-Efficient & Open-Source:** Mengandalkan teknologi *open-source* yang stabil, tanpa ketergantungan pada layanan berbayar mahal, dan ringan dijalankan pada satu server VPS Linux pada tahap awal.
4. **Healthcare Interoperability & Security:** Mendukung transaksi basis data relasional (*ACID*), antrean asinkron untuk API BPJS/SATUSEHAT, serta kontrol keamanan berbasis peran (*RBAC*) dan *audit trail*.

---

## 2. Core Stack Summary

| Lapisan Sistem | Teknologi Terpilih | Versi Rekomendasi | Peran Utama |
| :--- | :--- | :--- | :--- |
| **Bahasa Utama** | **TypeScript** | `5.x` | Bahasa tunggal untuk *backend*, *frontend*, dan skrip pengujian |
| **Runtime Backend** | **Node.js** | `20 LTS / 22 LTS` | Lingkungan eksekusi server |
| **Backend Framework** | **NestJS** | `10.x` | Kerangka kerja *Modular Monolith* dengan struktur modul ketat |
| **Database Utama** | **PostgreSQL** | `16+` | Penyimpanan data relasional klinis, finansial, dan `JSONB` |
| **ORM & Migrasi DB** | **Prisma ORM** | `5.x / 6.x` | Pemodelan skema, *type-safe query*, dan manajemen migrasi SQL |
| **Validasi Data** | **Zod** / **class-validator** | Terbaru | Validasi ketat *input* API dan variabel lingkungan |
| **Background Worker** | **PostgreSQL Outbox + Node Cron / BullMQ** | Terbaru | Pemroses antrean asinkron untuk `INT-BPJS` dan `INT-SS` |
| **Frontend Framework** | **Next.js (App Router)** + **React** | `14.x / 15.x` | Antarmuka web operasional klinik & dasbor manajemen |
| **Styling & Komponen UI** | **Tailwind CSS** + **shadcn/ui** | Terbaru | Desain UI responsif, cepat dibangun, dan ramah data klinis |
| **State & Data Fetching** | **TanStack Query (React Query)** | `5.x` | Sinkronisasi data API, *caching*, dan manajemen status loading |
| **Form Handling** | **React Hook Form + Zod** | Terbaru | Formulir kompleks (registrasi, SOAP, resep, kasir) |
| **Testing Framework** | **Vitest** + **Playwright** | Terbaru | *Unit/integration testing* dan pengujian alur E2E |
| **Container & Deploy** | **Docker + Docker Compose** | Terbaru | Pengemasan aplikasi yang konsisten di lokal maupun server VPS |

---

## 3. Detailed Layer Specifications

### 3.1 Backend Architecture (`backend/`)
* **Framework — NestJS:**
  * Dipilih karena arsitektur bawaannya berbasis **Module, Controller, Service, Guard, dan Interceptor** yang memetakan 1-ke-1 dengan 9 domain sistem (`core`, `pat`, `reg`, `cln`, `pha`, `bil`, `int-bpjs`, `int-ss`, `bi`).
  * Sangat terstruktur sehingga AI *coding agent* memiliki pola file yang seragam di setiap modul dan tidak mencampuradukkan logika antar domain (`ADR-001`).
* **Database Access — Prisma ORM + PostgreSQL:**
  * Seluruh tabel pada `docs/database-schema.md` didefinisikan di `prisma/schema.prisma`.
  * Menggunakan `prisma migrate` untuk mencatat setiap perubahan struktur basis data secara terurut di Git.
  * Mendukung transaksi atomik (`prisma.$transaction`) untuk alur kritis seperti penyelesaian tindakan $\rightarrow$ e-resep $\rightarrow$ pemotongan stok batch $\rightarrow$ pembuatan tagihan.
* **Authentication & Authorization:**
  * **JWT (JSON Web Token)** dengan pola *short-lived Access Token* (15–30 menit) dan *HttpOnly Refresh Token*.
  * Hashing kata sandi menggunakan **Argon2** (`argon2`) atau **Bcrypt** (`bcryptjs`).
  * Penerapan **NestJS Guards** untuk pemeriksaan *Role-Based Access Control (RBAC)* dan **NestJS Interceptors** untuk pencatatan otomatis ke `core_audit_logs` (`ADR-005`).
* **Interoperability & Outbox Worker (`INT-BPJS` & `INT-SS`):**
  * Menggunakan *worker* internal berbasis polling tabel `int_outbox_events` di PostgreSQL (`ADR-003`) sehingga tidak memerlukan infrastruktur tambahan di fase awal (opsional ditingkatkan ke **Redis + BullMQ** jika volume antrean harian sudah sangat tinggi).
  * Klien HTTP menggunakan **Axios** atau **Undici** yang dibungkus *interceptor* khusus untuk penanganan *OAuth2 token* SATUSEHAT serta enkripsi/dekripsi *signature* & LZString BPJS Kesehatan.

### 3.2 Frontend Architecture (`frontend/`)
* **Framework — Next.js (React + TypeScript):**
  * Menyediakan *routing* terstruktur berdasarkan area kerja klinik (`/admisi`, `/poli`, `/farmasi`, `/kasir`, `/dashboard`, `/admin`).
  * Mendukung *server-side rendering* maupun *client-side interactivity* yang responsif untuk penggunaan harian staf loket, perawat, dokter, apoteker, dan kasir.
* **UI Component System — Tailwind CSS + shadcn/ui:**
  * Komponen UI berbasis **Radix UI + Tailwind CSS** (*copy-paste components*) yang kodenya dimiliki penuh di dalam repositori, ringan, aksesibel (*keyboard-friendly* untuk input cepat di loket dan poli), dan sangat dikuasai oleh AI *coding*.
* **Data Table & Charts:**
  * **TanStack Table** untuk daftar pasien, antrean poli, kartu stok obat, dan daftar tagihan dengan fitur pencarian, filter, dan paginasi.
  * **Recharts** untuk visualisasi grafik pada modul `BI` (kunjungan harian, pendapatan, 10 besar diagnosis).

### 3.3 Security, Logging & Observability
* **Structured Logging:** **Pino** (`nestjs-pino`) dengan fitur *redaction* otomatis agar data sensitif (kata sandi, token, kunci API BPJS/SATUSEHAT, NIK) tidak tercetak mentah ke file log server.
* **API Documentation:** **OpenAPI / Swagger** (`@nestjs/swagger`) yang otomatis menghasilkan dokumentasi *endpoint* untuk verifikasi pengujian.
* **Security Headers & Rate Limiting:** `@fastify/helmet` / `helmet` serta `@nestjs/throttler` untuk melindungi *endpoint* autentikasi dan pencarian publik dari penyalahgunaan.

### 3.4 Quality Assurance & Testing (`tests/`)
* **Unit & Integration Testing:** **Vitest** + **Supertest** untuk menguji aturan bisnis (generator No. RM, perhitungan stok FEFO farmasi, kalkulasi tagihan, dan pemetaan payload FHIR/BPJS) menggunakan data *dummy* (`ADR-008`).
* **End-to-End (E2E) Testing:** **Playwright** untuk menguji skenario lengkap dari pendaftaran pasien baru hingga pelunasan di kasir.
* **Code Quality & Linting:** **ESLint** + **Prettier** + `tsc --noEmit` sebagai gerbang wajib sebelum *commit* atau *merge* ke repositori GitHub.

---

## 4. Local Development & Deployment Infrastructure

Untuk menjaga biaya operasional tetap rendah namun siap untuk produksi:

```text
+-------------------------------------------------------------------+
|                     SINGLE LINUX VPS (PRODUCTION)                 |
|                                                                   |
|  +-----------------------+      +------------------------------+  |
|  |   Reverse Proxy       |      |   Frontend Container         |  |
|  |   (Nginx / Caddy)     |─────►|   Next.js (Port 3000)        |  |
|  |   HTTPS / SSL Auto    |      +------------------------------+  |
|  +-----------------------+                                        |
|              │                  +------------------------------+  |
|              └─────────────────►|   Backend Container          |  |
|                                 |   NestJS API + Outbox Worker |  |
|                                 |   (Port 4000)                |  |
|                                 +------------------------------+  |
|                                                │                  |
|                                 +------------------------------+  |
|                                 |   Database Container         |  |
|                                 |   PostgreSQL 16 (Volume)     |  |
|                                 +------------------------------+  |
+-------------------------------------------------------------------+
```

* **Local Development:** Pengembang menjalankan PostgreSQL melalui `docker-compose.yml`, serta menjalankan `backend` dan `frontend` secara lokal dengan *hot-reload*.
* **Backup Strategy:** *Automated daily backup* (`pg_dump` terkompresi dan terenkripsi) ke penyimpanan objek eksternal terpisah.

---

## 5. AI Coding Guardrails (Rules for AI Assistants)

Karena pengembangan sistem ini dibantu secara intensif oleh AI *coding tools*, aturan teknis berikut wajib dipatuhi saat menghasilkan kode:

1. **Strict TypeScript Mode:** Opsi `"strict": true` wajib aktif di `tsconfig.json`. Dilarang menggunakan tipe `any` kecuali pada pembungkus *parsing* data eksternal yang segera divalidasi dengan **Zod**.
2. **No Cross-Module Direct DB Query:** Modul `REG` tidak boleh melakukan *query* langsung ke tabel milik `PHA` atau `BIL`; gunakan *service method* yang diekspor resmi oleh modul terkait.
3. **Environment Variable Validation:** Seluruh variabel `.env` wajib divalidasi saat aplikasi menyala menggunakan skema Zod agar kesalahan konfigurasi langsung terdeteksi.
4. **Dummy Seed Only:** Skrip `prisma/seed.ts` hanya boleh berisi data sintetik (`is_dummy = true`) dan dilarang keras dijalankan di lingkungan produksi.