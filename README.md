# Loket Ranuwangi
Simulasi migrasi data pengajuan surat antarvendor. Dalam satu putaran, warga menggunakan satu tautan. Admin menetapkan kapan surat boleh masuk, kapan data disalin, dan kapan layanan beralih dari A ke B.

## Coba sekarang
Untuk latihan tanpa akun, unduh lalu buka **Loket-Offline.html** di Chrome, Edge, Firefox, atau Safari modern. Klik **Ruang admin → Buka pengajuan → Loket warga → Ajukan surat**. Gunakan **Ganti** untuk berganti warga fiktif. Latihan berlangsung dalam satu tab pada satu perangkat. Penyimpanan browser harus aktif. Semua peran dapat dimainkan oleh pemegang perangkat. Memindahkan file, menghapus data browser, atau memakai jendela privat dapat mengosongkan latihan.

Untuk demonstrasi lintas HP dan laptop, ikuti bagian publikasi. Uji lokal bertanggal 2 Desember 2026 memakai dua konteks browser warga dan satu admin. Hasil lengkap ada di **bukti/Hasil-Uji.md**. Penerbitan dan pengujian Supabase asli masih menunggu proyek milik kelompok.

## Berkas yang dipakai
| Lokasi | Kegunaan |
|---|---|
| docs/ | Seluruh antarmuka GitHub Pages. HTML, CSS dan JavaScript biasa, tanpa build dan tanpa CDN. |
| docs/config.js | Contoh konfigurasi publik yang diisi pemilik. |
| sql/01-skema.sql | Instalasi satu kali. Membuat skema privat pik, tabel, RLS, fungsi transaksi dan empat fungsi API. |
| sql/02-admin.sql | Menetapkan satu akun admin melalui UID Supabase. |
| tests/kebijakan.sql | Uji hak database dalam transaksi yang dibatalkan. Jalankan di proyek khusus sebelum pengajuan pertama. |
| tests/browser.py, tests/server-lokal.mjs | Uji antarmuka berulang dengan server pengganti lokal dan sesi terisolasi. |
| offline/ | Model dan perakit HTML satu berkas. Jalankan python offline/rakit.py bila antarmuka diubah. |
| bukti/ | Log, cuplikan layar asli, cadangan bisnis dan CSV dari percobaan lokal. |
| panduan/Demo-dan-Tanya-Jawab.md | Urutan klik dan bahan jawab lisan. |
| Laporan-Kelompok-4.docx | Laporan percobaan untuk dosen. |

## Menyiapkan proyek Supabase
1. Masuk ke akun sendiri dan buat **proyek khusus baru pada paket Free**. Gunakan nama yang mudah dibedakan, misalnya pik-ranuwangi-k4. Simpan password database di pengelola sandi milik pemilik.
2. Di **SQL Editor** jalankan seluruh isi **sql/01-skema.sql** satu kali. Jika skema pik sudah ada, periksa tujuan. Skrip akan berhenti agar data instalasi lama tetap utuh. Di pengaturan **Data API**, aktifkan API dan sertakan **public** sebagai skema yang diekspos. Biarkan **pik** di luar daftar tersebut. Empat fungsi public.pik_* menjadi pintu masuk aplikasi.
3. Di **Authentication**, aktifkan penyedia email dan **Allow anonymous sign-ins**. Izinkan pendaftaran pengguna baru agar sesi anonim dapat dibuat. Di **Users → Add user → Create new user**, buat akun email admin dan konfirmasi emailnya (opsi auto-confirm atau konfirmasi email). Tidak ada formulir pendaftaran admin pada website.
4. Salin **User UID** akun tersebut ke **sql/02-admin.sql** pada bagian calon. Jalankan skrip di SQL Editor. Satu baris admin berlaku untuk seluruh putaran. Hak admin ditentukan dari UID, bukan dari alamat email atau tombol di browser.
5. Sebelum demonstrasi, jalankan **tests/kebijakan.sql** di SQL Editor saat putaran masih kosong. Pastikan tidak ada ERROR. Pengujian membatalkan perubahan surat dengan ROLLBACK. Nomor urut yang telah diambil boleh terlewati. Jika ada kesalahan, simpan pesan, hentikan publikasi, dan periksa langkah instalasi. Script ini menguji klaim sesi pada database. Login sungguhan tetap perlu dicoba dari browser.
6. Dari **Connect** dan **Settings → API Keys**, isi **docs/config.js** dengan Project URL HTTPS dan **publishable key** yang diawali sb_publishable_. Pertahankan nama url dan publishableKey. Keduanya memang dibaca browser. Kata sandi admin, password database, access token, refresh token, secret key dan service_role bersifat privat. Jangan menaruhnya di repo, laporan, formulir warga, atau chat.

Contoh konfigurasi berikut belum terhubung ke sebuah layanan.

```js
globalThis.PIK_CONFIG = {
  url: 'https://REF-PROYEK-ANDA.supabase.co',
  publishableKey: 'sb_publishable_GANTI_DENGAN_KUNCI_PUBLIK'
};
```

