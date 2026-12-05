# Tes 2 — Load Test (Beban Normal)
<!-- subtitle: Mengukur seperti apa "kondisi normal" sebagai patokan untuk tes lain -->
<!-- stats: 0,0023 detik | waktu tunggu cek kursi (95% pengunjung) ;; 0,0087 detik | waktu tunggu beli (95% pembeli) ;; 0 | error selama 5 menit -->

> **Ringkasnya:** RushTix diberi kunjungan "hari biasa" yang tenang selama 5 menit: setiap detik 20 orang mengecek sisa
> kursi dan 5 orang membeli tiket. Hasilnya sangat cepat dan tanpa error. Angka-angka ini menjadi **patokan "normal"**
> untuk menilai tes lonjakan.

## Tes ini untuk apa?

Sebelum mengukur antrean kasir di hari diskon besar, kita perlu tahu dulu **berapa lama antrean di hari biasa**.
Tanpa patokan itu, kita tidak bisa bilang "saat diskon antrean jadi 50 kali lebih lama", atau "kasir sudah kembali normal".

Load test memberi patokan tersebut (disebut **baseline**). Di tes lonjakan (tes 4 dan 5), sistem dianggap **sudah pulih**
kalau waktu tunggunya kembali mendekati angka baseline ini.

## Apa yang dilakukan tes ini?

Selama 5 menit, pembeli tiruan datang dengan laju tetap:

| Kegiatan | Laju | Total selama 5 menit |
|---|---|---|
| Mengecek sisa kursi | 20 orang per detik | ±6.000 kali |
| Membeli tiket (setiap pembeli akun berbeda) | 5 orang per detik | 1.500 pembelian |

**Satu menit pertama tidak dihitung**, seperti mesin mobil yang baru dinyalakan dan perlu dipanaskan dulu.
Pada menit-menit awal, komputer masih "menyiapkan diri" sehingga sedikit lebih lambat dari biasanya.

## Isi tes (pengaturannya)

| Pengaturan | Nilai |
|---|---|
| Lama tes | 5 menit (1 menit pemanasan dibuang dari perhitungan) |
| Jumlah kursi | Sangat banyak, agar tidak pernah habis selama tes |
| Penjualan | Sudah dibuka sejak awal |
| Cara datangnya pembeli | Laju tetap: pembeli baru datang tiap detik walaupun server sedang sibuk (seperti dunia nyata) |

## Hasilnya

Waktu tunggu diukur dalam **milidetik (ms)**. 1.000 ms = 1 detik.

| | Separuh pengunjung menunggu ≤ | **95 dari 100 pengunjung menunggu ≤** | 99 dari 100 menunggu ≤ | Error |
|---|---|---|---|---|
| Cek sisa kursi | 1,6 ms | **2,3 ms** | 2,7 ms | 0% |
| Membeli tiket | 6,8 ms | **8,7 ms** | 16,2 ms | 0% |

- **1.500 dari 1.500 pembelian berhasil.**
- Komputer penguji (k6) hanya memakai 7% tenaganya, jadi pengukuran ini tidak terganggu oleh alat ujinya sendiri.

## Apa arti hasil ini?

- **Sangat cepat.** 2,3 ms sama dengan 0,0023 detik. Sebagai perbandingan, satu kedipan mata butuh sekitar 100–400 ms,
  jadi cek kursi selesai **puluhan kali lebih cepat dari kedipan mata**.
- **Membeli sedikit lebih lama** (8,7 ms) karena server harus menyimpan pesanan dan mengurangi stok kursi di database.
  Ini wajar.
- **Tanpa error.** Di hari biasa, RushTix berjalan sempurna.

Mengapa yang dipakai "95 dari 100", bukan rata-rata? Rata-rata bisa menyembunyikan orang yang menunggu lama.
Kalau 95 orang menunggu 0,1 detik dan 5 orang menunggu 10 detik, rata-ratanya tetap terlihat "cepat",
padahal 5 orang itu kesal. Angka "95 dari 100" (disebut **p95**) lebih jujur.

## Hubungannya dengan kasus konser

Situs Ticketmaster, Oasis, dan BookMyShow berjalan normal di hari biasa. Masalahnya hanya muncul saat penjualan besar dibuka.
Hasil tes ini sama: **di beban normal semuanya terlihat baik**. Karena itu sistem tiket harus diuji dengan beban lonjakan,
bukan hanya beban normal.

## Istilah

| Istilah | Arti sederhana |
|---|---|
| Baseline | Angka patokan kondisi normal |
| ms (milidetik) | Seperseribu detik. 1.000 ms = 1 detik |
| p95 | Waktu tunggu yang tidak dilampaui oleh 95 dari 100 pengunjung |
| Error | Permintaan yang gagal karena server rusak/macet (bukan penolakan yang memang sesuai aturan) |

**Bukti data:** folder `results/20261203-213632_load_safe`
