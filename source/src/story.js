// Story text in one place. Rule for every line the player reads: no comparisons to other games and
// no genre words for the syllables. Doctrine and angels shout in capitals; margin notes whisper.
//
// Two builds share this code: index.html (Indonesian, the original look) and codex-sanguine.html
// (English, Edwan's own title screen, cathedral background and Ink-Wraith sprite). The build sets
// __CODEX__; under node (tests) it is undefined, which means the Indonesian build.
/* global __CODEX__ */
export const CODEX = typeof __CODEX__ !== 'undefined' && __CODEX__;
// t('Indonesian', 'English')
export const t = (id, en) => (CODEX ? en : id);

// The line the player copies in the prologue. On the last letter the pen writes TYPO instead,
// so the Book reads "this Book is greedy" where it should read "this Book is finished".
// English: "the ink is spent" (used up, finished) becomes "the ink is spend", which the Book reads
// as an order to keep spending ink.
export const COPY_LINE = t('MAKA KITAB INI TAMAT', 'THUS THE INK IS SPENT');
export const TYPO = t('K', 'D');

// Each syllable crosses out one line of the Book (shown on the map / pause page).
export const KITAB = [
  { syl: 'FRG', line: t('Dan batu menjadi dasar segala rumah.', 'And stone became the floor of every house.') },
  { syl: 'CUR', line: t('Setiap jalan diukur dengan langkah.', 'Every road is measured in steps.') },
  { syl: 'LEV', line: t('Segala sesuatu jatuh kembali kepada-Nya.', 'All things fall back to Him.') },
  { syl: 'SIL', line: t('Pada mulanya adalah Suara.', 'In the beginning was the Voice.') },
  { syl: 'VRT', line: t('Langit di atas, tanah di bawah.', 'Heaven above, earth below.') },
];

// The syllables you carry. FRG is the one block on the frame from the start; CUR is found later
// (saved under the old key 'dash').
export const syllables = (save) => ['FRG', ...(save && save.dash ? ['CUR'] : [])];

// Half-read words on the monsters' bodies, in the same hand as the frame on your back.
export const FRAGMENTS = t('TAMA· ·AMAK KITAB·IN· MAK· ··MAK T·MAK', 'SPEN· ·PEND INK·IS· PEND· ··END S·END').split(' ').map((w) => w.replace('·IN·', ' IN·').replace('·IS·', ' IS·'));

export const DOCTRINE = t('YANG TERTULIS|TAK DAPAT DIHAPUS', 'WHAT IS WRITTEN|CANNOT BE ERASED').split('|');
// the letter of the second doctrine line that melts away
export const MELT_LETTER = t('H', 'R');

export const TEXT = CODEX ? {
  firstWhisper: "Don't read this aloud. They are still listening.",
  verdict: ['THIS COPY IS FLAWED.', 'THE COPYIST SHALL CARRY THE CROSSED-OUT WORDS', 'UNTIL THE BOOK IS FINISHED.'],
  sign: 'Sign the sentence with your name',
  noName: 'NAMELESS',
  wake: 'The word on your back was struck from the Book. That is why it is the only one that cannot rot.',
  curWhisper: 'They wrote that every road is measured in steps. They never wrote how fast.',
  curHint: (touch) => (touch ? 'a new block on the frame: CUR (CUR button)' : 'a new block on the frame: CUR (Shift)'),
  curMissing: 'You do not have that word yet. It is written in the Fallen Scriptorium, below the Ink Well.',
  rest: 'you read in silence... health restored, page saved',
  fall: 'you fall... rising at the last bench',
  parry: 'PARRY!  next strike deals 2x',
  boss: 'Rubricator',
  bossSub: '~ keeper of the red ink ~',
  bossDown: 'The Rubricator falls. One page of the Book goes quiet.',
  ending: ['The sentence is still unfinished.', 'End of the first act. Thank you for playing.'],
} : {
  firstWhisper: 'Jangan baca ini keras-keras. Mereka masih mendengar.',
  verdict: ['SALINAN INI CACAT.', 'PENYALINNYA DIHUKUM MEMIKUL KATA YANG DICORET', 'SAMPAI KITAB SELESAI.'],
  sign: 'Tandatangani vonis dengan namamu',
  noName: 'TANPA NAMA',
  wake: 'Kata di punggungmu sudah dicoret dari Kitab. Karena itu ia satu-satunya yang tak bisa dibusukkan.',
  curWhisper: 'Mereka menulis bahwa setiap jalan diukur dengan langkah. Mereka tidak menulis seberapa cepat.',
  curHint: (touch) => (touch ? 'balok baru di rangka: CUR (tombol CUR)' : 'balok baru di rangka: CUR (Shift)'),
  curMissing: 'Kata itu belum kamu miliki. Ia tertulis di Skriptorium Runtuh, di dasar Sumur Tinta.',
  rest: 'kamu membaca dalam diam... nyawa pulih, halaman tersimpan',
  fall: 'kamu tumbang... bangkit di bangku terakhir',
  parry: 'TANGKIS!  serangan berikutnya 2x',
  boss: 'Rubrikator',
  bossSub: '~ penjaga tinta merah ~',
  bossDown: 'Rubrikator tumbang. Satu halaman Kitab sunyi.',
  ending: ['Kalimat itu masih belum selesai.', 'Akhir babak pertama. Terima kasih sudah bermain.'],
};

