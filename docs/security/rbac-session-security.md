# rbac-session-security.md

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

AS-IS. `auth-session.service.ts:47–80` menyimpan hash refresh, merotasi dengan compare-and-swap dan mengakhiri sesi berdasarkan hash. `jwt-auth.guard.ts:46–64` membaca sesi dan role terkini pada request. `core.controller.ts:27–40` menetapkan cookie HttpOnly, SameSite Strict dan Secure sesuai lingkungan/request. `core-api.ts` memakai credentials untuk auth, single-flight refresh, dan Web Locks bila tersedia. `use-core-session.ts` menjaga token di memori, menghapus key lokal lama, menjadwalkan refresh dan menghapus sesi setelah logout sukses. Dashboard key berupa ID pengguna dan bukan generasi otorisasi.

TO-BE. Server menerbitkan versi konteks otorisasi opak dan memeriksa sesi, grant, unit/assignment terbaru. Cache dan permintaan browser diikat ke sid, user, versi dan scope. Logout segera menutup akses lokal, batalkan request dan lakukan revokasi server berdasarkan identitas sesi stabil. Selesaikan race refresh/logout pada batas transaksi. Sinkronkan invalidasi antar tab tanpa menulis token ke browser storage. Saat 401, satu refresh hanya boleh memperbarui konteks sesi yang sama. Ulangi read yang aman maksimum satu kali. Mutasi membutuhkan idempotency yang relevan. Saat 403, hapus dataset terdampak dan sinkronkan grant tanpa retry otomatis. Respons lama dibuang juga bila abort terlambat. Gunakan pesan error yang telah disanitasi.

## SEC-RBAC-30 · Semantik konkurensi Phase 2B.0.6

`apps/api/src/modules/core/auth-session.service.ts:58–75` membaca row melalui refreshHash, lalu menukar hash secara CAS dengan syarat sid, hash lama, expiry, dan user aktif. JWT baru tetap memakai sid yang sama. `:78–80` menghapus row menggunakan hash dari cookie pada saat request logout. `core.controller.ts:71–86` menerbitkan Set-Cookie pada refresh dan menghapus cookie pada logout; perubahan cookie browser mengikuti pemrosesan respons. `jwt-auth.guard.ts:46–64` memeriksa expiry, user dan row sid per request, sehingga access token lama tetap dapat lolos sampai expiry atau sesi hilang jika row masih ada.

Bila logout menghapus row sebelum CAS refresh, refresh gagal. Bila CAS sudah mengganti hash sebelum delete berbasis hash lama, delete dapat mengenai nol row walau controller mengembalikan 204. Web Locks dan single-flight pada `apps/web/src/lib/core-api.ts:51–99` mengurangi interleaving dari client yang memakai lock, tetapi tidak menjadi jaminan atomisitas server. Cookie yang diproses setelah clear juga harus dianggap mampu tiba terlambat. Ini analisis struktural; tidak ada reproduksi auth AS-IS yang dijalankan.

TO-BE: revoke berdasarkan sid yang dibuktikan secara kriptografis dan terikat ke sesi lama, termasuk kemampuan mengenali credential refresh lama untuk revocation-only jika strategi server membutuhkannya. Jangan menerima sid tanpa proof. Lakukan CAS terhadap status aktif dan generasi refresh di boundary yang sama dengan revocation. Semua bearer dan refresh untuk sid revoked ditolak. Gunakan transport serialization atau cookie-generation fencing agar respons lama tidak mengganggu sesi baru; validasi server memastikan cookie stale tidak menghidupkan sesi. UI tetap menghapus data pada intent logout dan membuang fetch lama lewat epoch. Lihat barrier deterministik SESSION-01 / CONC-01 pada [spesifikasi](../testing/phase-2b-security-test-specification.md).

## Kontrak transport AS-IS per fungsi · Phase 2B.0.6

