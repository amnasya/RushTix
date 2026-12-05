<div class="titlepage">
<p class="t-title"><strong>Uji Performa Sistem Penjualan Tiket Konser saat Lonjakan Trafik:<br>Studi Kasus RushTix Menggunakan Grafana k6</strong></p>
<p><span class="fill">[Nama Mahasiswa]</span> (<span class="fill">[NIM]</span>)</p>
<p><span class="fill">[Program Studi]</span>, <span class="fill">[Fakultas]</span>, <span class="fill">[Nama Universitas]</span></p>
<p><span class="fill">[Kode Mata Kuliah]</span>: <span class="fill">[Nama Mata Kuliah]</span> (SMQA)</p>
<p><span class="fill">[Nama Dosen Pengampu]</span></p>
<p><span class="fill">[Tanggal Pengumpulan]</span></p>
</div>

<!-- pagebreak -->

# Abstrak

<div class="abstract">

Situs penjualan tiket konser berulang kali terganggu ketika penjualan dibuka, misalnya pada prapenjualan Taylor Swift
"The Eras Tour" (2022), penjualan tiket reuni Oasis (2024), dan penjualan tiket Coldplay di Mumbai (2024). Penelitian ini
meniru pola lonjakan trafik kasus-kasus tersebut pada RushTix, aplikasi web penjualan tiket fiktif yang dibangun khusus
untuk diuji, dengan Grafana k6 sebagai pembangkit beban bermodel terbuka. Dilakukan 29 run yang mencakup smoke, load,
capacity, stress, spike, uji integritas kuota, uji tuning, dan soak test 60 menit. Kapasitas RushTix terukur 300 pembelian
per detik (±1.500 request per detik termasuk cek kuota) dengan bottleneck CPU proses Node.js. Pada lonjakan tiga kali
kapasitas, persentil ke-95 waktu pembelian naik menjadi 2,9–5,0 detik dan 40–51% percobaan beli tidak terlayani tanpa
satu pun error 5xx; waktu pulih bervariasi 9–150 detik. Implementasi *check-then-act* tanpa transaksi menjual 520–523
tiket untuk 100 kursi, sedangkan implementasi dengan pembaruan atomik bersyarat dan *unique constraint* selalu menjual
tepat 100 tiket. Soak test tidak menemukan kebocoran memori maupun degradasi seiring waktu. Penelitian ini juga menemukan
bahwa lingkungan uji bersama mengganggu pengukuran: disk dan CPU yang direbut kontainer lain membuat eksperimen tuning
tidak meyakinkan dan angka latensi soak tidak sah. Hasilnya menunjukkan bahwa kegagalan seperti pada kasus konser dapat
ditemukan, diukur, dan diperbaiki sebelum hari penjualan melalui *performance testing*.

<p class="keywords"><em>Kata kunci:</em> performance testing, spike test, Grafana k6, race condition, overselling, recovery time</p>

</div>

<!-- pagebreak -->

<p class="papertitle">Uji Performa Sistem Penjualan Tiket Konser saat Lonjakan Trafik: Studi Kasus RushTix Menggunakan Grafana k6</p>

Penjualan tiket konser populer adalah contoh ekstrem lonjakan trafik yang terjadwal. Pada detik yang sama, sangat banyak
orang mengakses sistem untuk memperebutkan stok yang terbatas. Pada prapenjualan Taylor Swift "The Eras Tour" bulan
November 2022, Ticketmaster mencatat 3,5 miliar permintaan sistem, atau empat kali puncak yang pernah dihadapinya
(Ticketmaster, 2022). Beranda situs sempat tidak dapat diakses ketika penggemar membanjiri situs (Wile & Sung, 2022), dan
penjualan umum akhirnya dibatalkan dengan alasan permintaan yang sangat tinggi terhadap sistem dan sisa tiket yang tidak
mencukupi (Rosenblatt, 2022). Pada Agustus 2024, penggemar Oasis di Inggris menghadapi pesan galat dan antrean daring yang
panjang ketika platform penjualan kewalahan (CBS News, 2024; Chen & Krasny, 2024). Pada September 2024, BookMyShow di India
dilaporkan tidak dapat diakses beberapa menit *sebelum* penjualan tiket konser Coldplay di Mumbai dimulai (Business
Today Desk, 2024).

Kasus-kasus tersebut memperlihatkan dua pola. Pertama, permintaan jauh melebihi kapasitas sistem. Kedua, beban sudah
melonjak sebelum transaksi dimulai karena calon pembeli ramai memeriksa ketersediaan, lalu menyerbu tombol beli tepat
ketika penjualan dibuka. Masalahnya bukan fitur yang salah, melainkan kualitas non-fungsional: sistem tidak mampu
mempertahankan kecepatan, ketersediaan, dan kebenaran data di bawah beban puncak. Dalam model kualitas produk ISO/IEC
25010, aspek ini termasuk karakteristik *performance efficiency* dengan subkarakteristik *time behaviour*, *resource
utilization*, dan *capacity* (International Organization for Standardization, 2011).

Menguji sistem milik pihak lain tanpa izin sama dengan serangan *denial of service*. Karena itu penelitian ini membangun
sistem sendiri, RushTix, yang meniru alur inti penjualan tiket: cek ketersediaan kursi, jam buka penjualan, kuota per
kategori, dan pembelian. Yang ditiru dari kasus nyata adalah pola trafiknya (pra-buka, lonjakan, pemulihan) dan rasio
permintaan terhadap kapasitas, bukan jumlah absolutnya.

## Rumusan Masalah

Penelitian ini menjawab empat pertanyaan:

1. Berapa request per detik yang dapat ditangani RushTix sebelum pembelian melambat atau gagal (Q1)?
2. Bagaimana perilaku sistem saat lonjakan, termasuk lonjakan sebelum penjualan dibuka (Q2)?
3. Berapa lama sistem pulih setelah lonjakan berakhir (Q3)?
4. Apakah kuota tiket tetap benar di bawah konkurensi tinggi, tanpa *overselling* dan tanpa pembelian ganda (Q4)?

## Tujuan dan Batasan

