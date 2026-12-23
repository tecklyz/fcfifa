// Face shapes of well-known players, as amounts of the shapes in public/players/head.json. Everyone else gets a face of his own from his name.
const FACE_LIST = `
C. Ronaldo: tri.25 invtri.07 long.28 chinW+.18 chinP+.25 noseL-.19 noseD+.25 tipUp.07 mouthW-.20 browD.11 cheek+.40 cheekV+.12 eyeDown.20 slantDown.12 innerDown.15 eyeW-.11 browB.07 noseUp.18 base+.11 noseV+.12 baseUp.11 mouthUp.28 mouthF.79 upLip+.16 loLip-.26 progn+.10 squint.30 jaw+.38 square.15 rect.20 cheekV-.20 browF.20 lips-.10
Messi: oval.3 noseL+.4 hump.2 chinW-.5 jaw-.6 thin.3 eye-.2 lips-.2
Neymar: oval.3 thin.4 chinW-.3
Ronaldo: round.5 cheekV+.4 lips+.3 noseW+.2 eyeOut.3
Ronaldinho: long.35 chinP-.15 chinH-.10 noseL-.10 noseD-.21 mouthW+.55 lips+.05 eyeOut.36 cheek+.40 cheekV+.05 headW-.22 nubian.14 lidOut+.21 eyeDown.29 slantDown.24 noseDown.09 base+.20 mouthB.30 loLip-.15 bow+.09 progn-.20 chinTri.09 smile.40 grin.60 part.90 pullLow.60 squint.40 noseW+.35 flare+.25 cheekV-.15 laugh.50 browF.15
Mbappé: oval.07 diamond.12 chinP+.21 chinH+.10 chinH-.24 jaw+.30 noseL+.18 noseL-.30 noseD+.65 tipUp.12 lips-.09 eyeOut.09 browD.33 cheekV+.12 headW+.12 lidOut+.07 eyeDown.14 slantDown.10 browB.09 nostril+.09 noseV+.11 mouthUp.22 mouthDown.22 mouthF.18 upLip-.35 loLip-.53 progn-.15 cheekDown.18 smile.30 cornerUp.15 squint.20 noseW+.25 flare+.25 browF.15 cheek+.20
Haaland: rect.5 long.3 jaw+.5 noseL+.3 browF.5 lips+.2 eye-.3
De Bruyne: round.2 noseW+.1 chinP-.2 jaw+.2
Modrić: long.3 thin.4 noseL+.3 noseD+.1 tipDown.1 cheekV-.4
Zidane: long.2 noseL+.3 noseD+.1 jaw+.2 lips-.2 thin.2
Ibrahimović: long.5 noseL+.8 noseD+.5 noseW+.3 jaw+.3 chinH+.4
Mohamed Salah: noseW+.3 browF.3 cheek+.2 noseL+.2
Rooney: square.5 fat.3 browF.4 noseW+.2 chinW+.3 eye-.3 earOut.4
Harry Kane: long.3 jaw+.3 chinH+.4 mouthW+.2 lips-.2
Lewandowski: rect.4 jaw+.4 cheek+.4 eye-.1
Suárez: mouthW+.4 cheekV+.4 round.3 eye+.2 noseL+.2 lips+.2
Benzema: oval.3 browF.2 jaw+.2
Kroos: rect.3 jaw+.3 lips-.1
Sergio Ramos: rect.4 jaw+.5 noseL+.2 browF.2
Vinícius Jr.: lips+.4 noseW+.3 mouthW+.3 thin.2
Courtois: long.6 noseL+.4 thin.3 chinH+.2
Kanté: round.4 mouthW+.3 young.3 lips+.2
Pogba: long.2 cheek+.3 lips+.2
Griezmann: oval.4 thin.2 noseL+.3 chinW-.2
Beckham: rect.3 jaw+.4 cheek+.3 lips+.1
Gerrard: rect.3 forehead+.3 browF.3 jaw+.2
Lampard: round.2 chinW+.2 cheekV+.2
Buffon: long.3 jaw+.4 noseL+.4 browF.3
Pirlo: long.4 noseL+.3 thin.2 eye-.2
Maldini: rect.4 jaw+.3 cheek+.3
Totti: rect.3 jaw+.3 noseL+.2 lips+.1
Kaká: oval.3 chinP+.2 young.2
Roberto Carlos: round.4 chinW+.3 fat.2 lips+.1
Maradona: round.5 fat.2 noseW+.2 cheekV+.3
Pelé: round.3 lips+.2 noseW+.3 cheek+.2
Iniesta: oval.3 noseL+.3 chinW-.2 lips-.2
Puyol: rect.3 noseL+.5 noseD+.2 jaw+.3
Neuer: square.3 jaw+.4 eye-.1
Robben: long.4 noseL+.4 thin.4 old.2
Van Dijk: rect.4 jaw+.4 forehead+.2
Bale: long.2 chinH+.3 earOut.4 jaw+.2
Son Heung-min: round.4 cheekV+.2 young.2
Bellingham: oval.3 lips+.2 young.3 noseL+.1
Saka: round.4 young.4 cheekV+.3
Phil Foden: young.4 round.2 noseW+.1
Ferdinand: long.4 lips+.2 chinH+.2
Giggs: thin.4 long.2 noseL+.2 browF.2
Ribéry: long.3 cheekV-.4 noseL+.3 jaw+.2
Lukaku: square.4 fat.2 lips+.2
Drogba: rect.3 cheek+.5 cheekV-.2 lips+.2
Henry: oval.4 thin.2 lips+.1
Vieira: long.4 thin.3 lips+.2
Cruyff: thin.5 long.3 noseL+.4 chinW-.3
Stam: square.6 jaw+.6 browF.4 neckW.6
B. Fernandes: thin.4 long.2 noseL+.2 cheekV-.2
Fellaini: long.4 noseW+.3 lips+.2 jaw+.2
Valderrama: rect.2 noseW+.3 lips+.1
Higuita: round.2 noseW+.3
Davids: square.2 cheek+.3 jaw+.3
Petr Čech: long.4 noseL+.3 jaw+.2
Osimhen: oval.3 cheek+.4 thin.3
Casillas: oval.3 browF.2 lips+.1
Xavi: rect.2 browF.3 noseL+.1
Nedvěd: rect.3 cheek+.3 noseL+.2
Cannavaro: square.3 jaw+.3 cheek+.3
Kahn: thin.18 oval.42 round.10 square.32 tri.25 chinW+.10 chinP+.41 chinH+.24 chinH-.16 jaw+.34 noseW+.25 noseL-.12 noseD+.64 tipDown.17 mouthW+.50 eye-.52 eyeOut.34 browD.10 cheekV-.10 temple-.17 eyeH-.16 lidIn-.14 eyeDown.44 slantDown.13 eyeW+.14 eyeW-.18 browB.10 flare-.07 nostril+.34 tipW-.13 noseUp.25 base+.28 noseV-.10 mouthUp.30 mouthF.20 upLip-.13 loLip-.31 progn+.31 jawDrop+.10 chinTri.08 cheek+.35 browF.25 squint.35 long.25 lips-.10
Beckenbauer: long.2 cheek+.3 thin.2
Fabinho: long.3 thin.3 lips+.2
Alan Shearer: square.3 forehead+.3 jaw+.3 browF.2
Beardsley: round.3 chinW-.2 noseW+.2
Gascoigne: round.4 fat.2 cheekV+.3
Danny Blind: long.3 forehead+.3 noseL+.2
Ginola: rect.3 cheek+.3 jaw+.3
Coloccini: thin.4 long.3 noseL+.3 cheekV-.3
Cucurella: thin.4 long.3 noseL+.3 cheekV-.2
Willian: thin.3 oval.3 noseW+.2
Gianfranco Zola: rect.2 jaw+.2 mouthW+.2 eye-.1
Hyypiä: long.4 chinH+.3 noseL+.2 jaw+.2
Carragher: long.3 noseL+.3 chinH+.2 lips-.2
Alexander-Arnold: oval.3 young.3 lips+.2 noseW+.1
Thiago: oval.3 lips+.2 noseL+.2
Chicharito: round.3 young.2 mouthW+.2
Ochoa: oval.3 noseL+.2 cheekV-.1
Rafa Márquez: long.3 noseL+.2 jaw+.2 mouthW+.2
Hugo Sánchez: oval.3 noseL+.2 browF.2
Alphonso Davies: oval.3 lips+.3 noseW+.3 young.2
Jonathan David: oval.3 lips+.3 noseW+.3 forehead+.2
Keylor Navas: oval.3 mouthW+.3 noseL+.2
Bryan Ruiz: long.4 thin.3 noseL+.3
Dan Burn: long.6 chinH+.4 noseL+.3 jaw+.2
Reus: long.3 thin.3 noseL+.2 cheek+.2
Schmelzer: rect.3 jaw+.3 cheek+.2
Jadon Sancho: oval.3 young.3 noseW+.2
Zé Roberto: long.3 cheek+.3 lips+.2
Wirtz: young.4 oval.3 noseL+.1
Kai Havertz: long.4 thin.3 noseL+.2 young.2
Upamecano: square.3 lips+.3 noseW+.3 browF.2
Konaté: oval.3 lips+.2 noseW+.3
Dani Olmo: long.3 thin.3 noseL+.2 cheek+.2
Timo Werner: long.3 noseL+.3 jaw+.2
Götze: round.3 young.3 cheek+.2
Hasebe: oval.3 thin.2 cheek+.2
Donnarumma: long.4 noseL+.4 noseD+.2 browF.2
Raí: long.3 noseL+.3 jaw+.2
Deschamps: square.3 mouthW+.2 forehead+.2 lips-.2
Guendouzi: thin.3 long.3 noseL+.3
Payet: round.4 fat.2 cheekV+.2
Nasri: oval.3 browF.2 noseL+.1 young.2
Barthez: oval.3 noseL+.3 browF.2
Umtiti: square.3 lips+.4 noseW+.3
Juninho: rect.3 jaw+.3 cheek+.1
Fekir: square.3 browF.3 jaw+.2
Depay: square.3 jaw+.3 noseW+.2 lips+.2
Lacazette: oval.3 lips+.2 noseW+.2
Maignan: rect.3 jaw+.2 lips+.2 noseW+.3
Burak Yılmaz: rect.3 noseL+.3 jaw+.3
Reina: long.3 noseL+.3 jaw+.2
Lobotka: round.3 chinW+.2 noseW+.1
Hamšík: long.3 jaw+.2 cheek+.2
Kvaratskhelia: long.4 thin.3 noseL+.4 cheekV-.3
Nainggolan: oval.2 cheek+.4 eye-.2 browF.2
Džeko: long.4 chinH+.3 noseL+.3 jaw+.2
Smalling: long.4 noseL+.2 cheek+.2
Immobile: rect.3 browF.3 jaw+.3
Mancini: oval.3 noseL+.3 thin.2
Papu Gómez: round.3 jaw+.2 noseW+.1
Luisão: long.5 thin.3 lips+.2
Otamendi: square.3 jaw+.3 browF.3
Aimar: oval.3 thin.2 noseL+.2 young.2
Nani: thin.3 cheek+.4 lips+.2 cheekV-.2
De Ligt: square.3 jaw+.3 young.3
Reiziger: long.3 noseW+.3 lips+.2
Dirk Kuyt: long.3 noseL+.2 cheek+.3 eye-.1
Van Hooijdonk: long.3 mouthW+.3 noseW+.2
Icardi: rect.3 jaw+.3 cheek+.2
Felipe Melo: square.4 jaw+.3 lips+.2
Škrtel: long.4 browF.4 cheek+.3 cheekV-.3
Meireles: thin.4 long.3 cheekV-.3
Joe Hart: long.3 jaw+.3 chinH+.2
Hartson: round.4 fat.4 chinW+.3 neckW.3
S. Brown: oval.3 noseL+.3 earOut.4 browF.2
`;