| Fetch site | Fungsi | Metode | Credential | Penanganan error |
|---|---|---|---|---|
| apps/web/src/lib/bi-api.ts:60 | getJson | GET | Bearer | message API dengan fallback |
| apps/web/src/lib/bi-api.ts:121 | downloadBiCsv | GET | Bearer | message API dengan fallback |
| apps/web/src/lib/bil-api.ts:54 | fetchInvoices | GET | Bearer | helper membaca message |
| apps/web/src/lib/bil-api.ts:65 | generateInvoice | POST | Bearer | helper membaca message |
| apps/web/src/lib/bil-api.ts:88 | recordInvoicePayment | POST | Bearer | helper membaca message |
| apps/web/src/lib/bpjs-api.ts:48 | lookupBpjsByKartu | GET | Bearer | pesan lokal |
| apps/web/src/lib/bpjs-api.ts:57 | fetchBpjsSeps | GET | Bearer | pesan lokal |
| apps/web/src/lib/bpjs-api.ts:75 | createBpjsSep | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/bpjs-api.ts:91 | fetchBpjsTasks | GET | Bearer | pesan lokal |
| apps/web/src/lib/bpjs-api.ts:102 | syncBpjsAntreanTask | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/bpjs-api.ts:118 | validateBpjsIcare | POST | Bearer | pesan lokal |
| apps/web/src/lib/bpjs-api.ts:131 | fetchBpjsLogs | GET | Bearer | pesan lokal |
| apps/web/src/lib/cln-api.ts:140 | fetchEncounterByRegistration | GET | Bearer | 404 → null; error lain generik |
| apps/web/src/lib/cln-api.ts:156 | upsertEncounter | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/cln-api.ts:172 | signEncounter | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/cln-api.ts:189 | createEncounterAddendum | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/core-api.ts:57 | requestLogin | POST | Cookie | message API dengan fallback |
| apps/web/src/lib/core-api.ts:87 | refreshCore | POST | Cookie | 401 → null; error lain generik |
| apps/web/src/lib/core-api.ts:98 | logoutCore | POST | Cookie | pesan lokal |
| apps/web/src/lib/core-api.ts:104 | fetchCurrentUser | GET | Bearer | message API dengan fallback |
| apps/web/src/lib/core-api.ts:117 | fetchClinicUnits | GET | Bearer | pesan lokal |
| apps/web/src/lib/core-api.ts:129 | fetchAuditLogs | GET | Bearer | pesan lokal |
| apps/web/src/lib/pat-api.ts:53 | searchPatients | GET | Bearer | pesan lokal |
| apps/web/src/lib/pat-api.ts:63 | createPatient | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/pha-api.ts:63 | fetchMedicines | GET | Bearer | pesan lokal |
| apps/web/src/lib/pha-api.ts:71 | fetchPrescriptions | GET | Bearer | pesan lokal |
| apps/web/src/lib/pha-api.ts:86 | createPrescription | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/pha-api.ts:102 | dispensePrescription | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/reg-api.ts:73 | createRegistration | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/reg-api.ts:98 | fetchQueues | GET | Bearer | pesan lokal |
| apps/web/src/lib/reg-api.ts:112 | updateQueueStatus | PATCH | Bearer | message API dengan fallback |
| apps/web/src/lib/reg-api.ts:139 | fetchAppointments | GET | Bearer | pesan lokal |
| apps/web/src/lib/reg-api.ts:150 | createAppointment | POST | Bearer | message API dengan fallback |
| apps/web/src/lib/ss-api.ts:36 | fetchSatuSehatSyncs | GET | Bearer | helper membaca message |
| apps/web/src/lib/ss-api.ts:48 | resolveSatuSehatIhs | POST | Bearer | helper membaca message |
| apps/web/src/lib/ss-api.ts:64 | syncSatuSehatEncounter | POST | Bearer | helper membaca message |
| apps/web/src/lib/ss-api.ts:80 | syncSatuSehatMedication | POST | Bearer | helper membaca message |

Audit statis terhadap 37 fetch site pada 9 client. Semua request domain memakai bearer tanpa konfigurasi `signal` atau isolasi cache yang eksplisit pada client. Session cookie diberlakukan dengan `credentials: include` oleh fungsi login/refresh/logout. Tidak ada replay otomatis per request domain; penjadwalan percobaan refresh setelah error ada pada hook sesi. Client BI memakai helper bearer bersama dan typed result; no-store login/refresh/logout berasal dari server. Error API yang diteruskan UI dapat memuat message domain. TO-BE menormalkan error dan mengevaluasi 401/403 secara terpusat sebelum mengubah state. Jaminan pembatalan dan isolasi data tetap harus diuji pada UI serta transport saat migrasi.

## WS-07 · Pilihan desain revocation proof

Gunakan opaque refresh credential generasional dengan lookup hash current dan spent marker yang tetap mengikat sid lama sampai expiry untuk tujuan revoke saja. Credential spent tidak sah untuk refresh. Logout menerima current atau spent credential sebagai proof untuk revoke sid asal; jika tidak cocok, 204 idempotent dan tidak mencabut sid lain. CAS refresh dan revoke mengunci record sid yang sama. Setiap grant atau akses setelah revoke ditolak server walau Set-Cookie refresh lama diterima browser.

Serialisasikan semua perubahan cookie yang berasal dari aplikasi melalui lock lintas tab. Pada client tanpa dukungan koordinasi, transport belum memiliki jaminan bahwa Set-Cookie refresh/logout yang lama tidak menimpa cookie login baru. Untuk desain interoperabel, pilih mekanisme sesi baru dengan pemisahan cookie generation dan pemilihan slot server atau tetapkan bahwa auth switching paralel tidak didukung pada client tersebut. Sampai pilihan wire diimplementasikan, kegagalan transport tersebut harus berakhir pada re-auth tanpa memulihkan sid lama. Test SESSION-01 memeriksa bahwa login baru tidak terpengaruh pada konfigurasi yang mendukung serialisasi dan bahwa semua credential lama ditolak pada setiap konfigurasi.