Tujuan penelitian ini adalah mengukur kapasitas maksimum sistem dengan angka yang dapat dipertanggungjawabkan, mengamati
cara sistem gagal ketika kapasitas terlampaui, mengukur waktu pemulihan, membuktikan ada atau tidaknya *overselling* pada
implementasi naif beserta efektivitas perbaikannya, dan memeriksa ketahanan sistem pada beban jangka panjang.

Penelitian ini memiliki batasan berikut. Pembeli disimulasikan oleh k6, sedangkan server, basis data, dan semua hasil
pengukuran adalah nyata. Skala pengujian jauh di bawah Ticketmaster. Pengujian dilakukan pada satu laptop, sehingga
pembangkit beban dan server berbagi mesin yang sama. Sistem tidak memiliki pembayaran, login, maupun kursi bernomor, dan
aktivitas bot tidak disimulasikan secara khusus.

# Tinjauan Pustaka

## Performance Testing

*Performance testing*, atau *load testing* dalam arti luas, adalah proses menilai perilaku sistem di bawah beban untuk
menemukan masalah fungsional dan non-fungsional yang hanya muncul ketika sistem dipakai banyak pengguna sekaligus (Jiang &
Hassan, 2015). Jiang dan Hassan (2015) membagi prosesnya menjadi tiga tahap: merancang beban, menjalankan beban, dan
menganalisis hasil. Pembagian ini dipakai sebagai kerangka metode penelitian ini.

Berdasarkan pola bebannya, pengujian dibedakan menjadi beberapa jenis (Grafana Labs, t.t.-a). *Smoke test* memakai beban
minimal untuk memastikan skrip dan sistem berjalan. *Load test* memakai beban normal untuk mendapatkan *baseline*.
*Breakpoint* atau *capacity test* menaikkan beban bertahap sampai sistem gagal. *Stress test* menahan beban di atas batas
normal. *Spike test* menaikkan beban secara mendadak, dan *soak test* memberi beban sedang dalam waktu lama untuk mendeteksi
degradasi. Penelitian ini menambahkan uji integritas di bawah konkurensi dan uji skalabilitas sebelum-sesudah *tuning*.

## Metrik Latensi Persentil dan Service Level Objective

Rata-rata waktu respons menyembunyikan pengguna yang menunggu lama. Pada sistem berskala besar, sebagian kecil permintaan
yang lambat (*tail latency*) menentukan pengalaman banyak pengguna, sehingga kinerja perlu diukur dengan persentil tinggi
(Dean & Barroso, 2013). *Service level objective* (SLO) adalah target terukur untuk sebuah indikator layanan, misalnya
"persentil ke-99 latensi di bawah batas tertentu", dan distribusi persentil lebih bermakna daripada rata-rata (Jones dkk.,
2016). Di k6, SLO dinyatakan sebagai *thresholds*: kriteria lulus-gagal yang membuat sebuah tes berstatus gagal bila
terlampaui (Grafana Labs, t.t.-c).

## Model Beban Terbuka dan Tertutup

Pada model tertutup, pengguna baru mengirim permintaan berikutnya setelah menerima respons. Pada model terbuka, permintaan
datang dengan laju tertentu tanpa bergantung pada selesainya permintaan lain. Schroeder dkk. (2006) menunjukkan bahwa kedua
model memberi waktu respons yang sangat berbeda pada beban yang sama, dan bahwa sistem yang sesungguhnya bermodel terbuka
akan dinilai terlalu optimistis bila diuji dengan pembangkit beban bermodel tertutup. Penggemar konser tidak saling
menunggu, sehingga model terbuka lebih sesuai. k6 menyediakan model ini melalui *executor* berbasis laju kedatangan
(*arrival-rate*; Grafana Labs, t.t.-b).

Jumlah pengguna virtual (VU) yang dibutuhkan model terbuka mengikuti hukum Little, *L* = λ*W*: rata-rata jumlah permintaan
di dalam sistem sama dengan laju kedatangan dikalikan rata-rata waktu tinggal (Little, 1961). Pada 400 request per detik
dengan respons 50 ms dibutuhkan ±20 VU, tetapi bila respons melambat menjadi 2 detik dibutuhkan ±800 VU. Bila VU habis, k6
mencatat *dropped iterations*, yaitu permintaan yang tidak sempat dikirim.

## Race Condition dan Isolasi Transaksi

Pola *check-then-act* (baca sisa kuota, lalu buat pesanan, lalu tulis ulang sisa kuota) rawan *race condition* bila
dijalankan bersamaan tanpa transaksi. Dua permintaan dapat membaca nilai yang sama lalu saling menimpa hasil tulisnya.
Anomali ini dikenal sebagai *lost update* (Berenson dkk., 1995). Pada penjualan tiket, akibatnya adalah *overselling* (tiket
terjual melebihi kuota) dan pembelian ganda oleh pengguna yang sama. PostgreSQL menyediakan beberapa tingkat isolasi
transaksi untuk mencegah anomali seperti ini (PostgreSQL Global Development Group, t.t.). Penelitian ini memakai pendekatan
yang umum: pembaruan atomik bersyarat dan *unique constraint* di dalam satu transaksi.

# Metode

## Desain Penelitian

Penelitian ini adalah eksperimen kuantitatif. Setiap pertanyaan penelitian dijawab oleh satu atau lebih skenario uji. Setiap
skenario menghasilkan data mentah per permintaan, ringkasan statistik, dan status lulus-gagal terhadap SLO. Skenario yang
menjadi jawaban utama diulang tiga kali.

## Sistem yang Diuji

RushTix menyajikan satu konser fiktif dengan satu sampai tiga kategori tiket, jam buka penjualan, sisa kursi secara
langsung, dan pembelian maksimal satu tiket per pengguna per konser. Dua *endpoint* diuji: `GET /api/concerts/:id` (cek
kuota) dan `POST /api/orders` (pembelian). Pembelian menjawab 201 bila berhasil, 403 bila penjualan belum dibuka, dan 409
bila kuota habis atau pengguna sudah membeli. RushTix memiliki dua mode pembelian yang dibandingkan pada {tab:mode}.

<!-- table:mode | Dua Mode Pembelian RushTix -->

