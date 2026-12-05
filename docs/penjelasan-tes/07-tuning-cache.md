# Tes 7 — Tuning dengan Cache (Mencoba Perbaikan Kecepatan)
<!-- subtitle: Mengukur dampak satu perbaikan performa, dan pelajaran tentang lingkungan uji yang terganggu -->
<!-- stats: ±1 detik → 0,002–0,005 detik | waktu tunggu cek kursi sebelum buka ;; belum pasti | dampak ke pembelian ;; 5–10× | perlambatan disk komputer uji -->

> **Ringkasnya:** dicoba satu perbaikan, yaitu **cache**: info sisa kursi disimpan sementara dan diperbarui setiap 1 detik.
> Hasilnya, mengecek kursi menjadi **jauh lebih cepat**. Namun dampaknya terhadap **pembelian belum bisa dipastikan**,
> karena komputer uji ternyata terganggu oleh program lain. Hasil yang tidak meyakinkan ini dilaporkan apa adanya, lengkap
> dengan penyelidikannya.

## Tes ini untuk apa?

Tes 3 menemukan bahwa RushTix melambat karena "otak" aplikasi (CPU) bekerja 100%. Pertanyaan berikutnya:
**bisakah satu perbaikan sederhana menaikkan kemampuan sistem?** Ini disebut *tuning*, dan pengujiannya disebut
*scalability test*: ukur sebelum perbaikan, ukur sesudahnya, lalu bandingkan.

## Perbaikan yang dicoba: cache

Analogi: setiap pengunjung toko bertanya ke petugas gudang "sisa kursi berapa?", dan petugas harus berjalan ke gudang untuk
menghitung. Dengan cache, dipasang **papan pengumuman** yang diperbarui setiap 1 detik. Pengunjung cukup membaca papan,
tanpa merepotkan petugas gudang.

Mengapa cache yang dipilih?
- **80% permintaan adalah cek kursi.** Kalau cek kursi dibuat ringan, CPU lebih longgar untuk melayani pembelian.
- Menambah "jalur ke gudang" (koneksi database) **tidak akan membantu**, karena yang penuh adalah "otak" aplikasinya.
- **Kebenaran penjualan tidak terganggu.** Papan pengumuman paling telat 1 detik, tetapi pembelian tetap dicek langsung ke
  "gudang" (database), jadi tidak mungkin menjual kursi yang sudah habis.

## Apa yang dilakukan tes ini?

1. Tes 3 (capacity) dan tes 5 (spike) diulang dengan cache 1 detik.
2. Hasilnya dibandingkan dengan versi tanpa cache.
3. Hasil pertama ternyata aneh, sehingga dilakukan **penyelidikan** (lihat di bawah).
4. Perbandingan diulang secara berpasangan. Setiap tes dimulai dari database yang benar-benar baru, agar kondisi awalnya sama.

## Hasilnya

**Cek kursi sebelum penjualan dibuka.** 95% pengecek menunggu ≤:

<!-- chart:tuning-preopen -->

| Kondisi | Waktu tunggu |
|---|---|
| Tanpa cache, 3 tes pagi | 0,93 / 0,97 / 1,08 detik |
| Tanpa cache, 1 tes malam | 0,010 detik |
| **Dengan cache** (2 tes) | **0,0047 dan 0,0016 detik** |

**Pembelian:** hasilnya **acak** dan tidak mengikuti ada atau tidaknya cache. Contohnya, tes capacity **tanpa** cache di malam
hari macet sejak anak tangga pertama (50 pembelian per detik), padahal tes yang sama di pagi hari lancar sampai 300.

## Penyelidikan: mengapa hasilnya aneh?

Percobaan pertama dengan cache terlihat sangat buruk: pembeli menunggu ±10 detik bahkan saat beban ringan. Hasil ini
**tidak langsung disimpulkan** sebagai "cache memperburuk sistem", tetapi diselidiki dulu:

| Langkah | Yang dilakukan | Hasil |
|---|---|---|
| 1 | Beban ringan yang sama: dengan cache, lalu tanpa cache, lalu dengan cache lagi | Buruk, baik, baik. **Cache bukan penyebabnya** |
| 2 | Database dibuat ulang dari nol | Sempat membaik, tetapi masalah muncul lagi di tes berikutnya |
| 3 | Kecepatan simpan data diukur **saat RushTix tidak dipakai sama sekali** | Turun **5–10 kali lipat selama ±25 detik**, tanpa ada beban dari RushTix |
| 4 | Program lain di komputer yang sama diperiksa | Ada project lain (sebuah cluster Kubernetes dan database lain) yang berjalan bersamaan dan memakai disk |

**Kesimpulan penyelidikan:** komputer uji sesekali "tersendat" saat menyimpan data. Pembelian, yang harus menyimpan data,
ikut tersendat. Cek kursi, yang hanya membaca, tidak terpengaruh.

## Apa arti hasil ini?

**1. Cache pasti mempercepat cek kursi.**
Waktu tunggu cek kursi saat ramai turun dari ±1 detik (atau 0,01 detik) menjadi **beberapa milidetik saja**. Hasil ini
konsisten di semua tes dengan cache. Perbaikan ini langsung menyasar masalah "ramai sebelum dibuka" seperti kasus Coldplay.

**2. Dampak cache terhadap pembelian belum bisa disimpulkan.**
Bukan karena cache gagal, tetapi karena **alat ukurnya sedang terganggu**. Analoginya seperti menimbang di atas meja yang
bergoyang: angkanya tidak bisa dipercaya, siapa pun yang ditimbang.

**3. Pelajaran penting tentang kualitas pengujian.**
- Hasil yang aneh **harus diselidiki** sebelum disimpulkan. Seandainya langsung ditulis "cache membuat sistem 1.000× lebih
  lambat", kesimpulannya salah total.
- **Lingkungan uji harus tenang.** Program lain di komputer yang sama bisa mengacaukan pengukuran.
- **Melaporkan "belum bisa disimpulkan" adalah hasil yang jujur dan sah**, lebih baik daripada memaksakan kesimpulan.

## Langkah berikutnya

Ulangi tes ini setelah program lain di komputer dimatikan, setiap tes dimulai dari database baru, dan kecepatan disk diukur
dulu sebelum tes untuk memastikan komputer dalam kondisi tenang.

## Istilah

| Istilah | Arti sederhana |
|---|---|
| Cache | Salinan data sementara yang cepat dibaca, diperbarui berkala (di sini setiap 1 detik) |
| Tuning | Mengubah pengaturan atau desain sistem agar lebih cepat |
| Scalability test | Mengukur kemampuan sistem sebelum dan sesudah perubahan |
| Uji A/B/A | Membandingkan kondisi A, lalu B, lalu A lagi, untuk memastikan perbedaan memang karena perubahan yang diuji |
| Disk | Tempat penyimpanan data permanen di komputer |

**Bukti data:** percobaan pertama (tidak sah) `…231837_capacity_safe_tuned`, `…233601_spike_safe_tuned`;
penyelidikan `…234808_load_safe_diagcache`, `…235041_load_safe_diagnocache`, `…235259_load_safe_diagcache2`,
`…235643_load_safe_diagfresh`; perbandingan ulang `…235902_capacity_safe_before`, `…235951_capacity_safe_tuned2`,
`20261204-001712_spike_safe_before`, `20261204-002750_spike_safe_tuned2` (yang diawali `…` berarti `results/20261203-`)
