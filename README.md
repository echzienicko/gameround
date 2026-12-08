# GameRound

A fair 2v2 pickup-game rotation. Add the players and GameRound builds each
round for you: every game is 2v2 with freshly mixed partners, players with the
fewest games go first, and teams are split using win/loss records. Sitting out
rotates automatically. The gap stays at one game for players who start
together, late arrivals are prioritized until they catch up, and full rotations
end with every player on the same number of games.

Courts run independently: when one court finishes, that court alone pulls the
next four waiting players, even while the other courts are still mid-game. A
court that finishes early never waits for the rest of the round.

Prefer to run the court yourself? The host can also **build a round manually**:
pick who plays on each open court and who partners with whom, and anyone left
out waits for the next rotation.

Built with **React + Vite + Tailwind CSS** on the front end and **Express** on
the back end. The front end is an installable **Progressive Web App** with an
offline app shell.

## Hosting and joining

The landing page offers two roles:

- **Host a session** — creates a session with a random join code (shown in the
  URL as `#/s/CODE`). The host device gets a secret creator key stored in its
  browser and has full control: add players, start rounds, record winners,
  change courts, build rounds manually, and end the session. A **Copy link**
  button in the header shares the read-only join URL.
- **Join a session** — enter the code (or open the shared link) to follow the
  session live. Guests are strictly read-only and see the host's changes
  within a few seconds.

Sessions are stored server-side — in a JSON file by default, or in Upstash
Redis when configured (see below). Session codes are intentionally
unguessable: the 8-character code plus the 256-bit host key.

When the host ends a session, the final standings are saved and shown on a
**results screen** for everyone in the session — ranked by wins, with the top
player (or co-champions on a tie) highlighted, plus the top player's
game-by-game history with teammates, opponents, and results. The results stay
visible until the host starts the next session.

## Run it

```bash
npm install
npm run dev
```

- Web app: http://localhost:5173
- API: http://localhost:3001

For production:

```bash
npm run build
npm start
```

The Express server serves the built app from `dist/` on port 3001. Set `PORT`
and `DATA_FILE` environment variables if you want a different port or storage
location.

## Light and dark mode

The header has a sun/moon toggle. On first visit the app follows the operating
system's color preference; the choice you make is saved in `localStorage` and
applied before the first paint, so reloads and installed-app launches don't
flash the wrong theme. The browser theme color also updates to match.

Theme colors are CSS variables in `src/index.css` (`html[data-theme="light"]`
and the default dark block), with semantic utilities such as `text-muted`,
`bg-surface-2`, and `border-line` used by the components.

## Install as an app (PWA)

The production build ships a web manifest, maskable icons, and a Workbox
service worker. Open the app in a mobile or desktop browser and use the
browser's **Install app** action (an **Install app** button also appears in the
footer when the browser offers it). Installed, it opens full-screen with its
own icon.

The app shell and the most recent `/api/state` response are cached, so the
last loaded lineup opens offline. Round changes still need a connection to
reach the server; while offline the app shows a banner and any action reports
that it could not save.

PWA generation is configured in `vite.config.js`. The icons live in `public/`
and were generated from `public/icon.svg`.

Browsers only install PWAs from HTTPS (or `localhost`). For a phone on the same
network, serve the app through HTTPS — a reverse proxy or tunnel — rather than
plain `http://192.168.x.x`.

## Deploy for free (Render + Upstash)

The server runs anywhere Node runs. Render's free tier has no persistent disk,
so for free hosting the state is stored in a free **Upstash Redis** database
instead of the local JSON file. Without the Upstash environment variables the
server keeps using `server/data.json`, so local development is unchanged.

