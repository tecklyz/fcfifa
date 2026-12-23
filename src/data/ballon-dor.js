import { DEFAULT_NAMES } from './default-names.js';
import { STAR_LOOKS } from './player-faces.js';

// Every men's Ballon d'Or winner up to 2026, plus Lamine Yamal and Mbappé. They are cards of a team of their own, which only the
// Ballon d'Or draft uses: nobody can pick it for a match, and its cards aren't in the other drafts or the shop.
// One player per line, and his line is his card number, so only add new players at the end:
//   name | position | shirt number | years he won it | look code and playstyle, if he isn't in another team
const BDO_LIST = `
Yashin | GK | 1 | 1963 | 2ks0 189 g
Matthews | RW | 7 | 1956 | 2bv0 175 d
Di Stéfano | ST | 9 | 1957 1959 | 2lv0 178 e
Kopa | RW | 8 | 1958 | 2ds0 168 d
Luisito Suárez | CM | 10 | 1960 | 2kq0 175 p
Sívori | ST | 10 | 1961 | 3kf0 163 d
Masopust | CM | 6 | 1962
Denis Law | ST | 10 | 1964
Eusébio | ST | 10 | 1965
Bobby Charlton | CAM | 9 | 1966 | 1lv0 173 l
Flórián Albert | ST | 9 | 1967 | 2dq0 181 d
George Best | RW | 7 | 1968 | 2kf0 175 d
Rivera | CAM | 10 | 1969 | 2kf0 175 p
Gerd Müller | ST | 9 | 1970
Cruyff | ST | 14 | 1971 1973 1974
Beckenbauer | CB | 5 | 1972 1976
Blokhin | LW | 11 | 1975 | 2df0 180 s
Simonsen | RW | 7 | 1977 | 1yf0 165 d
Keegan | ST | 7 | 1978 1979 | 2ka0 173 e
Rummenigge | ST | 11 | 1980 1981 | 1yf0 182 f
Paolo Rossi | ST | 20 | 1982
Platini | CAM | 10 | 1983 1984 1985 | 2dc0 178 k
Belanov | ST | 10 | 1986 | 2df0 174 s
Gullit | CAM | 10 | 1987 | 6ktM 191 e
Van Basten | ST | 9 | 1988 1989 1992
Matthäus | CM | 10 | 1990
Papin | ST | 9 | 1991
Baggio | CAM | 10 | 1993
Stoichkov | LW | 8 | 1994 | 3ks1 178 l
Weah | ST | 9 | 1995 | 7ku0 184 s
Sammer | CB | 6 | 1996 | 1rs0 181 b
Ronaldo | ST | 9 | 1997 2002
Zidane | CAM | 10 | 1998
Rivaldo | LW | 10 | 1999 | 5ks0 186 l
Figo | RW | 7 | 2000
Michael Owen | ST | 10 | 2001 | 2bs0 173 s
Nedvěd | LM | 11 | 2003
Shevchenko | ST | 7 | 2004
Ronaldinho | LW | 10 | 2005
Cannavaro | CB | 5 | 2006
Kaká | CAM | 22 | 2007
C. Ronaldo | LW | 7 | 2008 2013 2014 2016 2017
Messi | RW | 10 | 2009 2010 2011 2012 2015 2019 2021 2023
Modrić | CM | 10 | 2018
Benzema | ST | 9 | 2022
Rodri | CDM | 16 | 2024
Ousmane Dembélé | RW | 10 | 2025 | 6ku1 178 d
Harry Kane | ST | 9 | 2026
Lamine Yamal | RW | 10 | | 5kc0 180 d
Mbappé | ST | 10 |
`;
const BDO = {
  name: "Ballon d'Or",
  short: "Ballon d'Or",
  abbr: 'BDO',
  rating: 95,
  gk: 0x17140c,
  home: { body: 0xd9a520, shorts: 0x17140c, socks: 0xd9a520, trim: 0x17140c, num: '#17140c' },
};
const BDO_PLAYERS = BDO_LIST.trim()
  .split('\n')
  .map((l, i) => {
    const [name, pos, shirt, years, look] = l.split('|').map((v) => v.trim());
    return {
      n: i + 1,
      name,
      pos,
      shirt: +shirt,
      years: years ? years.split(' ') : [],
      look: look ? look.slice(0, -2) : '',
      play: look ? look.slice(-1) : '',
    };
  });
