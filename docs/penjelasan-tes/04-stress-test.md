# Tes 4 — Stress Test (Dipaksa Melebihi Batas)
<!-- subtitle: Melihat bagaimana sistem "gagal" saat dipaksa bekerja di atas kemampuannya, dan apakah bisa pulih -->
<!-- stats: 5 menit | ditahan 1,5× di atas batas ;; 0 | error server, tidak crash ;; 18 detik | waktu untuk pulih -->

> **Ringkasnya:** RushTix sengaja dipaksa bekerja **1,5 kali di atas batas amannya selama 5 menit**, lalu bebannya diturunkan.
> Hasilnya: RushTix **tidak rusak dan tidak mati**, tetapi melambat karena mengantre (95% pembeli menunggu ±1,4 detik).
> Setelah beban turun, sistem **pulih dalam 18 detik**.

## Tes ini untuk apa?

Bayangkan jembatan yang diberi beban 1,5 kali batas maksimumnya selama 5 menit. Kita ingin tahu tiga hal:
1. Apakah jembatannya hanya **melengkung**, **retak**, atau **runtuh**?
2. Setelah beban diangkat, apakah jembatan **kembali lurus**?
3. Berapa lama sampai kembali lurus?

Stress test melakukan hal yang sama pada RushTix. Tes 3 sudah menemukan batasnya (C = 300 pembelian per detik).
Sekarang batas itu **dilewati dengan sengaja dan ditahan lama**, untuk melihat **cara sistem gagal** dan apakah ia **bisa pulih**.

## Apa yang dilakukan tes ini?

<!-- chart:stress-profile -->

| Fase | Lama | Pembelian per detik | Cek kursi per detik |
|---|---|---|---|
| **Naik** | 4 menit | 0 → 150 → 450 | 0 → 600 → 1.800 |
| **Tahan di atas batas** | 5 menit | **450 (1,5× batas)** | 1.800 |
| **Turun** | 30 detik | 450 → 60 | 1.800 → 240 |
| **Pemulihan** | 5 menit | 60 | 240 |

Total ±1 juta permintaan direncanakan dalam ±14,5 menit.

## Isi tes (pengaturannya)

| Pengaturan | Nilai |
|---|---|
| Batas aman (C) yang dipakai | 300 pembelian per detik (hasil tes 3) |
| Beban puncak | 1,5 × C = 450 pembelian per detik + 1.800 cek kursi per detik |
| Patokan normal | Hasil tes 2 (cek kursi 2,3 ms, beli 8,7 ms) |
| Definisi "sudah pulih" | Waktu tunggu 95% pengunjung kembali mendekati normal dan error < 1%, **bertahan 30 detik** |

## Hasilnya

Waktu tunggu 95 dari 100 pembeli di setiap fase:

<!-- chart:stress-p95 -->

| Fase | 95% cek kursi menunggu ≤ | 95% pembelian menunggu ≤ | Pembelian berhasil per detik | Error |
|---|---|---|---|---|
| Naik | 0,99 detik | 1,02 detik | 184 | 0% |
| **Tahan di atas batas** | **1,27 detik** | **1,38 detik** | **440** | 0% |
| Turun | 5,53 detik | **5,81 detik** | 248 | 0% |
| Pemulihan | 0,0035 detik | 0,0076 detik | 60 | 0% |

- **Waktu pulih: 18 detik** setelah beban berhenti di atas batas.
- **±98% pembelian berhasil**. Sekitar 2% tidak sempat dikirim karena pembeli tiruan sedang menunggu antrean.
- **Tidak ada error server dan tidak ada crash** sepanjang 14,5 menit.

## Apa arti hasil ini?

**1. RushTix "melengkung", tidak "runtuh".**
Saat dipaksa 1,5× di atas batas, RushTix tetap memproses ±440 pembelian per detik, hampir semua yang diminta. Harganya:
pembeli harus menunggu sekitar 1,4 detik, bukan beberapa milidetik. Sistem **mengantre**, bukan menolak atau mati.

**2. Bagian paling lambat justru saat beban mulai turun.**
Pada fase "turun", waktu tunggu mencapai 5,8 detik. Antrean yang menumpuk selama 5 menit sedang dihabiskan. Mirip kemacetan
yang baru terurai beberapa saat **setelah** lampu berubah hijau: mobil yang sudah terlanjur antre tetap harus menunggu giliran.

**3. Pulihnya cepat.**
Setelah antrean habis, waktu tunggu kembali ke 7,6 ms, hampir sama dengan kondisi normal (8,7 ms). Waktu pulihnya 18 detik.
Artinya RushTix tidak mengalami kerusakan permanen akibat beban berlebih, misalnya memori yang bocor atau koneksi yang macet.

## Hubungannya dengan kasus konser

Pada kasus Oasis (Inggris, 2024), penggemar melaporkan **situs sulit diakses dan harus menunggu dalam antrean**.
Itu persis perilaku yang terlihat di tes ini: sistem tidak mati, tetapi pengguna menunggu jauh lebih lama dari biasanya.
Bagi pengguna, menunggu beberapa detik tanpa kepastian terasa seperti "situs error".

## Istilah

| Istilah | Arti sederhana |
|---|---|
| Stress test | Tes yang memaksa sistem bekerja di atas batasnya untuk melihat cara ia gagal |
| Waktu pulih (*recovery time*) | Waktu dari berakhirnya beban berlebih sampai sistem kembali normal |
| Crash | Aplikasi berhenti/mati total |
| Antrean | Permintaan yang menunggu giliran diproses karena server sedang sibuk |

**Bukti data:** folder `results/20261203-221832_stress_safe`
