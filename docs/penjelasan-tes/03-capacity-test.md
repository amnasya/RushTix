# Tes 3 — Capacity Test (Mencari Batas Kemampuan)
<!-- subtitle: Menaikkan beban sedikit demi sedikit sampai sistem mulai lambat -->
<!-- stats: ±300 | pembelian per detik (batas aman) ;; ±1.500 | total permintaan per detik ;; 7 ms → ±1 detik | waktu tunggu beli setelah melewati batas -->

> **Ringkasnya:** beban RushTix dinaikkan bertahap seperti anak tangga, dari 50 sampai 500 pembelian per detik, untuk
> mencari batas aman. Hasilnya: RushTix tetap cepat sampai **±300 pembelian per detik**. Lewat sedikit dari itu, waktu
> tunggu langsung melompat dari beberapa milidetik menjadi **±1 detik**. Penyebabnya adalah "otak" aplikasi (CPU) yang sudah
> bekerja 100%.

## Tes ini untuk apa?

Bayangkan lift yang diisi penumpang satu per satu sampai alarm "kelebihan beban" berbunyi. Dari situ kita tahu
**berapa orang yang aman diangkut**.

Capacity test melakukan hal yang sama pada RushTix. Kita ingin tahu **berapa pembelian per detik yang masih bisa
dilayani dengan cepat**. Angka ini disebut **C (kapasitas)**, dan menjadi dasar untuk tes berikutnya.
Lonjakan di tes 5, misalnya, dibuat **3× C** agar setara dengan kasus konser, di mana permintaan jauh melebihi kemampuan sistem.

## Apa yang dilakukan tes ini?

Beban dinaikkan seperti anak tangga. Setiap anak tangga dinaikkan dalam 10 detik, lalu **ditahan 1 menit** dan diukur:

| Anak tangga | Pembelian per detik | Cek kursi per detik (4× lipat) |
|---|---|---|
| 1 | 50 | 200 |
| 2 | 100 | 400 |
| 3 | 150 | 600 |
| … | naik 50 setiap anak tangga | … |
| 10 | 500 | 2.000 |

- Setiap pembelian memakai **akun berbeda**, supaya server benar-benar memproses pesanan, bukan hanya menjawab "sudah pernah beli".
- Tes berhenti otomatis kalau error melebihi 10%.
- Tes diulang **3 kali** agar hasilnya bisa dipercaya.

## Isi tes (pengaturannya)

| Pengaturan | Nilai |
|---|---|
| Laju awal / kenaikan / laju akhir | 50 / +50 / 500 pembelian per detik |
| Perbandingan cek kursi : beli | 4 : 1 (lebih banyak orang melihat-lihat daripada membeli) |
| Lama tiap anak tangga | 10 detik naik + 60 detik ditahan |
| Total permintaan direncanakan | ±950.000 per tes |
| Batas "aman" (standar layanan) | 95% cek kursi < 0,5 detik, 95% pembelian < 1 detik, error < 1% |
| Kemampuan aplikasi | Dibatasi 1 inti prosesor (CPU) |

## Hasilnya

Grafik di bawah menunjukkan waktu tunggu 95% pembeli di setiap anak tangga, untuk ketiga ulangan tes:

<!-- chart:capacity-p95 -->

| Pembelian per detik | Ulangan 1 | Ulangan 2 | Ulangan 3 |
|---|---|---|---|
| 200 | 4,4 ms | 4,4 ms | 4,2 ms |
| 250 | 6,5 ms | 7,1 ms | 21,5 ms |
| 300 | **863 ms** | 41 ms | 32 ms |
| 350 | 1.138 ms | **1.472 ms** | **978 ms** |
| 500 | 1.687 ms | 1.459 ms | 1.318 ms |
| **Batas aman (C)** | **250** | **300** | **300** |

**Kesimpulan angka: C = 300 pembelian per detik** (nilai tengah dari 250, 300, 300), atau ±1.500 permintaan per detik
termasuk cek kursi.

## Apa arti hasil ini?

**1. Sistem tidak melambat perlahan, tapi "jatuh dari tebing".**
Sampai 250 pembelian per detik, waktu tunggu tetap beberapa milidetik. Begitu naik ke 300–350, waktu tunggu melompat
**ratusan kali lipat** menjadi ±1 detik. Tidak ada tanda-tanda bahaya sebelumnya. Ini berbahaya di dunia nyata: sistem
terlihat sehat sampai tiba-tiba tidak.

**2. Penyebabnya: "otak" aplikasi sudah bekerja 100%.**

| Pembelian per detik | Kesibukan CPU aplikasi | Antrean menunggu database |
|---|---|---|
| 200–250 | 69% | 0 |
| 300 | 93–94% | 127–289 (sesaat) |
| ±320 ke atas | **100% (penuh)** | **±1.300 permintaan** |

Analogi: satu kasir yang sudah bekerja secepat mungkin. Menambah pelanggan tidak membuatnya lebih cepat,
hanya **memperpanjang antrean**. Aplikasi RushTix (Node.js) hanya memakai satu inti prosesor. Begitu inti itu penuh,
permintaan baru harus mengantre.

**3. Tidak ada error.** Di atas batas, server tidak menolak atau rusak. Pesanan tetap diproses, tetapi pembeli harus
menunggu lebih lama. Sebagian cek kursi juga **tidak sempat dikirim** karena semua pembeli tiruan sedang menunggu jawaban.

**4. Ulangan 1 sedikit berbeda** (patah di 300, bukan 350). Ini wajar dalam pengukuran. Karena itu tes diulang 3 kali
dan yang dipakai adalah nilai tengahnya.

## Hubungannya dengan kasus konser

Pada kasus Taylor Swift, trafik Ticketmaster mencapai **4× rekor yang pernah mereka hadapi**. Dengan capacity test,
batas kemampuan sistem diketahui **sebelum** hari penjualan. Penyelenggara bisa menyiapkan server tambahan atau antrean
virtual, alih-alih baru mengetahuinya saat situs sudah tumbang.

## Catatan

- Angka waktu tunggu di atas batas ikut dipengaruhi jumlah pembeli tiruan maksimal (2.000). Dengan lebih banyak pembeli
  tiruan, antreannya akan lebih panjang.
- Aplikasi sengaja dibatasi 1 inti prosesor agar batasnya tercapai sebelum laptop penguji kehabisan tenaga.

## Istilah

| Istilah | Arti sederhana |
|---|---|
| C (kapasitas) | Jumlah pembelian per detik tertinggi yang masih memenuhi standar layanan |
| CPU | "Otak" komputer yang menjalankan perintah aplikasi |
| Standar layanan (SLO) | Target yang kita tetapkan sendiri: 95% cek kursi < 0,5 detik, 95% pembelian < 1 detik, error < 1% |
| Anak tangga | Satu tingkat beban yang ditahan 1 menit untuk diukur |

**Bukti data:** `results/20261203-214150_capacity_safe`, `results/20261203-215408_capacity_safe`, `results/20261203-220612_capacity_safe`
