# Tes 5 — Spike Test (Detik-detik Penjualan Dibuka)
<!-- subtitle: Tes utama yang meniru pola trafik kasus konser Taylor Swift, Oasis, dan Coldplay -->
<!-- stats: 40–51% | percobaan beli tidak terlayani ;; 2,9–5,0 detik | waktu tunggu beli (95% pembeli) ;; 69 detik | waktu pulih (nilai tengah) -->

> **Ringkasnya:** tes ini meniru momen penjualan tiket konser dibuka. Sebelum buka, banyak orang terus mengecek sisa kursi.
> Begitu dibuka, semua orang menekan "beli" dalam 10 detik dengan jumlah **3 kali** kemampuan sistem. Hasilnya, **sekitar
> setengah percobaan beli tidak terlayani**, pembeli yang terlayani menunggu 3–5 detik, dan sistem butuh rata-rata
> **±1 menit** untuk pulih.

## Tes ini untuk apa?

Bayangkan pintu stadion dibuka dan ribuan orang berlari bersamaan ke loket. Inilah yang terjadi di dunia maya setiap kali
tiket konser populer mulai dijual.

Tes ini adalah **inti project**. Polanya diambil dari tiga kasus nyata:
- **Coldplay (India, 2024):** situs terganggu **beberapa menit sebelum** penjualan dibuka, karena orang ramai mengecek kursi.
- **Taylor Swift (AS, 2022):** permintaan **4× rekor** yang pernah dihadapi sistem.
- **Oasis (Inggris, 2024):** penggemar terjebak antrean dan situs sulit diakses.

## Apa yang dilakukan tes ini?

Tes berlangsung ±10 menit dan dibagi menjadi 4 fase:

<!-- chart:spike-profile -->

| Fase | Waktu | Yang terjadi | Meniru |
|---|---|---|---|
| **1. Normal** | menit 0–2 | 20 orang per detik mengecek kursi | hari biasa |
| **2. Pra-buka** | menit 2–4 | Pengecek kursi melonjak ke 1.500 per detik. 10 orang per detik "curi start" menekan beli dan ditolak | Coldplay/BookMyShow |
| **3. Buka** | menit 4–5 | Pembeli melonjak dari 0 ke **900 per detik dalam 10 detik** (3× batas aman), lalu bertahan 50 detik | Taylor Swift/Oasis |
| **4. Pemulihan** | menit 5–10 | Kembali sepi: 20 pengecek dan 5 pembeli per detik. Diukur kapan sistem normal lagi | - |

## Isi tes (pengaturannya)

| Pengaturan | Nilai |
|---|---|
| Batas aman (C) | 300 pembelian per detik (hasil tes 3) |
| Puncak pembelian | 3 × C = 900 per detik (varian tambahan: 4 × C = 1.200 per detik) |
| Puncak cek kursi | 5 × C = 1.500 per detik (setara total kemampuan sistem) |
| Jam buka penjualan | Tepat di menit ke-4 |
| Jumlah pembeli tiruan maksimal | 2.000 |
| Diulang | 3 kali (+1 kali varian 4×) |

## Hasilnya

**Berapa banyak percobaan beli yang terlayani?**

<!-- chart:spike-served -->

| | Ulangan 1 | Ulangan 2 | Ulangan 3 | Varian 4× |
|---|---|---|---|---|
| Percobaan beli saat buka | 53.263 | 53.263 | 53.263 | ±70.500 |
| **Berhasil membeli** | 59,7% | 48,7% | 49,5% | 25,5% |
| **Tidak terlayani** | **40,3%** | **51,3%** | **50,5%** | **74,5%** |
| 95% pembeli yang terlayani menunggu ≤ | 2,9 detik | 2,9 detik | 5,0 detik | 10 detik (batas) |
| Menyerah karena menunggu > 10 detik | 0 | 0 | 1 | **3.760** |
| Error server | 0 | 0 | 0 | 0 |
| **Waktu pulih** | **9 detik** | **69 detik** | **150 detik** | 85 detik |

