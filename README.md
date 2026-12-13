# Inquisitor of the Syntax (prototipe)

Game 2D side-scrolling di browser. Dunia fisik digambar sebagai pixel art (**Iluminasi**, lukisan di
atas halaman); monster, dinding huruf lepas, retakan tinta, proyektil dan Suku Kata digambar sebagai
ASCII (**Naskah**, teks mentah yang benar-benar membentuk dunia).
Satu file `index.html`, tanpa engine, tanpa file gambar atau suara.

## Dua versi
- `index.html`: versi asli (tampilan pixel art buatan kode, bahasa Indonesia).
- `codex-sanguine.html`: **Codex Sanguine**, memakai art buatan Edwan (layar judul, latar katedral,
  sprite Ink-Wraith idle 4 frame + serangan 4 frame) dan seluruh teks berbahasa Inggris. Gambar ada di
  `source/assets/`; potongan sprite dibuat ulang dengan `source/tools/extract_sprites.py`.
  Keduanya dibangun dari kode yang sama (`npm run build`), dibedakan oleh flag `__CODEX__`.

## Cerita (babak 1)
- **Prolog, Salinan Pertama:** pemain menyalin baris `MAKA KITAB INI TAMAT` huruf demi huruf. Huruf
  terakhir keluar salah (`TAMAK`), tanpa komentar, lalu vonis yang ditandatangani dengan nama pemain.
- **Rangka Huruf Timah** di punggung: satu balok timah per Suku Kata, terlihat di sprite dan di HUD.
- **FRG** (dari awal): serangan mematahkan dinding huruf lepas `X`. **CUR** (di Skriptorium Runtuh):
  lesatan pendek.
- **Catatan pinggir:** halaman kecil di tanah yang berbisik saat didekati.
- **Mural doktrin** "YANG TERTULIS TAK DAPAT DIHAPUS": satu hurufnya meleleh jadi tinta saat dilewati.
- **Kitab** di layar peta: setiap Suku Kata mencoret satu baris.
- Monster membawa potongan kata `TAMAK` di tubuhnya. Boss: **Rubrikator**.
- Semua teks untuk pemain ada di `source/src/story.js`. Aturan: tidak menyebut game lain dan tidak
  memakai istilah genre untuk nama kemampuan.

## Main
Buka `index.html` di browser yang mendukung WebGL2 (Chrome, Edge, Firefox, Safari versi baru).

| Aksi | Tombol |
|---|---|
| Gerak | A D (atau ← →) |
| Lompat (tahan = lebih tinggi) | W (atau Spasi) |
| Serang | S |
| Arah serangan ke atas / bawah | tahan ↑ / ↓ (atau I / K) sambil menekan S |
| Tangkis (parry): tepat sebelum kena serangan atau proyektil | E (atau Q) |
| Hujam ke bawah (plunge): di udara | ↓ + W |
| CUR (setelah didapat di Skriptorium Runtuh) | Shift (atau C) |
| Istirahat di bangku (pulihkan nyawa + simpan) | ↑ saat berdiri di bangku |
| Peta dan Kitab | Tab atau M |
| Turun dari platform `=` | ↓ + W |
| Lihat ke atas/bawah | tahan ↑ / ↓ sambil diam |
| Debug (kecepatan, tinggi lompatan) | ` atau F3 |
| Mulai baru (hapus progres) | ` lalu R |

Tebasan ke bawah ke duri `^` atau musuh membuatmu memantul (pogo).

Tangkisan yang tepat membuat musuh terhuyung (boss berhenti menyeruduk), memantulkan biji dan
gelombang kembali ke penembaknya, dan serangan berikutnya memberi 2x damage. Hujaman ke bawah
melukai yang ditabraknya (2 damage, lalu memantul) dan membuat gelombang kejut saat mendarat.

## Isi irisan
Enam ruangan: Sel Vonis (dinding huruf lepas, ruang rahasia di bawah lantai), Penjara Margin,
Sumur Tinta, Skriptorium Runtuh (CUR + bangku), Jurang Halaman (jurang lebar yang hanya bisa
diseberangi dengan CUR, ada bangku) dan Mimbar Rubrikator (boss).
Musuh: kata merayap, kata terbang yang mengejar, goresan penembak, dan boss Rubrikator
(menyeruduk, melompat lalu menghantam tanah dengan gelombang, dan menyemburkan biji).
Progres tersimpan di browser (localStorage) setiap kali istirahat di bangku.

## Kembangkan
```bash
cd source
npm install
npm run build      # -> ../index.html (minified)
npm run build:dev  # tanpa minify, untuk debugging
npm test           # uji rasa lompatan: tinggi, coyote time, jump buffer, one-way, pogo
```

- `source/src/config.js` semua angka tuning (tile dan detik).
- `source/src/rooms.js` semua ruangan sebagai teks, ditempatkan di satu grid dunia: `#` batu, `=` platform satu arah, `^` duri, `L` gerbang boss, `X` huruf lepas (dipatahkan FRG), `%` retakan Naskah (hiasan), `P` awal, `S` bangku, `D` Suku Kata CUR, `n` catatan pinggir (teks dari `notes`), `M` mural doktrin, `c` kumbang, `f` ngengat, `s` penembak, `B` boss.
- `source/src/render.js` renderer: dunia digambar sebagai piksel berwarna (10 sel per tile, layar 240 x 135), plus kanvas mask untuk bagian Naskah. Shader WebGL2 memberi cahaya; sel biasa tampil sebagai piksel, sel yang di-mask berubah jadi huruf sesuai terangnya.
- `source/src/story.js` semua teks cerita; `source/src/prologue.js` prolog Salinan Pertama.
- `source/src/sprites.js` pixel art karakter dan musuh, ditulis sebagai teks.
- `BRIEF.md` desain dan pertanyaan prototipe.

Terinspirasi dari cara kerja [abyssal-garden](https://github.com/Noniv/abyssal-garden) (satu file HTML prosedural)
dan [ascii-magic-art](https://github.com/kailashsr38/ascii-magic-art) (render grid karakter ke canvas),
dan dibuat mengikuti skill `prototype-fast`, `platformer` dan `game-feel` dari
[awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills).