| Aspek | Mode `naive` (sebelum perbaikan) | Mode `safe` (sesudah perbaikan) |
|---|---|---|
| Langkah | Baca `quota, sold` → cek pesanan lama → `INSERT` pesanan → `UPDATE sold = nilai terbaca + 1` | Satu transaksi: `INSERT` pesanan → `UPDATE sold = sold + 1 WHERE sold < quota` → `COMMIT` |
| Pencegah beli ganda | Pemeriksaan di aplikasi | `UNIQUE (concert_id, user_id)` di basis data |
| Transaksi | Tidak ada | Ada |
| Perlambatan buatan | Tidak ada | Tidak ada |

<!-- note: Mode `naive` sengaja meniru kode yang umum ditulis tanpa memikirkan konkurensi. Tidak ada *delay* buatan, sehingga anomali yang muncul murni berasal dari pola *check-then-act*. -->

## Lingkungan dan Instrumen

Seluruh komponen dijalankan dengan Docker Compose pada satu laptop ({tab:env}). CPU aplikasi sengaja dibatasi satu inti
agar RushTix mencapai batasnya sebelum laptop kehabisan tenaga untuk membangkitkan beban. Sebuah run ditandai tidak sah bila
CPU kontainer k6 mencapai 90% batasnya selama tiga sampel berturut-turut.

<!-- table:env | Lingkungan Uji dan Instrumen -->

| Komponen | Spesifikasi |
|---|---|
| Laptop | Windows 11, Intel Core 5 210H (8 inti / 12 *thread*), RAM 16 GB, Docker Desktop |
| Aplikasi RushTix | Node.js 24 dan Express 5, dibatasi 1 CPU / 512 MB |
| Basis data | PostgreSQL 16, dibatasi 2 CPU / 1 GB, *pool* koneksi aplikasi 10 |
| Pembangkit beban | Grafana k6 dalam kontainer, maksimal 6 CPU / 2.000 VU |
| Pemantauan | Prometheus, postgres-exporter, dan Grafana (*dashboard* RushTix) |
| Runner dan analisis | PowerShell (satu perintah per run) dan Node.js (analisis data mentah) |

## Skenario Pengujian

Semua skenario beban memakai model terbuka. Satu iterasi k6 berisi satu permintaan dengan *timeout* 10 detik, dan setiap
permintaan diberi *tag* `endpoint` agar persentil dihitung terpisah per *endpoint*. Setiap pembelian memakai pengguna unik
supaya server benar-benar memproses pembelian, bukan sekadar menolak pembelian ganda. Data direset di awal setiap run.
{tab:skenario} merangkum skenario yang dijalankan.

<!-- table:skenario | Skenario Pengujian -->

| Run | Jenis | Pola beban | Ulangan |
|---|---|---|---|
| 1 | Smoke | 1 VU, 1 iterasi berisi 6 pemeriksaan (health, cek kuota, 403, 201, 409, 404) | 1 |
| 2 | Load / *baseline* | 20 cek kuota + 5 pembelian per detik selama 5 menit | 1 |
| 3 | Capacity | Pembelian 50 → 500 per detik, naik 50 per anak tangga (naik 10 detik, tahan 60 detik); cek kuota 4 × laju beli | 3 |
| 4 | Stress | Naik ke 1,5 × C, tahan 5 menit, turun ke 0,2 × C, amati 5 menit | 1 |
| 5 | Spike | Empat fase pola konser ({fig:spike-profile}); puncak 3 × C, varian 4 × C | 3 + 1 |
| 6–7 | Integritas kuota | 100 kursi; 500 pembeli unik + 50 percobaan beli kedua serentak; varian 1.000 kursi / 10.000 pembeli | 4 per mode |
| 8 | Skalabilitas (*tuning*) | Capacity dan spike diulang dengan *cache* cek kuota 1 detik | 2 + investigasi |
| 9 | Soak | 0,65 × kapasitas (195 pembelian + 780 cek kuota per detik) selama 60 menit | 1 |

<!-- note: C adalah kapasitas hasil Run 3 (300 pembelian per detik). Laju stress, spike, dan soak diturunkan dari C, sehingga ketiganya dijalankan setelah Run 3. -->

Skenario spike adalah inti penelitian karena meniru pola kasus nyata ({fig:spike-profile}). Fase pra-buka meniru kasus
BookMyShow, ketika calon pembeli ramai mengecek kuota menjelang pembukaan; sebagian kecil "mencuri start" dan menerima 403.
Fase buka meniru kasus Ticketmaster dan Oasis, ketika laju pembelian melonjak dari nol ke tiga kali kapasitas dalam 10
detik.

<!-- figure:spike-profile:spike-profile | Pola Beban Skenario Spike dengan C = 300 Pembelian per Detik | Laju kedatangan yang direncanakan k6 per *endpoint*. Penjualan dibuka pada detik ke-240. Pemulihan diukur sejak lonjakan berakhir pada detik ke-300. -->

## Kriteria dan Metrik Turunan

SLO penelitian ini adalah p95 cek kuota < 500 ms, p95 pembelian < 1.000 ms, dan *error rate* < 1%. Error hanya mencakup
respons 5xx dan *timeout*; respons 403 dan 409 adalah jawaban bisnis yang benar dan tidak dihitung sebagai error. Tiga
metrik turunan didefinisikan secara eksplisit ({tab:metrik}) dan diuji dengan tes otomatis.

<!-- table:metrik | Definisi Metrik Turunan -->

| Metrik | Definisi |
|---|---|
| Kapasitas (C) | Laju pembelian pada anak tangga terakhir sebelum kegagalan pertama, yaitu anak tangga yang memenuhi semua SLO dan *dropped* ≤ 1% permintaan yang direncanakan |
| *Recovery time* | Detik sejak lonjakan berakhir sampai p95 jendela 10 detik ≤ maks(1,2 × *baseline*; *baseline* + 50 ms) dan error < 1%, bertahan 30 detik; lebar jendela tidak ikut dihitung |
| *Offered* vs *served* | *Offered* = permintaan yang direncanakan k6; *served* = permintaan yang terlayani tanpa error; selisihnya adalah "tidak terlayani" (*dropped* + *timeout*) |

## Prosedur dan Analisis Data

Setiap run dijalankan dengan satu perintah. *Runner* menyiapkan kontainer dengan konfigurasi yang diminta, mencatat CPU
dan memori semua kontainer setiap 5 detik, menjalankan k6, menyimpan konfigurasi beserta versi kode, memverifikasi kuota
langsung di PostgreSQL (khusus uji integritas), lalu menghitung analisis dari data mentah per permintaan. Persentil
dihitung dari sampel mentah, bukan dari ringkasan kumulatif.