**Fase pra-buka** (hanya cek kursi), 95% pengecek menunggu ≤:

| Normal (fase 1) | Ulangan 1 | Ulangan 2 | Ulangan 3 |
|---|---|---|---|
| 0,003 detik | **0,93 detik** | **0,97 detik** | **1,08 detik** |

## Apa arti hasil ini?

**1. Sekitar setengah calon pembeli tidak kebagian giliran.**
Ketika 900 orang per detik menekan "beli" padahal sistem hanya sanggup ±300, sistem tidak bisa melayani semuanya. Separuh
percobaan tidak sempat diproses. Bagi pembeli, rasanya seperti "situs loading terus" atau "tombol tidak merespons".

**2. Sistem mengantre, bukan error.**
Tidak ada satu pun error server. Pembeli yang terlayani tetap berhasil, tetapi menunggu 3–5 detik, sekitar **300–600 kali
lebih lama** dari kondisi normal (8,7 ms).

**3. Pada 4× batas, orang mulai "menyerah".**
3.760 permintaan menunggu lebih dari 10 detik lalu dihentikan (*timeout*). Inilah yang dirasakan pengguna sebagai
**"situs tidak bisa diakses"**. Hanya seperempat percobaan beli yang berhasil.

**4. Sebelum penjualan dibuka pun sistem sudah tertekan.**
Pada 3 ulangan ini, lonjakan orang yang **sekadar mengecek kursi** sudah membuat waktu tunggu naik dari 0,003 detik
menjadi ±1 detik, melewati standar layanan 0,5 detik. Ini mirip kasus Coldplay. Catatan: pada satu tes tambahan di malam hari,
efek ini tidak muncul (0,01 detik), jadi temuan pra-buka **belum bisa dipastikan** (lihat catatan).

**5. Waktu pulih sangat bervariasi: 9 sampai 150 detik.**
Variasinya bergantung pada seberapa panjang antrean yang tersisa ketika lonjakan berakhir. Nilai tengahnya **69 detik**.

## Hubungannya dengan kasus konser

| Kasus nyata | Yang dialami penggemar | Yang terlihat di tes ini |
|---|---|---|
| Taylor Swift / Ticketmaster | Permintaan 4× rekor, penjualan diperlambat dan ditunda | Pada 3–4× batas, 50–75% percobaan beli tidak terlayani |
| Oasis | Situs sulit diakses, terjebak antrean | Antrean 3–5 detik, dan pada 4× batas ribuan permintaan timeout |
| Coldplay / BookMyShow | Gangguan sebelum penjualan dibuka | Cek kursi saja sudah membuat waktu tunggu ±1 detik (3 dari 4 tes) |

## Catatan

- "Tidak terlayani" artinya **tidak kebagian giliran mengirim permintaan**, karena 2.000 pembeli tiruan semuanya sedang
  menunggu jawaban. Ini bukan penolakan oleh server. Dengan lebih banyak pembeli tiruan, angka ini bisa berbeda.
- Komputer uji sempat mengalami gangguan disk dari program lain (lihat tes 7). Ini kemungkinan ikut memengaruhi variasi waktu
  pulih dan perbedaan hasil pra-buka pagi dan malam.

## Istilah

| Istilah | Arti sederhana |
|---|---|
| Spike | Lonjakan beban yang terjadi mendadak dalam hitungan detik |
| Timeout | Permintaan dihentikan karena menunggu terlalu lama (di sini lebih dari 10 detik) |
| 3× C | Tiga kali batas aman sistem (3 × 300 = 900 pembelian per detik) |
| Tidak terlayani | Percobaan beli yang tidak sempat diproses (tidak kebagian giliran atau timeout) |

**Bukti data:** `results/20261203-223325_spike_safe`, `results/20261203-224352_spike_safe`, `results/20261203-225416_spike_safe`, `results/20261203-230444_spike_safe_x4`
