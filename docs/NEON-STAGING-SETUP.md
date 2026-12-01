# Neon staging setup

Neon staging disiapkan dengan persetujuan pemilik. Tidak ada akun pengguna, aduan, secret enkripsi lokal, atau antrean email lokal yang disalin.

## Metode penyiapan

`scripts/setup-neon-staging.mjs` memverifikasi 44 checksum migrasi sumber lokal, mengekspor skema dengan `pg_dump --schema-only --no-owner`, lalu memasangnya dalam satu transaksi pada Neon yang masih kosong. Ekspor tidak menjalankan ulang migrasi historis yang memuat probe/akun sementara atau cleanup role lama. Manifest dan SQL berada pada `artifacts/neon-staging/` yang diabaikan Git.

Checksum baseline dicatat pada `schema_migrations`. Ini adalah pemasangan snapshot skema pada baseline tersebut, bukan klaim bahwa setiap file migrasi historis diputar ulang pada Neon. `deployment_bootstrap_receipts` mencatat metode dan hash snapshot. Migrasi berikutnya tetap harus berbentuk migrasi baru; jangan mengubah file lama.

Lima group NOLOGIN dibuat melalui SQL: `triase_app`, `triase_migrator`, `triase_auditor`, `triase_maintenance`, dan `triase_fixture`. Hanya satu akun login runtime dibuat, `triase_app_login`, dengan password CSPRNG dan keanggotaan `triase_app`. Tidak dibuat login auditor/migrator/retensi atau akun Admin aplikasi secara otomatis. Role yang dibuat melalui SQL tidak memperoleh keanggotaan `neon_superuser` seperti role dari Console/API Neon.

Koneksi admin Neon tetap hanya di `.env.neon.local`. File itu juga berisi koneksi runtime direct/pooled dan kredensial bootstrap, sehingga **jangan diimpor utuh ke Vercel**. Seluruh `.env*` selain `.env.example` diabaikan Git.

Registri KEK hanya berisi metadata versi 1 dan referensi environment staging. `key_material` tetap null; tidak ada secret kunci disimpan di database. Semua tabel akun dan aduan tetap kosong setelah penyiapan dan pemeriksaan.

## File untuk Vercel

`.env.vercel-staging.local` disiapkan khusus environment runtime. File ini:

- Memakai koneksi Neon pooled dari `triase_app_login`, TLS terverifikasi, dan pool maksimum tiga.
- Memakai `AUTH_TRUST_PROXY=vercel`.
- Memuat kunci JWT, TOTP encryption, KEK, salt, pseudonym, dan worker yang dibuat independen dari lokal. Jika file staging sudah tersedia, kuncinya dipertahankan.
- Memuat pengaturan SMTP existing untuk pengujian Resend. Batas domain/penerima Resend tetap berlaku.
- Tidak memuat `DATABASE_ADMIN_URL`, URL migrasi, URL direct, atau password bootstrap terpisah.
- Memerlukan `NEXT_PUBLIC_APP_URL` berisi alamat HTTPS deployment yang sebenarnya.

Pada halaman New Project Vercel, gunakan **Import .env** untuk file runtime staging ini. Jika domain deployment belum diketahui, deployment pertama dapat membuat proyek dan domain dengan `NEXT_PUBLIC_APP_URL` belum diisi. Email belum tersedia pada keadaan itu. Setelah domain muncul, isi URL tersebut pada Environment Variables, kemudian redeploy. Jangan menganggap pendaftaran/email sudah siap sebelum URL dan scheduler worker selesai dikonfigurasi.

Untuk tahap uji awal, project Vercel yang diberi nama `triase-net` tetap memakai database staging. Label environment Vercel “Production” pada deployment main tidak mengubah tujuan pengujian ini menjadi izin migrasi data production. Jangan memasukkan data aduan nyata sebelum evaluasi staging selesai. Pisahkan environment Preview bila dipakai; jangan menghubungkan pull request tidak tepercaya ke secret/database ini.

Worker lokal tidak memproses database Neon. Hosting membutuhkan scheduler terautentikasi menuju `/api/internal/auth-mail`; Vercel Hobby yang hanya mendukung jadwal harian tidak cukup untuk token email 30 menit. Pilih scheduler yang mendukung header Authorization dan interval yang sesuai. File contoh cron bukan jadwal aktif.

Admin lokal tidak ikut tersalin. Admin pertama staging perlu dibuat secara interaktif dengan identitas/password pilihan pemilik, menggunakan konfigurasi target Neon secara eksplisit. Tidak ada password Admin bawaan. Jangan menjalankan perintah Admin dengan target default lokal ketika bermaksud membuat akun di Neon.

## Pemeriksaan

`node scripts/verify-neon-staging.mjs` menghubungkan akun runtime melalui endpoint pooled dengan validasi sertifikat, menolak hak admin dan akses langsung ke tabel rahasia/metadata migrasi, serta menguji fungsi akun menggunakan data sintetis dalam satu transaksi yang di-rollback. Tidak ada email dikirim. Pemeriksaan aktual berhasil: register/verify/login/reset, token sekali pakai, pencabutan versi sesi, dan rate limit terpusat. Koneksi direct dan pooled juga berhasil diuji.

`node scripts/setup-neon-staging.mjs` tanpa flag hanya mempersiapkan snapshot dan memeriksa checksum lokal. Flag `--apply-empty-staging` mengubah Neon; jangan dijalankan lagi terhadap database yang sudah terisi. Script menolak target yang sudah memiliki tabel/role aplikasi. Kredensial baru disimpan lokal sebelum commit untuk menghindari kehilangan password; kegagalan transaksi tidak menghapus konfigurasi lokal tersebut, sehingga status harus diperiksa sebelum percobaan ulang.

Referensi: [Neon roles](https://neon.com/docs/manage/roles), [Vercel environment variables](https://vercel.com/docs/environment-variables), [Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing).