Alat ukurnya sendiri juga diuji. Sebanyak 61 tes otomatis (40 untuk aplikasi dan 21 untuk klasifikasi respons, perencanaan
beban, dan analisis) dijalankan sebelum eksperimen. Selama pengembangan ditemukan empat cacat pada alat ukur dan
metodologi, misalnya ambang *recovery* yang terlalu sensitif terhadap *baseline* beberapa milidetik dan pemilihan C yang
dapat melompati kegagalan. Semuanya diperbaiki dan dicatat sebelum angka akhir dilaporkan.

# Hasil

## Smoke dan Baseline

Smoke test lolos 7 dari 7 pemeriksaan. {tab:baseline} menunjukkan *baseline* pada beban normal. Semua 1.500 pembelian
berhasil tanpa error. Angka p95 ini menjadi patokan *recovery time*.

<!-- table:baseline | Waktu Respons pada Beban Normal (Run 2) -->

| Endpoint | p50 | p95 | p99 | Error |
|---|---|---|---|---|
| Cek kuota | 1,6 ms | 2,3 ms | 2,7 ms | 0% |
| Pembelian | 6,8 ms | 8,7 ms | 16,2 ms | 0% |

<!-- note: 20 cek kuota dan 5 pembelian per detik selama 5 menit; menit pertama dibuang sebagai *warm-up*. Run `20261203-213632_load_safe`. -->

## Kapasitas (Q1)

Ketiga ulangan menghasilkan C = 250, 300, dan 300 pembelian per detik, sehingga C = 300 (median), setara ±1.500 request
per detik termasuk cek kuota. Titik patahnya sangat tajam ({fig:capacity}). Dalam satu anak tangga, p95 pembelian
melompat dari puluhan milidetik ke ±1 detik. Tidak ada error 5xx maupun *timeout*. Di atas C, k6 tidak sempat mengirim
sebagian permintaan (3.716 sampai 70.904 *dropped* per anak tangga) karena semua VU sedang menunggu respons yang lambat.

<!-- figure:capacity:capacity-p95 | Persentil ke-95 Waktu Pembelian per Anak Tangga Beban (Run 3, Tiga Ulangan) | Sumbu vertikal dipotong pada 1.800 ms. Ulangan 1 sudah melewati SLO pada 300 pembelian per detik (863 ms), sehingga C ulangan itu 250. -->

Data Prometheus menunjukkan bahwa bottleneck utama adalah CPU satu proses Node.js ({tab:bottleneck}). Antrean *pool*
koneksi basis data adalah gejala lanjutan: permintaan menumpuk karena aplikasi tidak sempat memprosesnya.

<!-- table:bottleneck | Pemakaian Sumber Daya per Laju Pembelian (Run 3) -->

| Laju pembelian | CPU aplikasi | Antrean *pool* basis data |
|---|---|---|
| 200–250 per detik | 0,69 inti | 0 |
| 300 per detik | 0,93–0,94 inti | 127–289 (sesaat) |
| ±320 per detik ke atas | 1,00 inti (batas) | ±1.300 |

<!-- note: Batas CPU kontainer aplikasi adalah 1 inti. *Event loop lag* p99 maksimal 102 ms. -->

## Stress

Pada beban 1,5 × C yang ditahan 5 menit, RushTix tetap memproses ±440 pembelian per detik dengan p95 1,38 detik
({tab:stress}). Sistem melambat karena mengantre, tetapi tidak menghasilkan error 5xx dan tidak *crash*. p95 tertinggi
justru terjadi pada fase turun (5,8 detik), ketika antrean yang menumpuk sedang dikosongkan ({fig:stress}). *Recovery time*
adalah 18 detik, dan 1,96% percobaan beli tidak terlayani.

<!-- table:stress | Hasil Stress Test per Fase (Run 4, C = 300) -->

| Fase | p95 cek kuota | p95 pembelian | Pembelian sukses per detik | Error |
|---|---|---|---|---|
| Naik (0–240 detik) | 994 ms | 1.024 ms | 184,5 | 0% |
| Tahan 1,5 × C (240–540 detik) | 1.268 ms | 1.381 ms | 439,8 | 0% |
| Turun (540–570 detik) | 5.531 ms | 5.811 ms | 247,9 | 0% |
| Pemulihan (570–870 detik) | 3,5 ms | 7,6 ms | 59,9 | 0% |

<!-- note: Run `20261203-221832_stress_safe`. -->

<!-- figure:stress:stress-p95 | Persentil ke-95 Waktu Pembelian per Fase Stress Test | Garis putus-putus menandai SLO pembelian. Fase pemulihan kembali setara dengan *baseline* Run 2. -->

## Spike Pola Konser (Q2 dan Q3)

{tab:spike} merangkum tiga ulangan spike 3 × C. Fase normal konsisten (p95 cek kuota 2,6–2,9 ms). Pada fase pra-buka,
lonjakan cek kuota saja sudah menaikkan p95 menjadi 930–1.083 ms, melewati SLO 500 ms. Saat penjualan dibuka, p95
pembelian naik menjadi 2,9–5,0 detik dan 40,3–51,3% percobaan beli tidak terlayani. Tidak ada error 5xx; satu-satunya
*timeout* terjadi pada ulangan ketiga. *Recovery time* sangat bervariasi: 9, 69, dan 150 detik (median 69 detik).

<!-- table:spike | Hasil Spike Test 3 × C (Run 5) -->

| Ukuran | Ulangan 1 | Ulangan 2 | Ulangan 3 |
|---|---|---|---|
| p95 cek kuota, fase normal | 2,9 ms | 2,7 ms | 2,6 ms |
| p95 cek kuota, fase pra-buka | 930 ms | 970 ms | 1.083 ms |
| p95 pembelian, fase buka | 2.908 ms | 2.909 ms | 4.965 ms |
| Percobaan beli saat buka | 53.263 | 53.263 | 53.263 |
| Pembelian sukses | 31.815 (59,7%) | 25.940 (48,7%) | 26.391 (49,5%) |
| Tidak terlayani | 40,3% | 51,3% | 50,5% |
| Pembelian dini ditolak (403) | 1.190 | 1.191 | 1.191 |
| Error 5xx / *timeout* | 0 / 0 | 0 / 0 | 0 / 1 |
| *Recovery time* | 9 detik | 69 detik | 150 detik |

