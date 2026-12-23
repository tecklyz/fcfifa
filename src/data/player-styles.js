// How each built-in player plays: one letter per shirt number 1 to 16, "=" for the same player as in another team (see player-looks.js).
//   g shot stopper, z sweeper keeper, s speedster, f finisher, l long shots, t target man, p playmaker, d dribbler,
//   x crosser, k set-piece specialist, w ball winner, a aerial wall, b ball-playing defender, e engine
const STYLE_LIST = `
RMA: gwkabwfpfsdsdpef
BAR: zxsbwpfdsddksppf
MUN: gxsabp=pfldwxwpf
MCI: zsbpbaspffdwpppe
ARS: gxwabedpfpsawwds
SAN: gxxaaedeff=bxkpf
JUV: gewwwl=efklbxwkl
NAS: gsxbap=wdsswxeel
MIA: gsxww=ee==sa=epf
INT: gsxawwdeflfbxke=
MIL: gswbwefwfpsws=sf
ATM: gxwawpfesddawwsf
TEC: ================
ESP: g=========s=xp=t
FRA: zwx=ww===d=b==wt
ENG: g==a=bklfe==xl==
POR: gxswww==l===xppf
GER: zxkbbpe=fltbxldf
ITA: =====w=efdl==p=t
NED: zexa=pd=====bdl=
BEL: =xb=bp=ltd=awdtf
CRO: gxx=a=ldf=xwsdpt
DEN: =xebbwdespsbxdkf
SUI: g=kwbeswtldbxelf
AUT: gexkbwtwflpaxwlf
NOR: gelbwefp==daxeet
SWE: gxxbakfpdtdasdsf
POL: gxwaawskfssbxppf
UKR: gxwbbw=ltdsb=pdf
TUR: gwdaapppt=dwxdlf
SRB: gak=awpwtdxwxtlf
HUN: gxsawpswpllwkext
CZE: gxxwwddltp=awtdf
GRE: gexwakeetldswlwf
SCO: gsxabwfefpdaxlpf
WAL: gwbaapewfesaxkst
ROU: gxbawwdkfpdwxlpt
ARG: g=wa=pdpl==wepkf
BRA: z==ab===fd=b=pkf
URU: gw=sapf==ls=xdwk
COL: zesbaede=pdsswld
ECU: gswawwdwtdsaxsef
CHI: gxxbaedetpfwxkpf
PAR: gkwwawtefsdawwwt
PER: gsxwwwkptddalekf
MAR: gsbabwxdtddaxbet
SEN: gxsabwdef=swxeaf
EGY: gexabwspfsswxpdt
NGA: gxwawwdpsddalppf
CIV: gxxswesetdtsxwet
CMR: gxwwwese=tsbxwpf
ALG: gdxbbpdefpdadppt
JPN: gesbwwplfkdabdpf
KOR: gsxabpfpfdsbxeef
IRN: zsxaawddftdwxlpt
AUS: gwxaaksptdxaxtlf
KSA: gsswspfefdf=xdwf
USA: gxsabwsefdsbappl
MEX: gxsbwwtkfdsalepf
CAN: gwswawdetfsaspel
CRC: gxxabedptpsaxwpd
LIV: =x==ap=====w====
CHE: ======d=l===w=ek
TOT: ==s==d=d=p==s=pf
NEW: gkaa=pewlddbxel=
BAY: g=====de========
BVB: g=xb=wdp==sax===
LEV: zska==ewfdtb=e=t
RBL: =xk=swdetps====s
SGE: gs=b=b=w==pa=k=f
PSG: g=w====p========
OLM: zx=bww=elkd=wpd=
ASM: gs===ws===paxwp=
LYO: gw=bbldk=dlawe=f
LIL: zx=a=wdp====ww=l
NAP: ze=wapsl=dd=x===
ROM: ==xba=lp=p==selt
ATA: geebww=edp=wxelt
LAZ: gswb=wde=pdae==f
BEN: =e=aalsp=d======
FCP: gx=a==de====w==t
SCP: =x=abw=f==daw=pf
AJA: =s=abedp===b====
PSV: g====w=pte=bdpe=
FEY: gbxabwekf=dwxpe=
GAL: =sw=wwskf=d=xw==
FEN: gx==a==e=k=w=lw=
CEL: g===aw=ws=dwx=et
`;
// Players known for one move. Everyone else gets a move that fits his playstyle.
const MOVE_LIST = {
  stepover:
    'C. Ronaldo, Ronaldo, Robinho, Figo, Mbappé, Vinícius Jr., Nani, Ribéry, Okocha, Coman, Overmars, Bale, Pedro Gonçalves',
  roulette: 'Zidane, Maradona, Thiago, Nasri, Prosinečki, Hagi, Payet, Boufal, Verratti',
  elastico: 'Ronaldinho, Ibrahimović, Neymar, Jadon Sancho, Quaresma, Ziyech, Neres, Romário',
  ballroll: 'Iniesta, M. Laudrup, Messi, Xavi, Pedri, Riquelme, Pogba, Valderrama, Kroos, Busquets',
  heel: 'Eden Hazard, Kaká, Mané, Mitoma, Henry, Eto\'o, Alphonso Davies, Rafael Leão, Sócrates',
  fake: 'Cruyff, Robben, Mahrez, Mohamed Salah, Kvaratskhelia, Bergkamp, Giggs, Saka, Di María, Suárez, Son Heung-min, Lewandowski, Harry Kane',
};

export { MOVE_LIST, STYLE_LIST };