DEFAULT_NAMES[BDO.abbr] = Object.fromEntries(BDO_PLAYERS.map((p) => [p.n, p.name]));
const bdoOf = (a, n) => (a === BDO.abbr && BDO_PLAYERS[n - 1]) || null;
// the number on the back of a player's shirt
const shirtOf = (a, n) => bdoOf(a, n)?.shirt ?? n;
// what his card says: the year he won it, or how many times
function bdoTag(a, n) {
  const p = bdoOf(a, n);
  if (!p) return '';
  const y = p.years;
  return !y.length ? 'Future star' : y.length > 1 ? `Winner ×${y.length}` : `Winner ${y[0]}`;
}
// The stars keep their own celebrations and tricks, which belong to their number in another team
const BDO_SAME = {
  'C. Ronaldo': ['RMA', 7],
  Messi: ['BAR', 10],
  Ronaldo: ['BRA', 9],
  Ronaldinho: ['BRA', 10],
  Rivaldo: ['BRA', 8],
  Kaká: ['BRA', 8],
};
const starOf = (a, n) => BDO_SAME[bdoOf(a, n)?.name] || [a, n];

// face shapes for the players who aren't in another team, written the same way as in player-faces.js
const BDO_FACES = `
Yashin: long.3 cheek+.3 cheekV-.3 noseL+.3 jaw+.2
Matthews: long.3 thin.4 noseL+.3 old.2 forehead+.2 cheekV-.3
Di Stéfano: round.2 forehead+.3 noseL+.3 old.1 jaw+.2
Kopa: square.3 jaw+.2 noseL+.2 browF.2
Luisito Suárez: oval.3 noseL+.3 jaw+.2 thin.1
Sívori: round.3 browF.3 noseW+.2 cheek+.2
Bobby Charlton: long.2 noseL+.2 forehead+.3 cheek+.2
Flórián Albert: oval.4 jaw+.2 noseL+.2
George Best: oval.3 jaw+.2 chinW+.1 browF.2 cheek+.2
Rivera: oval.4 thin.2 noseL+.2 young.2
Blokhin: long.2 cheek+.3 jaw+.2 thin.2
Simonsen: round.3 young.3 cheek+.2 chinW-.2
Keegan: square.2 jaw+.2 noseW+.1 cheek+.3
Rummenigge: rect.3 jaw+.3 cheekV+.2 noseW+.1
Platini: oval.3 noseL+.3 lips+.1 eyeDown.2
Belanov: rect.2 cheek+.3 noseL+.2 thin.2
Gullit: rect.3 jaw+.3 cheek+.3 lips+.2 noseW+.2
Stoichkov: square.3 jaw+.3 browF.4 noseL+.2
Weah: oval.3 cheek+.3 lips+.3 noseW+.3
Sammer: long.3 thin.3 noseL+.2 cheekV-.3 forehead+.2
Rivaldo: long.4 thin.4 cheek+.4 cheekV-.4 lips+.2
Michael Owen: round.3 young.3 chinW-.1 lips-.1 noseW+.1
Ousmane Dembélé: long.3 thin.4 lips+.3 noseW+.2 cheek+.2 young.1
Lamine Yamal: oval.3 young.5 lips+.3 noseW+.2 thin.1
`;
Object.assign(STAR_LOOKS, {
  'Lamine Yamal': { auto: true, skin: 0x8d5f46 },
  Keegan: { auto: true, cut: { fluff: { h: 0.026, layers: 11, round: 0.6, rep: 2.6 } } },
});

export { BDO, BDO_FACES, BDO_PLAYERS, bdoOf, bdoTag, shirtOf, starOf };
