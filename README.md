# ASCII Metroidvania (prototipe)

Game 2D side-scrolling bernuansa metroidvania yang seluruhnya digambar dengan karakter ASCII.
Satu file `index.html`, tanpa engine, tanpa file gambar atau suara.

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
| Dash (setelah didapat di Kuil Gema) | Shift (atau C) |
| Istirahat di bangku (pulihkan nyawa + simpan) | ↑ saat berdiri di bangku |
| Peta | Tab atau M |
| Turun dari platform `=` | ↓ + W |
| Lihat ke atas/bawah | tahan ↑ / ↓ sambil diam |
| Debug (kecepatan, tinggi lompatan) | ` atau F3 |
| Mulai baru (hapus progres) | ` lalu R |

Tebasan ke bawah ke duri `^` atau musuh membuatmu memantul (pogo).

Tangkisan yang tepat membuat musuh terhuyung (boss berhenti menyeruduk), memantulkan biji dan
gelombang kembali ke penembaknya, dan serangan berikutnya memberi 2x damage. Hujaman ke bawah
melukai yang ditabraknya (2 damage, lalu memantul) dan membuat gelombang kejut saat mendarat.

## Isi irisan
Enam ruangan: Gua Masuk, Lorong Lumut, Sumur Dalam, Kuil Gema (dash + bangku), Jurang Gema
(jurang lebar yang hanya bisa diseberangi dengan dash, ada bangku) dan Sarang Penjaga (boss).
Musuh: kumbang perayap, ngengat yang mengejar, tanaman penembak, dan boss Penjaga Gema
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
- `source/src/rooms.js` semua ruangan sebagai teks, ditempatkan di satu grid dunia: `#` batu, `=` platform satu arah, `^` duri, `L` gerbang boss, `P` awal, `S` bangku, `D` kuil dash, `c` kumbang, `f` ngengat, `s` penembak, `B` boss.
- `source/src/render.js` renderer ASCII padat: dunia digambar sebagai piksel berwarna (10 sel per tile, layar 240 x 135 karakter), lalu shader WebGL2 memberi cahaya dan mengubah tiap sel menjadi huruf sesuai terangnya.
- `source/src/sprites.js` pixel art karakter dan musuh, ditulis sebagai teks.
- `BRIEF.md` desain dan pertanyaan prototipe.

Terinspirasi dari cara kerja [abyssal-garden](https://github.com/Noniv/abyssal-garden) (satu file HTML prosedural)
dan [ascii-magic-art](https://github.com/kailashsr38/ascii-magic-art) (render grid karakter ke canvas),
dan dibuat mengikuti skill `prototype-fast`, `platformer` dan `game-feel` dari
[awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills).