## Menerbitkan GitHub Pages
1. Gunakan **repositori GitHub baru yang khusus** untuk proyek ini. Pada GitHub Free gunakan repositori publik. Dari paket ZIP, ekstrak dahulu. Letakkan isi folder **PIK-Ranuwangi** di akar repo sehingga letak berkas langsung **docs/index.html**, bukan dua tingkat lebih dalam. Versi publik cukup berisi docs, sql, offline, tests dan README. Laporan dan folder bukti dapat disimpan pribadi.
2. Cara tanpa terminal di GitHub adalah **Add file → Upload files**, lalu commit ke branch **main**. Jika menggunakan Git dari direktori hasil ekstraksi, jalankan perintah berikut dengan alamat repo baru milik kelompok. Pakai antarmuka login GitHub di perangkat sendiri saat diminta.

```bash
git init -b main
git add docs sql offline tests README.md
git commit -m "Tambahkan loket dan simulasi migrasi Kelompok 4"
git remote add origin https://github.com/PEMILIK/REPO-BARU.git
git push -u origin main
```

3. Di **Settings → Pages → Build and deployment**, pilih **Deploy from a branch**, **main**, folder **/docs**, lalu **Save**. Setelah deployment selesai, gunakan alamat dari **Visit site**. Bentuk contoh adalah https://PEMILIK.github.io/REPO-BARU/ . Alamat ini hanya pola. Bila muncul pesan konfigurasi, periksa docs/config.js pada commit yang diterbitkan dan muat ulang.
4. Laptop membuka tautan itu dan memilih **Ruang admin**. Masuk memakai akun yang tadi ditetapkan, lalu tekan **Buka pengajuan**. HP membuka **tautan persis sama** di tab biasa, pilih surat, lalu ajukan. Setelah admin menekan **Proses**, HP menekan **Cek ulang**. Ulangi urutan di panduan demo sampai surat baru masuk B. Gunakan profil lain untuk warga kedua dan cek bahwa nomor warga pertama tidak ada.
5. Jika halaman dapat dibuka tetapi operasi ditolak, periksa **Authentication Logs**, aktivasi login anonim, kecocokan URL/kunci, UID admin, dan pemasangan SQL. Peserta yang memakai satu jaringan kelas bisa terdampak pembatasan pendaftaran anonim per alamat IP. Uji dahulu dengan jumlah perangkat yang akan tampil. Browser yang kehilangan sesi anonim tidak dapat mengambil lagi surat lama hanya dengan mengetik nomornya.

## Bagaimana program bekerja
| Keadaan | Warga membaca | Pengajuan baru | Perubahan status |
|---|---|---|---|
| A atau B terbuka | Surat sendiri pada sistem aktif | Diizinkan | Admin dapat memproses |
| Penerimaan ditutup | Surat sendiri pada sistem aktif | Dijeda | Admin dapat memproses |
| Migrasi | Surat sendiri pada A | Dijeda | Dijeda |
| Baru beralih ke B | Surat sendiri pada B | Dijeda sampai dibuka | Admin dapat memproses |
| Akses diakhiri | Daftar surat warga kosong | Ditutup | Ditutup |

Database menyimpan penanda sistem aktif, fase dan putaran dalam satu baris di pik.kendali. Setiap operasi tulis mengunci baris tersebut dengan SELECT FOR UPDATE. Fungsi pik_manage memeriksa UID admin dan nomor revisi di server. Klik yang datang dari panel lama ditolak. Fungsi alihkan menghitung ulang selisih saat memegang kunci. Ini menyatukan pemeriksaan dan perpindahan sumber dalam satu transaksi. Fungsi pik_submit memakai UID dari sesi dan kunci permintaan untuk mengenali pengiriman ulang.

Saat A dibekukan, server membuat cadangan bisnis dan peta pemilik di pik.cadangan. Admin melihat atau mengunduh bagian bisnis sebagai JSON. CSV juga hanya memuat data bisnis. Peta nomor ke UID tetap dalam database kelurahan. Saat B aktif, kebijakan RLS membaca peta ini dan menyaring baris berdasarkan sesi. Surat A dan baris kandidat B berada di tabel terpisah. B menampung duplikat selama pemeriksaan agar admin dapat melihat masalahnya. Setelah peralihan, jalur pembuatan surat menjamin nomor unik. Cadangan di database yang sama cukup untuk simulasi migrasi antarformat. Pemulihan bencana memerlukan cadangan terpisah serta uji pemulihan.

### Menelusuri satu klik dalam kode
1. Di **docs/app.js**, formulir **kirim** membaca pilihan warga dan membuat kunci percobaan. **docs/api.js** melampirkan token sesi pada panggilan **pik_submit**.
2. Di **sql/01-skema.sql**, cari **public.pik_submit**. Fungsi mengunci baris kendali, membaca fase, menyimpan pemilik dari **auth.uid()**, lalu memasukkan surat ke tabel aktif. **public.pik_view** mengembalikan surat yang lolos kebijakan baca warga.
3. Ketika admin memilih CSV, **PIK.bacaCSV** di **docs/data.js** memeriksa header dan isi. **pik_manage** pada server memeriksa lagi data yang diterima sebelum mengganti kandidat B. Di **pik.selisih**, nomor menghubungkan baris A dan B untuk memeriksa tiap kolom.
4. Tombol **Alihkan layanan ke B** mengirim aksi **alihkan** dan revisi panel. Cari cabang itu dalam **pik_manage** untuk melihat pemeriksaan terakhir, perubahan sumber, dan keadaan loket sesudahnya.