// UI words
export const UI = CODEX ? {
  tapScreen: 'tap the screen', anyKey: 'press any key',
  bookHeader: 'BOOK OF THE GREAT COPYIST  ·  LAST PAGE',
  copyTouch: 'tap the screen to copy the next letter', copyKeys: 'copy this line, letter by letter (type the letters)',
  verdict: 'S E N T E N C E', enter: '  (Enter)',
  restTouch: 'stick up: rest', restKeys: 'press up: rest',
  hintTouch: 'left stick: move and aim  ·  in the air: stick down + JUMP = plunge  ·  PARRY just before a hit',
  hintKeys: 'A D move  ·  W jump  ·  S strike (+ up/down arrows)  ·  E parry  ·  in the air down+W plunge  ·  Shift CUR  ·  Tab map & Book',
  map: 'M A P', mapFoot: (touch) => `S = bench   ·   ${touch ? 'MAP' : 'Tab'} to close`,
  book: 'THE BOOK', copyOf: 'copy of',
  jump: 'JUMP', attack: 'STRIKE', parryBtn: 'PARRY', mapBtn: 'MAP',
  rotate: 'Turn your phone sideways (landscape) to play',
  noStart: 'The game could not start', noGL: 'This browser does not support WebGL2 yet.',
  debugLast: 'last jump', debugReset: 'in debug: R = new game (erase progress)',
} : {
  tapScreen: 'ketuk layar', anyKey: 'tekan tombol apa saja',
  bookHeader: 'KITAB SANG PENYALIN  ·  HALAMAN TERAKHIR',
  copyTouch: 'ketuk layar untuk menyalin huruf berikutnya', copyKeys: 'salin baris ini, huruf demi huruf (ketik hurufnya)',
  verdict: 'V O N I S', enter: '  (Enter)',
  restTouch: 'geser stik ke atas: istirahat', restKeys: 'tekan atas: istirahat',
  hintTouch: 'stik kiri: gerak dan arah serangan  ·  di udara: stik bawah + LOMPAT = hujam  ·  TANGKIS tepat sebelum kena',
  hintKeys: 'A D gerak  ·  W lompat  ·  S serang (+ panah atas/bawah)  ·  E tangkis  ·  di udara bawah+W hujam  ·  Shift CUR  ·  Tab peta & Kitab',
  map: 'P E T A', mapFoot: (touch) => `S = bangku   ·   ${touch ? 'PETA' : 'Tab'} untuk menutup`,
  book: 'KITAB', copyOf: 'salinan',
  jump: 'LOMPAT', attack: 'SERANG', parryBtn: 'TANGKIS', mapBtn: 'PETA',
  rotate: 'Putar HP ke posisi mendatar (landscape) untuk bermain',
  noStart: 'Game tidak bisa dimulai', noGL: 'Browser ini belum mendukung WebGL2.',
  debugLast: 'lompatan terakhir', debugReset: 'saat debug: R = mulai baru (hapus progres)',
};