<!-- note: Run `20261203-223325`, `224352`, dan `225416` (`_spike_safe`). "Tidak terlayani" sebagian besar berupa permintaan yang tidak sempat dikirim karena 2.000 VU sedang menunggu respons, bukan penolakan oleh server. -->

Pada varian 4 × C (1.200 pembelian per detik), p95 pembelian mencapai 9.999 ms, menyentuh batas *timeout*. Tercatat 3.760
*timeout*, hanya 25,5% dari ±70.500 percobaan beli yang berhasil, dan *recovery time* 85 detik. {fig:spike-served}
membandingkan porsi pembelian yang terlayani pada keempat run.

<!-- figure:spike-served:spike-served | Porsi Percobaan Beli yang Terlayani saat Penjualan Dibuka | Persentase terhadap seluruh percobaan beli yang direncanakan pada fase buka (60 detik). Varian 4 × C adalah run `20261203-230444_spike_safe_x4`. -->

## Integritas Kuota (Q4)

Mode `naive` gagal di semua run ({tab:quota}). Untuk 100 kursi, terjual 520–523 tiket, dan 20–23 pengguna berhasil
membeli dua kali. Kolom `sold` juga tidak sama dengan jumlah pesanan karena *lost update*; pada salah satu uji coba `sold`
hanya tercatat 3. Mode `safe` selalu menjual tepat sesuai kuota tanpa pembelian ganda ({fig:quota}). Di semua run
integritas tidak ada error 5xx maupun *timeout*.

<!-- table:quota | Hasil Uji Integritas Kuota (Run 6–7) -->

| Ulangan | Mode | Pesanan tercatat | Melebihi kuota | Pengguna beli ganda | `sold` = jumlah pesanan | Verifikasi |
|---|---|---|---|---|---|---|
| 1 | naive | 522 | 422 | 22 | Tidak | Gagal |
| 2 | naive | 520 | 420 | 20 | Tidak | Gagal |
| 3 | naive | 523 | 423 | 23 | Tidak | Gagal |
| 1 | safe | 100 | 0 | 0 | Ya | Lulus |
| 2 | safe | 100 | 0 | 0 | Ya | Lulus |
| 3 | safe | 100 | 0 | 0 | Ya | Lulus |
| Besar | naive | 4.202 | 3.202 | 0 | Tidak | Gagal |
| Besar | safe | 1.000 | 0 | 0 | Ya | Lulus |

<!-- note: Kuota 100 kursi, 500 pembeli unik ditambah 50 percobaan beli kedua, semuanya dikirim 0,2 detik setelah penjualan dibuka. Ulangan "Besar": 1.000 kursi dan 10.000 pembeli pada 2.000 permintaan per detik. Verifikasi dilakukan langsung di PostgreSQL. -->

<!-- figure:quota:quota-sold | Jumlah Pesanan untuk 100 Kursi per Mode Pembelian | Garis putus-putus menandai kuota. Mode `naive` menjual lebih dari lima kali kuota tanpa *delay* buatan apa pun. -->

## Tuning Cache Cek Kuota

Karena CPU aplikasi sudah penuh dan 80% trafik adalah cek kuota, *tuning* yang dipilih adalah *cache* cek kuota selama 1
detik. Pembelian tetap membaca basis data, sehingga kebenaran kuota tidak terpengaruh. Percobaan pertama tampak
katastrofik: p95 pembelian ±10 detik bahkan pada 50 pembelian per detik. Hasil ini tidak langsung disimpulkan, tetapi
diselidiki dengan uji A/B/A pada beban ringan yang sama ({tab:aba}).

<!-- table:aba | Uji A/B/A pada 50 Pembelian dan 200 Cek Kuota per Detik -->

| Urutan | Cache | p95 pembelian | Error |
|---|---|---|---|
| A | 1.000 ms | ±10 detik | 25% |
| B | 0 | 123 ms | 0% |
| A lagi | 1.000 ms | 115 ms | 0% |

<!-- note: Kondisi A yang sama memberi hasil yang berbeda jauh, sehingga *cache* bukan penyebab hasil ekstrem. Run `20261203-234808`, `235041`, dan `235259`. -->

Pengukuran PostgreSQL dengan pgbench saat RushTix sama sekali tidak dibebani menunjukkan *commit* per detik turun dari
1.400–2.600 menjadi 200–440 selama ±25 detik. Disk mesin virtual Docker, yang dipakai bersama kontainer proyek lain,
macet secara intermiten. Run ulang berpasangan dengan basis data baru tetap memberi pola acak yang tidak mengikuti
variabel yang diubah. Satu-satunya hasil yang konsisten adalah p95 cek kuota pada fase pra-buka ({fig:tuning}): 1,6–4,7
ms dengan *cache*, dibandingkan 10–1.083 ms tanpa *cache*. Dampak *cache* terhadap kapasitas pembelian belum dapat
disimpulkan.

<!-- figure:tuning:tuning-preopen | Persentil ke-95 Cek Kuota pada Fase Pra-buka, dengan dan tanpa Cache | Laju cek kuota fase pra-buka ±1.200–1.300 permintaan per detik. Run tanpa *cache* pada malam hari tidak melewati SLO, sehingga temuan pra-buka tidak kokoh. -->

## Soak

Soak test memberi 975 permintaan per detik selama 60 menit (3,07 juta permintaan terkirim dari 3,51 juta yang
direncanakan). Status keseluruhannya gagal: p95 cek kuota 1.975 ms, p95 pembelian 4.789 ms, dan 2,59% permintaan beli
mengalami *timeout*. Namun tujuan soak adalah mendeteksi degradasi seiring waktu, dan trennya datar ({tab:soak};
{fig:soak-p95}). p95 pembelian pada menit 10–50 berada di 1,57–1,95 detik tanpa tren naik, padahal tabel pesanan tumbuh
menjadi 675.680 baris. Memori kontainer aplikasi bergerak di 128–147 MiB dari batas 512 MiB ({fig:soak-memory}). Tidak ada
error 5xx, dan menit 12–55 berlangsung tanpa satu pun *timeout*.

