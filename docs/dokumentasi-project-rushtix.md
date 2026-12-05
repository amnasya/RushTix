# Pengujian Performa Sistem Penjualan Tiket Konser "RushTix" saat Lonjakan Trafik Menggunakan Grafana k6

**Mata kuliah:** Software Measurement and Quality Assurance (SMQA) · Semester 5
**Tanggal pengujian:** 3–4 Desember 2026
**Alat utama:** Grafana k6, Node.js, PostgreSQL, Prometheus, Grafana, Docker

> Dokumen ini merangkum seluruh project, dari pemilihan masalah sampai kesimpulan, sebagai bahan presentasi (PPT),
> paper, dan laporan. Semua angka hasil adalah **pengukuran asli**. Setiap angka bisa ditelusuri ke folder
> `results/<runId>/` (lihat Lampiran E). Rincian teknis tambahan ada di `docs/hasil-eksperimen.md`,
> `docs/superpowers/specs/2026-12-03-rushtix-design.md`, dan `CHANGELOG_FIXES.md`.

---

## Daftar Isi

1. [Abstrak](#abstrak)
2. [Pendahuluan](#1-pendahuluan)
3. [Landasan Teori](#2-landasan-teori)
4. [Metodologi](#3-metodologi)
5. [Implementasi dan Penjaminan Kualitas Alat Uji](#4-implementasi-dan-penjaminan-kualitas-alat-uji)
6. [Hasil](#5-hasil)
7. [Pembahasan](#6-pembahasan)
8. [Kesimpulan dan Saran](#7-kesimpulan-dan-saran)
9. [Lampiran](#lampiran)

---

## Abstrak

Situs penjualan tiket konser berulang kali tumbang saat penjualan dibuka. Contohnya Ticketmaster pada prapenjualan
Taylor Swift (2022), situs tiket Oasis di Inggris (2024), dan BookMyShow pada konser Coldplay di India (2024).
Penelitian ini meniru pola lonjakan trafik kasus-kasus tersebut pada **RushTix**, sebuah web penjualan tiket konser fiktif
yang dibangun khusus untuk diuji. Pengujian memakai **Grafana k6** dengan model beban terbuka (*open model*) dan mencakup
smoke, load, capacity, stress, spike, uji integritas kuota, dan soak (1 jam). Untuk menunjukkan "sebelum dan sesudah perbaikan",
RushTix memiliki dua mode pembelian: `naive` (pola *check-then-act* tanpa transaksi) dan `safe` (transaksi atomik).

Hasil pengukuran:
- Kapasitas RushTix ±**300 pembelian/detik** (±1.500 request/detik termasuk cek kuota), dengan bottleneck **CPU aplikasi Node.js**.
- Pada lonjakan **3× kapasitas**, p95 waktu beli naik menjadi **2,3–5 detik** dan **40–51% percobaan beli tidak terlayani**,
  tanpa satu pun error 5xx. Sistem mengantre, bukan menolak.
- Waktu pulih setelah lonjakan bervariasi **9–150 detik** (median 69 detik).
- Pada uji integritas, mode `naive` menjual **520–523 tiket untuk 100 kursi** dan mengizinkan pembelian ganda,
  sedangkan mode `safe` selalu menjual **tepat 100 tiket**.
- Selama pengujian ditemukan juga bahwa **lingkungan uji bersama (Docker Desktop) mengalami gangguan I/O intermiten**,
  sehingga perbandingan tuning cache belum dapat disimpulkan.
- Soak test 60 menit (±3,1 juta request) **tidak menemukan memory leak maupun degradasi seiring waktu**, dan data tetap
  konsisten. Angka latensinya tidak sah karena CPU host direbut container project lain.

Penelitian ini menunjukkan bahwa masalah seperti pada kasus konser **dapat ditemukan, diukur, dan diperbaiki sebelum hari
penjualan** melalui performance testing.

**Kata kunci:** performance testing, spike test, Grafana k6, race condition, overselling, recovery time, SMQA

---

## 1. Pendahuluan

### 1.1 Latar Belakang

Penjualan tiket konser populer adalah contoh ekstrem dari **lonjakan trafik terjadwal**. Ribuan hingga jutaan orang
mengakses sistem pada detik yang sama untuk memperebutkan stok yang sangat terbatas. Masalah yang muncul bukan karena fitur
aplikasinya salah, tetapi karena sistem tidak sanggup menahan beban pada momen tersebut.

| Negara dan kasus | Apa yang terjadi | Sumber |
|---|---|---|
| **Amerika Serikat** · Taylor Swift "The Eras Tour", November 2022 | Ticketmaster melaporkan **3,5 miliar permintaan** ke sistem selama prapenjualan, **sekitar 4× rekor sebelumnya**, termasuk aktivitas bot. Penjualan diperlambat, sebagian ditunda, dan penjualan umum akhirnya dibatalkan. Lebih dari 2 juta tiket terjual dalam satu hari. | Ticketmaster; NBC News; LAist |
| **Inggris** · Oasis, Agustus 2024 | Sejumlah situs penjualan tiket terganggu saat penjualan dibuka. Penggemar kesulitan mengakses situs dan harus menunggu dalam antrean. | Sky News |
| **India** · Coldplay (Mumbai), September 2024 | BookMyShow dilaporkan terganggu **beberapa menit sebelum** tiket mulai dijual. | mid-day.com |

Dua hal menarik dari kasus-kasus ini:
1. **Permintaan jauh melebihi kapasitas.** Pada kasus Ticketmaster, trafiknya 4× rekor yang pernah dihadapi sistem.
2. **Beban sudah melonjak sebelum transaksi dimulai** (kasus India). Orang ramai memeriksa ketersediaan kursi menjelang
   pembukaan, lalu menyerbu tombol beli begitu waktunya tiba.

### 1.2 Proses Pemilihan Masalah

1. Tugas mata kuliah meminta mahasiswa mengangkat **masalah nyata** (*real problem*) sebagai dasar pengujian kualitas perangkat lunak.
2. Dipilih masalah **lonjakan trafik saat penjualan tiket konser dibuka**, karena:
   - terjadi berulang di beberapa negara dan terdokumentasi di media,
   - berkaitan langsung dengan kualitas non-fungsional (performa, skalabilitas, ketahanan) yang menjadi bagian SMQA,
   - bisa diuji secara kuantitatif dengan angka yang jelas.
3. **Sistem asli tidak boleh diuji.** Menguji sistem milik pihak lain tanpa izin sama dengan serangan (DoS). Karena itu
   dibangun sistem sendiri, **RushTix**, yang meniru alur penjualan tiket: cek ketersediaan kursi, jam buka penjualan,
   kuota per kategori, dan pembelian.
4. Yang ditiru dari kasus nyata adalah **pola trafiknya** (pra-buka → lonjakan → pemulihan) dan **rasio permintaan
   terhadap kapasitas**, bukan jumlah absolutnya.

### 1.3 Rumusan Masalah

| Kode | Pertanyaan |
|---|---|
| **Q1** | Berapa request per detik yang dapat ditangani RushTix sebelum pembelian melambat atau gagal? |
| **Q2** | Bagaimana perilaku sistem saat lonjakan, termasuk lonjakan **sebelum** penjualan dibuka? |
| **Q3** | Berapa lama sistem pulih setelah lonjakan berakhir? |
| **Q4** | Apakah kuota tiket tetap benar di bawah konkurensi tinggi (tanpa *overselling* dan tanpa pembelian ganda)? |

### 1.4 Tujuan

1. Mengukur kapasitas maksimum sistem penjualan tiket dengan angka yang dapat dipertanggungjawabkan.
2. Mengamati cara sistem gagal (melambat, error, atau crash) saat beban melebihi kapasitas.
3. Mengukur waktu pemulihan setelah lonjakan.
4. Membuktikan ada atau tidaknya *overselling* pada implementasi yang naif, serta efektivitas perbaikannya.
5. Menunjukkan bahwa masalah seperti kasus konser dapat dideteksi **sebelum** hari penjualan.

### 1.5 Manfaat

- **Akademik:** contoh penerapan seluruh jenis performance testing dalam satu studi kasus yang utuh.
- **Praktis:** metode dan alat (script, runner, dashboard, analisis) yang dapat dipakai ulang untuk sistem berkuota terbatas lain
  (pendaftaran bootcamp, kursi kuliah, flash sale).
- **Kualitas perangkat lunak:** memperlihatkan bahwa kebenaran fungsional (fitur "jalan") tidak menjamin kebenaran di bawah konkurensi.

### 1.6 Batasan Masalah

- Pembeli disimulasikan oleh k6. Server, database, dan hasil pengukuran adalah nyata.
- Skala pengujian jauh di bawah Ticketmaster. Yang ditiru adalah pola dan rasio beban.
- Pengujian dilakukan di satu laptop (k6 dan server di mesin yang sama).
- Tidak ada pembayaran, login, maupun kursi bernomor sungguhan. Konser dan artisnya fiktif ("Aurora Night Live").
- Aktivitas bot dan serangan tidak disimulasikan secara khusus.

---

## 2. Landasan Teori

### 2.1 Performance Testing

Performance testing adalah pengujian **non-fungsional** untuk mengetahui seberapa baik sistem bekerja ketika dipakai banyak
pengguna sekaligus. Pengujian fungsional bertanya *"apakah fitur ini benar?"*, sedangkan performance testing bertanya
*"apakah fitur ini tetap cepat, stabil, dan benar ketika diakses ribuan orang bersamaan?"*.

Empat aspek yang diukur:

| Aspek | Pertanyaan |
|---|---|
| Kecepatan | Berapa lama pengguna menunggu respons? |
| Kapasitas / skalabilitas | Berapa request per detik yang bisa ditangani sebelum melambat? |
| Stabilitas | Apakah sistem tetap benar dan tidak crash di bawah tekanan? |
| Pemulihan | Setelah beban turun, berapa lama sampai normal lagi? |

### 2.2 Jenis-jenis Performance Testing

| Jenis | Pola beban | Tujuan |
|---|---|---|
| Smoke test | Sangat kecil (1 VU) | Memastikan script dan sistem berjalan |
| Load test | Beban normal yang diharapkan | Mendapat baseline |
| Breakpoint / capacity test | Naik bertahap sampai gagal | Menemukan kapasitas maksimum |
| Stress test | Ditahan **di atas** batas | Melihat cara sistem gagal dan apakah pulih |
| Spike test | Naik **mendadak** (hitungan detik) | Meniru momen penjualan dibuka |
| Recovery test | Beban turun setelah lonjakan | Mengukur waktu pulih |
| Soak / endurance test | Beban sedang dalam waktu lama | Mendeteksi *memory leak* dan degradasi |
| Scalability test | Mengulang tes setelah perubahan sumber daya/konfigurasi | Mengukur dampak tuning |
| Concurrency / integrity test | Banyak request serentak pada data yang sama | Mendeteksi *race condition* |

Perbedaan tiga jenis yang mirip:
- **Capacity**: beban dinaikkan bertahap untuk **menemukan** batas.
- **Stress**: beban **ditahan di atas** batas itu untuk melihat cara sistem gagal.
- **Spike**: beban naik **mendadak**, meniru detik pembukaan penjualan.

### 2.3 Metrik Utama

| Metrik | Arti | Catatan |
|---|---|---|
| **Response time (p50/p95/p99)** | Persentil waktu respons. p95 = batas waktu yang dicapai 95% request | Rata-rata menyesatkan karena menyembunyikan pengguna yang menunggu lama |
| **Throughput** | Pekerjaan per detik (RPS, pembelian sukses/detik) | Throughput bisnis (pembelian sukses) lebih bermakna dari RPS mentah |
| **Error rate** | Persentase request gagal | Hanya 5xx dan timeout. 403/409 adalah perilaku bisnis yang benar |
| **Concurrency** | Jumlah pengguna virtual (VU) aktif | |
| **Resource utilization** | CPU, memori, koneksi database, antrean | Menjelaskan **mengapa** sistem melambat |
| **Recovery time** | Waktu dari akhir lonjakan sampai metrik normal | Harus didefinisikan secara konkret (lihat 3.7) |

### 2.4 Model Beban: Open vs Closed

- **Closed model**: setiap pengguna virtual menunggu respons sebelum mengirim request berikutnya. Saat server melambat,
  beban ikut "melunak" dengan sendirinya sehingga masalah tertutupi (*coordinated omission*).
- **Open model** (*arrival-rate*): request datang dengan laju tetap walaupun server melambat. Ini **lebih realistis untuk
  penjualan tiket**, karena fans tidak menunggu satu sama lain.

Jumlah VU yang dibutuhkan mengikuti **Little's Law**:

```
VU yang dibutuhkan ≈ laju request (req/detik) × waktu respons (detik)
```

Contoh: 400 req/s dengan respons 50 ms butuh ±20 VU. Jika respons melambat menjadi 2 detik, butuh ±800 VU.
Jika VU habis, k6 mencatat **dropped iterations**, yaitu request yang tidak sempat dikirim.

### 2.5 Service Level Objective (SLO)

SLO adalah target kualitas layanan yang terukur. Di k6, SLO ditulis sebagai **thresholds** sehingga setiap tes otomatis
berstatus PASS/FAIL. SLO yang dipakai di penelitian ini:

| SLO | Nilai |
|---|---|
| p95 cek kuota | < 500 ms |
| p95 pembelian | < 1.000 ms |
| Error (5xx + timeout) | < 1% |

### 2.6 Race Condition dan Overselling

*Race condition* terjadi saat hasil program bergantung pada urutan eksekusi request yang berjalan bersamaan.
Pada penjualan tiket, pola **check-then-act** berikut rawan:

```
1. Baca sisa kursi          → "sisa 1"   (dua request membaca bersamaan)
2. Jika ada, buat pesanan   → keduanya membuat pesanan
3. Kurangi sisa kursi       → sisa tercatat salah (lost update)
```

Akibatnya tiket terjual **melebihi kuota** (*overselling*) dan satu pengguna bisa membeli lebih dari sekali.
Solusi standar di basis data relasional:
- **Update atomik bersyarat:** `UPDATE ... SET sold = sold + 1 WHERE id = ? AND sold < quota`, lalu cek jumlah baris yang berubah.
- **Unique constraint:** `UNIQUE (concert_id, user_id)` mencegah pembelian ganda.
- **Transaksi:** pesanan dan pengurangan kuota berhasil atau gagal bersama.

### 2.7 Mengapa Simulasi Valid

Performance testing **selalu** berupa simulasi. Tidak ada perusahaan yang menunggu jutaan pengguna asli datang dulu.
Analoginya **uji tabrak mobil**: bonekanya tiruan, tetapi tabrakan dan kerusakan yang diukur nyata. Di penelitian ini:

| Bagian | Tiruan atau nyata? |
|---|---|
| Pembeli (VU k6), konser, skala trafik | Tiruan / diperkecil |
| Request HTTP, server, database, waktu respons, error, overselling | **Nyata (diukur)** |

---

## 3. Metodologi

### 3.1 Pendekatan Penelitian

Penelitian eksperimen kuantitatif dengan alur:

```
Masalah nyata → Ditiru (RushTix + pola trafik) → Masalah ditemukan → Diperbaiki → Dibuktikan dengan angka
```

Setiap pertanyaan penelitian dijawab oleh satu atau lebih skenario uji, dan setiap skenario menghasilkan data mentah,
ringkasan angka, dan status PASS/FAIL terhadap SLO.

### 3.2 Lingkungan Uji

| Komponen | Spesifikasi |
|---|---|
| Laptop | Windows 11, Intel Core 5 210H (8 core / 12 thread), RAM 16 GB |
| Kontainer | Docker Desktop (Docker Compose) |
| Aplikasi RushTix | Node.js 24 + Express 5, **dibatasi 1 CPU / 512 MB** |
| Database | PostgreSQL 16, **dibatasi 2 CPU / 1 GB**, pool koneksi aplikasi 10 |
| Load generator | Grafana k6 (container), **maksimal 6 CPU / 2.000 VU** |
| Monitoring | Prometheus + postgres-exporter + Grafana |

Batas CPU aplikasi disengaja: RushTix harus mencapai batasnya **sebelum** laptop kehabisan tenaga untuk menghasilkan beban.
Jika CPU k6 mendekati batasnya, run tersebut ditandai tidak valid.

### 3.3 Alat dan Alasan Pemilihan

| Alat | Peran | Alasan |
|---|---|---|
| **Grafana k6** | Load generator | Script JavaScript, executor *arrival-rate* (open model), scenarios paralel, thresholds PASS/FAIL |
| Node.js + Express | Aplikasi yang diuji | Satu bahasa dengan script k6, ringan, umum dipakai |
| PostgreSQL | Database | Mendukung transaksi, row lock, dan constraint untuk uji integritas |
| Prometheus | Penyimpanan metrik | Menampung metrik k6 (remote write) dan metrik server sekaligus |
| Grafana | Dashboard | Menampilkan p95 sisi pengguna berdampingan dengan CPU dan antrean database |
| Docker Compose | Orkestrasi | Seluruh lingkungan menyala dengan satu perintah dan dapat diulang |
| PowerShell + Node.js | Runner dan analisis | Satu perintah per run; analisis otomatis dari data mentah |

### 3.4 Arsitektur Sistem

```
                 ┌──────────────────── Docker Compose ────────────────────────┐
   Browser ────► │  app (RushTix, port 3000) ──────────► db (PostgreSQL 16)   │
   k6 ─────────► │   /api/*  /metrics  halaman web          ▲                 │
     │           │                                          │                 │
     │ metrik    │  prometheus ◄── scrape: app /metrics, postgres-exporter    │
     └─────────► │      ▲                                                     │
                 │  grafana (port 3001): dashboard "RushTix Load Test"        │
                 └────────────────────────────────────────────────────────────┘
   Hasil setiap run → results/<runId>/ (data mentah, ringkasan, analisis)
```

### 3.5 Sistem yang Diuji: RushTix

**Fitur:** satu konser fiktif ("Aurora Night Live", Nusantara Arena) dengan 1–3 kategori tiket (Festival Rp750.000,
CAT 1 Rp1.500.000, VIP Rp3.000.000), jam buka penjualan, hitung mundur, sisa kursi real-time, dan pembelian
(maksimal satu tiket per pengguna per konser).

**Endpoint:**

| Method | Path | Fungsi | Respons |
|---|---|---|---|
| GET | `/` | Halaman web | HTML |
| GET | `/api/concerts/:id` | **Cek kuota** | 200 |
| POST | `/api/orders` | **Beli tiket** `{ email, categoryId }` | 201 berhasil · 403 `SALE_NOT_OPEN` · 409 `SOLD_OUT` · 409 `ALREADY_PURCHASED` · 404 · 400 · 5xx |
| GET | `/api/health` | Cek hidup + koneksi DB | 200 / 503 |
| GET | `/metrics` | Metrik Prometheus | text |
| POST | `/api/admin/reset` | Reset dan seed data uji | 200 |

**Model data:** `concerts`, `ticket_categories (quota, sold)`, `users (email unik)`, `orders`.

**Dua mode pembelian:**

| | Mode `naive` ("sebelum diperbaiki") | Mode `safe` ("sesudah diperbaiki") |
|---|---|---|
| Langkah | 1) baca `quota, sold` → 2) cek pesanan lama → 3) INSERT pesanan → 4) `UPDATE sold = <nilai yang dibaca> + 1` | Satu transaksi: INSERT pesanan (dijaga `UNIQUE (concert_id, user_id)`) → `UPDATE sold = sold + 1 WHERE sold < quota` → COMMIT |
| Transaksi | Tidak ada | Ada |
| Delay buatan | **Tidak ada** (bug muncul alami) | - |
| Risiko | Overselling, beli ganda, *lost update* | - |

**Konfigurasi yang dapat diubah:** mode pembelian, ukuran pool koneksi, cache cek kuota (milidetik).

### 3.6 Desain Skenario Uji

**Aturan umum semua skenario:**
- Open model (`constant-arrival-rate` / `ramping-arrival-rate`) untuk semua tes beban.
- 403 dan 409 **tidak** dihitung sebagai error (`http.expectedStatuses(200, 201, 403, 409)`).
- Setiap request diberi tag `endpoint: availability | order` agar p95 dihitung terpisah.
- 1 iterasi = 1 request; timeout request 10 detik.
- Setiap pembelian di tes beban memakai **pengguna unik** (seed ±1,2× rencana pembelian), agar server benar-benar memproses pembelian.
- Setiap run dimulai dengan **reset data** sehingga kondisi awal sama.

**Cakupan jenis testing:**

| Jenis | Script | Status |
|---|---|---|
| Smoke | `smoke.js` | dijalankan |
| Load + baseline | `load.js` | dijalankan |
| Breakpoint / capacity | `capacity.js` | dijalankan (3×) |
| Stress + recovery | `stress.js` | dijalankan |
| Spike + recovery | `spike.js` | dijalankan (3× + varian 4×) |
| Concurrency / integrity | `quota.js` | dijalankan (naive 3×, safe 3×, varian besar) |
| Scalability (tuning) | capacity + spike dengan cache | dijalankan, **tidak meyakinkan** (lihat 5.7) |
| Soak / endurance | `soak.js` | dijalankan 1× (60 menit); ketahanan sah, latensi terganggu lingkungan (lihat 5.8) |
| Volume | - | di luar cakupan |

**Rincian beban tiap skenario:**

| Skenario | Pola | Kuota |
|---|---|---|
| Smoke | 1 VU, 1 iterasi: health → cek kuota → beli sebelum buka (403) → beli (201) → beli lagi (409) → email tak dikenal (404) | 1.000/kategori |
| Load | 20 cek kuota/s + 5 beli/s selama 5 menit (1 menit pertama = warm-up) | sangat besar |
| Capacity | Bertangga: beli 50 → 100 → … → 500/s, cek kuota 4× laju beli; tiap anak tangga naik 10 detik lalu ditahan 60 detik; berhenti otomatis bila error > 10% | sangat besar |
| Stress | Beli 0 → 0,5C (2 menit) → 1,5C (2 menit) → **tahan 1,5C 5 menit** → 0,2C (30 detik) → amati 5 menit; cek kuota 4× | sangat besar |
| Spike | 4 fase (tabel di bawah) | sangat besar |
| Quota | 100 kursi, 500 pembeli unik + 50 percobaan beli kedua (550 VU) menembak tepat 0,2 detik setelah jam buka | 100 |
| Quota besar | 1.000 kursi, 10.000 pembeli unik, ditembakkan 2.000 request/detik | 1.000 |

**Pola spike (skenario inti kasus konser), dengan C = 300:**

| Fase | Waktu | Cek kuota | Beli | Meniru |
|---|---|---|---|---|
| 1. Normal | 0–120 dtk | 20/s | 0 | hari biasa |
| 2. Pra-buka | 120–240 dtk | naik ke **5×C = 1.500/s** | 10/s (dapat 403) | BookMyShow/Coldplay |
| 3. Buka | 240–300 dtk | tetap 1.500/s | **0 → 3×C = 900/s dalam 10 detik**, tahan 50 detik | Ticketmaster/Oasis |
| 4. Pemulihan | 300–605 dtk | 20/s | 5/s | diukur: kapan normal lagi |

```
 req/s
   ▲                  ╔════╗  ← beli melonjak dalam 10 detik (3× kapasitas)
   │           ┌──────╫────╫─┐  ← cek kuota setara kapasitas penuh
   │           │      ║    ║ │
   │───────────┘ ·····╝    ╚═╪═══════════════════  ← kembali normal, diukur pemulihannya
   └──────────────────────────────────────────────► waktu
    0        2 mnt      4  5 mnt                10 mnt
    [Normal] [Pra-buka] [Buka] [Pemulihan]
             ····· = fans yang menekan beli terlalu dini → 403
```

**Kekuatan beban relatif terhadap kapasitas.** Skala Ticketmaster (3,5 miliar request) tidak mungkin ditiru di laptop.
Yang ditiru adalah **rasio permintaan terhadap kapasitas**: kapasitas RushTix diukur dulu (C), lalu lonjakan diberikan
3× C (default) dan 4× C (meniru "4× rekor" Ticketmaster).

**Volume pengujian (rencana k6):**

| Skenario | VU | Request direncanakan |
|---|---|---|
| Smoke | 1 | 6 |
| Load | ±5 aktif (maks 100) | 7.500 |
| Capacity | sampai 2.000 | ±950.000 per run |
| Stress | sampai 2.000 | ±1,03 juta |
| Spike 3× C | sampai 2.000 | ±314.000 |
| Quota | 550 (tetap) | 550 |
| Quota besar | sampai 2.000 | 10.000 |
| Soak | sampai 2.000 | ±3,51 juta (975 request/detik × 60 menit) |

### 3.7 Definisi Metrik Turunan

| Metrik | Definisi |
|---|---|
| **C (kapasitas)** | Laju beli (order/detik) pada anak tangga **terakhir sebelum kegagalan pertama** yang memenuhi semua SLO dan dropped ≤ 1% request yang direncanakan |
| **Recovery time** | Detik sejak lonjakan berakhir sampai latensi kembali normal: p95 jendela 10 detik ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, **bertahan 30 detik**. Lebar jendela tidak ikut dihitung |
| **Offered vs served** | Offered = request yang direncanakan k6; served = request yang terlayani tanpa error. Selisihnya = "tidak terlayani" (dropped + timeout) |
| **Validitas run** | Run ditandai tidak valid bila CPU container k6 ≥ 90% batasnya selama 3 sampel berturut-turut |

### 3.8 Rencana Eksperimen

| # | Run | Jenis | Mode | Pertanyaan |
|---|---|---|---|---|
| 1 | smoke | smoke | safe | sistem siap? |
| 2 | load | load + baseline | safe | angka normal |
| 3 | capacity (3×) | breakpoint | safe | Q1 |
| 4 | stress | stress + recovery | safe | Q2, Q3 |
| 5 | spike (3× + 4× C) | spike + recovery | safe | Q2, Q3 |
| 6 | quota (3× + besar) | concurrency | naive | Q4 "sebelum" |
| 7 | quota (3× + besar) | concurrency | safe | Q4 "sesudah" |
| 8 | capacity + spike dengan cache | scalability | safe | dampak tuning |
| 9 | soak (60 menit, 0,65 × kapasitas) | soak / endurance | safe | degradasi jangka panjang |

Run yang menjadi jawaban utama diulang **3 kali** dan dilaporkan median-nya.

### 3.9 Prosedur dan Pengumpulan Data

Setiap run dijalankan dengan satu perintah, misalnya:

```powershell
.\scripts\run-test.ps1 -Test spike -K6Env @{C=300} -Baseline results\20261203-213632_load_safe
```

Runner otomatis:
1. menyiapkan stack Docker dengan mode/konfigurasi yang diminta dan menunggu aplikasi sehat,
2. mencatat CPU/RAM semua container setiap 5 detik,
3. menjalankan k6 (reset data di awal, data mentah ke CSV, metrik ke Prometheus),
4. menyimpan konfigurasi dan versi kode (commit git),
5. khusus quota, memverifikasi kuota langsung di PostgreSQL (`verify-quota.sql`),
6. menghitung analisis (`analysis.md`): tabel per endpoint/fase/anak tangga, C, recovery time, offered vs served.

Isi folder setiap run: `analysis.md`, `analysis.json`, `summary.json`, `meta.json`, `config.json`, `docker-stats.jsonl`,
`k6.log`, `verify.txt` (quota), dan `raw.csv.gz` (data mentah per request).

---

## 4. Implementasi dan Penjaminan Kualitas Alat Uji

Karena angka hasil akan dipresentasikan, **alat ukurnya sendiri juga harus diuji**. Prinsip yang dipakai:
*test-driven development* (test ditulis dan dilihat gagal sebelum kode dibuat).

### 4.1 Struktur Project

```
app/            aplikasi RushTix (src, halaman web, schema SQL, test)
tests/k6/       7 skenario k6 + library bersama + test helper
scripts/        run-test.ps1 (runner), analyze.js (analisis), verify-quota.sql
monitoring/     konfigurasi Prometheus dan dashboard Grafana
results/        hasil setiap run (bukti)
docs/           desain, rencana, hasil eksperimen, dokumentasi ini
```

### 4.2 Pengujian Aplikasi (40 test otomatis)

| Area | Contoh yang diuji |
|---|---|
| Konfigurasi | default, membaca env, menolak nilai tidak valid |
| Reset & seed | jumlah kategori/kuota/user, constraint unik hanya di mode safe, email user ≥ 100.000 tidak terpotong, jam buka dihitung setelah seed |
| Cek kuota | sisa kursi benar, 404 untuk ID tidak valid, cache kedaluwarsa dan dibersihkan saat reset, *single-flight* |
| Pembelian | **30 pembeli paralel untuk 10 kursi → tepat 10 pesanan**, user sama 10× paralel → 1 pesanan, 403/404/400/500 sesuai kondisi, mode naive benar bila berurutan |
| Metrik | metrik HTTP, pool koneksi, hasil order, event loop |

### 4.3 Pengujian Alat Ukur (21 test otomatis)

| Area | Contoh |
|---|---|
| Klasifikasi respons k6 | 201 = sukses; 409 SOLD_OUT; 409 ALREADY_PURCHASED; 403; 5xx; timeout |
| Perencanaan beban | email unik, jumlah iterasi rencana (luas trapesium), anak tangga capacity |
| Analisis | persentil, statistik jendela, **recovery time** (pulih, tidak pulih, error menunda, noise kecil diabaikan), **pemilihan C** (berhenti di kegagalan pertama, dropped > 1%), deteksi k6 jenuh |

### 4.4 Validasi Skenario

Setiap skenario dijalankan dulu dalam **versi pendek (dry run)** untuk memastikan script, fase, klasifikasi, dan analisis
berjalan benar sebelum eksperimen sesungguhnya. Contoh hasil dry run spike: 190 percobaan beli dini ditolak 403 di fase
pra-buka dan 0 respons tak terduga.

### 4.5 Masalah yang Ditemukan Selama Pengembangan

Bagian ini relevan langsung dengan **penjaminan kualitas**: beberapa cacat ditemukan pada alat ukur dan metodologi,
bukan hanya pada aplikasi. Semua tercatat di `CHANGELOG_FIXES.md`.

| # | Gejala | Akar masalah | Perbaikan | Pelajaran |
|---|---|---|---|---|
| 1 | Sistem sehat dilaporkan "tidak pulih" | Batas 1,2× baseline terlalu sensitif untuk baseline beberapa ms (selisih 4 ms dianggap degradasi) | Batas = maks(1,2× baseline, baseline + 50 ms) | Ambang relatif terhadap angka sangat kecil butuh toleransi absolut |
| 2 | Penjualan dibuka 2,19 detik setelah reset, bukan 5 detik | `now()` PostgreSQL = awal transaksi; seed 400 ribu user memakan waktu di dalam transaksi | Jam buka dihitung setelah seed (`clock_timestamp()`) | Waktu "sekarang" di transaksi panjang harus memakai jam sebenarnya |
| 3 | Hasil tuning cache tampak katastrofik (p95 10 detik di beban ringan) | **Bukan cache** (dibuktikan uji A/B/A). Disk VM Docker yang dipakai bersama project lain macet secara intermiten | Opsi `-FreshDb`, run berpasangan, run pertama ditandai TIDAK SAH | Hasil ekstrem harus diulang dengan satu variabel berubah sebelum disimpulkan; ukur juga lingkungan tanpa beban |
| 4 | (Temuan review) C bisa salah pilih, recovery kelebihan 10 detik, cache memicu query berlipat | Pemilihan maksimum tanpa urutan; jendela pengukuran ikut terhitung; cache tanpa *single-flight* | C = anak tangga terakhir sebelum gagal; recovery dikoreksi; cache menyimpan *promise* | Metrik yang menjadi jawaban penelitian harus diuji dengan data "tidak ideal" |

### 4.6 Code Review Akhir

Seluruh kode diperiksa oleh reviewer independen. Hasilnya: **0 temuan kritis**, 5 temuan penting (semuanya diperbaiki dan
diverifikasi dengan test), dan 13 temuan minor yang dicatat untuk perbaikan berikutnya (tidak memengaruhi angka utama).
Reviewer mengonfirmasi:
- transaksi mode `safe` benar di bawah konkurensi,
- mode `naive` adalah versi "sebelum" yang jujur (tanpa delay buatan),
- 403/409 tidak masuk perhitungan error.

---

## 5. Hasil

### 5.1 Run 1 — Smoke (`20261203-213614_smoke_safe`)

7/7 pemeriksaan lolos: health, cek kuota, 403 sebelum buka, 201 setelah buka, 409 beli ganda, 404 email tak dikenal.

### 5.2 Run 2 — Load / Baseline (`20261203-213632_load_safe`)

| Endpoint | p50 | p95 | p99 | Error |
|---|---|---|---|---|
| Cek kuota | 1,6 ms | **2,3 ms** | 2,7 ms | 0% |
| Beli | 6,8 ms | **8,7 ms** | 16,2 ms | 0% |

1.500 dari 1.500 pembelian sukses. Angka p95 ini menjadi **baseline**.

### 5.3 Run 3 — Capacity (3 ulangan)

| Laju beli (+ cek kuota 4×) | p95 beli run 1 | run 2 | run 3 |
|---|---|---|---|
| 200/s (+800/s) | 4,4 ms | 4,4 ms | 4,2 ms |
| 250/s (+1.000/s) | 6,5 ms | 7,1 ms | 21,5 ms |
| 300/s (+1.200/s) | **863 ms** | 41 ms | 32 ms |
| 350/s (+1.400/s) | 1.138 ms | **1.472 ms** | **978 ms** |
| 500/s (+2.000/s) | 1.687 ms | 1.459 ms | 1.318 ms |
| **C** | **250** | **300** | **300** |

- **C = 300 pembelian/detik** (median), setara ±1.500 request/detik.
- Titik patahnya sangat tajam: dalam satu anak tangga, p95 melompat dari puluhan milidetik ke ±1 detik.
- Tidak ada satu pun error 5xx atau timeout. Di atas C, k6 tidak sempat mengirim sebagian request
  (dropped 3.716 → 70.904 per anak tangga) karena semua VU menunggu respons yang lambat.

**Analisis bottleneck (data Prometheus):**

| Laju beli | CPU aplikasi | Antrean pool database |
|---|---|---|
| 200–250/s | 0,69 core | 0 |
| 300/s | 0,93–0,94 core | 127–289 (sesaat) |
| ±320/s ke atas | **1,00 core (mentok)** | **±1.300** |

Bottleneck utama adalah **CPU satu proses Node.js** (batas container 1 core). Antrean pool database (10 koneksi)
adalah gejala lanjutan. Event loop lag p99 maksimal 102 ms.

### 5.4 Run 4 — Stress (`20261203-221832_stress_safe`, C = 300)

| Fase | p95 cek kuota | p95 beli | Beli sukses/detik | Error |
|---|---|---|---|---|
| Naik (0–240 dtk) | 994 ms | 1.024 ms | 184,5 | 0% |
| **Tahan di atas batas** (240–540) | **1.268 ms** | **1.381 ms** | 439,8 | 0% |
| Turun (540–570) | 5.531 ms | 5.811 ms | 247,9 | 0% |
| Pemulihan (570–870) | 3,5 ms | 7,6 ms | 59,9 | 0% |

- **Recovery time: 18 detik.**
- Cara sistem gagal: **melambat** (mengantre), bukan crash dan bukan error 5xx.
- p95 tertinggi justru di fase "turun" (5,8 detik), saat antrean yang menumpuk sedang dikosongkan.
- 1,96% percobaan beli tidak terlayani.

### 5.5 Run 5 — Spike Pola Konser (C = 300, puncak 900 beli/detik)

| Fase | Meniru | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| Normal: p95 cek kuota | hari biasa | 2,9 ms | 2,7 ms | 2,6 ms |
| **Pra-buka: p95 cek kuota** | BookMyShow/Coldplay | **930 ms** | **970 ms** | **1.083 ms** |
| Buka: p95 beli | Ticketmaster/Oasis | 2.908 ms | 2.909 ms | 4.965 ms |
| Percobaan beli saat buka | | 53.263 | 53.263 | 53.263 |
| Beli sukses | | 31.815 (59,7%) | 25.940 (48,7%) | 26.391 (49,5%) |
| **Tidak terlayani** | fans gagal masuk | **40,3%** | **51,3%** | **50,5%** |
| Beli terlalu dini (403) | | 1.190 | 1.191 | 1.191 |
| Error 5xx / timeout | | 0 / 0 | 0 / 0 | 0 / 1 |
| **Recovery time** | | **9 dtk** | **69 dtk** | **150 dtk** |

**Varian 4× C (1.200 beli/detik):**
- p95 beli saat buka **9.999 ms**, menyentuh batas timeout 10 detik.
- **3.760 timeout**.
- Hanya **25,5%** percobaan beli yang sukses.
- Recovery 85 detik.

Pada 4× C sistem mulai benar-benar "tidak bisa diakses" (timeout), mirip keluhan pada kasus Oasis.

### 5.6 Run 6–7 — Integritas Kuota (100 kursi, 550 percobaan serentak)

| Run | Mode | Tiket terjual | Melebihi kuota | User beli ganda | `sold` cocok? | Verifikasi DB |
|---|---|---|---|---|---|---|
| 1 | naive | **522** | 422 | 22 | tidak | **FAIL** |
| 2 | naive | **520** | 420 | 20 | tidak | **FAIL** |
| 3 | naive | **523** | 423 | 23 | tidak | **FAIL** |
| 1 | safe | **100** | 0 | 0 | ya | **PASS** |
| 2 | safe | **100** | 0 | 0 | ya | **PASS** |
| 3 | safe | **100** | 0 | 0 | ya | **PASS** |
| Besar (1.000 kursi) | naive | **4.202** | 3.202 | 0 | tidak | **FAIL** |
| Besar (1.000 kursi) | safe | **1.000** | 0 | 0 | ya | **PASS** |

- Mode naive menjual tiket **5× lebih banyak dari kursinya**, tanpa delay buatan apa pun.
- Kolom `sold` di mode naive juga tidak cocok dengan jumlah pesanan (*lost update*). Pada salah satu uji coba, `sold` hanya tercatat 3.
- Semua run kuota: 0 error 5xx, 0 timeout.

### 5.7 Run 8 — Tuning Cache (Scalability): Tidak Meyakinkan

Tuning yang dipilih berdasarkan bukti bottleneck adalah **cache cek kuota 1 detik**:
- CPU sudah penuh, jadi menambah koneksi database tidak menambah kapasitas.
- 80% trafik adalah cek kuota.
- Kebenaran kuota tidak terpengaruh, karena pembelian tidak memakai cache.

Yang terjadi:
1. **Percobaan pertama** tampak katastrofik: p95 beli ±10 detik bahkan di 50 beli/detik.
2. **Investigasi A/B/A** pada beban ringan yang sama (50 beli + 200 cek/detik):

   | Urutan | Cache | p95 beli | Error |
   |---|---|---|---|
   | A | 1.000 ms | ±10 detik | 25% |
   | B | 0 | 123 ms | 0% |
   | A lagi | 1.000 ms | 115 ms | 0% |

   Kesimpulannya: **cache bukan penyebab**.
3. **Pengukuran lingkungan tanpa beban uji** (pgbench 90 detik): commit PostgreSQL turun dari 1.400–2.600/detik menjadi
   **200–440/detik selama ±25 detik**. Disk VM Docker macet secara intermiten. Di host yang sama berjalan container
   project lain (cluster Kubernetes kind dan PostgreSQL lain).
4. **Run ulang berpasangan** (semua dengan database baru) tetap menghasilkan pola acak.

Yang **dapat** disimpulkan:
- Cache **konsisten** mempercepat cek kuota: p95 pra-buka **1,6–4,7 ms** dengan cache, dibanding 10–1.083 ms tanpa cache.
- Dampak cache terhadap **kapasitas pembelian belum dapat disimpulkan**, karena tertutup oleh gangguan I/O lingkungan.

### 5.8 Run 9 — Soak / Endurance (60 menit)

Beban konstan **60 menit**: 195 beli/detik + 780 cek kuota/detik = 975 request/detik, yaitu 0,65 × kapasitas
(±1.500 request/detik). Tujuannya bukan mencari batas, tetapi melihat apakah sistem **memburuk seiring waktu**
(*memory leak*, koneksi bocor, latensi merayap naik). Database dibuat baru sebelum run (`-FreshDb`).

| Endpoint | Request terkirim | p50 | p95 | Error (timeout) | Sukses/detik |
|---|---|---|---|---|---|
| Cek kuota | 2.394.937 | 783 ms | 1.975 ms | 0,75% | 660 (rencana 780) |
| Beli | 675.680 | 922 ms | 4.789 ms | 2,59% | 183 (rencana 195) |

Tren per blok 10 menit:

| Menit | p95 cek kuota | p95 beli | Timeout beli | CPU app | RAM app |
|---|---|---|---|---|---|
| 0–10 | 9.991 ms | 10.000 ms | 13.485 | 81% | 135 MiB |
| 10–20 | 1.716 ms | 1.953 ms | 85 | 96% | 137 MiB |
| 20–30 | 1.565 ms | 1.669 ms | 0 | 98% | 133 MiB |
| 30–40 | 1.446 ms | 1.572 ms | 0 | 95% | 130 MiB |
| 40–50 | 1.653 ms | 1.743 ms | 0 | 97% | 138 MiB |
| 50–60 | 2.946 ms | 6.637 ms | 3.906 | 80% | 138 MiB |

**Ketahanan (tujuan utama soak): tidak ada degradasi.**
- **Tidak ada memory leak.** RAM aplikasi bergerak di 128–147 MiB (batas 512 MiB) tanpa tren naik selama 60 menit.
- **Latensi tidak merayap naik.** p95 beli di menit 10–50 datar (1,57–1,95 detik), padahal tabel pesanan tumbuh menjadi
  675.680 baris.
- **0 error 5xx, tidak ada crash.** Semua timeout terjadi di menit 0–11 dan 56–57. Menit 12–55 (44 menit berturut-turut)
  tanpa timeout.
- **Data konsisten.** 675.680 pesanan = kolom `sold` 675.680, tanpa pembelian ganda.
- **Timeout bukan berarti gagal membeli.** 17.476 pembelian yang timeout di sisi pembeli (>10 detik) ternyata **tetap
  tercatat** (658.204 sukses + 17.476 timeout = 675.680 pesanan). Pembeli melihat "gagal", padahal tiketnya sudah
  terbeli. Sistem tiket perlu halaman "cek status pesanan".

**Mengapa SLO tetap gagal pada beban 65%: gangguan lingkungan.**
- Pada menit 10–55, CPU aplikasi 95–100% untuk 975 request/detik. Pada Run 3, beban 1.000 request/detik hanya butuh
  60–70% CPU. Biaya CPU per request ±1,4–1,6× lebih mahal (dibanding Run 3 dan menit 58).
- Sepanjang soak, cluster Kubernetes milik project lain (`task-tracker-control-plane`) memakai **45–65% CPU**
  (saat Run 3 ±25–35%). Di menit 56 container itu melonjak ke 242%, lalu turun ke ±25%. **Di menit 58 RushTix
  melayani beban yang sama dengan CPU ±60% dan p95 beli 6 ms**, memenuhi SLO.
- Menit 0–1, 5–7, 56–57, dan 59 menunjukkan pola macet I/O yang sama dengan Run 8: CPU turun, latensi naik.

**Kesimpulan Run 9:** **sah untuk ketahanan** (tanpa leak, tanpa degradasi, data konsisten), tetapi angka latensinya
**tidak sah** karena CPU host direbut container lain (bukti kedua gangguan lingkungan, setelah Run 8).

---

## 6. Pembahasan

### 6.1 Jawaban Pertanyaan Penelitian

| | Jawaban |
|---|---|
| **Q1** | RushTix menangani hingga **±300 pembelian/detik** (±1.500 request/detik) sebelum melanggar SLO. Batasnya adalah CPU satu proses Node.js. |
| **Q2** | Pada lonjakan 3× kapasitas, sistem **tidak error, tetapi mengantre**: p95 beli 2,3–5 detik dan 40–51% percobaan beli tidak terlayani. Pada 4× kapasitas muncul ribuan timeout. Lonjakan pra-buka melanggar SLO di 3 run pagi tetapi tidak pada run malam, sehingga belum dapat disimpulkan secara kokoh. |
| **Q3** | Waktu pulih bervariasi: **9–150 detik** pada spike (median 69 detik), **18 detik** pada stress, 85 detik pada 4× C. Variasinya bergantung pada panjang antrean yang tersisa. |
| **Q4** | Implementasi naif **tidak aman**: 520–523 tiket terjual untuk 100 kursi dan terjadi pembelian ganda. Implementasi transaksi atomik + constraint unik **selalu tepat**. |

### 6.2 Kaitan dengan Kasus Nyata

| Kasus | Gejala di dunia nyata | Gejala yang direproduksi di RushTix |
|---|---|---|
| Ticketmaster (Taylor Swift) | Permintaan 4× rekor, sistem kewalahan, penjualan diperlambat/ditunda | Di 3–4× kapasitas, setengah sampai tiga perempat percobaan beli tidak terlayani. Kapasitas diketahui **sebelum** hari-H |
| Oasis | Situs sulit diakses, pengguna terjebak antrean | Sistem mengantre (p95 detik), dan pada 4× C muncul timeout = "situs tidak bisa diakses" |
| Coldplay (BookMyShow) | Gangguan sebelum penjualan dibuka | Pada 3 run pagi, cek kuota saja sudah melanggar SLO di fase pra-buka. Cache cek kuota terbukti menurunkan p95 fase ini ke 1,6–4,7 ms |
| Semua kasus | Stok terbatas diperebutkan | Tanpa perbaikan, stok terjual melebihi kuota (*overselling*) |

### 6.3 Tingkat Keandalan Temuan

| Temuan | Status | Alasan |
|---|---|---|
| Overselling di mode naive, tepat di mode safe | **Kokoh** | 8/8 run konsisten; soal kebenaran data, bukan kecepatan |
| Kapasitas ±300 order/s, bottleneck CPU Node | **Kokoh** | 3/3 run konsisten + bukti CPU dari Prometheus |
| Lonjakan 3× C: lambat dan 40–51% tidak terlayani, tanpa 5xx | **Kokoh** | 4/4 run spike tanpa cache |
| Cache mempercepat cek kuota | **Kokoh** | Semua run dengan cache |
| Recovery time | **Bervariasi** (5–150 dtk) | Bergantung antrean sisa dan gangguan I/O |
| Pra-buka saja melanggar SLO | **Tidak kokoh** | 3 run pagi ya, 1 run malam tidak |
| Cache menaikkan kapasitas pembelian | **Belum dapat disimpulkan** | Tertutup gangguan lingkungan |
| Tidak ada memory leak / degradasi selama 1 jam | **Kokoh** | RAM datar, p95 datar, data konsisten (Run 9) |
| Latensi soak (p95 beli 4,8 dtk pada 65% C) | **Tidak sah** | CPU host direbut container lain; saat container itu tenang, p95 beli 6 ms |

### 6.4 Ancaman terhadap Validitas

| Jenis | Ancaman | Mitigasi |
|---|---|---|
| Internal | k6 dan server di laptop yang sama | Aplikasi dibatasi 1 CPU; CPU k6 dipantau (maks 298% dari batas 600%, tidak ada run yang jenuh) |
| Internal | Lingkungan Docker dipakai bersama project lain: disk macet intermiten (Run 8) dan CPU direbut (Run 9) | Uji A/B/A, pgbench tanpa beban, run berpasangan, CPU semua container dicatat, temuan dipisahkan kokoh vs tidak |
| Internal | Angka di atas kapasitas dipengaruhi batas 2.000 VU | Dijelaskan dalam interpretasi: "tidak terlayani" = pengguna yang tidak mendapat giliran |
| Konstruk | Definisi recovery time dan C memengaruhi angka | Definisi ditulis eksplisit, diuji dengan test otomatis, dan ditinjau reviewer |
| Eksternal | Skala jauh di bawah sistem nyata | Yang ditiru adalah pola dan rasio beban terhadap kapasitas |
| Eksternal | Aplikasi tunggal tanpa replika/cache terdistribusi | Hasil berlaku untuk arsitektur sederhana; arsitektur produksi perlu diuji ulang |

### 6.5 Rekomendasi untuk Sistem Penjualan Tiket

| Temuan | Rekomendasi | Padanan di industri |
|---|---|---|
| Overselling pada pola check-then-act | Update kuota atomik bersyarat + constraint unik + transaksi | Praktik standar sistem inventori |
| Kapasitas dibatasi CPU satu proses | Jalankan beberapa proses/instance aplikasi (cluster/horizontal scaling) | Autoscaling di cloud |
| Di atas kapasitas sistem mengantre sampai timeout | **Antrean virtual** (*waiting room*) dan pembatasan masuk; tolak cepat (503) daripada membuat pengguna menunggu 10 detik | Antrean Ticketmaster dan situs tiket Oasis |
| Trafik cek kuota sangat besar menjelang pembukaan | **Cache** data ketersediaan (terbukti menurunkan p95 cek kuota ke 1,6–4,7 ms) | Mencegah kasus BookMyShow |
| Trafik berlebih dari pengguna yang sama | Rate limiting per pengguna/IP | Mitigasi bot (kasus Ticketmaster) |
| Kapasitas baru diketahui saat hari-H | Performance testing rutin sebelum setiap penjualan besar | Uji beban sebelum peluncuran |

---

## 7. Kesimpulan dan Saran

### 7.1 Kesimpulan

1. Pola kegagalan pada kasus Ticketmaster, Oasis, dan BookMyShow **dapat direproduksi** pada sistem sederhana dengan
   memberikan beban yang melebihi kapasitasnya.
2. Kapasitas RushTix terukur ±**300 pembelian/detik**. Di atas titik itu, waktu respons melonjak dari milidetik ke detik
   dalam satu langkah beban. Bottleneck-nya adalah CPU aplikasi.
3. Saat lonjakan 3–4× kapasitas, sistem **tidak menolak dengan error, tetapi mengantre**. Akibatnya **40–75% percobaan beli
   tidak terlayani**, dan pada 4× kapasitas pengguna mulai mengalami timeout.
4. Waktu pulih setelah lonjakan **bervariasi** (9–150 detik), karena bergantung pada panjang antrean yang tersisa.
5. Implementasi naif menghasilkan **overselling 5×** (520+ tiket untuk 100 kursi) dan pembelian ganda.
   Perbaikan dengan transaksi atomik dan constraint unik **terbukti tepat 100%** di semua pengujian.
6. Kualitas hasil pengukuran bergantung pada kualitas **alat ukur dan lingkungan uji**. Penelitian ini menemukan dan
   memperbaiki cacat pada definisi metrik, serta mendeteksi gangguan lingkungan yang membuat satu eksperimen tidak sah.
7. Selama 1 jam beban konstan (soak), RushTix **tidak mengalami memory leak maupun degradasi**, dan data tetap konsisten
   setelah 675.680 pembelian. Soak juga menunjukkan bahwa pembelian yang timeout di sisi pembeli bisa tetap tercatat
   di server.

### 7.2 Pesan Utama (*Take-home Message*)

> **Kapasitas sistem harus diukur sebelum hari peluncuran, bukan ditemukan saat hari peluncuran.**
> Dengan performance testing, batas kapasitas, cara sistem gagal, dan cacat seperti overselling dapat diketahui lebih awal,
> sehingga antrean virtual, cache, rate limiting, dan perbaikan transaksi dapat disiapkan sebelum penjualan dibuka.

### 7.3 Saran Penelitian Lanjutan

1. Ulangi eksperimen tuning (Run 8) di lingkungan yang tenang (container lain dihentikan, database baru setiap run).
2. Uji arsitektur yang lebih dekat dengan produksi: beberapa instance aplikasi, cache terdistribusi, dan antrean virtual.
3. Tambahkan simulasi bot dan uji efektivitas rate limiting.
4. Ulangi soak test di lingkungan tenang untuk mendapatkan angka latensi jangka panjang yang sah.
5. Gunakan load generator di mesin terpisah agar beban yang lebih besar dapat dihasilkan.

---

## Lampiran

### A. Saran Struktur Presentasi (PPT, ±15 slide)

| Slide | Isi | Sumber di dokumen ini |
|---|---|---|
| 1 | Judul, nama, mata kuliah | Judul |
| 2 | Masalah nyata: 3 kasus konser (tabel + foto/logo berita) | 1.1 |
| 3 | Rumusan masalah Q1–Q4 | 1.3 |
| 4 | Apa itu performance testing + jenis-jenisnya | 2.1–2.2 |
| 5 | Kenapa simulasi (analogi uji tabrak) + batasan | 2.7, 1.6 |
| 6 | RushTix: tampilan web + arsitektur | 3.4–3.5 |
| 7 | Mode naive vs safe (sebelum/sesudah) | 3.5 |
| 8 | Skenario spike pola konser (grafik 4 fase) | 3.6 |
| 9 | Hasil capacity: grafik p95 per anak tangga, C = 300 | 5.3 |
| 10 | Bottleneck: CPU vs antrean pool (screenshot Grafana) | 5.3 |
| 11 | Hasil spike: 40–51% tidak terlayani, 4× C → timeout | 5.5 |
| 12 | Hasil kuota: 522 tiket untuk 100 kursi vs tepat 100 | 5.6 |
| 13 | Temuan kualitas alat ukur dan lingkungan (Fix #1–#4, Run 8) | 4.5, 5.7 |
| 14 | Rekomendasi (waiting room, cache, rate limit, transaksi atomik) | 6.5 |
| 15 | Kesimpulan + pesan utama | 7.1–7.2 |
| cadangan | Soak 1 jam: RAM datar, tidak ada degradasi, timeout ≠ gagal beli | 5.8 |

Tips visual:
- Ambil screenshot dashboard Grafana (`http://localhost:3001/d/rushtix`) saat menjalankan spike.
- Grafik capacity paling kuat ditampilkan sebagai garis p95 vs laju beli, dengan garis SLO 1.000 ms.
- Untuk slide kuota, cukup dua angka besar: **522** vs **100**.

### B. Kerangka Paper (format IMRaD)

| Bagian paper | Bagian dokumen ini |
|---|---|
| Abstract | Abstrak |
| Introduction | 1.1–1.5 |
| Related Work / Theory | 2 |
| Method | 3 dan 4 |
| Results | 5 |
| Discussion | 6 |
| Conclusion | 7 |
| Threats to Validity | 6.4 |
| References | Lampiran G |

### C. Pertanyaan yang Mungkin Diajukan Dosen

| Pertanyaan | Jawaban singkat |
|---|---|
| Ini kan cuma simulasi? | Pembeli dan skalanya disimulasikan, tetapi server, database, dan semua angka diukur nyata. Sama seperti uji tabrak mobil. |
| Kenapa tidak menguji situs tiket asli? | Menguji sistem orang lain tanpa izin sama dengan serangan DoS dan melanggar etika/hukum. |
| Kenapa skalanya kecil? | Yang ditiru adalah rasio beban terhadap kapasitas (3–4× C), bukan jumlah absolut. |
| Kenapa p95, bukan rata-rata? | Rata-rata menyembunyikan pengguna yang menunggu lama. |
| Kenapa 409 tidak dihitung error? | "Kuota habis" dan "sudah membeli" adalah jawaban yang benar secara bisnis. |
| Kenapa uji kapasitas dan uji kuota dipisah? | Kalau kuota kecil, setelah habis server hanya menjawab "habis" yang sangat murah, sehingga kapasitas terlihat tinggi palsu. |
| Apakah overselling-nya direkayasa? | Tidak. Mode naive tidak memakai delay buatan. Bug muncul alami dari pola check-then-act. |
| Kenapa recovery time bervariasi? | Bergantung panjang antrean saat lonjakan berakhir, dan sebagian dipengaruhi gangguan I/O lingkungan (sudah diukur). |
| Bagaimana tahu hasilnya bisa dipercaya? | Run utama diulang 3×, data mentah disimpan, alat ukur diuji dengan 61 test otomatis, kode direview, dan temuan dipisahkan kokoh vs tidak. |
| Kenapa Run 8 gagal? | Gangguan disk lingkungan Docker, dibuktikan dengan uji A/B/A dan pengukuran tanpa beban. Run itu dilaporkan jujur sebagai tidak meyakinkan. |
| Kenapa soak gagal SLO padahal bebannya hanya 65%? | CPU host direbut container project lain (tercatat 45–65% CPU). Saat container itu tenang di menit 58, beban yang sama dilayani dengan p95 6 ms. Yang dinilai dari soak adalah tren, dan trennya datar: tidak ada leak dan tidak ada degradasi. |

### D. Cara Menjalankan Ulang

```powershell
docker compose up -d --build                     # menyalakan semua layanan
Set-ExecutionPolicy -Scope Process Bypass        # sekali per jendela PowerShell
.\scripts\run-test.ps1 -Test smoke -FreshDb
.\scripts\run-test.ps1 -Test load -FreshDb       # folder hasilnya = baseline ($B)
.\scripts\run-test.ps1 -Test capacity -FreshDb
.\scripts\run-test.ps1 -Test spike -FreshDb -K6Env @{C=300} -Baseline $B
.\scripts\run-test.ps1 -Test quota -Mode naive -FreshDb
.\scripts\run-test.ps1 -Test quota -Mode safe -FreshDb
.\scripts\run-test.ps1 -Test soak -FreshDb -K6Env @{C=300}   # ±62 menit
```

Alamat: web `http://localhost:3000`, Grafana `http://localhost:3001/d/rushtix`, Prometheus `http://localhost:9090`.
Hentikan container project lain selama pengujian agar lingkungan tenang. Rincian ada di `README.md`.

### E. Daftar Run (Bukti)

| Run | Folder `results/` |
|---|---|
| 1 Smoke | `20261203-213614_smoke_safe` |
| 2 Load / baseline | `20261203-213632_load_safe` |
| 3 Capacity | `20261203-214150_capacity_safe`, `20261203-215408_capacity_safe`, `20261203-220612_capacity_safe` |
| 4 Stress | `20261203-221832_stress_safe` |
| 5 Spike | `20261203-223325_spike_safe`, `20261203-224352_spike_safe`, `20261203-225416_spike_safe`, `20261203-230444_spike_safe_x4` |
| 6 Quota naive | `20261203-231534_quota_naive`, `20261203-231557_quota_naive`, `20261203-231619_quota_naive`, `20261203-231641_quota_naive_large` |
| 7 Quota safe | `20261203-231656_quota_safe`, `20261203-231717_quota_safe`, `20261203-231738_quota_safe`, `20261203-231759_quota_safe_large` |
| 8 Tuning (tidak sah) | `20261203-231837_capacity_safe_tuned`, `20261203-233601_spike_safe_tuned` |
| 8 Investigasi | `20261203-234808_load_safe_diagcache`, `20261203-235041_load_safe_diagnocache`, `20261203-235259_load_safe_diagcache2`, `20261203-235643_load_safe_diagfresh` |
| 8 Ulang (tidak meyakinkan) | `20261203-235902_capacity_safe_before`, `20261203-235951_capacity_safe_tuned2`, `20261204-001712_spike_safe_before`, `20261204-002750_spike_safe_tuned2` |
| 9 Soak | `20261204-192931_soak_safe` |

### F. Glosarium

| Istilah | Arti |
|---|---|
| VU (Virtual User) | Pengguna tiruan yang dijalankan k6 |
| Iterasi | Satu kali fungsi skenario dijalankan (di sini = 1 request) |
| p95 | Waktu respons yang tidak dilampaui oleh 95% request |
| RPS | Request per detik |
| SLO | Target kualitas layanan yang terukur |
| Threshold | Kriteria PASS/FAIL tes di k6 |
| Open model / arrival-rate | Request datang dengan laju tetap tanpa menunggu respons sebelumnya |
| Dropped iterations | Request yang tidak sempat dikirim k6 karena VU habis |
| C | Kapasitas: laju beli tertinggi yang masih memenuhi SLO |
| Recovery time | Waktu dari akhir lonjakan sampai latensi normal kembali |
| Memory leak | Memori yang terus bertambah karena tidak pernah dilepas, sampai aplikasi kehabisan memori |
| Race condition | Hasil bergantung pada urutan eksekusi request yang bersamaan |
| Overselling | Tiket terjual melebihi kuota |
| Lost update | Pembaruan data yang tertimpa pembaruan lain |
| Bottleneck | Komponen yang membatasi kapasitas seluruh sistem |
| Waiting room | Antrean virtual yang membatasi jumlah pengguna yang masuk ke sistem |

### G. Referensi

1. Ticketmaster Business. *Taylor Swift | The Eras Tour Onsale Explained* (2022). https://business.ticketmaster.com/?p=51362
2. NBC News. *Ticket sales for Taylor Swift tour reignite fan frustration over Ticketmaster* (2022).
   https://www.nbcnews.com/business/ticket-sales-taylor-swift-tour-reignite-fan-frustration-ticketmaster-rcna57164
3. LAist. Laporan prapenjualan Taylor Swift (2022). *Lengkapi judul dan tautan.*
4. Sky News. Laporan gangguan situs tiket Oasis (Agustus 2024). *Lengkapi judul dan tautan.*
5. mid-day.com. Laporan gangguan BookMyShow untuk konser Coldplay di Mumbai (September 2024). *Lengkapi judul dan tautan.*
6. Grafana Labs. *Grafana k6 Documentation*. https://grafana.com/docs/k6/latest/
7. PostgreSQL Global Development Group. *PostgreSQL 16 Documentation*. https://www.postgresql.org/docs/16/
8. Little, J. D. C. (1961). A Proof for the Queuing Formula: L = λW. *Operations Research*, 9(3), 383–387.

> Catatan: referensi 3–5 berasal dari brief awal project. Tautan aslinya perlu dilengkapi sebelum dipakai di paper.
> Angka "14 juta pengguna" yang sering beredar tentang kasus Ticketmaster tidak ditemukan sumber resminya, sehingga tidak dipakai.
