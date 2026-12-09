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
| Dash | Shift (atau C) |
| Turun dari platform `=` | ↓ + W |
| Lihat ke atas/bawah | tahan ↑ / ↓ sambil diam |
| Debug (kecepatan, tinggi lompatan) | ` atau F3 |
| Ulang dari awal | R |

Tebasan ke bawah ke duri `^` atau musuh membuatmu memantul (pogo).

## Kembangkan
```bash
cd source
npm install
npm run build      # -> ../index.html (minified)
npm run build:dev  # tanpa minify, untuk debugging
npm test           # uji rasa lompatan: tinggi, coyote time, jump buffer, one-way, pogo
```

- `source/src/config.js` semua angka tuning (tile dan detik).
- `source/src/rooms.js` peta ruangan sebagai teks: `#` batu, `=` platform satu arah, `^` duri, `P` spawn, `c` musuh.
- `source/src/render.js` renderer ASCII padat: dunia digambar sebagai piksel berwarna (10 sel per tile, layar 240 x 135 karakter), lalu shader WebGL2 memberi cahaya dan mengubah tiap sel menjadi huruf sesuai terangnya.
- `source/src/sprites.js` pixel art karakter dan musuh, ditulis sebagai teks.
- `BRIEF.md` desain dan pertanyaan prototipe.

Terinspirasi dari cara kerja [abyssal-garden](https://github.com/Noniv/abyssal-garden) (satu file HTML prosedural)
dan [ascii-magic-art](https://github.com/kailashsr38/ascii-magic-art) (render grid karakter ke canvas),
dan dibuat mengikuti skill `prototype-fast`, `platformer` dan `game-feel` dari
[awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills).