<!-- table:soak | Tren Soak Test per Blok 10 Menit (Run 9) -->

| Menit | p95 cek kuota | p95 pembelian | *Timeout* pembelian | CPU aplikasi | Memori aplikasi |
|---|---|---|---|---|---|
| 0–10 | 9.991 ms | 10.000 ms | 13.485 | 81% | 135 MiB |
| 10–20 | 1.716 ms | 1.953 ms | 85 | 96% | 137 MiB |
| 20–30 | 1.565 ms | 1.669 ms | 0 | 98% | 133 MiB |
| 30–40 | 1.446 ms | 1.572 ms | 0 | 95% | 130 MiB |
| 40–50 | 1.653 ms | 1.743 ms | 0 | 97% | 138 MiB |
| 50–60 | 2.946 ms | 6.637 ms | 3.906 | 80% | 138 MiB |

<!-- note: Persentil dihitung dari data mentah per blok. CPU dan memori adalah rata-rata sampel 5 detik. Run `20261204-192931_soak_safe`. -->

<!-- figure:soak-p95:soak-p95 | Persentil ke-95 Waktu Respons per Blok 5 Menit selama Soak Test | Lonjakan pada menit 0–10 dan 55–60 bertepatan dengan macetnya I/O lingkungan; di antaranya kurva datar. -->

<!-- figure:soak-memory:soak-memory | Memori Kontainer Aplikasi per Blok 5 Menit selama Soak Test | Tidak ada tren naik yang menandakan kebocoran memori. -->

Verifikasi basis data setelah soak menemukan 675.680 pesanan, sama dengan nilai `sold`, tanpa pembelian ganda. Jumlah ini
sama dengan 658.204 pembelian yang sukses ditambah 17.476 pembelian yang mengalami *timeout* di sisi k6. Artinya, semua
pembelian yang "gagal" dari sudut pandang pembeli ternyata tetap tercatat di server.

Kegagalan SLO pada beban 65% kapasitas disebabkan oleh lingkungan. Selama soak, kontainer kluster Kubernetes milik proyek
lain memakai 45–65% CPU, dan RushTix membutuhkan 95–100% CPU untuk 975 permintaan per detik. Pada Run 3, beban setara
hanya membutuhkan 60–70% CPU ({fig:soak-cpu}). Pada menit ke-56 kontainer tersebut melonjak lalu turun ke ±25% CPU, dan
pada menit ke-58 RushTix melayani beban yang sama dengan ±60% CPU dan p95 pembelian 6 ms. Menit 0–1, 5–7, 56–57, dan 59
menunjukkan pola macet I/O yang sama dengan Run 8: CPU turun sementara latensi naik.

<!-- figure:soak-cpu:soak-cpu | Pemakaian CPU Aplikasi untuk Beban ±1.000 Permintaan per Detik | Run 3 adalah rata-rata menit ke-3–4 uji capacity (60–71%). Biaya CPU per permintaan selama soak ±1,4–1,6 kali lebih mahal. -->

# Pembahasan

## Jawaban Pertanyaan Penelitian

Untuk Q1, RushTix menangani ±300 pembelian per detik (±1.500 request per detik) sebelum melanggar SLO, dengan
bottleneck CPU satu proses Node.js. Untuk Q2, pada lonjakan 3 × C sistem tidak menolak dengan error, tetapi mengantre:
p95 pembelian 2,9–5,0 detik dan 40–51% percobaan beli tidak terlayani; pada 4 × C muncul ribuan *timeout*. Lonjakan
pra-buka melanggar SLO pada tiga run pagi tetapi tidak pada run malam, sehingga belum kokoh. Untuk Q3, waktu pulih
bervariasi 9–150 detik pada spike (median 69 detik), 18 detik pada stress, dan 85 detik pada 4 × C, bergantung pada
panjang antrean yang tersisa. Untuk Q4, implementasi naif tidak aman, sedangkan pembaruan atomik bersyarat dan *unique
constraint* selalu tepat. Soak test menambahkan bahwa sistem tidak mengalami kebocoran memori maupun degradasi dalam satu
jam.

Temuan bahwa sistem mengantre alih-alih gagal sesuai dengan hukum Little (1961). Ketika laju kedatangan melebihi laju
layanan, jumlah permintaan di dalam sistem dan waktu tunggu tumbuh sampai dibatasi oleh jumlah VU atau *timeout*. Temuan
ini juga menunjukkan pentingnya model beban terbuka (Schroeder dkk., 2006). Pembangkit bermodel tertutup akan menurunkan
lajunya sendiri ketika server melambat, sehingga 40–51% percobaan yang tidak terlayani tidak akan pernah terlihat.

## Kaitan dengan Kasus Nyata

{tab:kasus} memetakan gejala kasus nyata ke gejala yang direproduksi. Pola kegagalan pada ketiga kasus dapat direproduksi
pada sistem sederhana dengan memberi beban yang melebihi kapasitasnya.

<!-- table:kasus | Gejala Kasus Nyata dan Gejala yang Direproduksi pada RushTix -->

| Kasus | Gejala yang dilaporkan | Gejala pada RushTix |
|---|---|---|
| Ticketmaster, Taylor Swift 2022 | Permintaan 4 × puncak sebelumnya, situs sempat tidak dapat diakses, penjualan umum dibatalkan (Rosenblatt, 2022; Ticketmaster, 2022; Wile & Sung, 2022) | Pada 3–4 × C, 40–75% percobaan beli tidak terlayani |
| Oasis 2024 | Pesan galat dan antrean daring panjang (CBS News, 2024; Chen & Krasny, 2024) | Sistem mengantre (p95 beberapa detik); pada 4 × C ribuan *timeout* |
| BookMyShow, Coldplay 2024 | Situs terganggu beberapa menit sebelum penjualan dibuka (Business Today Desk, 2024) | Pada tiga run pagi, lonjakan cek kuota saja melanggar SLO pada fase pra-buka |
| Semua kasus | Stok sangat terbatas diperebutkan pada detik yang sama | Tanpa perbaikan, tiket terjual melebihi kuota |

## Kekokohan Temuan

Tidak semua temuan sama kuatnya. {tab:robust} memisahkan temuan yang kokoh dari temuan yang dipengaruhi lingkungan.

<!-- table:robust | Tingkat Kekokohan Temuan -->

