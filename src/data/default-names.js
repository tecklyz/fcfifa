// Built-in player names: real players, past and present. A name typed in "Edit player names" always replaces the one here.
// Each line is one team, shirt numbers 1 to 16 in order:
// GK, right-back, left-back, centre-back, centre-back, holding mid, winger, midfielder, striker, playmaker, winger,
// then the bench: centre-back, left-back, midfielder, midfielder, striker
const LIST = `
RMA: Courtois, Carvajal, Roberto Carlos, Sergio Ramos, Hierro, Casemiro, C. Ronaldo, Kroos, Benzema, Mbappé, Vinícius Jr., Varane, Marcelo, Modrić, Valverde, Raúl
BAR: Ter Stegen, Dani Alves, Jordi Alba, Piqué, Puyol, Xavi, David Villa, Iniesta, Eto'o, Messi, Neymar, Koeman, Abidal, Busquets, Pedri, Suárez
MUN: Schmeichel, G. Neville, Evra, Vidić, Ferdinand, Carrick, C. Ronaldo, Scholes, Andy Cole, Rooney, Giggs, Stam, Irwin, Keane, B. Fernandes, Van Nistelrooy
MCI: Ederson, Kyle Walker, Gvardiol, De Bruyne, John Stones, Kompany, Sterling, Gündoğan, Haaland, Agüero, Phil Foden, Rúben Dias, Zinchenko, Rodri, David Silva, Tevez
ARS: Seaman, Lauren, Ashley Cole, Tony Adams, Saliba, Vieira, Saka, Ødegaard, Van Persie, Bergkamp, Overmars, Gabriel, Winterburn, Declan Rice, Pirès, Henry
SAN: Gylmar, Carlos Alberto, Léo, Edu Dracena, Alex, Zito, Robinho, Renato, Coutinho, Pelé, Neymar, Mauro Ramos, Kléber, Elano, Ganso, Gabriel Barbosa
JUV: Buffon, Lichtsteiner, Chiellini, Montero, Cannavaro, Pogba, C. Ronaldo, Marchisio, Trezeguet, Del Piero, Nedvěd, Bonucci, Zambrotta, Davids, Pirlo, Dybala
NAS: Bento, Al-Ghannam, Alex Telles, Laporte, Al-Amri, Brozović, C. Ronaldo, Al-Khaibari, João Félix, Mané, Coman, Simakan, Boushal, Al-Hassan, Otávio, Talisca
MIA: Drake Callender, Yedlin, Noah Allen, Avilés, Falcón, Busquets, Matuidi, Cremaschi, Suárez, Messi, Allende, Kryvtsov, Jordi Alba, De Paul, Redondo, Higuaín
INT: Júlio César, Maicon, Facchetti, Materazzi, Samuel, Cambiasso, Figo, Barella, Milito, Sneijder, Lautaro Martínez, Bastoni, Dimarco, Çalhanoğlu, J. Zanetti, Eto'o
MIL: Dida, Cafu, Maldini, Baresi, Costacurta, Rijkaard, Shevchenko, Gattuso, Van Basten, Rui Costa, Rafael Leão, Nesta, T. Hernández, Pirlo, Kaká, Inzaghi
ATM: Oblak, Juanfran, Filipe Luís, Godín, Savić, Koke, Griezmann, Saúl, Torres, Correa, Yannick Carrasco, Giménez, Reinildo, Gabi, M. Llorente, Falcao
TEC: Buffon, Cafu, Maldini, De Bruyne, Zidane, Ronaldinho, C. Ronaldo, Ibrahimović, Haaland, Messi, Roberto Carlos, Beckenbauer, Marcelo, Iniesta, Xavi, Mbappé
ESP: Casillas, Carvajal, Jordi Alba, Sergio Ramos, Puyol, Busquets, David Villa, Xavi, Torres, Iniesta, Pedro, Piqué, Capdevila, Xabi Alonso, Rodri, Morata
FRA: Lloris, Thuram, Lizarazu, Varane, Desailly, Kanté, Griezmann, Vieira, Henry, Zidane, Mbappé, Laurent Blanc, T. Hernández, Pogba, Makélélé, Giroud
ENG: Gordon Banks, Kyle Walker, Ashley Cole, John Terry, Ferdinand, Bobby Moore, Beckham, Lampard, Harry Kane, Bellingham, Saka, John Stones, Luke Shaw, Gerrard, Declan Rice, Rooney
POR: Rui Patrício, João Cancelo, Nuno Mendes, Pepe, R. Carvalho, João Palhinha, C. Ronaldo, B. Fernandes, Eusébio, Rui Costa, Rafael Leão, Rúben Dias, Coentrão, Deco, Vitinha, Pauleta
GER: Neuer, Philipp Lahm, Andreas Brehme, Beckenbauer, Hummels, Kimmich, Schweinsteiger, Toni Kroos, Gerd Müller, Matthäus, Klose, J. Boateng, Raum, Ballack, Musiala, Klinsmann
ITA: Buffon, Zambrotta, Maldini, Baresi, Cannavaro, De Rossi, Del Piero, Marco Tardelli, Paolo Rossi, Baggio, Gigi Riva, Nesta, Facchetti, Verratti, Pirlo, Vieri
NED: Van der Sar, Dumfries, Van Bronckhorst, Van Dijk, Koeman, F. de Jong, Robben, Rijkaard, Van Basten, Sneijder, Overmars, Jaap Stam, Daley Blind, Cruyff, Seedorf, Van Persie
BEL: Courtois, Meunier, Vertonghen, Kompany, Alderweireld, Witsel, De Bruyne, Tielemans, Lukaku, Eden Hazard, Carrasco, Van Buyten, Theate, Mertens, Fellaini, Batshuayi
CRO: Livaković, Srna, Sosa, Gvardiol, Lovren, Brozović, Rakitić, Prosinečki, Šuker, Modrić, Perišić, Šimić, Jarni, Kovačić, Boban, Mandžukić
DEN: Schmeichel, Wass, Mæhle, Kjær, A. Christensen, Højbjerg, Brian Laudrup, Delaney, Højlund, M. Laudrup, Rommedahl, Agger, Heintze, Damsgaard, Eriksen, Tomasson
SUI: Yann Sommer, Lichtsteiner, R. Rodríguez, Elvedi, Akanji, Freuler, Embolo, Zakaria, Seferović, Xhaka, Ruben Vargas, Schär, Magnin, Sow, Shaqiri, Alexander Frei
AUT: Pentz, Lainer, Mwene, Alaba, Lienhart, Seiwald, Arnautović, Laimer, Hans Krankl, Baumgartner, Andreas Herzog, Danso, Fuchs, Schlager, Sabitzer, Toni Polster
NOR: Nyland, Ryerson, Riise, Ajer, Johnsen, Berge, Solskjær, Berg, Haaland, Ødegaard, Nusa, Østigård, Møller Wolfe, Aursnes, Thorstvedt, Tore André Flo
SWE: Ravelli, Lustig, Augustinsson, Lindelöf, Mellberg, A. Svensson, Larsson, Ekdal, Isak, Ibrahimović, Brolin, Granqvist, Gudmundsson, Kulusevski, Ljungberg, Gyökeres
POL: Szczęsny, Piszczek, Żewłakow, Glik, Bednarek, Krychowiak, Lato, Deyna, Lewandowski, Boniek, Grosicki, Kiwior, Rybus, Zieliński, Szymański, Milik
UKR: Lunin, Konoplya, Mykolenko, Zabarnyi, Matviyenko, Tymoshchuk, Shevchenko, Malinovskyi, Dovbyk, Konoplyanka, Mudryk, Chygrynskiy, Zinchenko, Sudakov, Yarmolenko, Rebrov
TUR: Rüştü, Zeki Çelik, Kadıoğlu, Demiral, Alpay, Emre Belözoğlu, Arda Güler, Tugay, Hakan Şükür, Çalhanoğlu, Kenan Yıldız, Bardakcı, Ünsal, Arda Turan, Kökçü, Nihat
SRB: Stojković, Ivanović, Kolarov, Vidić, Milenković, Matić, Tadić, Gudelj, Mitrović, D. Stojković, Kostić, Pavlović, Mladenović, Milinković-Savić, Stanković, Vlahović
HUN: Gulácsi, Loïc Négo, Milos Kerkez, Orbán, Szalai, Bozsik, Czibor, Ádám Nagy, Hidegkuti, Puskás, Szoboszlai, Attila Fiola, Lantos, Schäfer, Dzsudzsák, Kocsis
CZE: Petr Čech, Coufal, Jankulovski, Rozehnal, Ujfaluši, Masopust, Poborský, Berger, Jan Koller, Rosický, Nedvěd, Krejčí, Bořil, Souček, Šmicer, Patrik Schick
GRE: Nikopolidis, Seitaridis, Tsimikas, Papastathopoulos, Dellas, Basinas, Zagorakis, Katsouranis, Charisteas, Karagounis, Samaras, Manolas, Fyssas, Bakasetas, Tziolis, Gekas
SCO: Craig Gordon, Hutton, Robertson, Hanley, Hendry, Souness, Dalglish, McGinn, Denis Law, Gilmour, Ryan Christie, Souttar, Tierney, McTominay, McGregor, Che Adams
WAL: Hennessey, Gunter, Ben Davies, Ashley Williams, Rodon, Joe Allen, Speed, Ampadu, Ian Rush, Ramsey, Bale, Mepham, Neco Williams, Harry Wilson, Brennan Johnson, Kieffer Moore
ROU: Lobonț, Dan Petrescu, Chivu, Drăgușin, G. Popescu, Marius Marin, Adrian Mutu, Munteanu, Moldovan, Hagi, Dennis Man, Burcă, Raț, N. Stanciu, Răzvan Marin, Pușcaș
ARG: E. Martínez, J. Zanetti, Tagliafico, Passarella, Samuel, Redondo, Di María, Enzo Fernández, Batistuta, Messi, Tevez, C. Romero, Sorín, Mac Allister, Riquelme, Julián Álvarez
BRA: Alisson, Cafu, Roberto Carlos, Lúcio, Thiago Silva, Casemiro, Vinícius Jr., Kaká, Ronaldo, Ronaldinho, Neymar, Marquinhos, Marcelo, Sócrates, Zico, Romário
URU: Muslera, M. Pereira, Godín, R. Araújo, Lugano, Bentancur, Cavani, Valverde, Suárez, Forlán, Darwin Núñez, Giménez, Mathías Olivera, Francescoli, Ugarte, Recoba
COL: Higuita, D. Muñoz, Mojica, A. Escobar, Yerry Mina, R. Ríos, Luis Díaz, F. Rincón, Falcao, Valderrama, Cuadrado, Davinson Sánchez, Armero, Lerma, James Rodríguez, Asprilla
ECU: Hernán Galíndez, Preciado, Hincapié, Iván Hurtado, W. Pacho, Moisés Caicedo, Plata, Carlos Gruezo, Agustín Delgado, Kendry Páez, Angulo, Félix Torres, Estupiñán, A. Valencia, Alan Franco, Enner Valencia
CHI: Claudio Bravo, Isla, Mena, Figueroa, G. Maripán, Aránguiz, Alexis Sánchez, Arturo Vidal, Zamorano, Jorge Valdivia, Salas, Gary Medel, Beausejour, M. Fernández, D. Valdés, E. Vargas
PAR: Chilavert, Arce, Junior Alonso, Gamarra, Ayala, Villasanti, Roque Santa Cruz, D. Gómez, Sanabria, Almirón, Enciso, Gustavo Gómez, Morel Rodríguez, Cubas, V. Cáceres, Cardozo
PER: Gallese, Advíncula, Trauco, Chumpitaz, Zambrano, Tapia, Teófilo Cubillas, Yotún, Paolo Guerrero, Cueva, Flores, Callens, Juan Vargas, S. Peña, Solano, Lapadula
MAR: Bounou, Hakimi, Mazraoui, Saïss, Aguerd, Amrabat, Ziyech, Ounahi, En-Nesyri, Brahim Díaz, Boufal, Benatia, Attiat-Allah, Naybet, Amallah, Chamakh
SEN: É. Mendy, Sabaly, Jakobs, Koulibaly, Abdou Diallo, I. Gueye, El Hadji Diouf, C. Kouyaté, Boulaye Dia, Mané, I. Sarr, Niakhaté, Saliou Ciss, Pape M. Sarr, Papa Bouba Diop, Demba Ba
EGY: El Hadary, Ahmed Fathy, M. Hamdi, Hegazi, Abdelmonem, Hossam Ghaly, Trézéguet, Elneny, Hossam Hassan, Mohamed Salah, Marmoush, Wael Gomaa, Abdel-Shafy, Aboutrika, Zizo, Mido
NGA: Enyeama, Ola Aina, Taribo West, Troost-Ekong, Bassey, Ndidi, Lookman, Iwobi, Osimhen, Okocha, Chukwueze, Yobo, Taiwo, Kanu, Obi Mikel, Yekini
CIV: Barry, S. Aurier, Konan, Kolo Touré, O. Kossounou, F. Kessié, Gervinho, S. Fofana, Sébastien Haller, Pépé, Drogba, E. Bailly, Boka, Zokora, Yaya Touré, W. Bony
CMR: N'Kono, Fai, Assou-Ekotto, R. Song, Castelletto, Zambo Anguissa, N'Koudou, M.-V. Foé, Eto'o, Aboubakar, Mbeumo, N'Koulou, Tolo, Ondoua, Alex Song, Roger Milla
ALG: M'Bolhi, Atal, Ghoulam, Mandi, Bensebaini, Bennacer, Mahrez, Feghouli, Bounedjah, Belloumi, Brahimi, Halliche, Aït-Nouri, Aouar, Bentaleb, Slimani
JPN: Kawashima, Sakai, Nagatomo, Itakura, Tomiyasu, Endo, H. Nakata, Doan, Okazaki, S. Nakamura, Mitoma, Yoshida, H. Ito, Kubo, Kamada, Ueda
KOR: Lee Woon-jae, Cha Du-ri, Kim Jin-su, Kim Min-jae, Hong Myung-bo, Hwang In-beom, Son Heung-min, Ki Sung-yueng, Hwang Ui-jo, Lee Kang-in, Hwang Hee-chan, Kim Young-gwon, Lee Young-pyo, Lee Jae-sung, Park Ji-sung, Ahn Jung-hwan
IRN: Beiranvand, Mahdavikia, Hajsafi, Khalilzadeh, M. Pouraliganji, Ezatolahi, Jahanbakhsh, Ali Karimi, Taremi, Ali Daei, Gholizadeh, Kanaani, Mohammadi, Nekounam, Ghoddos, Azmoun
AUS: Schwarzer, Lucas Neill, Behich, Souttar, Craig Moore, Jedinak, Leckie, Mooy, Viduka, Kewell, Goodwin, Popovic, Chipperfield, Tim Cahill, Bresciano, Aloisi
KSA: Al-Deayea, Abdulhamid, Al-Shahrani, Al-Bulaihi, Al-Tambakti, Al-Faraj, Al-Buraikan, Kanno, Al-Jaber, Al-Dawsari, Al-Shehri, Al-Amri, Al-Zori, Al-Owairan, Al-Malki, Al-Qahtani
USA: Tim Howard, Cherundolo, A. Robinson, Alexi Lalas, C. Richards, Adams, Beasley, McKennie, Balogun, Pulisic, Donovan, Ream, Bocanegra, Reyna, Michael Bradley, Clint Dempsey
MEX: Ochoa, Jorge Sánchez, Gallardo, Rafa Márquez, J. Vásquez, Edson Álvarez, Raúl Jiménez, Pardo, Hugo Sánchez, C. Blanco, Lozano, César Montes, Salcido, H. Herrera, Guardado, Chicharito
CAN: Borjan, A. Johnston, Laryea, K. Miller, Cornelius, Piette, Liam Millar, Koné, Cyle Larin, Jonathan David, Buchanan, Vitória, Alphonso Davies, Eustáquio, Osorio, De Rosario
CRC: Keylor Navas, Fuller, Bryan Oviedo, Ó. Duarte, F. Calvo, Celso Borges, Christian Bolaños, Centeno, Paulo Wanchope, Bryan Ruiz, Venegas, G. González, J. Díaz, Yeltsin Tejeda, B. Aguilera, Joel Campbell
LIV: Alisson, Alexander-Arnold, Robertson, Van Dijk, Hyypiä, Thiago, Dalglish, Gerrard, Torres, Mané, Salah, Carragher, Riise, Xabi Alonso, Mac Allister, Ian Rush
CHE: Petr Čech, Ivanović, Ashley Cole, Marcel Desailly, R. Carvalho, Kanté, Willian, Lampard, Hasselbaink, Eden Hazard, Drogba, John Terry, Cucurella, Enzo Fernández, Essien, Gianfranco Zola
TOT: Lloris, Kyle Walker, Danny Rose, Alderweireld, Vertonghen, Dembélé, Son Heung-min, Gascoigne, Harry Kane, Maddison, Bale, C. Romero, Udogie, Modrić, Hoddle, Jimmy Greaves
NEW: Shay Given, Trippier, Dan Burn, Botman, Schär, B. Guimarães, Rob Lee, Tonali, Alan Shearer, Beardsley, Ginola, Coloccini, John Beresford, Joelinton, Cabaye, Isak
BAY: Neuer, Lahm, Lizarazu, Beckenbauer, Hummels, Kimmich, Ribéry, Goretzka, Lewandowski, Robben, Coman, J. Boateng, Alaba, Schweinsteiger, Musiala, Gerd Müller
BVB: Weidenfeller, Piszczek, Dedê, Schlotterbeck, Hummels, Bender, Jadon Sancho, Dahoud, Haaland, Rosický, Reus, Subotić, Schmelzer, Gündoğan, Bellingham, Lewandowski
LEV: Leno, Frimpong, Grimaldo, Jonathan Tah, Lúcio, Granit Xhaka, Zé Roberto, Andrich, Kirsten, Wirtz, Kai Havertz, Tapsoba, Hincapié, Palacios, Ballack, Kießling
RBL: Gulácsi, Henrichs, Halstenberg, Orbán, Upamecano, Konaté, Dani Olmo, Haidara, Poulsen, Forsberg, Timo Werner, Gvardiol, Raum, Laimer, Szoboszlai, Openda
SGE: Trapp, Da Costa, Kostić, Koch, Pacho, Hasebe, Marmoush, Rode, Haller, Okocha, Götze, Hinteregger, Theate, Larsson, Kamada, L. Jović
PSG: Donnarumma, Hakimi, Kimpembe, Thiago Silva, Marquinhos, Verratti, Mbappé, Raí, Cavani, Neymar, Di María, Pacho, Nuno Mendes, Matuidi, Vitinha, Ibrahimović
OLM: Barthez, Amoros, Taiwo, Balerdi, Mbia, Deschamps, Ribéry, Guendouzi, Papin, Payet, Waddle, Desailly, Di Meco, Cheyrou, Nasri, Drogba
ASM: Subašić, Sidibé, Evra, Glik, Rafa Márquez, Fabinho, Giuly, Tielemans, Falcao, Mbappé, Golovin, Jemerson, B. Mendy, Bakayoko, João Moutinho, Trezeguet
LYO: Coupet, Réveillère, Abidal, Umtiti, Caçapa, Källström, Malouda, Juninho, Benzema, Fekir, Depay, Cris, Ferland Mendy, Tolisso, Essien, Lacazette
LIL: Maignan, Debuchy, Reinildo, Adil Rami, Gabriel, B. André, Rémy Cabella, A. Gomes, Jonathan David, Hazard, Rafael Leão, Botman, F. Béria, Rio Mavuba, Cabaye, Burak Yılmaz
NAP: Reina, Di Lorenzo, Ghoulam, Ferrara, Rrahmani, Lobotka, Callejón, Hamšík, Osimhen, Maradona, Kvaratskhelia, Koulibaly, Mário Rui, Mertens, McTominay, Cavani
ROM: Alisson, Cafu, Candela, Aldair, Smalling, De Rossi, Pellegrini, Falcão, Batistuta, Totti, Salah, Samuel, Spinazzola, Cristante, Nainggolan, Džeko
ATA: Musso, Hateboer, Gosens, Scalvini, Palomino, De Roon, Lookman, Pašalić, Muriel, Papu Gómez, Højlund, Djimsiti, Ruggeri, Éderson, Koopmeiners, Zapata
LAZ: Marchetti, Lazzari, Radu, De Vrij, Nesta, Lucas Leiva, Felipe Anderson, Parolo, Salas, Luis Alberto, Mancini, Acerbi, Lulić, Milinković-Savić, Nedvěd, Immobile
BEN: Oblak, Maxi Pereira, Grimaldo, Luisão, Otamendi, Coluna, Rafa Silva, J. Neves, Darwin Núñez, Aimar, Di María, Rúben Dias, Coentrão, Matić, Rui Costa, Eusébio
FCP: Vítor Baía, João Pinto, Alex Telles, Jorge Costa, Pepe, Casemiro, Quaresma, Lucho González, Falcao, Deco, Luis Díaz, R. Carvalho, Alex Sandro, João Moutinho, Otávio, Jackson Martínez
SCP: Rui Patrício, Pedro Porro, N. Mendes, Coates, G. Inácio, William Carvalho, Figo, Pedro Gonçalves, Gyökeres, B. Fernandes, Nani, Tonel, Matheus Reis, João Palhinha, Hjulmand, Liedson
AJA: Van der Sar, Reiziger, Tagliafico, De Ligt, Danny Blind, Davy Klaassen, Neres, Jari Litmanen, Van Basten, Ziyech, Tadić, Frank de Boer, Daley Blind, Cruyff, F. de Jong, Ibrahimović
PSV: Van Breukelen, Dumfries, Heintze, Koeman, Alex, Van Bommel, Park Ji-sung, Schouten, Luuk de Jong, Cocu, Lozano, André Ramalho, Mauro Júnior, Veerman, Saibari, Romário
FEY: Bijlow, Geertruida, Hartman, Trauner, Hancko, Wieffer, Dirk Kuyt, Van Hooijdonk, S. Giménez, Kökçü, Moulijn, Rinus Israël, Malacia, Van Hanegem, Timber, Van Persie
GAL: Muslera, Eboué, Hakan Balta, Popescu, Bülent Korkmaz, Lucas Torreira, Kerem Aktürkoğlu, Selçuk İnan, Icardi, Hagi, Hasan Şaş, Bardakcı, Ergün Penbe, Felipe Melo, Sneijder, Hakan Şükür
FEN: Volkan Demirel, Gökhan Gönül, Kadıoğlu, Lugano, Škrtel, Emre Belözoğlu, Kuyt, Fred, Džeko, Alex de Souza, Tadić, Djiku, Roberto Carlos, Meireles, Mehmet Topal, Van Persie
CEL: Joe Hart, A. Johnston, Tierney, Van Dijk, McNeill, Wanyama, H. Larsson, S. Brown, Furuhashi, Nakamura, Jimmy Johnstone, Carter-Vickers, G. Taylor, McGregor, Lennon, Hartson
`;
const DEFAULT_NAMES = {};
for (const line of LIST.trim().split('\n')) {
  const [abbr, names] = line.split(': ');
  names.split(', ').forEach((name, i) => ((DEFAULT_NAMES[abbr] = DEFAULT_NAMES[abbr] || {})[i + 1] = name));
}

export { DEFAULT_NAMES };
