// Story text in one place. Rule for every line the player reads: no comparisons to other games and
// no genre words for the syllables. Doctrine and angels shout in capitals; margin notes whisper.

// The line the player copies in the prologue. On the last letter the pen writes TYPO instead,
// so the Book reads "this Book is greedy" where it should read "this Book is finished".
export const COPY_LINE = 'MAKA KITAB INI TAMAT';
export const TYPO = 'K';

// Each syllable crosses out one line of the Book (shown on the map / pause page).
export const KITAB = [
  { syl: 'FRG', line: 'Dan batu menjadi dasar segala rumah.' },
  { syl: 'CUR', line: 'Setiap jalan diukur dengan langkah.' },
  { syl: 'LEV', line: 'Segala sesuatu jatuh kembali kepada-Nya.' },
  { syl: 'SIL', line: 'Pada mulanya adalah Suara.' },
  { syl: 'VRT', line: 'Langit di atas, tanah di bawah.' },
];

// The syllables you carry. FRG is the one block on the frame from the start; CUR is found later
// (saved under the old key 'dash').
export const syllables = (save) => ['FRG', ...(save && save.dash ? ['CUR'] : [])];

// Half-read words on the monsters' bodies, in the same hand as the frame on your back.
export const FRAGMENTS = ['TAMA·', '·AMAK', 'KITAB IN·', 'MAK·', '··MAK', 'T·MAK'];

export const DOCTRINE = ['YANG TERTULIS', 'TAK DAPAT DIHAPUS'];

export const TEXT = {
  firstWhisper: 'Jangan baca ini keras-keras. Mereka masih mendengar.',
  verdict: ['SALINAN INI CACAT.', 'PENYALINNYA DIHUKUM MEMIKUL KATA YANG DICORET', 'SAMPAI KITAB SELESAI.'],
  sign: 'Tandatangani vonis dengan namamu',
  noName: 'TANPA NAMA',
  wake: 'Kata di punggungmu sudah dicoret dari Kitab. Karena itu ia satu-satunya yang tak bisa dibusukkan.',
  frgHint: (touch) => (touch ? 'SERANG dinding huruf lepas: FRG' : 'S menyerang dinding huruf lepas: FRG'),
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