## Kamus CSV
Ekspor berformat UTF-8, delimiter koma, header wajib sesuai urutan tabel, baris CRLF. Pembaca menerima LF, BOM UTF-8, serta tanda kutip CSV. Setiap nilai bisnis satu baris. Waktu ditampilkan dalam WIB di layar dan dibandingkan dalam UTC di file.

| Kolom | Bentuk | Contoh |
|---|---|---|
| nomor | RW- dan delapan digit, pencocokan persis | RW-00000001 |
| jenis | Domisili, Pengantar usaha, Keterangan kegiatan | Domisili |
| status | Diterima atau Diproses | Diproses |
| dibuat_utc | Waktu UTC hingga detik | 2026-12-02T09:00:00Z |

Tombol **Unduh CSV beda status** membalik satu status pada salinan. Pilih file tersebut di **Impor berkas pilihan**, lalu tekan **Impor ke B**. Untuk uji lain, hapus satu baris, salin satu baris, atau ganti satu nomor dengan nomor valid yang baru. File tanpa baris data menandai semua surat A sebagai hilang. Impor yang valid mengganti kandidat B pada putaran yang sama. Kesalahan format menggagalkan seluruh impor. Batas demo adalah 500 surat per putaran, hingga 600 baris per impor dan 200.000 byte per file UI.

## Menutup dan mengulang
- **Tutup pengajuan** menghentikan kiriman baru. Warga tetap bisa mengecek surat.
- **Penutupan dan putaran demo → Akhiri akses warga** menutup pengecekan dan penulisan pada server. Admin tetap bisa menyimpan bukti. Informasi bahwa loket sudah berakhir masih dapat ditampilkan. Salinan yang sudah diunduh atau layar lama dapat tetap tersimpan pada perangkat.
- Sebelum membuat putaran baru, unduh cadangan JSON, CSV asli, dan simpan layar perbandingan serta antrean B. **Mulai putaran baru** membuat ID putaran baru, mengaktifkan A, dan menjadikan antrean kosong. Pada Supabase, arsip lama tetap dalam skema privat. Pada latihan offline, putaran baru mengganti data latihan perangkat tersebut.
- Setelah masa penggunaan sekitar **satu minggu**, akhiri akses warga, simpan bukti dan terapkan **Settings → Pages → Unpublish site** pada repo khusus ini. Nonaktifkan sumber Pages untuk mencegah publikasi ulang saat push berikutnya. Di Supabase **Authentication**, matikan anonymous sign-ins agar sesi baru berhenti dibuat. Jika ingin memutus seluruh akses aplikasi termasuk akses admin lama, **nonaktifkan Data API pada proyek khusus ini** setelah bukti disimpan. Pastikan URL Pages tidak lagi melayani aplikasi dan klien lama tidak dapat membaca data baru. Pemilik tetap dapat mengakses arsip dari SQL Editor. Hindari menghapus akun, repo, atau proyek lain.

## Mengulang pengujian lokal
- Prasyarat Node.js 22+, Python 3.10+, Playwright dan Chromium. Jalankan **python -m pip install playwright**, **python -m playwright install chromium**, kemudian **python tests/browser.py**. Jika memakai Chromium yang sudah terpasang, arahkan variabel PIK_CHROMIUM ke executable. Uji meluncurkan peladen sementara di loopback, memakai port acak, dan menutupnya sendiri. Hasil baru menimpa berkas di bukti/. Salin bukti lama bila diperlukan.
- Percobaan yang disertakan menggunakan **WebKitGTK** pada Linux dengan display GTK dan variabel **PIK_WEBKIT_GTK=1**. Skrip menjalankan halaman serta fungsi unduh yang sama. tests/server-lokal.mjs memakai model JS bersama di memori untuk tiga konteks terpisah. Jalur lokal menguji UI dan kontrak HTTP. Pemeriksaan PostgreSQL/RLS dijalankan terpisah melalui tests/kebijakan.sql, dan login Supabase/HP fisik melalui langkah publikasi.
- Periksa isi file offline dengan membuka langsung **Loket-Offline.html**. Setelah perubahan, jalankan kembali **python offline/rakit.py** dan uji ulang.

## Rujukan
- Modul dosen, *Modul 13. Dampak Sosial & Ketahanan Informasi*, subbab 4, hlm. 9–10. Poin pilihan kelompok adalah butir kedua pada hlm. 9.
- Supabase, [Anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous), [API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).
- GitHub Docs, [Sumber publikasi Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [Unpublish site](https://docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site).