| Temuan | Status | Alasan |
|---|---|---|
| *Overselling* pada mode `naive`, tepat pada mode `safe` | Kokoh | 8 dari 8 run konsisten; soal kebenaran data, bukan kecepatan |
| Kapasitas ±300 pembelian per detik, bottleneck CPU | Kokoh | 3 run konsisten dan didukung data CPU |
| Lonjakan 3 × C: lambat dan 40–51% tidak terlayani, tanpa 5xx | Kokoh | 3 dari 3 run spike 3 × C tanpa *cache* |
| *Cache* mempercepat cek kuota | Kokoh | Semua run dengan *cache* |
| Tidak ada kebocoran memori atau degradasi selama 1 jam | Kokoh | Memori dan p95 datar, data konsisten |
| *Recovery time* | Bervariasi | 5–150 detik, bergantung antrean sisa dan gangguan I/O |
| Fase pra-buka melanggar SLO | Tidak kokoh | 3 run pagi ya, 1 run malam tidak |
| *Cache* menaikkan kapasitas pembelian | Belum dapat disimpulkan | Tertutup gangguan disk lingkungan |
| Angka latensi soak | Tidak sah | CPU mesin direbut kontainer lain |

## Ancaman terhadap Validitas

Ancaman internal terbesar adalah lingkungan uji bersama. Disk mesin virtual Docker macet secara intermiten (Run 8), dan
CPU direbut kontainer proyek lain (Run 9). Mitigasinya adalah uji A/B/A, pengukuran pgbench tanpa beban, run berpasangan
dengan basis data baru, pencatatan CPU semua kontainer, dan pemisahan temuan kokoh dari yang tidak. Pembangkit beban dan
server juga berbagi laptop, tetapi CPU k6 tidak pernah melebihi 298% dari batas 600%.

Angka di atas kapasitas dipengaruhi batas 2.000 VU. Ketika server melambat, semua VU menunggu respons, sehingga p95 di atas
C kira-kira sama dengan jumlah permintaan yang menunggu dibagi *throughput* server. Porsi "tidak terlayani" bergantung pada
pembagian VU per skenario dan harus dibaca sebagai pengguna yang tidak mendapat giliran, bukan sebagai penolakan oleh
server. Ancaman eksternal adalah skala dan arsitektur. Yang ditiru adalah pola dan rasio beban terhadap kapasitas, dan
hasilnya berlaku untuk arsitektur satu instans tanpa replika maupun *cache* terdistribusi.

## Rekomendasi

Berdasarkan temuan, sistem penjualan tiket sebaiknya memakai pembaruan kuota atomik bersyarat, *unique constraint*, dan
transaksi untuk mencegah *overselling*. Kapasitas yang dibatasi CPU satu proses dapat dinaikkan dengan menjalankan beberapa
instans aplikasi. Karena di atas kapasitas sistem mengantre sampai *timeout*, antrean virtual (*waiting room*) dan
penolakan cepat (503) lebih baik daripada membiarkan pengguna menunggu 10 detik. Data ketersediaan sebaiknya di-*cache*
karena terbukti menurunkan p95 cek kuota menjelang pembukaan. Pembelian yang *timeout* di sisi pembeli dapat tetap
tercatat, sehingga sistem perlu menyediakan halaman status pesanan. Terakhir, kapasitas perlu diukur dengan
*performance testing* sebelum setiap penjualan besar.

# Kesimpulan

Pola kegagalan pada kasus Ticketmaster, Oasis, dan BookMyShow dapat direproduksi pada sistem sederhana. Kapasitas RushTix
terukur ±300 pembelian per detik, dan di atas titik itu waktu respons melonjak dari milidetik ke detik dalam satu langkah
beban. Pada lonjakan 3–4 × kapasitas, sistem tidak menolak dengan error, tetapi mengantre, sehingga 40–75% percobaan beli
tidak terlayani dan pada 4 × kapasitas muncul *timeout*. Waktu pulih bervariasi 9–150 detik. Implementasi naif menghasilkan
*overselling* lima kali lipat dan pembelian ganda, sedangkan perbaikan dengan transaksi atomik dan *unique constraint*
terbukti tepat di semua pengujian. Selama satu jam beban konstan, sistem tidak mengalami kebocoran memori maupun
degradasi.

Penelitian ini juga menunjukkan bahwa kualitas hasil bergantung pada kualitas alat ukur dan lingkungan uji. Beberapa cacat
ditemukan dan diperbaiki pada definisi metrik, dan gangguan lingkungan membuat satu eksperimen tidak meyakinkan serta angka
latensi soak tidak sah. Penelitian lanjutan disarankan untuk mengulang eksperimen *tuning* dan soak di lingkungan yang
tenang, menguji arsitektur yang lebih dekat dengan produksi (beberapa instans, *cache* terdistribusi, dan antrean
virtual), menyimulasikan bot beserta *rate limiting*, serta memakai pembangkit beban di mesin terpisah.

<!-- pagebreak -->

# Referensi

<div class="refs">

Berenson, H., Bernstein, P., Gray, J., Melton, J., O'Neil, E., & O'Neil, P. (1995). A critique of ANSI SQL isolation levels. Dalam *Proceedings of the 1995 ACM SIGMOD International Conference on Management of Data* (hlm. 1–10). ACM. https://doi.org/10.1145/223784.223785

Business Today Desk. (2024, 22 September). Coldplay India tour 2025: Bookmyshow crashes minutes before the concert tickets go live. Details here. *Business Today*. https://www.businesstoday.in/trending/story/coldplay-india-tour-2025-bookmyshow-crashes-minutes-before-the-concert-tickets-go-live-details-here-446937-2024-09-22

CBS News. (2024, 31 Agustus). *Long-awaited Oasis reunion hits snag as error messages, long queues greet fans scrambling for tickets*. https://www.cbsnews.com/news/oasis-reunion-tickets-error-messages-long-queues-ticketmaster/

Chen, S., & Krasny, R. (2024, 31 Agustus). Oasis fans unleash fury as concert tickets go on sale and sites crash. *Fortune*. https://fortune.com/2024/08/31/oasis-concert-tickets-on-sale-ticketmaster-sites-crash-liam-noel-gallagher/

Dean, J., & Barroso, L. A. (2013). The tail at scale. *Communications of the ACM, 56*(2), 74–80. https://doi.org/10.1145/2408776.2408794

