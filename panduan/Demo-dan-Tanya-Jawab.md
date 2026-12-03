# Demo Kelompok 4 · Pindah vendor tanpa kehilangan jejak surat

**Kalimat pembuka Habib:** “Kalau kita pindah aplikasi besok pagi, apakah warga yang mengajukan surat hari ini masih bisa melihat perkembangannya? Saya akan mencoba memindahkan dua surat, termasuk satu salinan yang sengaja saya ubah.”

**Peralatan.** Untuk versi daring, buka satu URL Pages yang sudah diterbitkan pada laptop dan HP. Siapkan satu browser atau profil lain untuk warga kedua. Untuk latihan sekarang, buka **Loket-Offline.html** di laptop dan mainkan dua peran lewat navigasi. Tombol **Warga 1 · Ganti** berpindah ke warga fiktif kedua. Sebutkan bahwa cara ini hanya menyimulasikan peran pada satu perangkat. Atur unduhan agar kedua CSV mudah ditemukan.

| Waktu | Yang dilakukan | Yang ditunjukkan atau diucapkan |
|---|---|---|
| 0:00–0:45 | Admin membuka pengajuan. Warga pertama memilih Domisili dan mencatat nomor. Warga kedua membuat satu surat dari sesi berbeda. | Tunjukkan daftar warga kedua. Ia hanya melihat suratnya sendiri. Nomor yang muncul saat demo bisa berbeda dari laporan. |
| 0:45–1:20 | Di laptop, admin menekan Muat ulang, memilih surat pertama lalu Proses. Warga pertama menekan Cek ulang. | “Ini surat yang sama. Sekarang statusnya Diproses.” |
| 1:20–2:00 | Tekan Mulai migrasi. Buka Periksa cadangan A dan lihat satu barisnya. Unduh JSON, CSV asli dan CSV beda status. | “Data A dibekukan. Cadangan mencatat keadaan sebelum ekspor. Di CSV hanya ada nomor, jenis, status dan waktu.” |
| 2:00–3:00 | Pilih uji-beda-status.csv lalu Impor ke B. Bacakan nomor dan kedua nilai pada tabel. Warga pertama mengecek ulang saat ini. | “Jumlah dua lawan dua. Satu status berbeda, jadi tombol alih belum dapat dipakai. Warga tetap mendapat jawaban dari A.” |
| 3:00–4:00 | Pilih surat-A.csv, impor kembali, lalu Alihkan layanan ke B. Muat ulang loket warga. | Tunjukkan Sistem B, nomor lama, dan status Diproses. Penerimaan masih tertutup. |
| 4:00–5:00 | Admin membuka pengajuan, warga mengajukan surat baru, admin memuat ulang. | “Sekarang surat baru masuk ke B. A menyimpan keadaan sebelum perpindahan.” |
| Penutup | Tutup pengajuan, cek surat. Kemudian Akhiri akses warga dan cek lagi. | Pada penutupan pertama surat lama masih terlihat. Pada penutupan kedua daftar surat warga menjadi kosong. |

### Jika dosen ingin melihat jenis kegagalan lain
Saat fase masih **migrasi**, buat salinan CSV asli. Hapus satu baris untuk menguji nomor hilang, gandakan satu baris untuk duplikat, atau tambahkan baris dengan nomor baru yang sesuai pola. Impor satu salinan setiap kali. Angka pada kolom A dan B untuk duplikat menunjukkan banyak kemunculan. Impor lagi CSV asli untuk melanjutkan. Jika sudah beralih ke B, simpan bukti, akhiri akses dan mulai putaran baru.

### Pertanyaan dosen yang bisa dijawab dengan layar
**1. Bagaimana pemerintah dapat pindah vendor sambil tetap melayani warga?** Bekukan perubahan sesaat, sediakan jalur baca dari A, salin data dalam format terdokumentasi, lalu cocokkan setiap surat. Alihkan pembacaan sesudah hasilnya cocok. Buka kembali penulisan setelah admin siap menerima pengajuan.

**2. Kenapa jumlah yang sama belum cukup?** Dua sistem bisa sama-sama menghitung dua surat meskipun satu surat di B kembali berstatus Diterima. Tabel pemeriksaan menunjukkan nomor, kolom, nilai A dan nilai B.

**3. Kalau CSV disalin orang lain, apakah ia menjadi pemilik surat?** Hak warga berasal dari sesi anonim. Database kelurahan menyimpan pasangan nomor dan ID sesi. CSV hanya berisi data bisnis. Pada layanan daring, memegang nomor atau file tidak memberi orang lain sesi pemilik.

**4. Mengapa memakai CSV dan JSON?** CSV menjadi berkas pertukaran dengan kolom dan nilai yang disepakati. JSON membantu admin membuka dan memeriksa keadaan sebelum ekspor. Salinan privat server juga mempertahankan peta kepemilikan. Saat memindahkan seluruh sistem identitas ke penyedia lain, peta itu memerlukan proses migrasi tersendiri.

**5. Bagaimana kalau dua orang menekan tombol bersamaan?** Desain SQL mengunci satu baris kendali untuk setiap penulisan. Admin mengirim revisi panel yang ia lihat. Permintaan kedua yang memakai revisi lama ditolak. Untuk kiriman warga, kunci percobaan yang sama mengembalikan nomor yang telah diterbitkan.

**6. Apakah pelayanan berhenti?** Pengajuan baru dan perubahan status dijeda selama migrasi. Pengecekan surat lama tetap tersedia dari A. Sesudah alih, pengecekan memakai B dan admin membuka lagi penerimaan.

**7. Apakah ini membuktikan dua vendor sungguhan bisa langsung saling menggantikan?** Percobaan memakai dua tabel dengan kontrak data yang sama. Pindah vendor nyata memerlukan pemetaan tipe data, mekanisme pemindahan identitas, uji beban, dan rencana pemulihan. Kami menguji kasus ketika kandidat B masih bisa diperbaiki sebelum layanan dialihkan.

**8. Apa bukti yang sudah ada?** Dua konteks warga dan satu admin menjalankan halaman yang sama pada server uji lokal. Ada tangkapan layar, cadangan JSON, dua CSV, dan log. Database Supabase yang sebenarnya, GitHub Pages serta HP fisik masih perlu diuji pada tujuan publikasi milik kelompok.

**9. Apa hubungan percobaan ini dengan modul?** Pada halaman 9–10, modul membahas dampak format tertutup terhadap penguasaan data serta kesulitan migrasi pada layanan daerah. Di loket ini, kelurahan bisa membuka hasil ekspor dan menahan perpindahan saat data keliru. Percobaan tidak mengukur listrik atau emisi.

**10. Apa yang terjadi bila warga ganti HP?** Sesi anonim pada browser lama menyimpan aksesnya. Browser baru memperoleh sesi baru. Untuk layanan sungguhan perlu rancangan pemulihan identitas yang sesuai kebutuhan warga.

### Kembali ke latihan awal
Simpan bukti, buka **Ruang admin → Penutupan dan putaran demo → Akhiri akses warga → Mulai putaran baru → Buka pengajuan**. Jika Wi-Fi ruang kelas bermasalah, buka berkas offline yang sudah diunduh dan nyatakan pergantian mode kepada audiens.
