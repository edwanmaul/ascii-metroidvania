# BRIEF: ASCII Metroidvania (nama kerja: "Gema Bawah")

Game 2D side-scrolling bernuansa metroidvania yang seluruhnya digambar dengan karakter ASCII,
berjalan di browser dari satu file `index.html`. Dunia, karakter dan cerita orisinal.

## Pertanyaan prototipe (langkah 2)
QUESTION:   Apakah lari, lompat, dash dan tebasan pedang terasa enak dan terbaca jelas
            saat semuanya digambar dengan karakter ASCII?
CORE VERB:  Melompat lalu menebas (di udara dan ke bawah untuk memantul dari musuh/duri).
THROWAWAY:  tidak sepenuhnya. Renderer ASCII dan kontrol pemain dipakai lagi di langkah 3;
            level uji dan HUD debug dibuang.
TIMEBOX:    satu sesi kerja.
KEEP IF:    pemain baru bisa melompat, menebas dan memantul (pogo) tanpa diajari dalam 30 detik,
            dan mau mengulang ruangan uji tanpa diminta.
KILL/RETUNE IF: pemain sulit membaca posisi diri/musuh di grid ASCII, atau lompatan terasa
            melayang/berat (retune satu konstanta, main lagi).
RESULT:     (diisi setelah kamu playtest)

## Pilar desain
1. **Gerak presisi.** Lompatan responsif (target dari skill `platformer`):
   tinggi 3.5 tile, waktu ke puncak 0.35 s, coyote 0.1 s, jump buffer 0.12 s,
   gravitasi jatuh 1.8x, tap-hop sekitar 30%.
2. **Eksplorasi berkunci kemampuan.** Area yang terlihat tapi belum bisa dicapai, lalu terbuka
   setelah dapat kemampuan baru (dash, lalu lompat ganda).
3. **Atmosfer sunyi.** Gua gelap, warna sedikit, karakter redup untuk latar jauh (parallax),
   karakter terang untuk yang bisa disentuh.

## Kontrol (desktop, keyboard)
- Gerak: A D (atau ← →)
- Lompat: W (tahan untuk lompatan tinggi)
- Serang: S, arah atas/bawah dengan tahan ↑ / ↓ (atau I / K)
- Dash: Shift (setelah didapat)
- Peta: Tab, Menu: Esc

## Arah visual (diperbarui)
Edwan memilih pixel art + ASCII: dunia fisik = pixel art (Iluminasi), korupsi dan sihir = ASCII
(Naskah). Detail cerita: dokumen "Inquisitor of the Syntax: pengembangan cerita".

## Gaya ASCII (awal, sekarang dipakai untuk Naskah)
- Grid karakter monospace digambar ke Canvas 2D (cara kerja mirip runtime `ascii-magic-art`, MIT).
- Ukuran grid tetap, misal 96 x 54 sel, diskalakan ke layar.
- Palet kepadatan: ` .:-=+*#%@` untuk shading latar; tile solid `#`, platform tipis `=`, duri `^`.
- Pemain 2x3 sel, misal kepala `o`, badan `/|\`, kaki `/ \`, dengan beberapa frame animasi.
- Warna: 4-5 warna saja per area (contoh area pertama: biru tua, abu, putih tulang, satu aksen oranye).

## Teknis (mengikuti cara abyssal-garden)
- JavaScript murni tanpa engine, Canvas 2D (bukan WebGPU, supaya jalan di semua browser).
- Kode di `source/src/`, di-build dengan esbuild jadi satu `index.html`.
- Semua prosedural: tanpa file gambar atau suara; suara dibuat dengan Web Audio.
- Fisika di tick tetap 60 Hz, render terpisah.
- Level ditulis sebagai peta teks ASCII di kode (mudah diedit tangan).

## Lingkup irisan (langkah 3)
- 6-10 ruangan terhubung + peta.
- Musuh: perayap (jalan bolak-balik), terbang (mengejar), penembak (proyektil).
- Kemampuan: dash (membuka jalur celah lebar).
- Checkpoint + simpan progres di localStorage.
- 1 boss di akhir irisan.

## Di luar lingkup (untuk sekarang)
Kontrol sentuh HP, inventaris/charm, NPC dan dialog, multi-area besar.
