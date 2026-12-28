# Inquisitor of the Syntax

[Main di GitHub Pages](https://edwanmaul.github.io/ascii-metroidvania/)

Game 2D side-scrolling bernuansa metroidvania yang memadukan Iluminasi pixel art dan Naskah ASCII.
Build menghasilkan satu file `index.html` dengan sprite tertanam.

## Main
Pilih **Mulai baru** untuk membuka Salinan Pertama. Tekan Enter atau ketuk Lanjut untuk mempercepat adegan. Salin baris dengan keyboard atau ketuk huruf yang menyala. Esc atau Menu membatalkan prolog. Progres sebelumnya baru diganti setelah vonis selesai. Di sel pertama, tebas segel FRG untuk keluar.

Layar judul dan jeda mendukung klik, sentuhan, atau tombol ↑ ↓ dan Enter. Esc membuka jeda atau kembali. Pilih Lanjutkan untuk meneruskan sesi atau memuat progres terakhir. Mulai baru meminta konfirmasi jika ada progres.
Buka `index.html` di browser yang mendukung WebGL2 (Chrome, Edge, Firefox, Safari versi baru).

Pilih **Audio** di menu utama atau jeda. Atur musik dan efek secara terpisah dengan ← dan → atau ketuk − dan +. Pilih 0% untuk membisukan. Volume tersimpan terpisah dari progres. Musik dan efek disintesis langsung lewat Web Audio setelah interaksi pertama.

### Main di HP

Gunakan browser yang mendukung WebGL2. Jika HP hanya menampilkan pratinjau berkas, buka game lewat alamat web yang menyajikan `index.html`. Putar HP mendatar untuk memperbesar tampilan atau gunakan posisi tegak agar jari tidak menutupi permainan.

- Geser stik kiri untuk berjalan. Geser penuh ke atas untuk melompat tanpa tombol, atau ketuk **Lompat** sekali untuk lompatan penuh. Kembalikan stik ke tengah sebelum melompat lagi. Di dekat bangku, arah atas tetap untuk istirahat. Sambil menahan arah, ketuk **Lompat**, **Serang**, **Tangkis**, atau **Dash** dengan jari kanan. Dash terbuka di Katedral Iluminasi.
- Tahan stik ke atas atau bawah untuk mengarahkan tebasan. Di dekat bangku, tahan ke atas untuk beristirahat.
- Ketuk **II** untuk jeda atau **Peta** untuk membuka peta. Tombol layar penuh muncul jika browser mendukungnya.

### Keyboard

| Aksi | Tombol |
|---|---|
| Gerak | A D (atau ← →) |
| Lompat (tahan = lebih tinggi) | W (atau Spasi) |
| Serang | S |
| Arah serangan ke atas / bawah | tahan ↑ / ↓ (atau I / K) sambil menekan S |
| Tangkis (parry): tepat sebelum kena serangan atau proyektil | E (atau Q) |
| Hujam ke bawah (plunge): di udara | ↓ + W |
| Dash (setelah didapat di Katedral Iluminasi) | Shift (atau C) |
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
### Fase 1 · The Living Manuscript

- Di Penjara Margin, tahan ↓ dan tekan Serang di atas huruf hijau. Tebasan ke bawah di udara juga membuka jalur ke Arsip Terhapus. Di sana, gunakan ↓ + Lompat untuk turun dari platform, lalu tebas dinding bertulisan FRG. Untuk kembali, naiki platform dan lompat melalui celah di langit-langit.
- Dekati § untuk mendengarkan desis dan membaca catatan. Buka Peta → Kitab (M lalu K) untuk membaca ulang tujuh catatan yang bisa dikumpulkan dan melihat hukum yang telah dilanggar.
- CUR adalah nama suku kata untuk Dash. Pemain yang sudah mendapat Dash langsung memiliki CUR.
- Penyimpanan memakai `ascii-metroidvania-save-v3`. Jika belum ada, game membaca save v1 di browser dan alamat situs yang sama. Progres berikutnya ditulis ke v3 tanpa menghapus v1 atau mengubah v2 milik cabang lain.

Enam ruangan utama: Penjara Margin, Skriptorium Runtuh, Biara Senyap, Katedral Iluminasi (dash + bangku), Halaman Terbalik
(jurang lebar yang hanya bisa diseberangi dengan dash, ada bangku) dan Meja Sang Penyalin (boss).
Musuh: Kutu Naskah, Ngengat Ayat, Penyembur Tinta, dan boss Penjaga Gema
(menyeruduk, melompat lalu menghantam tanah dengan gelombang, dan menyemburkan biji).
Progres tersimpan di browser (localStorage) setiap kali istirahat di bangku.

### Fase 2 · The Bleeding Cathedral

Berdiri di bawah mural Hukum IV di kanan bangku Katedral Iluminasi dan tekan ↑ atau geser stik ke atas. Tekan Enter atau ketuk untuk melanjutkan adegan, Esc untuk melewati. Baca ulang mural setelah mendapat CUR untuk mendengar jawaban berbeda. Kitab Larangan mencatat perubahan ini pada save v3.

Saat menangkis, lingkaran huruf hijau menandai waktu tangkis aktif. Segel emas menandai tangkisan berhasil. Tinta yang mengenai batu menyebar lalu menghilang.

Dua ilustrasi asli di `assets/cathedral/` berasal dari versi Codex Sanguine (commit `65fe5c2`). Saat build, Sharp mengambil bagian jendela dan sosok Kitab, lalu menanamkannya sebagai WebP di HTML. Gunakan Node.js 20.3+ atau 22+.

### Fase 3 · The Erratum

Bayangan mengamati Penyalin di Skriptorium Runtuh dan di Katedral Iluminasi setelah CUR diperoleh. Tebas saat ia terlihat untuk melihatnya meniru gerakan. Pemain yang melewatkan penampakan tetap bisa menantangnya.

1. Di Halaman Terbalik, seberangi jurang dan istirahat di bangku untuk menyimpan posisi.
2. Berjalan ke kanan hingga muncul **↑ Tantang bayangan**. Tekan ↑ atau geser stik ke atas untuk memulai duel opsional. Tekan Enter atau ketuk untuk melanjutkan adegan. Melewati adegan pembuka langsung memulai duel.
3. Perhatikan **Salinan** di bawah nyawa rival. Ia menyimpan hingga tiga aksi terkini, mengabaikan pengulangan beruntun. Ia meniru tebasan, tangkisan, hujaman, dan Dash setelah CUR terbuka. Tanda @ menunjukkan tempat ia muncul kembali.
4. Tunggu hingga perisai hijau menghilang atau tangkis serangan baliknya. Saat muncul **RETAK**, ia rentan selama satu detik. Setelah menang, baca catatan di Kitab Larangan.

Musik duel mengikuti motif pembuka dengan tempo lebih cepat. Desain The Erratum mengacu pada Ink-Wraith dari Codex Sanguine (commit `65fe5c2`). Game memakai 12 frame pixel art di `assets/erratum/erratum.png`. Untuk membuat ulang sprite dari folder `source/`, jalankan `node tools/erratum.mjs` lalu `npm run build`. Save v3 menyimpan penampakan dan kemenangan secara terpisah dari progres Penjaga Gema.

## Alur pengembangan

- Kerjakan dan uji fitur baru di `develop`.
- Gabungkan perubahan yang sudah stabil ke `main` bersama aset, pengujian, dan hasil build `index.html`.
- Untuk merilis game, perbarui `index.html` di `gh-pages` dengan hasil build dari `main`. GitHub Pages menerbitkan isi cabang ini. Perubahan di `main` tidak otomatis mengubah game online.

## Kembangkan
```bash
cd source
npm install
npm run build      # -> ../index.html (minified)
npm run build:dev  # tanpa minify, untuk debugging
npm test           # uji rasa lompatan: tinggi, coyote time, jump buffer, one-way, pogo
```

- `source/src/config.js` semua angka tuning (tile dan detik).
- `source/src/rooms.js` semua ruangan sebagai teks, ditempatkan di satu grid dunia: `#` batu, `X` segel FRG, `=` platform satu arah, `^` duri, `L` gerbang boss, `P` awal, `S` bangku, `D` kuil dash, `c` kumbang, `f` ngengat, `s` penembak, `B` boss.
- `source/src/render.js` renderer ASCII padat: dunia digambar sebagai piksel berwarna (10 sel per tile, layar 240 x 135 karakter), lalu shader WebGL2 memberi cahaya dan mengubah tiap sel menjadi huruf sesuai terangnya.
- `source/src/illumination.js` palet, arsitektur dan lapisan paralaks tiap ruangan.
- `assets/inquisitor/` dan `assets/monsters/` sprite karakter dan musuh.
- `BRIEF.md` desain dan pertanyaan prototipe.

Terinspirasi dari cara kerja [abyssal-garden](https://github.com/Noniv/abyssal-garden) (satu file HTML prosedural)
dan [ascii-magic-art](https://github.com/kailashsr38/ascii-magic-art) (render grid karakter ke canvas),
dan dibuat mengikuti skill `prototype-fast`, `platformer` dan `game-feel` dari
[awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills).
