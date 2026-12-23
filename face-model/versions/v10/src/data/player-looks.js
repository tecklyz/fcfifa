// What the built-in players look like, in the same order as the names in default-names.js (shirt numbers 1 to 16).
// "=" means the same look as that player at another team; "=Name" when his name is written differently there.
// Checked against public photos and Wikidata heights. Each code is skin, hair colour, hairstyle, beard, then height and extras:
//   skin        1 (lightest) to 7 (darkest)
//   hair colour k black, d dark brown, b brown, l light brown, y blond, w bleached, r red, g grey, e green
//   hairstyle   0 bald, z shaved, u buzz cut, s short, f medium, q quiff, c curly, a afro, n bun, p ponytail, m long,
//               t dreadlocks or braids, w cornrows, h mohawk, v receding, o bald on top, i only a patch at the front
//   beard       0 none, 1 stubble, 2 short beard, 3 full beard, M moustache, G goatee
//   height      in centimetres
//   extras      B headband, G goggles, H head guard, K face mask
const LOOK_LIST = `
RMA: 2dq1 200, 3ks3 173, 5kzG 168, 3dq3 184, 3df0 190, 3dq1 188, 3kq0 187, 2ys0 182, 4kz3 185, 5ku0 178, 6ks0 176, 4kq1 191, 5ka0 174, 2lm0 174B, 3kq1 183, 3kf0 178
BAR: 2yq1 187, 4kz2 172, 3ks1 170, 2dq2 194, 3dm0 178, 3ks0 170, 3ksG 175, 1dv0 171, 6ku1 180, 2dq3 169, 4lh1 175, 1yf0 182, 6k00 186, 3ks1 189, 3df1 174, 3ks1 182
MUN: 1yf0 193, 2df0 178, 6ku1 173, 2du1 190, 5ku1 189, 2ds1 188, =, 1ru0 168, 6ku0 178, 1bu1 176, 3kc1 180, 1y00 191, 2df0 173, 2du1 178, 3kq3 179, 2ds1 188
MCI: 3df1 188, 4ku2 178, 3kc3 185, 1rf1 181, 2bf0 188, 5kz2 193, 6ku2 172, 3kf3 180, 1yp0 195, 4kq3 170, 2dq0 171, 3kq2 186, 1yq0 175, 3df1 190, 3dz2 170, 4kf1 173
ARS: 2dpM 193, 7ku0 180, 5ku0 176, 2bf0 191, 5ku1 192, 6kz0 192, 6kc0 178, 1yf0 178, 2dq1 183, 1ys0 183, 2ds0 173, 5ku2 190, 2ds0 173, 2df1 188, 3dfG 185, 5kz0 188
SAN: 2kq0 180, 4kc0 180, 4ks0 170, 4ks2 187, 5kz0 188, 4ksM 179, 5ku0 172, 4kc0 177, 6ks0 173, 6ku0 173, =, 3ks0 180, 6kz0 180, 3dc1 174, 4ds0 184, 4wu3 178
JUV: 3kf2 192, 2ds0 181, 3dz1 187, 3ku2 178, 3dz1 176, 6wu1 191, =, 2lf2 180, 4ku0 190, 3df1 173, 1ym0 177, 3kz2 189, 3ks2 181, 6kt0 168G, 3dm3 177, 2df0 177
NAS: 3bq2 190, 4kf2 173, 3ks2 181, 2dq2 191, 5ks3 183, 2wu2 181, =, 5ks1 178, 3lf0 180, 6ku0 174, 5ka1 180, 6kc1 187, 5kc3 178, 4ks3 176, 4kq0 171, 5wu1 188
MIA: 5yu2 188, 5kc0 173, 2bc0 175, 3kf1 186, 3ka3 179, =, 6ku0 180, 2lf0 182, =, =, 3bf1 185, 2bs0 186, =, 3ks1 180, 2dq0 188, 3ku3 184
INT: 4ks1 186, 5kz0 184, 2df0 188, 3dsG 193, 3ks1 183, 2d00 177, 3kf1 180, 3lf1 175, 3kf0 183, 2dz1 170, 4kq1 174, 3kf0 190, 3wu3 175, 3kq2 176, 3kf0 178, =
MIL: 5ku0 195, 5ku0 176, 3dm1 186, 2bf0 176, 2df0 182, 5kaM 190, 2ls0 183, 3kf3 177, 2df0 188, 3kf1 180, 6kt0 188, 3dm1 187, 3kn2 184, =, 3df0 186, 3kf0 182
ATM: 1lf3 186, 3kq1 180, 2yn1 182, 3ks2 188, 3kf1 187, 3kq2 176, 2lf1 176, 2ds2 183, 1lf0 186, 4kq2 173, 3kq3 180, 3kq1 185, 6ku0 180, 3ds2 180, 1yp0 184, 4kf2 177
TEC: =, =, =, =, =, =, =, =, =, =, =, =, =, =, =, =
ESP: 3dq1 185, =, =, =, =, =, =, =, =, =, 3kq0 169, =, 3df0 182, 2rs3 183, =, 3kf0 187
FRA: 3kq3 188, 6k00 182, 3kf0 169, =, 6kz0 185, 7kz0 171, =, =, =, 3do1 185, =, 3kf0 192, =, =, 7kz0 174, 3kq3 193
ENG: 2kf0 183, =, =, 2ds0 187, =, 1yf0 177, 2lq1 183, 2df0 184, 2ls2 188, 5kc0 186, =, =, 2du2 178, 2df1 185, =, =
POR: 3kq3 189, 4kq1 182, 6ku0 183, 4ku0 188, 3ks0 182, 3kq0 190, =, =, 6kc0 175, =, =, =, 2yf0 178, 4kf1 174, 3kfG 172, 3ks1 180
GER: 1ls0 193, 2ds0 170, 2ys0 176, 3kf0 181, 3kc2 191, 2lf1 177, 2ys0 183, =Kroos, 3kf0 176, 2df0 174, 2ds0 184, 5kq2 192, 2bq2 180, 3kf1 189, 4dc0 184, 1yf0 181
ITA: =, =, =, =, =, 2lf3 184, =, 3kf0 178, 3kf0 174, 3kpG 174, 3bf0 180, =, =, 3ku2 165, =, 3ks1 185
NED: 2df0 197, 6ku1 188, 4ku0 179, 4kn3 195, =, 1yf0 180, 2lz0 180, =, =, =, =, =Stam, 2df1 180, 2bf0 178, 6kt0 176, =
BEL: =, 3kc3 190, 2lq1 189, =, 2lq2 187, 4ba2 186, =, 4ks1 176, 7kz3 191, 3ds2 175, =Yannick Carrasco, 2ds0 196, 3kp1 186, 3kf2 169, 3ba1 194, 7kw1 185
CRO: 2kq0 186, 2ds1 182, 2lm0 176B, =, 3kq2 188, =, 2ls1 184, 1yf0 182, 2df0 181, =, 3kc1 186, 2lf0 182, 2ks0 180, 3kq2 177, 2kf0 183, 2ds1 190
DEN: =, 1yf1 181, 2bq0 186, 1yn2 190, 2ds0 187, 1dq1 185, 1yf0 185, 2kc2 182, 1ys0 191, 2df0 183, 1ys0 178, 1ys1 191, 3kfM 170, 2bf0 180, 1ys1 182, 2df0 182
SUI: 2dn1 183, =, 3kn3 180, 2ls0 188, 4kw1 186, 2dq1 180, 7kt0 185, 6ku0 191, 2dq1 185, 2dq1 185, 4ku0 174, 3dq2 186, 1lf0 185, 5ku2 184, 2ks1 169, 2df1 180
AUT: 1ls0 186, 2ds1 176, 4kc0 170, 5ks1 180, 1yf0 189, 1yf0 179, 3ks3 189, 1lq2 179, 2kf0 182, 3kq0 178, 2bf0 185, 6ks2 190, 3knG 186, 1yf0 174B, 3kn1 176, 2km0 187
NOR: 1ln1 192, 1wq1 183, 1rs0 185, 1lq2 198, 2bf0 187, 2lf0 195, 1ls0 179, 1ys0 183, =, =, 4wc0 180, 1lz0 182, 1yf0 185, 1l01 179, 1lf0 190B, 1bs0 193
SWE: 2kv0 186, 3dq0 190, 1bf1 181, 2df1 187, 2ds3 187, 1bf0 177, 5kt0 177, 2df1 186, 6ks1 190, 3kn2 195, 1rf0 176, 1lz2 192, 2ds2 180, 2rq2 186, 2rh0 175, 1lf1 189
POL: 2dq0 196, 2bs1 184, 2dq0 183, 1lq1 190, 2dq0 190, 3dn3 186, 2yo0 175, 3kf0 180, 2ds1 185, 2rfM 180, 2lu0 180, 3df0 189, 2lq1 173, 2ls0 180, 2bq0 174, 2dq1 186
UKR: 2df0 191, 1rs1 180, 1lu0 181, 1ls0 189, 1bs0 181, 2dm1 181B, =, 2kq0 181, 1ls1 189, 2ds0 176, 1yf0 175, 2dm3 189, =, 2dq0 177, 1lq2 189, 2bf0 173
TUR: 3km1 186, 3ks2 180, 3bc1 174, 3ku2 192, 3ks0 188, 3ks1 170, 3kf0 176, 2lf0 176, 3ks0 191, =, 3df0 185, 3kq2 190, 3ks3 178, 3ks3 175, 3ks3 175, 3ks1 175
SRB: 2df1 196, 2du1 188, 2kq1 187, =, 2kq1 195, 2dq0 194, 2kq2 181, 3kf1 187, 3ku2 189, 2kf0 173, 2du2 184, 2du2 194, 3ks3 180, 2lq2 191, 2kf1 181, 3kf2 190
HUN: 2lv1 191, 5kz1 181, 2df0 180, 2bq1 185, 2lq1 193, 2kq0 181, 2kq0 169, 2bf1 187, 2lv0 176, 2kq0 172, 3kn3 186, 3ks3 182, 2ls0 177, 2ls0 179, 2ls1 179, 2kf0 177
CZE: 2ds0 196H, 2lu2 174, 2lf1 184, 2bu1 193, 2df2 183, 2ks0 177, 2df0 175, 2bs3 185, 1l00 202, 3kf0 180, =, 2bf0 191, 2ls1 175, 2ls1 192, 2ds0 180, 2lq0 187
GRE: 2gs0 187, 3ks0 185, 3lc1 179, 3ks2 186, 3ks1 197, 3ks1 178, 3kf1 178, 3ks1 183, 3kf0 191, 3kf2 176, 3km2 192, 3ku3 187, 3ks0 188, 3kq2 181, 3ks1 190, 3kf0 179
SCO: 2dq3 193, 2du1 185, 2ds1 178, 2dq3 188, 1yf0 185, 2kcM 180, 2lf0 173, 3ku2 178, 1yf0 175, 2df0 170, 2dq3 178, 2df1 186, 2dq0 178, 2bf0 190, 1ls0 178, 4kc1 175
WAL: 2bq2 196, 1ys0 180, 2bf0 181, 4ku3 183, 2df0 193, 2dm3 168, 2kf0 178, 4dc0 182, 2ksM 180, 2lq2 182, 2dn1 185, 2ds1 191, 3dc0 183, 2df0 173, 3kc0 186, 2dq0 195
ROU: 2bf0 185, 2ls0 177, 3kf0 184, 2lq3 194, 2kf0 177, 2ks1 180, 3ks2 180, 2bs0 169, 2ks0 175, 2kf0 174, 3kq0 183, 3ks1 188, 3ks2 179, 2kq2 170, 2bq0 177, 1ys2 184
ARG: 2dq1 195, =, 3df3 172, 3kf0 177, =, 3lf0 186, 4kq0 180, 3dq0 178, 2lm1 185, =, =, 3ks2 188, 3dm1 171B, 1yu2 176, 3kf0 182, 3dc0 169
BRA: 2df3 193B, =, =, 3kq0 187, 4ks0 183, =, =, =, 5ki0 183, 5km0 182B, =, 3kc1 183, =, 3kc3 192B, 3lf0 172, 5ku0 168
URU: 2dq1 191, 3ku1 173, =, 4yu2 191, 2df1 188, 2df0 185, 3km2 184, =, =, 2ym0 179B, 4dn1 187, =, 3kc1 184, 3kf0 181, 3ds0 182, 3kf0 177
COL: 4kmM 172, 4ks1 180, 5kc1 182, 4kc0 184, 6ks0 194, 4kf0 187, 4kc1 178, 6ku0 188, =, 4yaM 177, 5ka1 178, 7kc1 188, 7kz0 174, 6kc2 179, 3kq1 180, 6ku0 176
ECU: 3kq3 188, 5kc0 173, 3kf1 184, 6kz0 180, 7ku1 188, 7wu0 178, 7kc0 178, 5kz0 171, 7ku0 189, 4ku0 177, 4ks0 173, 7kc0 187, 6ks1 175, 6ku0 180, 4kq0 174, 7wu2 174
CHI: 3ks3 184, 3kq1 176, 3ks0 175, 3kf0 183, 3ks1 193, 4kq0 172, 4kq1 168, 4kh3 180, 3kf0 179, 3kf1 174, 4kf0 173, 3ks0 171, 5ks2 178, 3ks0 181, 3ku2 178, 4kq0 176
PAR: 4kc0 188, 4ks0 178, 3ks0 185, 4ks0 180, 4ku2 180, 4ks1 178, 3df1 191, 4ks0 185, 3ks1 183, 4ks0 174, 3wq1 168, 4kcG 186, 4kf0 175, 4kf0 163, 3kf0 186, 4ks1 193
PER: 4kt3 190, 7wz0 177, 4ks0 169, 4ks0 170, 4ks0 185, 6kc1 185, 5kc0 173, 5ks0 171, 4kn1 185, 4kq0 170, 4ks0 171, 4kz2 187, 4kf1 180, 4ks1 178, 5ks0 175, 3kf1 178
MAR: 3kc0 195, 4lc1 180, 3k03 183, 3ks2 190, 4kc1 190, 3k03 183, 3ks2 180, 4ks1 182, 4ks2 188, 3df0 170, 4kf2 175, 4ks2 189, 4ks2 176, 4ks0 185, 3ku0 186, 4ku0 188
SEN: 7ks1 194, 7ku2 174, 5kc0 184, 7kz2 188, 5ku1 183, 7ku0 174, 7wu0 182, 7ku2 189, 7kc0 180, =, 7kc1 180, 7kc0 190, 7kz1 173, 7kc0 185, 7kz0 195, 7ku2 189
EGY: 4kf0 188, 3ks2 178, 4ks0 174, 2ks2 190, 4ks1 181, 3ka3 182, 4kq2 180, 4da2 179, 4ks0 178, 4kc3 175, 4kc2 180, 3kz0 183, 3ks1 179, 4ks2 183, 4ks1 181, 4ks0 188
NGA: 7kz0 180, 7kc1 179, 7et0 186, 5ks2 191, 7kt1 185, 7kc0 188, 7ks1 174, 6kt1 180, 6wu1 186K, 7ks2 175, 7kc0 172, 7kc1 188, 7kc1 183, 7kt0 197, 7kc1 188, 7ks0 190
CIV: 7kz1 181, 6ku1 176, 7kc0 174, 7ku1 183, 7kw1 191, 7ku3 183, 7kt0 179B, 7k02 183, 4kw1 191, 7ks1 183, 7kw1 189, 7ku1 187, 7kc1 166, 7kz2 179, 7kz0 189, 7kc3 183
CMR: 7kz0 183, 6ks2 162, 6ka3 178, 7kt1 185, 5ku1 185, 7kc2 184, 7kt3 174, 7ks0 188, =, 7kz1 184, 5kz3 171, 7kc1 180, 7ku0 175, 7ks0 185, 7kt0 185, 7kz0 176
ALG: 5k02 189, 4kuM 176, 4ks1 188, 4kf0 186, 3kq0 188, 3kq2 175, 4ku3 181, 5ku1 178, 4kqG 183, 4kf0 178, 5kz0 175, 4ks2 187, 4ks3 180, 4ks1 175, 4ku3 187, 4kz1 188
JPN: 3kq0 185, 2lf0 176, 3kq1 170, 3lf0 186, 3kf0 188, 3kf0 178, 3ys0 175, 3kf0 172, 3kf0 174, 3kf0 178, 3kf0 178, 3ks1 189, 3ks0 188, 3bf0 169, 3kf0 180, 3lf0 182
KOR: 3ks0 182, 3ku0 181, 3kf0 177, 3kf0 190, 3kf0 181, 3kf0 177, 3kf0 183, 3kf0 189, 3kf0 184, 3kf0 173, 3kf0 177, 3kf0 187, 3kf0 176, 3kf0 180, 3df0 173, 3km0 178
IRN: 3kf1 196, 4km0 172, 4ks2 176, 3kf2 183, 4kq2 184, 3kq1 190, 3kq3 180, 3kf0 178, 3ks3 186, 3ksM 192, 3kf3 176, 3ks3 188, 4ks1 178, 3kq0 186, 4ks3 176, 3kf0 186
AUS: 2ls0 194, 2bf1 185, 3ku3 172, 1rq1 198, 1rz1 185, 3ks3 191, 3kq3 180, 1l00 174, 2ds0 188, 3df1 180, 2bf0 180, 2ds1 193, 1dz0 180, 3ks0 178, 3k00 182, 3kq0 184
KSA: 6ksM 191, 7kz1 178, 5ka2 171, 6ks2 178, 7ks2 182, 5kc2 180, 6kc3 181, 7ks1 192, 4ks2 176, 4kqG 171, 4kq3 177, =, 5ks0 184, 6kcM 184, 5ks1 176, 4kc1 176
USA: 4k03 191, 2ds2 169, 3wa1 183, 1rm3 191, 5ka2 188, 5kc1 175, 7kz1 170, 5kc1 185, 7kc1 178, 2dq3 177, 3ds0 173, 1ln3 186, 3ks1 183, 2dc0 185, 2d03 188, 3ds2 185
MEX: 3ka0 183B, 3ku1 175, 4kf1 177, 3kq0 182, 3ks2 184, 4kq1 185, 3ks2 191B, 4kf0 175, 3kc0 174, 4ks0 177, 3kf0 175, 4kq0 191, 4kq0 176, 4kn3 180, 3kp1 172, 3kq0 175
CAN: 2lu1 193, 1lc0 180, 7ks1 175, 6kc1 183, 4yu2 187, 2dp2 181, 1yf1 181, 6ks0 188, 5ku2 188, 7kc1 178, 5kc1 183, 3kq3 195, 6kc2 183, 3kqM 178, 3kc3 175, 3ks2 180
CRC: 4kq0 185, 6kz2 183, 3kq1 172, 4kq0 184, 3dq1 180, 3kc2 186, 4kf0 177B, 4kf0 174, 7k00 191, 4kf1 188, 4kc0 183, 3kq1 186, 6ks0 185, 5kn1 179, 4ks0 168, 6ku1 178
LIV: =, 5kc1 175, =, =, 1yf0 195, 4ku2 174, =, =, =, =, =Mohamed Salah, 2du0 185, =, =, =, =
CHE: =, =, =, =Desailly, =, =, 5ka1 175, =, 6k00 180, =, =, =, 3da3 173, =, 7ku0 177, 3df0 168
TOT: =, =, 5kc3 173, =, =, 4ku2 185, =, 1ys0 177, =, 2dq2 175, =, =, 6kc0 187, =, 2dm0 183, 2df0 173
NEW: 2ds0 185, 2lq2 178, 1ls2 201, 1ls0 193, =, 4ku2 182, 2ds0 178, 3df1 182, 2ls0 183, 2df0 173, 2lm0 186, 3da1 183, 2lf0 168, 5wc2 186, 3kq2 174, =
BAY: 1yf0 188, =Philipp Lahm, =, =, =, =, 2dzG 170, 2dq2 189, =, =, =, =, =, =, =, =
BVB: 1yf2 188, =, 5k01 176, 2bq0 191, =, 1yq0 186, 5kc1 180, 3kq1 176, =, =, 1yq1 180, 2dm2 193, 1yn0 181, =, =, =
LEV: 1lq1 189, 7kc1 171, 3du1 170, 5ku3 193, =, =Xhaka, 5kt1 172, 2du2 187, 2kf3 175, 2bf0 176, 2dc1 193, 7kc2 190, =, 3kq1 177, =, 1lq2 191
RBL: =, 4kf0 183, 1lq1 186, =, 6ks3 186, 6ku2 194, 2wf1 176, 7ks0 175, 4kw0 193, 1yf2 178, 2dq2 180, =, =, =, =, 6kc1 175
SGE: 2lq2 189, 5ks1 185, =, 2ls0 190, =W. Pacho, 3kf0 180, =, 1yv0 179, =Sébastien Haller, =, 2lq0 176, 1yf2 184, =, 1yf0 178, =, 3kq1 182
PSG: 3kq2 196, =, 5ks1 183, =, =, =, =, 3kc0 189, =, =, =, =W. Pacho, =, =, =, =
OLM: 2d0G 180, 3kc0 172, =, 3kf0 187, 7kz1 190, 2ds0 170, =, 3km2 185, 2ds0 177, 5kh1 175, 2dm0 188, =, 3kf0 180, 2bs2 182, 3kq0 175, =
ASM: 3kq2 192, 5ku1 183, =, =, =, 5kz1 188, 3kf0 164, =, =, =, 1lq0 178, 7kc1 184, 7kc0 185, 7ks2 189, 3kq2 171, =
LYO: 3kf1 180, 3dq0 180, =, 7kc2 182, 5kz0 184, 1rf0 185, 5ku0 184, 3kf1 179, =, 3kq2 173, 4ku1 178, 5k00 183, 7ku0 180, 4ku2 180, =, 6ks2 175
LIL: 6ku2 191, 2dq1 176, =, 3kq1 190, =, 3ks0 177, 3kq2 171, 5kc0 168, =, =Eden Hazard, =, =, 6kc0 180, 6ks1 172, =, 3kq1 188
NAP: 3k02 183, 3kc1 184, =, 3kc0 180, 2ds1 192, 2bu1 170, 3kq1 178, 2dh1 183, =, 4ka0 165, 2kf2 183B, =, 3kf3 170, =, =, =
ROM: =, =, 3kqG 180, 6kc0 183, 5ku1 194, =, 3ku2 186, 2lc0 183, =, 2lf1 180, =Mohamed Salah, =, 2du2 186, 2dq2 186, 4whG 178, 2ls0 193
ATA: 3kq1 191, 2dq0 185, 2dq2 181, 2ds0 194, 3kq1 188, 2df0 185, =, 2lq1 188, 4kq0 178, 2lq2 165, =, 2ds2 190, 2bc0 187, 4kc2 182, 1ls0 184, 7ks1 188
LAZ: 3dp1 188, 2bu1 174, 2bs1 183, 2dq2 189, =, 1yf2 179, 4kc1 175, 3df1 184, =, 3wq2 182, 3kf0 179, 2ds3 192, 2ls2 183, =, =, 2lq2 182
BEN: =, 3ks0 173, =, 5kz0 193, 3ks2 183, 6ks0 172, 3kq2 170, 2df0 171, =, 3kf1 170, =, =, =, =, =, =
FCP: 3kf1 186, 3kc0 173, =, 3kf0 188, =, =, 4kzG 175, 3kf0 186, =, =, =, =, 4kc0 180, =, =, 7ku1 185
SCP: =, 3kq0 176, =Nuno Mendes, 2lf0 196, 3kq2 185, 7ks0 190, =, 3kc1 173, =, =, 5kc1 175, 3ks0 185, 5ks2 184, =, 1yf1 185, 5ku0 175
AJA: =, 4kc0 177, =, 1yf0 189, 2dc0 176, 1lz1 179, 5kc0 175, 3km0 181, =, =, =, 2dq0 179, =, =, =, =
PSV: 1yf0 188, =, =, =, =, 3kc0 186, =, 1rq0 185, 2df1 188, 3df0 185, =, 3ka1 182, 4kc0 171, 1lq1 185, 4ku3 185, =
FEY: 2dq2 188, 6ku2 184, 4ku1 183, 2l01 183, 2dq2 188, 2dc0 188, 1yf0 184, 5ka0 193, 3kq2 182, =, 2df0 172, 3ks0 180, 6kw0 170, 3kf0 185, 5kw1 177, =
GAL: =, 7kz1 178, 3ks1 184, =G. Popescu, 3kz0 181, 3dz1 168, 2ds0 173, 3kn3 182, 3yq3 181, =, 3kz0 177, =, 3ks0 178, 5k0G 183, =, =
FEN: 3ks1 191, 3kq3 174, =, =, 1du0 191, =, =Dirk Kuyt, 5kc2 169, =, 3kz0 175, =, 4ku0 182, =, 2yh3 180, 3ku1 189, =
CEL: 1yf0 196, =, =, =, 3kf0 193, 7kc1 188, =Larsson, 2dz0 175, 3lf0 170, =S. Nakamura, 1rs0 155, 4ku2 183, 3kq1 175, =, 1rz0 175, 1rz1 185
`;
// other ways people write a few of the names
// Players who aren't in a built-in squad. Type the name in the names editor to get them: name: look code, playstyle
const EXTRA_LOOKS = {
  Kahn: ['1yf0 188', 'g'],
};
const LOOK_ALIAS = {
  'oliver kahn': 'Kahn',
  'o kahn': 'Kahn',
  'cristiano ronaldo': 'C. Ronaldo',
  cristiano: 'C. Ronaldo',
  cr7: 'C. Ronaldo',
  'ronaldo nazario': 'Ronaldo',
  r9: 'Ronaldo',
  'vinicius junior': 'Vinícius Jr.',
  vinicius: 'Vinícius Jr.',
  'son heung min': 'Son Heung-min',
  son: 'Son Heung-min',
  james: 'James Rodríguez',
  salah: 'Mohamed Salah',
  lahm: 'Philipp Lahm',
};

export { EXTRA_LOOKS, LOOK_ALIAS, LOOK_LIST };
