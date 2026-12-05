# Tes 8 — Soak Test (Tahan Banting Selama 1 Jam)
<!-- subtitle: Menguji apakah sistem pelan-pelan memburuk bila dipakai terus-menerus dalam waktu lama -->
<!-- stats: 60 menit | beban terus-menerus (±3,1 juta permintaan) ;; 0 | tanda kebocoran memori ;; 17.476 | pembelian "gagal" yang ternyata tetap tercatat -->

> **Ringkasnya:** RushTix diberi beban sedang (sekitar 2/3 kemampuannya) **tanpa henti selama 1 jam**. Yang dicari
> adalah tanda sistem "kelelahan", misalnya memori yang terus bertambah atau waktu tunggu yang pelan-pelan naik.
> Hasilnya, **tidak ada tanda kelelahan**: memori datar, waktu tunggu tidak memburuk, dan data tetap benar. Namun angka
> kecepatannya **tidak bisa dipakai**, karena selama tes komputer uji juga sibuk menjalankan project lain.

## Tes ini untuk apa?

Tes 2–5 berlangsung paling lama 15 menit. Ada masalah yang baru muncul setelah sistem bekerja **lama**, misalnya:
- **Kebocoran memori** (*memory leak*): aplikasi terus "menimbun" memori tanpa melepasnya, sampai suatu saat kehabisan
  dan mati.
- **Perlambatan bertahap**: data makin banyak, sehingga setiap pembelian makin lama diproses.
- **Sumber daya bocor**: misalnya jalur ke database yang dipakai tapi tidak pernah dikembalikan.

Analoginya seperti uji mesin mobil. Mesin yang baik bukan hanya kuat saat digas sebentar, tetapi juga tetap normal
setelah dipakai menyetir 1 jam tanpa berhenti: suhunya tidak terus naik dan tenaganya tidak turun.

Penjualan tiket konser besar bisa berlangsung berjam-jam, dengan antrean pembeli yang terus mengalir. Sistemnya harus
tahan dipakai lama, bukan hanya kuat sesaat.

## Apa yang dilakukan tes ini?

1. Database dibuat baru agar kondisi awalnya bersih.
2. Selama **60 menit penuh**, RushTix menerima beban tetap:
   - **780 orang per detik** mengecek sisa kursi,
   - **195 orang per detik** membeli tiket (setiap pembeli memakai akun berbeda).
3. Setiap 5 detik dicatat memori, pemakaian "otak" (CPU), dan waktu tunggu.
4. Setelah selesai, isi database diperiksa: apakah jumlah tiket terjual cocok dengan catatan stok.

## Isi tes (pengaturannya)

| Pengaturan | Nilai |
|---|---|
| Lama tes | 60 menit |
| Besar beban | 0,65 × kemampuan sistem (hasil tes 3) = 975 permintaan per detik |
| Pembagian beban | 80% cek kursi, 20% beli |
| Total permintaan direncanakan | ±3,5 juta |
| Batas layanan | 95% pengecek kursi ≤ 0,5 detik, 95% pembeli ≤ 1 detik, error < 1% |

Bebannya sengaja **di bawah** batas kemampuan. Tujuannya bukan memaksa sistem, tetapi melihat apakah sistem yang
seharusnya nyaman bisa tetap nyaman selama 1 jam.

## Hasilnya

**1. Memori: datar selama 1 jam.**

<!-- chart:soak-memory -->

**2. Waktu tunggu pembeli: tidak memburuk seiring waktu.**

<!-- chart:soak-p95 -->

| Bagian tes | 95% pembeli menunggu ≤ | Permintaan timeout | Memori |
|---|---|---|---|
| Menit 0–10 | 10 detik (batas) | 13.485 | 131–139 MiB |
| Menit 10–20 | 1,95 detik | 85 | 136–138 MiB |
| Menit 20–30 | 1,67 detik | 0 | 132–134 MiB |
| Menit 30–40 | 1,57 detik | 0 | 129–130 MiB |
| Menit 40–50 | 1,74 detik | 0 | 135–141 MiB |
| Menit 50–60 | 6,64 detik | 3.906 | 136–140 MiB |

**3. Data tetap benar.** Setelah 1 jam, tercatat **675.680 pesanan**, dan catatan stok juga **675.680**. Tidak ada orang
yang membeli dua kali. Tidak ada satu pun error server, dan aplikasi tidak pernah mati.

