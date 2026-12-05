# Tes 6 — Quota Test (Apakah Tiket Bisa Terjual Melebihi Kursi?)
<!-- subtitle: Menguji kebenaran data saat ratusan orang membeli di detik yang sama -->
<!-- stats: 522 | tiket terjual untuk 100 kursi (versi lama) ;; 100 | tiket terjual untuk 100 kursi (versi diperbaiki) ;; 8 dari 8 | percobaan konsisten -->

> **Ringkasnya:** ada 100 kursi, lalu 550 percobaan beli dikirim di detik yang sama. Versi lama RushTix menjual
> **520–523 tiket untuk 100 kursi** dan membiarkan puluhan orang membeli dua kali. Versi yang diperbaiki **selalu menjual tepat
> 100 tiket**. Ini temuan paling kuat di seluruh project.

## Tes ini untuk apa?

Tes 2–5 mengukur **kecepatan**. Tes ini mengukur **kebenaran**: apakah sistem tetap jujur ketika ramai?

Bayangkan sebuah loket dengan banyak kasir yang memakai satu buku stok bersama. Tersisa **1 kursi**. Lima kasir melihat buku
di detik yang sama: "masih ada 1!". Kelimanya menjual tiket. Akibatnya 5 orang memegang tiket untuk 1 kursi.

Masalah ini disebut ***overselling*** (terjual melebihi stok). Penyebabnya adalah ***race condition***: beberapa proses
"berlomba" membaca dan mengubah data yang sama pada waktu yang sama.

## Dua versi RushTix yang dibandingkan

| | Versi lama ("naive") | Versi diperbaiki ("safe") |
|---|---|---|
| Cara kerja | 1) Cek sisa kursi → 2) cek apakah orang ini sudah pernah beli → 3) catat pesanan → 4) tulis ulang sisa kursi | Dalam **satu langkah yang tidak bisa disela**: kurangi kursi **hanya jika masih ada**. Database juga **mengunci aturan satu akun satu tiket** |
| Celah | Ada jeda antara "cek" dan "catat". Orang lain bisa menyelinap di jeda itu | Tidak ada jeda |
| Perlambatan buatan | **Tidak ada.** Bug muncul secara alami | - |

Versi lama sengaja dibuat seperti kode yang sering ditulis pemula, agar bisa ditunjukkan "sebelum" dan "sesudah" perbaikan.

## Apa yang dilakukan tes ini?

1. Data dikosongkan: **1 kategori, 100 kursi**, 500 akun pembeli.
2. **550 pembeli tiruan** disiapkan:
   - 500 pembeli dengan akun berbeda,
   - 50 pembeli yang memakai akun yang sama dengan 50 pembeli pertama (mencoba membeli **dua kali**).
3. Semua menunggu jam buka, lalu **menekan "beli" di detik yang sama** (0,2 detik setelah penjualan dibuka).
4. Setelah selesai, jumlah tiket **dihitung langsung di database**, bukan dari laporan aplikasi.

Varian besar: **1.000 kursi** diperebutkan **10.000 pembeli** dengan laju 2.000 permintaan per detik.

Setiap versi diuji **3 kali** (+1 kali varian besar).

## Hasilnya

<!-- chart:quota-sold -->

| Percobaan | Versi | Tiket terjual | Kelebihan dari kuota | Orang yang dapat 2 tiket | Catatan stok cocok? | Hasil |
|---|---|---|---|---|---|---|
| 1 | lama | **522** | 422 | 22 | tidak | **GAGAL** |
| 2 | lama | **520** | 420 | 20 | tidak | **GAGAL** |
| 3 | lama | **523** | 423 | 23 | tidak | **GAGAL** |
| 1 | diperbaiki | **100** | 0 | 0 | ya | **LULUS** |
| 2 | diperbaiki | **100** | 0 | 0 | ya | **LULUS** |
| 3 | diperbaiki | **100** | 0 | 0 | ya | **LULUS** |
| Besar (1.000 kursi) | lama | **4.202** | 3.202 | 0 | tidak | **GAGAL** |
| Besar (1.000 kursi) | diperbaiki | **1.000** | 0 | 0 | ya | **LULUS** |