Grafana Labs. (t.t.-a). *Load test types*. Grafana k6 documentation. Diakses 4 Desember 2026, dari https://grafana.com/docs/k6/latest/testing-guides/test-types/

Grafana Labs. (t.t.-b). *Open and closed models*. Grafana k6 documentation. Diakses 4 Desember 2026, dari https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/

Grafana Labs. (t.t.-c). *Thresholds*. Grafana k6 documentation. Diakses 4 Desember 2026, dari https://grafana.com/docs/k6/latest/using-k6/thresholds/

International Organization for Standardization. (2011). *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — System and software quality models* (ISO/IEC Standard No. 25010:2011).

Jiang, Z. M., & Hassan, A. E. (2015). A survey on load testing of large-scale software systems. *IEEE Transactions on Software Engineering, 41*(11), 1091–1118. https://doi.org/10.1109/TSE.2015.2445340

Jones, C., Wilkes, J., Murphy, N., & Smith, C. (2016). Service level objectives. Dalam B. Beyer, C. Jones, J. Petoff, & N. R. Murphy (Ed.), *Site reliability engineering: How Google runs production systems*. O'Reilly Media. https://sre.google/sre-book/service-level-objectives/

Little, J. D. C. (1961). A proof for the queuing formula: *L* = λ*W*. *Operations Research, 9*(3), 383–387. https://doi.org/10.1287/opre.9.3.383

PostgreSQL Global Development Group. (t.t.). *13.2. Transaction isolation*. PostgreSQL 16 documentation. Diakses 4 Desember 2026, dari https://www.postgresql.org/docs/16/transaction-iso.html

Rosenblatt, K. (2022, 17 November). Ticketmaster cancels public sale of Taylor Swift tour, citing high demand for tickets. *NBC News*. https://www.nbcnews.com/pop-culture/pop-culture-news/ticketmaster-cancels-public-sale-taylor-swift-tour-citing-high-demand-rcna57758

Schroeder, B., Wierman, A., & Harchol-Balter, M. (2006). Open versus closed: A cautionary tale. Dalam *Proceedings of the 3rd Symposium on Networked Systems Design & Implementation (NSDI '06)*. USENIX Association. https://www.usenix.org/conference/nsdi-06/open-versus-closed-cautionary-tale

Ticketmaster. (2022, 19 November). *Taylor Swift | The Eras Tour onsale explained*. Ticketmaster Business. https://business.ticketmaster.com/press-release/taylor-swift-the-eras-tour-onsale-explained/

Wile, R., & Sung, M. (2022, 15 November). Ticket sales for Taylor Swift tour reignite fan frustration over Ticketmaster. *NBC News*. https://www.nbcnews.com/business/ticket-sales-taylor-swift-tour-reignite-fan-frustration-ticketmaster-rcna57164

</div>

<!-- pagebreak -->

<p class="appendix-label">Lampiran A</p>

# Daftar Run sebagai Bukti Data

Setiap folder di bawah `results/` berisi `analysis.md`, `analysis.json`, `summary.json`, `config.json`, `docker-stats.jsonl`,
`k6.log`, dan data mentah per permintaan (`raw.csv.gz`). Folder run uji integritas juga berisi `verify.txt`.

<!-- table:runs | Daftar Run dan Folder Hasilnya -->

| Run | Folder `results/` |
|---|---|
| 1 Smoke | `20261203-213614_smoke_safe` |
| 2 Load / *baseline* | `20261203-213632_load_safe` |
| 3 Capacity | `20261203-214150_capacity_safe`, `20261203-215408_capacity_safe`, `20261203-220612_capacity_safe` |
| 4 Stress | `20261203-221832_stress_safe` |
| 5 Spike | `20261203-223325_spike_safe`, `20261203-224352_spike_safe`, `20261203-225416_spike_safe`, `20261203-230444_spike_safe_x4` |
| 6 Integritas `naive` | `20261203-231534_quota_naive`, `20261203-231557_quota_naive`, `20261203-231619_quota_naive`, `20261203-231641_quota_naive_large` |
| 7 Integritas `safe` | `20261203-231656_quota_safe`, `20261203-231717_quota_safe`, `20261203-231738_quota_safe`, `20261203-231759_quota_safe_large` |
| 8 Tuning (tidak sah) | `20261203-231837_capacity_safe_tuned`, `20261203-233601_spike_safe_tuned` |
| 8 Investigasi | `20261203-234808_load_safe_diagcache`, `20261203-235041_load_safe_diagnocache`, `20261203-235259_load_safe_diagcache2`, `20261203-235643_load_safe_diagfresh` |
| 8 Ulang berpasangan | `20261203-235902_capacity_safe_before`, `20261203-235951_capacity_safe_tuned2`, `20261204-001712_spike_safe_before`, `20261204-002750_spike_safe_tuned2` |
| 9 Soak | `20261204-192931_soak_safe` |

<!-- pagebreak -->

<p class="appendix-label">Lampiran B</p>

# Cara Menjalankan Ulang Eksperimen

Seluruh lingkungan dijalankan dengan Docker Compose. Setiap run dijalankan dengan satu perintah PowerShell dari akar
repositori. Opsi `-FreshDb` membuat ulang volume basis data sebelum run, dan kontainer proyek lain sebaiknya dihentikan
selama pengujian agar lingkungan tenang.

```powershell
docker compose up -d --build
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\run-test.ps1 -Test smoke -FreshDb
.\scripts\run-test.ps1 -Test load -FreshDb       # hasil = baseline $B
.\scripts\run-test.ps1 -Test capacity -FreshDb
.\scripts\run-test.ps1 -Test stress -FreshDb -K6Env @{C=300} -Baseline $B
.\scripts\run-test.ps1 -Test spike -FreshDb -K6Env @{C=300} -Baseline $B
.\scripts\run-test.ps1 -Test quota -Mode naive -FreshDb
.\scripts\run-test.ps1 -Test quota -Mode safe -FreshDb
.\scripts\run-test.ps1 -Test soak -FreshDb -K6Env @{C=300}
```

Alamat layanan: aplikasi `http://localhost:3000`, Grafana `http://localhost:3001/d/rushtix`, dan Prometheus
`http://localhost:9090`.
