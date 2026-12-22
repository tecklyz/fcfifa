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
RMA: 2ds1 200, 3ks3 173, 5kz0 168, 3dq3 184, 3ds0 190, 4ds1 188, 3kq0 187, 2ys0 182, 4kz3 185, 5ku0 178, 6ks0 176, 4ks1 191, 5ka0 174, 2lm0 174B, 3ks1 183, 3kf0 178
BAR: 2yq1 187, 4kz2 172, 3ks1 170, 2dq2 194, 3dm0 178, 3ks0 170, 3ksG 175, 1dv0 171, 6ku0 180, 2dq3 169, 4lh1 175, 1yf0 182, 6k00 186, 3ks1 189, 3df1 174, 3ks1 182
MUN: 1yf0 193, 2ds0 178, 6kz0 173, 2du1 190, 5kz1 189, 2ds0 188, =, 1ru0 168, 6kz0 178, 1du1 176, 3kc1 180, 1y00 191, 2ds0 173, 2du1 178, 3ks3 179, 2ds0 188
MCI: 3df1 188, 5ku2 178, 3kc3 185, 1rf1 181, 2lq0 188, 5kz2 193, 6ku2 172, 3kf3 180, 1yp0 195, 4kq3 170, 2dq0 171, 3ks2 186, 1yq0 175, 3ds1 190, 3ds1 170, 4kf0 173
ARS: 2dpM 193, 7kt0 180, 5ku0 176, 2ds0 191, 6ku1 192, 6kz0 192, 6ks0 178, 1yf0 178, 2ds0 183, 1ys0 183, 2ds0 173, 5ku2 190, 2ds0 173, 2ds2 188, 3dfG 185, 5kz0 188
SAN: 2ks0 180, 5kc0 180, 3ks0 170, 4ks2 187, 5kz0 188, 4ksM 179, 6kz0 172, 4kc0 177, 6ks0 173, 6ks0 173, =, 3ks0 180, 4kz0 180, 3dc1 174, 3dc0 184, 4wu3 178
JUV: 3kf1 192, 2ls0 181, 3dz1 187, 3ks0 178, 3dz1 176, 6kh1 191, =, 2lf2 180, 4kz0 190, 3ds1 173, 1ym0 177, 3kz2 189, 3ks2 181, 6kt0 168G, 3dm3 177, 2df0 177
NAS: 3ks2 190, 5ks2 173, 3ks2 181, 2ds2 191, 5ks3 183, 2wu2 181, =, 5ks1 178, 3df0 180, 7ks0 174, 5ku1 180, 6wt1 187, 5kc3 178, 5ks3 176, 4ks0 171, 5kz1 188
MIA: 5yu2 188, 5kc0 173, 2df0 175, 3ks1 186, 3ka3 179, =, 6ku0 180, 2lf0 182, =, =, 3ks1 185, 2ls0 186, =, 3ks1 180, 2df0 188, 3kz3 184
INT: 4ks1 186, 5kz0 184, 2ds0 188, 3dsG 193, 3kz1 183, 2d00 177, 3kf1 180, 3lq1 175, 3kf0 183, 2dz0 170, 4ks1 174, 3ks0 190, 3wu3 175, 3ks2 176, 3ks0 178, =
MIL: 6kz0 195, 5ku0 176, 3dm1 186, 2lv0 176, 2ds0 182, 5kcM 190, 2ls0 183, 3kf3 177, 2ds0 188, 3kf1 180, 6kt0 188, 3dm1 187, 3ks2 184, =, 3ds0 186, 3kf0 182
ATM: 1ls3 186, 3ks1 180, 3dn1 182, 3ks2 188, 3kf1 187, 3ks2 176, 2yf1 176, 2ds2 183, 1yf0 186, 4kq2 173, 3kq3 180, 3ks1 185, 6ku0 180, 3ds2 180, 1yp0 184, 4kf2 177
TEC: =, =, =, =, =, =, =, =, =, =, =, =, =, =, =, =
ESP: 3ks1 185, =, =, =, =, =, =, =, =, =, 3ks0 169, =, 3ds0 182, 2rs3 183, =, 3kq1 187
FRA: 3ks3 188, 6k00 182, 3ks0 169, =, 6kz0 185, 7kz0 171, =, =, =, 3do1 185, =, 3kc0 192, =, =, 7kz0 174, 3kq3 193
ENG: 2ds0 183, =, =, 2ds0 187, =, 1ys0 177, 2yq1 183, 2ds0 184, 2ls2 188, 5kc0 186, =, =, 2dz2 178, 2ds0 185, =, =
POR: 3kz3 189, 4kq1 182, 6kz0 183, 5kz0 188, 3ks0 182, 3ks0 190, =, =, 6ks0 175, =, =, =, 2yf0 178, 4kf1 174, 3kfG 172, 3ks1 180
GER: 1ls0 193, 2ds0 170, 2ys0 176, 3kf0 181, 3kc2 191, 2lq1 177, 2ys0 183, =Kroos, 3kf0 176, 2ds0 174, 2ds0 184, 5ks2 192, 2ls2 180, 3ks1 189, 5dc0 184, 1yf0 181
ITA: =, =, =, =, =, 2ls3 184, =, 3kf0 178, 3kc0 174, 3kpG 174, 3ks0 180, =, =, 3ks2 165, =, 3ks1 185
NED: 2ds0 197, 6ku1 188, 4kz0 179, 5kn3 195, =, 1yf0 180, 2lz0 180, =, =, =, =, =Stam, 2df1 180, 2bf0 178, 6kt0 176, =
BEL: =, 3kc3 190, 2lq1 189, =, 2lq2 187, 4da2 186, =, 5ks1 176, 7kz3 191, 3ds2 175, =Yannick Carrasco, 2ds0 196, 3kp1 186, 3kf2 169, 4ka1 194, 7kw1 185
CRO: 2ks0 186, 2ds1 182, 2ym0 176B, =, 3ks2 188, =, 2ls1 184, 1yf0 182, 2ks0 181, =, 3ks1 186, 2ks0 182, 2ks0 180, 3ks2 177, 2kf0 183, 2ds1 190
DEN: =, 2ds1 181, 2ls0 186, 1yn2 190, 2df0 187, 1ls1 185, 1yf0 185, 2ds2 182, 1ys0 191, 2df0 183, 1ys0 178, 1ys1 191, 3kmM 170, 2ls0 180, 1ys1 182, 2ds0 182
SUI: 2df1 183, =, 3kf3 180, 2ls0 188, 5kt1 186, 2ls1 180, 7kt0 185, 6ku0 191, 2ds1 185, 2kz2 185, 4ku0 174, 3ks2 186, 1yv0 185, 5ku2 184, 2ks1 169, 2ds1 180
AUT: 1ls0 186, 2ds1 176, 5ks0 170, 5ks1 180, 1yf0 189, 1rf0 179, 3ks3 189, 1rs2 179, 2kf0 182, 3kq0 178, 2ys0 185, 7ks2 190, 3kfG 186, 1yf0 174B, 3kf1 176, 2km0 187
NOR: 1lf1 192, 1wu1 183, 1rs0 185, 1lq2 198, 2ds0 187, 2lf0 195, 1ls0 179, 1ys0 183, =, =, 5wc0 180, 1lz0 182, 1yf0 185, 1l01 179, 1lf0 190B, 1ls0 193
SWE: 2kv0 186, 3dq0 190, 1ys1 181, 2dc1 187, 2ds3 187, 1l00 177, 5kt0 177, 2df1 186, 6ks1 190, 3kn2 195, 1yf0 176, 1rz2 192, 2ds2 180, 2lc0 186, 2rh0 175, 1lq1 189
POL: 2du0 196, 2ls1 184, 2ds0 183, 1rc1 190, 2ds0 190, 3df3 186, 2yo0 175, 3kf0 180, 2ds1 185, 2rfM 180, 2ls0 180, 3ds0 189, 2ds1 173, 2ls0 180, 2ls0 174, 2ds1 186
UKR: 2df0 191, 1rs1 180, 1lu0 181, 1ls0 189, 1ls0 181, 2dm1 181B, =, 2kq0 181, 1ls1 189, 2ds0 176, 1ym0 175, 2dm3 189, =, 2ds0 177, 1ls2 189, 2ds0 173
TUR: 3km1 186, 3ks2 180, 3lc1 174, 3ku2 192, 3kf0 188, 3ks1 170, 3kf0 176, 2lf0 176, 3ks0 191, =, 3df0 185, 3ks2 190, 3ks3 178, 3ks3 175, 3ks3 175, 3ks1 175
SRB: 2ds1 196, 2ds1 188, 2ks1 187, =, 2ks1 195, 2ds0 194, 2ks2 181, 3kf1 187, 3kz2 189, 2kf0 173, 2ds2 184, 2dz2 194, 3ks3 180, 2lq2 191, 2kf1 181, 3kf2 190
HUN: 2lv1 191, 5kz1 181, 2df0 180, 2ls1 185, 2lq1 193, 2ks0 181, 2ks0 169, 2ls1 187, 2lv0 176, 2ks0 172, 3kf3 186, 3ks3 182, 2ls0 177, 2ls0 179, 2ls1 179, 2ks0 177
CZE: 2ds0 196H, 2ls2 174, 2lf1 184, 2lz1 193, 2dm2 183, 2ks0 177, 2dm0 175, 2lf0 185, 1l00 202, 3kf0 180, =, 2ds0 191, 2ls1 175, 2lc1 192, 2ds0 180, 2lq0 187
GRE: 2gs0 187, 3ks0 185, 3lc1 179, 3ks2 186, 3kf1 197, 3ks1 178, 3ks1 178, 3ks1 183, 3ks0 191, 3kf2 176, 3km2 192, 3kf3 187, 3ks0 188, 3kq2 181, 3ks1 190, 3ks0 179
SCO: 2ds3 193, 2d01 185, 2ds1 178, 2ds3 188, 1yf0 185, 2kcM 180, 2ls0 173, 3kz2 178, 1yf0 175, 2ds0 170, 2ds3 178, 2ds1 186, 2ds0 178, 2df0 190, 1ls0 178, 5kc1 175
WAL: 2rq2 196, 1ys0 180, 2ds0 181, 5kt3 183, 2ds0 193, 2dm3 168, 2ks0 178, 5lc0 182, 2ksM 180, 2ls2 182, 2dn2 185, 2ds1 191, 3dc0 183, 2ds0 173, 4kc0 186, 2dq0 195
ROU: 2ks0 185, 2ls0 177, 3kf0 184, 2lq3 194, 2ks0 177, 2ks1 180, 3ks2 180, 2ls0 169, 2ks0 175, 2kf0 174, 3ks0 183, 3ks1 188, 3ks2 179, 2ks2 170, 2lz0 177, 1ys2 184
ARG: 3ks0 195, =, 3dq3 172, 3kf0 177, =, 3kf0 186, 4ks0 180, 3lq0 178, 2lm1 185, =, =, 3ks2 188, 3dm1 171B, 1rz2 176, 3ks0 182, 3dc0 169
BRA: 2df3 193B, =, =, 3ks0 187, 4ks0 183, =, =, =, 5ki0 183, 5km0 182B, =, 4kc1 183, =, 3kc3 192B, 3lf0 172, 5ku0 168
URU: 3ks1 191, 3ks1 173, =, 5yu2 191, 2lf1 188, 2df0 185, 3km2 184, =, =, 2ym0 179B, 4dn1 187, =, 3ks1 184, 3kf0 181, 3df0 182, 3kf0 177
COL: 4kmM 172, 4ks1 180, 6kc1 182, 4kc0 184, 7ks0 194, 4kc0 187, 5ks1 178, 6ku0 188, =, 4yaM 177, 6ka1 178, 7kc1 188, 7kt0 174, 6ks2 179, 3kq0 180, 6ku0 176
ECU: 3ks3 188, 6kt0 173, 5kc1 184, 6kz0 180, 7ku1 188, 7wu0 178, 7kc0 178, 5kz0 171, 7kz0 189, 4kc0 177, 4ks0 173, 7kc0 187, 6ks1 175, 6kz0 180, 4ks0 174, 7wu2 174
CHI: 3ks3 184, 3ks1 176, 3ks0 175, 3kf0 183, 3ks1 193, 4ks0 172, 4ks1 168, 4kh3 180, 4kf0 179, 3kf1 174, 4kf0 173, 4ks0 171, 5ks2 178, 3ks0 181, 3kq2 178, 4kq0 176
PAR: 4ks0 188, 4ks0 178, 3ks0 185, 4ks0 180, 4ks2 180, 4ks1 178, 3df1 191, 4ks0 185, 3ks1 183, 4ks0 174, 4wq1 168, 4kcG 186, 4kf0 175, 4ks0 163, 3kf0 186, 4ks1 193
PER: 5kt3 190, 7wz0 177, 4ks0 169, 5ks0 170, 4ks0 185, 6kt1 185, 6kc0 173, 5ks0 171, 4kn1 185, 5kh0 170, 4ks0 171, 5kz2 187, 4kf1 180, 5ks1 178, 5ks0 175, 3kn1 178
MAR: 3kc0 195, 4lc1 180, 3k03 183, 3ks2 190, 4kq1 190, 3k03 183, 3ks2 180, 5ks1 182, 5ks2 188, 3dq0 170, 4kf2 175, 3ks2 189, 4ks2 176, 4ks0 185, 3ks0 186, 4ks0 188
SEN: 7ks1 194, 7ku2 174, 5kc0 184, 7kz2 188, 5kz1 183, 7kz0 174, 7wu0 182, 7ku2 189, 7kt0 180, =, 7kc1 180, 7wt0 190, 7kz1 173, 7kc0 185, 7kz0 195, 7ku2 189
EGY: 4kf0 188, 3ks2 178, 4ks0 174, 2ds2 190, 4ks1 181, 3ka3 182, 4ks2 180, 4kt2 179, 4ks0 178, 4kc3 175, 4kc2 180, 4kz0 183, 4ks1 179, 4ks2 183, 4ks1 181, 4ks0 188
NGA: 7kz0 180, 7ka1 179, 7et0 186, 5ks2 191, 7kt1 185, 7ks0 188, 7ks1 174, 7kt1 180, 6wu1 186K, 7ks2 175, 7lt0 172, 7kc1 188, 7kt1 183, 7kt0 197, 7kc1 188, 7ks0 190
CIV: 7kz1 181, 7kc1 176, 7kc0 174, 7kc1 183, 7kt1 191, 7ku3 183, 7kt0 179B, 7k02 183, 5kn1 191, 7ks1 183, 7kt1 189, 7ks1 187, 7kc1 166, 7kz2 179, 7kz0 189, 7kt3 183
CMR: 7kz0 183, 6ks2 162, 6ka3 178, 7kt1 185, 5ku1 185, 7kc2 184, 7kt3 174, 7ks0 188, =, 7kz1 184, 5kz3 171, 7kt1 180, 7ku0 175, 7ks0 185, 7kt0 185, 7kz0 176
ALG: 5k02 189, 4ksM 176, 4ks1 188, 4ks0 186, 3kq0 188, 3kq2 175, 4ks2 181, 5kz1 178, 4kqG 183, 4kf0 178, 5kz0 175, 4ks2 187, 4kf3 180, 4ks1 175, 4ku3 187, 4kz1 188
JPN: 3ks0 185, 2lf0 176, 3ks1 170, 3lf0 186, 3kf0 188, 3kf0 178, 3ys0 175, 3ks0 172, 3kf0 174, 3kf0 178, 3kf0 178, 3ks1 189, 3ks0 188, 3lf0 169, 3kf0 180, 3lf0 182
KOR: 3ks0 182, 3kz0 181, 3kf0 177, 3kq0 190, 3kf0 181, 3kf0 177, 3kf0 183, 3kf0 189, 3kf0 184, 3kf0 173, 3kf0 177, 3kf0 187, 3ks0 176, 3kf0 180, 3df0 173, 3km0 178
IRN: 4kf1 196, 4km0 172, 4ks2 176, 3kf2 183, 4kq2 184, 3kq1 190, 3kq3 180, 3kf0 178, 3ks3 186, 3ksM 192, 3ks3 176, 3ks3 188, 4ks1 178, 3ks0 186, 4ks3 176, 3kf0 186
AUS: 2lv0 194, 2ls1 185, 3kz3 172, 1rq1 198, 1rz1 185, 3kf3 191, 3kq3 180, 1l00 174, 2dz0 188, 3ds1 180, 2df0 180, 2ds1 193, 1l00 180, 4ks0 178, 3k00 182, 3ks0 184
KSA: 6ksM 191, 7kz1 178, 5ka2 171, 6ks2 178, 7ks2 182, 5kc2 180, 6kc3 181, 7ks1 192, 4ks2 176, 5kqG 171, 4kq3 177, =, 5ks0 184, 7kcM 184, 5ks1 176, 5kc1 176
USA: 4k03 191, 2ds2 169, 4ya1 183, 1rm3 191, 5ka2 188, 6kc1 175, 7kz1 170, 5lc1 185, 7kt1 178, 2dc3 177, 3dv1 173, 1yf3 186, 3ks1 183, 2dc0 185, 2d03 188, 3ds2 185
MEX: 3ka0 183B, 4kz1 175, 4ks1 177, 3kf0 182, 3ks2 184, 4ks1 185, 3ks2 191B, 4kf0 175, 3kc0 174, 4ks0 177, 3kf0 175, 4kq0 191, 4kq0 176, 4kn3 180, 3kp1 172, 3kq0 175
CAN: 2lz1 193, 1lc0 180, 7ks1 175, 6kt1 183, 5yu2 187, 2dp2 181, 1yf1 181, 6ks0 188, 6ku2 188, 7kc1 178, 5ka1 183, 3kq3 195, 7kc2 183, 3kqM 178, 3kq3 175, 4kc2 180
CRC: 4kq0 185, 6kz2 183, 3kq1 172, 4kq0 184, 3dz1 180, 3kz1 186, 4kf0 177B, 4kf0 174, 7k00 191, 4kf1 188, 5kc0 183, 3kq1 186, 6ks0 185, 5kn1 179, 4ks0 168, 7ku1 178
LIV: =, 5kc1 175, =, =, 1yf0 195, 4ku2 174, =, =, =, =, =Mohamed Salah, 2du0 185, =, =, =, =
CHE: =, =, =, =Desailly, =, =, 5ka1 175, =, 6k00 180, =, =, =, 3da3 173, =, 7ku0 177, 3df0 168
TOT: =, =, 5kc3 173, =, =, 4kh2 185, =, 1ys0 177, =, 2dq2 175, =, =, 6kt0 187, =, 2dm0 183, 2ds0 173
NEW: 2ds0 185, 2dc2 178, 1ls2 201, 1ls0 193, =, 4kq2 182, 2ds0 178, 3dm1 182, 2lv0 183, 2df0 173, 2lm0 186, 3da1 183, 2lf0 168, 5wc2 186, 3kq2 174, =
BAY: =, =Philipp Lahm, =, =, =, =, 2dzG 170, 2dq2 189, =, =, =, =, =, =, =, =
BVB: 1yf2 188, =, 5k01 176, 2dq0 191, =, 1yq0 186, 5kc1 180, 3kc1 176, =, =, 1yq1 180, 2dm2 193, 1yf0 181, =, =, =
LEV: 1rq1 189, 7kt1 171, 3dz1 170, 5ks2 193, =, =Xhaka, 5kt1 172, 2dz2 187, 2kf3 175, 2df0 176, 2dc1 193, 7kt2 190, =, 3kq1 177, =, 1rs2 191
RBL: =, 5kf0 183, 1ls1 186, =, 7ks3 186, 7kc2 194, 2wf1 176, 7ks0 175, 4kt0 193, 1yf2 178, 2dq2 180, =, =, =, =, 6kt1 175
SGE: 2lq2 189, 5ks1 185, =, 2ls0 190, =W. Pacho, 3kf0 180, =, 1yv0 179, =Sébastien Haller, =, 2dq0 176, 1yf2 184, =, 1yf0 178, =, 3kf1 182
PSG: 3kv2 196, =, 6ks1 183, =, =, =, =, 3kc0 189, =, =, =, =W. Pacho, =, =, =, =
OLM: 2d0G 180, 3kc0 172, =, 3kc0 187, 7kz1 190, 2ds0 170, =, 3km2 185, 2ds0 177, 5kh1 175, 2dm0 188, =, 3kf0 180, 2ls2 182, 3kq0 175, =
ASM: 3kq2 192, 5kz1 183, =, =, =, 5kz1 188, 3kf0 164, =, =, =, 1lq0 178, 7ka1 184, 7kc0 185, 7ks2 189, 3kq2 171, =
LYO: 3kf1 180, 3ds0 180, =, 7kc2 182, 5kz0 184, 1rf0 185, 5kz0 184, 3kf1 179, =, 3kq2 173, 5ku1 178, 5k00 183, 7kz0 180, 4ku2 180, =, 6ks2 175
LIL: 7kc2 191, 2dq1 176, =, 3kq1 190, =, 2ds2 177, 3kq2 171, 5kc0 168, =, =Eden Hazard, =, =, 3ks0 180, 6ks1 172, =, 3kq1 188
NAP: 3k02 183, 4kc1 184, =, 3kc0 180, 2ds1 192, 2dz1 170, 3kq1 178, 2dh1 183, =, 4ka0 165, 2kf2 183B, =, 3kf3 170, =, =, =
ROM: =, =, 3kqG 180, 6kc0 183, 5kq1 194, =, 3kq2 186, 2lc0 183, =, 2lf1 180, =Mohamed Salah, =, 2dz2 186, 2df2 186, 5yhG 178, 2lf0 193
ATA: 3ks1 191, 2ls0 185, 2ds2 181, 2ds0 194, 3kq1 188, 2df0 185, =, 2ds1 188, 5ks0 178, 2lq2 165, =, 2ds2 190, 2lc0 187, 5kc2 182, 1ls0 184, 7ks1 188
LAZ: 3dp1 188, 2ds1 174, 2ls1 183, 2dq2 189, =, 1yf2 179, 5kc1 175, 3df1 184, =, 3wq2 182, 3kf0 179, 2ds3 192, 2ls2 183, =, =, 2lq2 182
BEN: =, 3ks0 173, =, 5ku0 193, 3ks2 183, 6ks0 172, 3kq2 170, 2dc0 171, =, 3kf1 170, =, =, =, =, =, =
FCP: 3kf1 186, 3kc0 173, =, 3kf0 188, =, =, 4kzG 175, 3kf0 186, =, =, =, =, 4kc0 180, =, =, 7ku1 185
SCP: =, 3ks0 176, =Nuno Mendes, 2lf0 196, 3kq2 185, 7ks0 190, =, 3kc1 173, =, =, 5kc1 175, 3ks0 185, 5ks2 184, =, 1yf1 185, 5kc0 175
AJA: =, 5kc0 177, =, 1yf0 189, 2dc0 176, 1lz1 179, 5ka0 175, 3km0 181, =, =, =, 2dq0 179, =, =, =, =
PSV: 1yf0 188, =, =, =, =, 3kf0 186, =, 1rq0 185, 2df1 188, 3df0 185, =, 4ka1 182, 4kc0 171, 1lq1 185, 5kc3 185, =
FEY: 2dq2 188, 6ku2 184, 4kq1 183, 2l01 183, 2dq2 188, 2lc0 188, 1yf0 184, 5ka0 193, 3kq2 182, =, 2lq0 172, 3ks0 180, 6kt0 170, 3kf0 185, 5kt1 177, =
GAL: =, 7kz1 178, 3ks1 184, =G. Popescu, 3ks0 181, 3wz1 168, 2df0 173, 3kn3 182, 3yq3 181, =, 3kz0 177, =, 3ks0 178, 5k0G 183, =, =
FEN: 3ks1 191, 3kq3 174, =, =, 1lh0 191, =, =Dirk Kuyt, 6kc2 169, =, 3kz0 175, =, 5kc0 182, =, 2yh3 180, 3kf1 189, =
CEL: 1yf0 196, =, =, =, 3kf0 193, 7ku1 188, =Larsson, 2dz0 175, 3lf0 170, =S. Nakamura, 1rc0 155, 5ku2 183, 3kq1 175, =, 1rz0 175, 1rz1 185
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
