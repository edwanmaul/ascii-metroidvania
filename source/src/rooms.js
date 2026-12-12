// The world: rooms placed on one big grid (x, y in tiles). Walking off a room's edge takes you
// into whichever room covers that spot. Each map is plain text, one character per tile:
//   # rock   = one-way platform   ^ spikes   L gate (shuts during the boss fight)
//   X loose type (FRG breaks it)   % bare Naskah showing through the page (decoration)
//   P start   S bench (rest + save)   D the CUR syllable   n margin note (text from notes[], in order)
//   M the doctrine mural   c crawler   f moth (flies)   s spitter (shoots)   B boss
export const ROOMS = [
  { id: 'masuk', name: 'Sel Vonis', x: 0, y: 0, notes: [
    'Dinding ini disusun dari huruf lepas. Kata di punggungmu bisa mematahkannya.',
    'Aku juga mengira itu bukan salahku.  (goresan di kayu rangka, tangan lain)',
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
  { id: 'lumut', name: 'Penjara Margin', notes: [
    'Kamu bukan yang pertama membawa rangka ini. Lihat goresan di kayunya.',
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
  { id: 'jurang', name: 'Jurang Halaman', notes: [
    'Lompatan saja tak cukup di sini. Jarak ini hanya tunduk pada kata yang berlari.',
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
  { id: 'sumur', name: 'Sumur Tinta', notes: [
    'Tinta tidak berdarah karena marah. Ia berdarah karena tidak tahu harus berhenti di mana.',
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
  { id: 'kuil', name: 'Skriptorium Runtuh', notes: [
    'Mereka bilang yang tertulis tak bisa dihapus. Mereka belum pernah mendengar kata yang dicoret diucapkan kembali.',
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
  { id: 'arena', name: 'Mimbar Rubrikator', x: 132, y: 0, map: `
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
