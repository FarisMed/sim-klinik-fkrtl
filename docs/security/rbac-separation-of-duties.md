# rbac-separation-of-duties.md

| Metadata | Nilai |
|---|---|
| Versi | 1.0 |
| Tanggal | 2026-12-08 |
| Baseline | cf666107db23de2c7ecae52ddf75996917450268 |
| Status | Draf teknis untuk penelaahan independen |
| Scope | Phase 2B.0.5, audit dan desain |
| Dokumen terkait | [Master blueprint](../security/RBAC-MASTER-BLUEPRINT.md) |
| Bukti | Snapshot Git baseline dan referensi lini dalam dokumen terkait |
| Persetujuan | Prinsip WP-05 disetujui menurut catatan pemilik |
| Batas | Pemeriksaan statis. Tidak ada pengujian TO-BE yang dijalankan. |

| Aksi | Pemisahan | Bukti baseline |
|---|---|---|
| Stok berisiko tinggi | Maker membuat pengajuan, approver berbeda menilai versi dan lokasi, eksekusi atomik setelah approval sah. | pha.service.ts:330 |
| Payment / void / refund | Payment biasa memakai invoice dan idempotency. Void butuh grant serta alasan; alur refund terpisah dan pencatatan reversal. | bil.service.ts:322,388 |
| Dispatch/retry | Operator manusia melakukan requeue yang diotorisasi, worker memegang grant target khusus. | int-bpjs.service.ts:460, int-ss.service.ts:353 |
| Hak akses | Pisahkan grantor dan approver untuk eskalasi. Cegah perubahan kewenangan ke diri sendiri atau melalui pendelegasian berantai. | schema.prisma:14,43 |
| Ekspor | Grant tersendiri dan audit tujuan, cakupan dan hasil. | bi.controller.ts:60 |

Revalidasi aktor, approver, assignment dan state di batas transaksi. Approval terikat aksi, versi objek dan scope, dengan invalidasi jika kondisi berubah. Threshold stok dan kewenangan refund masih memerlukan parameter operasional.

## WS-05 · Keputusan keuangan dan stok

| Operasi | Inisiator / izin | Scope dan transisi | Approval | Boundary, audit dan uji |
|---|---|---|---|---|
| Stock adjustment | PHARMACY `pha.stock.adjust` | LOC batch, balance before → after | Risk rule server. High-risk approval berbeda aktor dan bound versi, item, lokasi, quantity. | Lock medicine/batch, CAS saldo, audit STOCK_ADJUST dan approval ID. T-EP-PHA-06-P/N, SOD-01. |
| Invoice issue | CASHIER `bil.invoice.issue` | BILL; DRAFT → ISSUED/PAID bila nilai nol. ISSUED dapat mengembalikan receipt idempoten tanpa transisi ulang. | Grant aktif, eligible state dan harga server. | Lock invoice dan rekonsiliasi item; INVOICE_ISSUE. T-EP-BIL-04-P/N. |
| Payment | CASHIER `bil.payment.record` | BILL; ISSUED/PARTIAL → PARTIAL/PAID. | Grant payment terpisah. Tidak berlaku draft, paid atau void. | Lock invoice, validate amount dan payload terhadap idempotency key, PAYMENT_CREATE. T-EP-BIL-05-P/N, CONC-01. |
| Void | Delegated `bil.invoice.void` | BILL; eligible DRAFT/ISSUED tanpa pembayaran → VOID. | Explicit grant dan reason; approval bila policy configured mensyaratkan. | Lock row, verifikasi tidak ada pembayaran, audit INVOICE_VOID. T-EP-BIL-06-P/N. |
| Refund | Kandidat FINANCE `bil.payment.refund` | BILL; payment captured, refund ledger menunjukkan saldo eligible. | Checker berbeda aktor dengan approval alasan, nilai dan objek, fail closed sampai configured. | Lock invoice dan payment, append reversal idempoten tanpa menimpa pembayaran awal. PAYMENT_REFUND. BIL-01 dan SOD-01 variations. |
| Maker-checker | Checker independen `pha.stock.approve` atau grant refund approval masa depan | Assignment sama terhadap unit/objek; pending → approved/denied → consumed. | Tidak memberi izin eksekusi kepada approver otomatis. Approval single-use, recheck versi dan grant. | Commit approval dan audit terkait; execution memakai CAS versi dan penguncian domain. SOD-01 / CONC-01. |

Semua denial harus mempertahankan saldo, stok, invoice, payment, approval yang belum dipakai dan outbox. BP-01 dan BP-06 tetap terbuka. Threshold dan approver eligibility tidak dianggap disetujui.

### Expiry dan invalidasi approval

Approval memuat request ID, resource ID, versi resource, hash canonical atas nilai yang diminta, requester, approver, unit, decision time, expiresAt, dan policy version. Waktu berlaku ditentukan server dari konfigurasi, tanpa durasi implisit. Jika parameter belum ada, permintaan berisiko tidak dapat diselesaikan. Invalidate bila scope/grant dicabut, status berubah, resource version/hash berubah, policy version berubah, atau expiry tercapai. Approval ulang membutuhkan decision baru. Eksekusi CAS `approved && not consumed && expiresAt > now` dalam transaksi mutasi dan audit. Release atau rollback approval consumption bila transaksi domain gagal. Inisiator dan checker harus berbeda principal, dan checker tidak boleh berasal dari grup delegasi yang memberi kontrol efektif kepada inisiator. Replay request yang sudah dieksekusi mengembalikan receipt yang sama setelah pemeriksaan scope tanpa konsumsi ulang. Ini kontrak TO-BE yang memerlukan schema/migration dan konfigurasi eligibilitas, bukan bukti kontrol baseline.