// Stars with their own skin tone, hairline, eyebrows and haircut. Their shapes above were measured from photos.
//   skin, hair   colours; line: height of the hairline at the front; side: how dark the shaved sides are; fade: where they get thicker
//   brow   at: inner end, bend and outer end; w: thickness; a: how dark; lips: tint
const STAR_LOOKS = {
  Guendouzi: {
    auto: true,
    skin: 0xbd8763,
    hair: 0x261a14,
    beard: 0.4,
    cut: { fluff: { h: 0.014, layers: 9, rep: 2.4 }, tail: { n: 300, wide: 1.6, r: 0.0017 } },
  },
  Cucurella: {
    auto: true,
    skin: 0xba825f,
    hair: 0x2e2019,
    beard: 0.85,
    cut: { fluff: { h: 0.014, layers: 9, rep: 2.4 }, tail: { n: 300, wide: 1.6, r: 0.0017 } },
  },
  Puyol: {
    auto: true,
    skin: 0xc98f6e,
    hair: 0x3a281c,
    beard: 0.2,
    cut: { fluff: { h: 0.012, layers: 8, rep: 2.4 }, tail: { n: 260, wide: 1.5, r: 0.0016 } },
  },
  Forlán: {
    auto: true,
    skin: 0xcf9877,
    hair: 0x9a7a4c,
    browC: 0x5a4028,
    cut: { fluff: { h: 0.012, layers: 8, rep: 2.4 }, tail: { n: 220, wide: 1.4, r: 0.0016, len: 0.06 } },
  },
  // auto: true = measured face shape and automatic details, except what is written here
  Messi: {
    auto: true,
    skin: 0xc48a6a,
    hair: 0x2e1e16,
    browC: 0x33211a,
    line: 0.069,
    corner: 0.012,
    side: 0.92,
    fade: [-0.01, 0.03],
    beard: 0.95,
    beardC: 0x5c3620,
    hairs: { n: 1700, len: 0.0085, wide: 0.0011, on: { lip: 1 } },
    lips: [0.9, 0.85, 0.82],
    brow: {
      at: [
        [0.0125, 0.0175],
        [0.04, 0.0215],
        [0.0565, 0.0155],
      ],
      w: 0.0042,
      a: 0.8,
    },
    face: { browF: 0.15 },
    cut: {
      fluff: { dots: true, h: 0.005, layers: 5, rep: 2.2, lean: [0.5, 0.2, -0.5] },
      locks: {
        n: 900,
        len: 0.036,
        short: 0.012,
        lift: 0.62,
        comb: [0.9, 0.1, 0],
        mess: 0.22,
        low: 0.012,
        bend: 1.35,
        front: 0.2,
      },
    },
  },
  Neymar: {
    auto: true,
    skin: 0xb07c60,
    hair: 0x2a1c14,
    browC: 0x1d1512,
    line: 0.066,
    side: 0.5,
    fade: [0.02, 0.06],
    beard: 0.55,
    beardC: 0x24170f,
    cut: { fluff: { dots: true, h: 0.006, layers: 7, rep: 2.4 } },
  },
  Haaland: {
    auto: true,
    skin: 0xdfa488,
    hair: 0xb8965c,
    browC: 0xa07a48,
    line: 0.07,
    corner: 0.01,
    side: 0.9,
    fade: [-0.09, -0.08],
    cut: { fluff: { dots: true, h: 0.004, layers: 4, rep: 2, lean: [0, 0, -1.6] }, sweep: 'back', bun: 0.019 },
  },
  'Vinícius Jr.': {
    auto: true,
    skin: 0x61402f,
    hair: 0x15110f,
    line: 0.07,
    side: 0.6,
    fade: [0.03, 0.06],
    cut: { fluff: { h: 0.009, layers: 7, rep: 2.6 }, coils: { len: 0.018, n: 480, low: 0.056, r: 0.0034 } },
  },
  Bellingham: {
    auto: true,
    skin: 0x966245,
    hair: 0x1a1411,
    line: 0.066,
    side: 0.6,
    fade: [0.01, 0.05],
    beard: 0.12,
    cut: { fluff: { h: 0.007, layers: 6, rep: 2.6 }, coils: { len: 0.014, low: 0.05 } },
  },
  'Mohamed Salah': {
    auto: true,
    skin: 0xa57359,
    hair: 0x17120f,
    line: 0.069,
    side: 0.85,
    fade: [-0.02, 0.03],
    beard: 1,
    beardC: 0x17120f,
    cut: { fluff: { h: 0.01, layers: 7, rep: 2.6 }, coils: { len: 0.02, low: 0.057 } },
  },
  Modrić: {
    auto: true,
    skin: 0xcb9272,
    hair: 0x6a4a30,
    browC: 0x5a3f2a,
    line: 0.07,
    side: 1,
    fade: [-0.09, -0.08],
    beard: 0.4,
    band: { at: [0.066, 0.072], tilt: -0.02, color: 0x14110f },
    cut: {
      fluff: { dots: true, h: 0.004, layers: 4, rep: 2, lean: [0, 0, -1.4] },
      sweep: 'back',
      tail: { n: 260, wave: 0.06, r: 0.0019, wide: 1.05, len: 0.05 },
    },
  },
  'De Bruyne': {
    auto: true,
    skin: 0xd99b7e,
    hair: 0x94643a,
    browC: 0x94683c,
    line: 0.068,
    side: 0.9,
    fade: [-0.03, 0.03],
    beard: 0.6,
    beardC: 0x84502b,
    cut: { fluff: { dots: true, h: 0.005, layers: 4, rep: 2, lean: [0, 0, -1.2] }, sweep: 'back' },
  },
  Zidane: {
    auto: true,
    bare: false,
    skin: 0xbd8a6c,
    hair: 0x33261d,
    line: 0.085,
    corner: 0.03,
    side: 0.5,
    top: 0.1,
    fade: [0.075, 0.08],
    beard: 0.4,
    cut: {},
  },
  Ronaldo: {
    auto: true,
    bare: false,
    skin: 0x94654c,
    hair: 0x1b1411,
    line: 0.067,
    side: 0.9,
    tuft: true,
    fade: [-0.09, -0.08],
    cut: {},
  },
  Kahn: {
    skin: 0xcf9676,
    hair: 0xb48f58,
    line: 0.061,
    corner: 0.002,
    side: 1,
    fade: [-0.09, -0.06],
    brow: {
      at: [
        [0.0135, 0.0175],
        [0.041, 0.0215],
        [0.057, 0.0175],
      ],
      w: 0.0038,
      a: 0.55,
    },
    lips: [0.97, 0.9, 0.9],
    cut: { sweep: true, fluff: { dots: true, h: 0.006, layers: 5, rep: 1.7, lean: [0.6, 0, -0.2] } },
  },
  'C. Ronaldo': {
    skin: 0xc0875e,
    line: 0.064,
    side: 0.4,
    fade: [0.04, 0.07],
    brow: {
      at: [
        [0.013, 0.0185],
        [0.043, 0.0245],
        [0.057, 0.0185],
      ],
      w: 0.0048,
      a: 0.95,
    },
    lips: [0.97, 0.93, 0.93],
    cut: { fluff: { dots: true, h: 0.011, layers: 14, rep: 2.4, lean: [0.5, 0.1, -0.5], front: 0.45 } },
  },
  Mbappé: {
    skin: 0x99633d,
    line: 0.067,
    side: 0.5,
    fade: [0.04, 0.065],
    brow: {
      at: [
        [0.014, 0.0195],
        [0.04, 0.0228],
        [0.056, 0.0185],
      ],
      w: 0.004,
      a: 0.8,
    },
    lips: [1, 0.91, 0.9],
    cut: { fluff: { h: 0.012, layers: 12, rep: 2.6 } },
  },
  Ronaldinho: {
    skin: 0xa46a42,
    line: 0.074,
    side: 0.95,
    fade: [-0.08, -0.05],
    brow: {
      at: [
        [0.014, 0.0215],
        [0.04, 0.0255],
        [0.056, 0.0195],
      ],
      w: 0.0036,
      a: 0.75,
    },
    lips: [1, 0.87, 0.86],
    band: { at: [0.082, 0.102], tilt: -0.03, color: 0x15161a },
    cut: { fluff: { dots: true, h: 0.003, layers: 6, rep: 2.4, lean: [0, 0, -1.6] }, tail: true },
  },
};

export { FACE_LIST, STAR_LOOKS };
