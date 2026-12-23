# FC Fifa

A 3D football game that runs in the browser, built with Three.js, PeerJS and Vite.

## What you can play

- **Quick match** against the AI, or straight to a penalty shootout
- **World Cup, Champions League and League**, with tables, knockouts and top scorers
- **My Club and Draft**: pick a starter club, open cards, train and upgrade players
  - The best cards start at 124. Rank-up points take them to 129; the last step to 130 costs 100 red elite points, which you only get by winning a World Cup, Champions League or League (100 each time)
  - A player out of position plays at 80%. At full OVR (130) he can play every position in his line: attack, midfield or defence
- **One 124 in each draft**: Ronaldo, C. Ronaldo, Messi, Bergkamp and Kahn, in the order of the drafts. The next best are 123. Each draft always shows the same three "Ones to watch": its 124, a 123 and a 122
- **Ballon d'Or draft**: every Ballon d'Or winner since 1956, plus Lamine Yamal and Mbappé, all 124. One draft costs 10 tokens
- **Goal celebrations**: every player has his own (see his card in My Club), and stars do their real ones, like the SIU
- **Star Shard shop**: earn Star Shards from drafts and buy the exact player you want, or sell players you own for 30% of their price
- **Head to Head**: climb the divisions against other players online, or the AI if nobody is found
- **Friend rooms**: share a code or link and play each other

## Controls

| Key | What it does |
| --- | --- |
| `WASD` / arrows | Move |
| `Shift` | Sprint |
| `J` / `Space` | Pass, or tackle when defending |
| `K` (hold) | Shoot; hold up or down to pick a corner |
| `E` | Lob pass |
| `Q` | Skill move |
| `Z` | Slide tackle |
| `L` | Switch player |
| `R` | Goalkeeper rush: he runs out and slides at the ball |
| `B` | Substitutions |
| `C` | VAR challenge (VAR only checks something when you challenge it) |
| `P` / `Esc` | Pause |
| `H` | Hide or show the on-screen buttons |

For penalties and free kicks, drag a line from the ball toward the goal. Touch screens get a thumb stick and buttons.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev      # play while you edit, with live reload
npm run build    # make the finished site in dist/
npm run preview  # try the finished site locally
```

## Where things are

| Folder | What's in it |
| --- | --- |
| `index.html` | Page markup: menus, scoreboard, buttons |
| `src/styles/` | CSS, one file per area |
| `src/core/` | Accounts, login, cloud saves, small helpers |
| `src/data/` | Clubs and national teams |
| `src/teams/`, `src/players/` | Kits, formations, squads, player looks and 3D models |
| `src/scene/`, `src/render/` | Pitch, stadiums, ball, animation, camera |
| `src/match/` | Match rules, AI, ratings, fouls, VAR, set pieces, substitutions |
| `src/modes/` | World Cup, Champions League, League, My Club, Draft, Head to Head |
| `src/online/` | Matchmaking, rooms, match sync |
| `src/audio/` | Sound effects, music, commentary |
| `src/names/`, `src/ui/` | Player names, menus, controls |

`src/game.js` loads every module in a fixed order. Modules import from `game.js`, not straight from each other,
because some of them run setup code that needs earlier ones. Add a new module there, after the ones it needs at startup.

Only the module that declares a `let` variable can assign it. Other modules call its setter, such as `setD(value)`.

## Credits

The 3D heads, bodies, skins and hair in `public/players/` are made from [MakeHuman](http://www.makehumancommunity.org) assets, released under CC0. The players are lookalikes, not scans or photos. Most face shapes were measured from public photos with a script; no photos are in the game. Heights come from [Wikidata](https://www.wikidata.org), and skin, hair and beards were checked against public photos.

Every player also has a playstyle, such as Speedster, Finisher, Playmaker or Ball winner. It changes his card stats, his skill move and, a little, how he plays in a match. The lists are in `src/data/player-looks.js` and `src/data/player-styles.js`.

## Accounts and online saves

Progress is saved in the browser. Players who log in also get it saved online with Firebase; without Firebase, accounts
stay on the device. The Firebase project needs:

1. **Authentication**: Email/Password turned on, and the site's address in the authorized domains
2. **Firestore Database**: created, with the rules in `firestore.rules`: players read and write only their own save,
   everyone reads the shared player names, and only the admin account changes them

After changing the rules, publish them with `npx firebase-tools deploy --only firestore:rules`.

Online matches connect the two players directly through PeerJS. One player's browser runs the match and the other follows it.

## Deploy

Pushing to `main` builds and publishes the site through `.github/workflows/deploy.yml`. In the repo's
**Settings → Pages**, the source has to be set to **GitHub Actions**.
