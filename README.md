# FC Fifa

A 3D football game that runs in the browser, built with Three.js, PeerJS and Vite.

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

## Deploy

Pushing to `main` builds and publishes the site through `.github/workflows/deploy.yml`. In the repo's
**Settings → Pages**, the source has to be set to **GitHub Actions**.
