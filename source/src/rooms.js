import { t } from './story.js';

// The world: rooms placed on one big grid (x, y in tiles). Walking off a room's edge takes you
// into whichever room covers that spot. Each map is plain text, one character per tile:
//   # rock   = one-way platform   ^ spikes   L gate (shuts during the boss fight)
//   X loose type (FRG breaks it)   % bare Naskah showing through the page (decoration)
//   P start   S bench (rest + save)   D the CUR syllable   n margin note (text from notes[], in order)
//   M the doctrine mural   c crawler   f moth (flies)   s spitter (shoots)   B boss
export const ROOMS = [
  { id: 'masuk', name: t('Sel Vonis', 'Cell of Sentence'), x: 0, y: 0, notes: [
    t('Dinding ini disusun dari huruf lepas. Kata di punggungmu bisa mematahkannya.', 'This wall is set from loose type. The word on your back can break it.'),
    t('Aku juga mengira itu bukan salahku.  (goresan di kayu rangka, tangan lain)', 'I also thought it was not my fault.  (scratched into a frame, another hand)'),
  ], map: `
########################################
########################################
##      ###XX       ####       ##     ##
##      ###XX       ####       ##     ##
##         XX       ####              ##
##  %%     XX                         ##
##   %%    XX                         ##
##    %    XX                         ##
##         XX                         ##
##         XX                         ##
##         XX                         ##
##         XX         =====
##       % XX #####
##      %% XX #####
##   P    nXX #####      M     c
##XXX###################################
##        ##############################
##      n ##############################
########################################
########################################
` },
  { id: 'lumut', name: t('Penjara Margin', 'Margin Prison'), notes: [
    t('Kamu bukan yang pertama membawa rangka ini. Lihat goresan di kayunya.', 'You are not the first to carry this frame. Look at the scratches in the wood.'),
  ], x: 40, y: 0, map: `
################################################
################################################
##   ###                ####            ###   ##
##   ###                ####            ###   ##
##   ###                                ###   ##
##                                      ###   ##
##                                            ##
##                                            ##
##                        f                   ##
##                                            ##
##                                  ======    ##

            ===

         n            c                  c
##########       #############    ##############
##########^^^^^^^#############    ##############
##############################    ##############
` },
  { id: 'jurang', name: t('Jurang Halaman', 'Page Chasm'), notes: [
    t('Lompatan saja tak cukup di sini. Jarak ini hanya tunduk pada kata yang berlari.', 'A leap is not enough here. This distance bows only to a word that runs.'),
  ], x: 88, y: 0, map: `
############################################
############################################
##          ###########                   ##
##          ###########                   ##
##          ###########                   ##
##          ###########                   ##
##             #####                      ##
##                                  f     ##
##                                        ##
##                                        ##
##                                        ##



          n                   S
##############       #######################
##############       #######################
##############       #######################
` },
  { id: 'sumur', name: t('Sumur Tinta', 'Ink Well'), notes: [
    t('Tinta tidak berdarah karena marah. Ia berdarah karena tidak tahu harus berhenti di mana.', 'The ink does not bleed out of anger. It bleeds because it does not know where to stop.'),
  ], x: 64, y: 18, map: `
######    ##############
######    ##############
##                    ##
##    ====            ##
##                    ##
##     ======         ##
##                    ##
##                    ##
##  ======            ##
##                    ##
##                    ##
##          ======    ##
##            f       ##
##                    ##
##  ======            ##
##                    ##
##                    ##
##          ======    ##
##                    ##
##                    ##
##  ======         s  ##
##                ######
##                ######
##          ======    ##
##                    ##
##                    ##
##  =====f            ##
##                    ##
##                    ##
##          ======    ##
##                    ##
##                    ##
##  ======            ##
##                    ##
                      ##
            ======    ##
                      ##
                      ##
########################
########################
` },
  { id: 'kuil', name: t('Skriptorium Runtuh', 'Fallen Scriptorium'), notes: [
    t('Mereka bilang yang tertulis tak bisa dihapus. Mereka belum pernah mendengar kata yang dicoret diucapkan kembali.', 'They say what is written cannot be erased. They have never heard a struck-out word spoken again.'),
  ], x: 24, y: 44, map: `
########################################
########################################
##              ####       ##         ##
##              ####       ##         ##
##         f    ####                  ##
##                                    ##
##    D                               ##
##                                    ##
##   ###
## #######
## #######
## #######  n ^^    c    s    S
########################################
########################################
########################################
########################################
########################################
########################################
` },
  { id: 'arena', name: t('Mimbar Rubrikator', 'Rubricator\'s Pulpit'), x: 132, y: 0, map: `
####################################
####################################
##            ########            ##
##            ########            ##
##                                ##
##                                ##
##                                ##
##                                ##
##                                ##
##                                ##
##                                ##
  L     =====          =====      ##
  L                               ##
  L                               ##
  L                        B      ##
####################################
####################################
####################################
` },
];
export const START_ROOM = 'masuk';
