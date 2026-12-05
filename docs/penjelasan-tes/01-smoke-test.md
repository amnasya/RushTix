# Tes 1 — Smoke Test
<!-- subtitle: Memastikan semua fungsi dasar berjalan sebelum tes berat dimulai -->
<!-- stats: 7 dari 7 | pemeriksaan lolos ;; 1 | pembeli tiruan ;; ±6 detik | lama tes -->

> **Ringkasnya:** satu "pembeli tiruan" mencoba semua fitur utama RushTix satu per satu, dari melihat sisa kursi sampai
> membeli tiket. Tujuannya memastikan aplikasi dan alat ujinya sudah benar sebelum diberi beban ribuan pembeli.
> **Hasil: semua 7 pemeriksaan lolos.**

## Tes ini untuk apa?

Bayangkan *sound check* sebelum konser. Sebelum ribuan penonton masuk, kru mengecek dulu apakah mikrofon, lampu, dan
speaker menyala. Kalau mikrofon saja mati, tidak ada gunanya memulai konser.

Smoke test sama. Sebelum RushTix diuji dengan ribuan pembeli, kita pastikan dulu bahwa:
- aplikasinya hidup,
- semua aturan penjualan tiket bekerja dengan benar,
- alat ukurnya (k6) membaca jawaban server dengan benar.

Kalau smoke test gagal, tes-tes berat lainnya **tidak boleh dijalankan**, karena hasilnya pasti tidak bisa dipercaya.

## Apa yang dilakukan tes ini?

Satu pembeli tiruan melakukan enam langkah berurutan:

| # | Yang dilakukan pembeli tiruan | Jawaban yang diharapkan dari server | Artinya |
|---|---|---|---|
| 1 | Bertanya "server hidup?" | "OK" | Aplikasi dan database menyala |
| 2 | Membuka info konser dan sisa kursi | Info konser + 3 kategori tiket | Halaman cek kursi bekerja |
| 3 | Mencoba membeli **sebelum** jam buka penjualan | **Ditolak:** "Penjualan belum dibuka" | Tidak ada yang bisa curi start |
| 4 | Menunggu sampai jam buka, lalu membeli | **Berhasil:** nomor pesanan keluar | Pembelian normal bekerja |
| 5 | Membeli lagi dengan akun yang sama | **Ditolak:** "Anda sudah membeli tiket" | Satu akun hanya boleh satu tiket |
| 6 | Membeli dengan email yang tidak terdaftar | **Ditolak:** "Pengguna tidak ditemukan" | Akun palsu tidak bisa membeli |

Perhatikan bahwa **penolakan di langkah 3, 5, dan 6 justru jawaban yang benar**. Sistem tiket yang baik memang harus menolak
pembelian sebelum jam buka, pembelian ganda, dan akun palsu.

## Isi tes (pengaturannya)

| Pengaturan | Nilai |
|---|---|
| Jumlah pembeli tiruan | 1 |
| Berapa kali dijalankan | 1 kali (6 langkah) |
| Data sebelum tes | Dikosongkan ulang: 1 konser, 3 kategori tiket, 1.000 kursi per kategori, 10 akun pembeli |
| Jam buka penjualan | 5 detik setelah tes dimulai (agar langkah 3 bisa diuji) |
| Syarat lulus | **100%** pemeriksaan harus benar |

## Hasilnya

| Pemeriksaan | Hasil |
|---|---|
| Server hidup | ✓ lolos |
| Halaman cek kursi bisa dibuka | ✓ lolos |
| Konser punya 3 kategori tiket | ✓ lolos |
| Beli sebelum jam buka ditolak | ✓ lolos |
| Beli setelah jam buka berhasil | ✓ lolos |
| Beli kedua kalinya ditolak | ✓ lolos |
| Email tidak terdaftar ditolak | ✓ lolos |

**7 dari 7 pemeriksaan lolos (100%)**, tanpa error. Seluruh tes selesai dalam sekitar 6 detik.

## Apa arti hasil ini?

- **Semua aturan penjualan bekerja:** tidak bisa curi start, tidak bisa beli dua kali, dan akun palsu ditolak.
- **Alat ukurnya sudah "dikalibrasi".** k6 bisa membedakan "ditolak karena aturan" (benar) dari "error karena server rusak"
  (salah). Ini penting, karena di tes berikutnya ribuan penolakan "kuota habis" tidak boleh dihitung sebagai kerusakan.
- RushTix **siap** diuji dengan beban berat.

Smoke test **tidak** mengukur kecepatan atau ketahanan. Dengan satu pembeli, hampir semua sistem terlihat baik.
Masalah sebenarnya baru muncul saat ramai, dan itu tugas tes 2–6.

## Hubungannya dengan kasus konser

Situs tiket sungguhan juga punya aturan yang sama: jam buka penjualan, batas tiket per akun, dan verifikasi akun.
Pada kasus Taylor Swift, Ticketmaster bahkan memakai sistem "Verified Fan" untuk menyaring pembeli. Smoke test memastikan
aturan-aturan itu benar **sebelum** diuji ribuan orang.

## Istilah

| Istilah | Arti sederhana |
|---|---|
| Pembeli tiruan (*virtual user*) | Program yang berpura-pura menjadi pembeli dan mengirim permintaan ke server |
| Server | Komputer yang menjalankan aplikasi RushTix dan menjawab permintaan |
| k6 | Alat yang menjalankan pembeli tiruan dan mencatat hasilnya |

**Bukti data:** folder `results/20261203-213614_smoke_safe`