**4. Secara keseluruhan, batas layanan tidak terpenuhi.** 95% pembeli menunggu ≤ 4,8 detik (batasnya 1 detik), dan
2,6% permintaan beli timeout. Penyebabnya dijelaskan di bawah.

## Mengapa tetap lambat padahal bebannya hanya 2/3?

Selama tes, di komputer yang sama ikut berjalan **project lain**: sebuah cluster Kubernetes. Program itu memakai
**45–65% tenaga CPU** sepanjang tes. Keduanya berebut tenaga komputer yang sama.

<!-- chart:soak-cpu -->

- Dengan beban yang **sama**, RushTix butuh ±97% tenaga CPU-nya saat project lain ramai. Pada tes 3 kemarin, beban
  setara hanya butuh ±65%.
- Di menit ke-56, project lain itu tiba-tiba sangat sibuk lalu menjadi tenang. **Di menit ke-58, RushTix melayani
  beban yang sama dengan 95% pembeli menunggu hanya 0,006 detik**, jauh di bawah batas layanan.
- Di menit 0–1, 5–7, 56–57, dan 59, komputer uji juga sempat "tersendat" saat menyimpan data, seperti yang ditemukan di
  tes 7. Saat itulah waktu tunggu melonjak dan timeout bermunculan.

Jadi lambatnya **bukan karena RushTix kelelahan**, melainkan karena tenaga komputernya sedang dipakai bersama.

## Apa arti hasil ini?

**1. RushTix tahan dipakai lama.**
Memori tidak bocor, waktu tunggu tidak merayap naik meskipun data pesanan bertambah dari 0 menjadi 675 ribu, dan tidak
ada yang rusak. Inilah pertanyaan utama soak test, dan jawabannya **meyakinkan**. Kesimpulan ini tetap sah walaupun
komputernya terganggu, karena yang dinilai adalah **tren dari waktu ke waktu**, bukan angka kecepatannya.

**2. Angka kecepatan dari tes ini tidak bisa dipakai.**
Waktu tunggu 1,5–2 detik mencerminkan komputer yang sedang dipakai bersama, bukan kemampuan RushTix. Untuk mendapatkan
angka kecepatan yang sah, tes ini perlu diulang setelah project lain dimatikan.

**3. "Gagal" di layar belum tentu gagal di server.**
Temuan tambahan yang penting: **17.476 pembelian** yang di sisi pembeli dianggap gagal (menunggu lebih dari 10 detik lalu
dihentikan), **ternyata tetap tercatat** di database. Pembeli mengira tidak dapat tiket, padahal tiketnya sudah terbeli.
Bisa saja pembeli itu mencoba lagi dan ditolak "sudah membeli", atau malah tidak tahu bahwa ia punya tiket.

## Hubungannya dengan kasus konser

| Kasus nyata | Yang dialami penggemar | Yang terlihat di tes ini |
|---|---|---|
| Penjualan besar dengan antrean panjang (Taylor Swift, Oasis) | Antrean berjalan lama, sistem harus tetap stabil sepanjang penjualan | RushTix stabil selama 1 jam: memori datar, tidak memburuk |
| Situs lambat saat pembayaran (pola umum saat situs kewalahan) | Layar error atau terputus, pembeli tidak yakin pesanannya masuk | 17.476 pembelian "timeout" ternyata tetap tercatat. Sistem tiket perlu halaman **cek status pesanan** |

## Catatan

- Tes ini dijalankan sekali, pada malam hari, 4 Desember 2026.
- Pemakaian CPU semua program di komputer uji dicatat setiap 5 detik. Dari catatan itulah gangguan project lain diketahui.

## Istilah

| Istilah | Arti sederhana |
|---|---|
| Soak test / endurance test | Tes ketahanan: beban sedang yang diberikan terus-menerus dalam waktu lama |
| Memory leak (kebocoran memori) | Aplikasi terus menimbun memori tanpa melepasnya, sampai kehabisan dan mati |
| MiB | Satuan ukuran memori (±1 juta byte). Batas memori RushTix 512 MiB |
| CPU | "Otak" komputer yang mengerjakan perintah. RushTix dibatasi 1 CPU |
| Timeout | Permintaan dihentikan karena menunggu terlalu lama (di sini lebih dari 10 detik) |

**Bukti data:** `results/20261204-192931_soak_safe`