Di semua percobaan tidak ada error server dan tidak ada yang menunggu terlalu lama.

Catatan varian besar: tidak semua 10.000 pembeli sempat mengirim permintaan, karena pembeli tiruan habis saat server sibuk.
Di versi lama ±4.200 sempat mengirim, dan **semuanya** mendapat tiket. Di versi diperbaiki ±6.300 sempat mengirim:
1.000 berhasil, sisanya ditolak "kuota habis". Jumlah yang terkirim tetap jauh melebihi 1.000 kursi, jadi uji ini sah.

## Apa arti hasil ini?

**1. Versi lama menjual tiket 5× lebih banyak dari kursinya.**
Untuk 100 kursi, 520–523 orang mendapat tiket. Untuk 1.000 kursi, 4.202 orang. Di dunia nyata, ratusan penonton akan datang
membawa tiket sah untuk kursi yang tidak ada.

**2. Aturan "satu akun satu tiket" juga jebol.**
20–23 orang berhasil membeli dua kali, padahal aplikasi sudah punya pengecekan "apakah orang ini sudah pernah membeli".
Pengecekan itu lolos karena pembelian pertama dan kedua terjadi di detik yang sama.

**3. Catatan stok di versi lama kacau.**
Jumlah "kursi terjual" yang tercatat tidak sama dengan jumlah pesanan sebenarnya. Pada salah satu uji coba, sistem
mencatat hanya 3 kursi terjual padahal ada ratusan pesanan. Ini terjadi karena banyak proses saling menimpa catatan
(*lost update*).

**4. Versi diperbaiki selalu tepat.**
8 dari 8 percobaan: tepat 100 (atau 1.000) tiket, tidak ada pembelian ganda, catatan stok cocok. Perbaikannya terbukti.

**5. Bug ini tidak terlihat kalau diuji satu per satu.**
Saat smoke test (tes 1), versi lama tetap lolos semua pemeriksaan. Masalahnya **hanya muncul saat ramai**. Inilah alasan
sistem penjualan harus diuji dengan banyak pembeli serentak.

**6. Ini temuan paling kuat di project.**
Hasilnya tidak bergantung pada kecepatan komputer. Semua percobaan memberi kesimpulan yang sama.

## Hubungannya dengan kasus konser

Inti semua penjualan tiket konser adalah **stok yang sangat terbatas diperebutkan pada detik yang sama**. Pada kasus Taylor
Swift, jutaan orang memperebutkan sekitar 2 juta tiket. Tanpa penanganan seperti versi "diperbaiki", sistem akan menjual
tiket yang tidak ada. Situs yang tumbang itu buruk, tetapi tiket ganda untuk kursi yang sama jauh lebih buruk.

## Istilah

| Istilah | Arti sederhana |
|---|---|
| Overselling | Tiket terjual melebihi jumlah kursi |
| Race condition | Beberapa proses "berlomba" mengubah data yang sama sehingga hasilnya salah |
| Lost update | Catatan yang tertimpa oleh catatan lain sehingga sebagian perubahan hilang |
| Transaksi atomik | Serangkaian langkah yang dijalankan sebagai satu kesatuan dan tidak bisa disela |
| Constraint unik | Aturan di database yang melarang data ganda (di sini: satu akun satu tiket per konser) |

**Bukti data:** `results/20261203-231534_quota_naive`, `…231557_quota_naive`, `…231619_quota_naive`, `…231641_quota_naive_large`,
`…231656_quota_safe`, `…231717_quota_safe`, `…231738_quota_safe`, `…231759_quota_safe_large` (semua diawali `results/20261203-`)