1. Create a free [Upstash](https://upstash.com) account and a Redis database
   (no card required). Copy its **REST URL** and **REST token**.
2. Push this repo to GitHub.
3. On [Render](https://render.com): **New + → Blueprint** and connect the repo.
   The included `render.yaml` creates a free web service (build:
   `npm install && npm run build`, start: `npm start`, health check:
   `/api/health`).
4. In the Render service's **Environment**, set:
   - `UPSTASH_REDIS_REST_URL` — the REST URL from Upstash
   - `UPSTASH_REDIS_REST_TOKEN` — the REST token from Upstash
5. Deploy. One URL serves the app and the API
   (`https://gameround-xxxx.onrender.com`), and it's installable as a PWA.

Notes:

- Free instances sleep after ~15 minutes of inactivity and take a few seconds
  to wake up. Stats survive sleeps and redeploys because they live in Upstash.
- If you ever host somewhere with a disk, just set `PORT` and `DATA_FILE`
  instead — the Upstash path is only used when its variables are present.

## How the rotation works

1. **Fewest games first.** Round selection starts with the players who have
   played the least. Tied players take turns: each tied group rotates round
   by round, and the waiting list always shows the exact lineup coming next.
2. **Independent courts.** Each court rotates on its own. Recording a result
   frees that court immediately, so the next four waiting players can start
   there while the other courts are still playing. Players on a court with an
   undecided game are never picked again.
3. **Mixed, balanced teams.** Partners are re-mixed every round. Within each
   game, every possible team split is scored by total wins, with repeated
   teammates penalized first, then repeated matchups, so sides stay competitive
   and pairings stay fresh.
4. **Equal playing time.** Sit-outs rotate automatically. The gap between the
   most and least games played stays at one for the starting lineup, and the
   app projects how many rounds remain until everyone is perfectly level.
5. **Late arrivals welcome.** Add a player mid-session and they jump to the
   front of the line until they catch up.
6. **Manual rounds.** Instead of auto-generating, the host can choose the
   players and partners for each open court. Duplicate picks are blocked,
   players already on court are unavailable, anyone not selected waits for the
   next rotation, and the chosen lineup is saved like any other round.

Win/loss records count every player on the team. Win%, games played, and the
fairness stats only count games with a recorded result — a game in play counts
once its winner is decided.

## Data

Session data lives in `server/data.json` (created automatically, git-ignored).
Deleting that file starts everything fresh. In the UI:

- **End session** clears rounds/results but keeps the lineup for the next night.
- **Clear lineup** (lobby only) removes all players.
- **Undo last start** removes the most recent game batch while none of its
  results are recorded. A result can be changed, but once a newer game starts
  on that court the earlier result can no longer be cleared.

Each session code is stored independently, so several groups can use the same
server at once. There is no account system: anyone with a session code can
follow it read-only, and only the device holding the host's secret creator key
can make changes.

## API

Writes require the host's `X-Session-Key` header; without it they return `403`.

| Method | Path                                        | Purpose                                        |
| ------ | ------------------------------------------- | ---------------------------------------------- |
| GET    | `/api/health`                               | Health check                                   |
| POST   | `/api/sessions`                             | Create a session (returns `creatorKey`)        |
| GET    | `/api/sessions/:id`                         | Session view + `lastResult`                    |
| POST   | `/api/sessions/:id/players`                 | Add a player (`{ name }`)                      |
| DELETE | `/api/sessions/:id/players/:playerId`       | Remove a player (lobby only)                   |
| POST   | `/api/sessions/:id/start`                   | Start a 2v2 session                            |
| POST   | `/api/sessions/:id/rounds`                  | Fill every open court that has four waiting players |
| POST   | `/api/sessions/:id/courts/:court/next`      | Start the next game on one court               |
| POST   | `/api/sessions/:id/rounds/manual`           | Build games from chosen teams (`{ games }`)    |
| DELETE | `/api/sessions/:id/rounds/last`             | Undo the latest unfinished start               |
| PATCH  | `/api/sessions/:id/games/:gameId`           | Set/clear a result (`{ winner }`)              |
| PATCH  | `/api/sessions/:id/settings`                | Set the court limit (`{ courtLimit }`)         |
| POST   | `/api/sessions/:id/reset`                   | End the session (`{ clearPlayers? }`)          |
| GET    | `/api/legacy-status`                        | Whether old single-session data can be migrated |
| POST   | `/api/legacy-migrate`                       | Migrate old data into a new session            |

## Project layout

```
server/
  index.js        Express routes + JSON persistence
  matchmaker.js   Rotation, team balancing, fairness projection, manual rounds
src/
  App.jsx         Session lifecycle, global actions, online status
  components/     Header, Lobby, Session, ManualRoundDialog, GameCard, ...
  api.js          Fetch wrapper
public/           PWA icons and favicon assets
vite.config.js    React, Tailwind, and vite-plugin-pwa setup
```

The UI is mobile-first: single-column cards on phones, two-column courts and a
sidebar from tablet width up, 16px inputs to stop iOS zoom, safe-area padding
for installed PWAs, and larger touch targets on small screens.
