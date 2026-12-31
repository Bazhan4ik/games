# B vs S

Two-player games. `/` picks the player (once) and then the game:

- **Wordle** (`/wordle`) — race Wordle. Both players get the same word; first to solve it wins.
- **Pictionary** (`/pictionary`) — one hard-to-draw word a day; both draw it, then compare and react.
- **Flags** (`/flags`) — name every flag of a continent or the whole world, against the clock. No waiting for the other player and no streak.
- **Piano** (`/piano`) — a single-player piano roll editor. Write, play and save compositions. Desktop only.
- **Turf** (`/turf`) — a single-player base builder. Grow, mine and make things, carry them to storage over paths, roads and rails, buy land in the country around you, and keep out whoever comes out of the woods.

## Setup

```sh
nvm use            # Node 24 (SvelteKit 3 needs >= 22.17)
npm install
cp .env.example .env   # then fill in MONGODB_URI
npm run dev
```

### MongoDB

Set `MONGODB_URI` (and optionally `MONGODB_DB`, default `wordle`, and `STREAK_TIMEZONE`, default `America/Toronto`). Collections and indexes are created automatically on first request:

- `matches` — one document per match (answer, both players' guesses, winner). A unique partial index ensures only one active match exists at a time; a TTL index removes abandoned ones.
- `presence` — last heartbeat per player, used for matchmaking.
- `stats` — the daily streaks (`current`, `lastDay`): `_id: 'streak'` for Wordle, `'pictionary-streak'` for Pictionary.
- `flags` — one document per finished Flags game: player, region, correct/total, time, whether they gave up.
- `turf` — one document per player with their base in Turf, and `rev`, which goes up with every save.
- `compositions` — one document per saved Piano composition: its fields (`title`, `bpm`, `tracks`, `version`) stored flat, plus `player`, `createdAt`, `updatedAt`. Never deleted.
- `drawings` — one document per player per day (`_id: "YYYY-MM-DD:B"`), with the word, strokes and the reaction it got. Never deleted; only today's are shown.

For MongoDB Atlas + Vercel, allow access from anywhere (`0.0.0.0/0`) under Network Access, since Vercel functions don't have fixed IPs.

### Deploying to Vercel

Import the repo in Vercel and add `MONGODB_URI` (and `MONGODB_DB` if needed) under Project → Settings → Environment Variables. The project uses `@sveltejs/adapter-vercel`; no extra config needed.

## How it works

- **Player identity**: first visit asks "B or S?" and stores it in an httpOnly cookie that expires after 7 days (it isn't refreshed, so the device picks again weekly). There's no way to switch: the server refuses a new pick while the cookie exists.
- **Matchmaking**: the home page has an "Enter match" button. Pressing it puts the player in a server-side queue (`presence.queued`, via `POST /api/queue`) and shows the loader (with Cancel). Each client polls `GET /api/state` every 1.5s (Vercel functions can't hold websockets); the poll doubles as a heartbeat. When both players are queued and online, a match is created and both leave the queue. A player on the home page sees "S is waiting for you" when the other is already queued. A fresh page load always starts on the home page, out of the queue.
- **After a match**: the result card's "Back to home" returns to the home page; entering again starts the next match.
- **Match details**: every guess of both players is stored on the match. Each row in the Wordle page's match list links to `/wordle/match/[id]`, which shows both players' boards. Only finished matches are viewable, so the answer of a live match can't be peeked at.
- **Guesses** are validated and scored on the server (`POST /api/guess`), so the answer never reaches the browser until the match ends. The opponent's progress is shown as colours only.
- **Ending**: first correct guess wins. If both run out of guesses it's recorded as a draw (shown grey in the history).
- **Daily streak**: one shared streak — consecutive days (in `STREAK_TIMEZONE`) with at least one finished match. It only updates when a match finishes: same day → unchanged, day after the last one → +1, any gap → back to 1. Draws count; cancelled matches don't. Because it only changes on a finish, a missed day shows up as a reset the next time a match finishes. Shown in the lobby next to a flame that's grey until a match has been finished today, then orange/red; also on the result card. Logic lives in `src/lib/server/streak.ts`.
- **Abandoned matches**: each poll is also a heartbeat on the active match (`seen.B` / `seen.S`), and `expiresAt` = least-recent heartbeat + 60s. Once a player has been away for a minute (tab closed, or hidden — polling pauses while the tab is in the background), the match is deleted outright, so it never shows up in history. The remaining player sees a countdown, then a "match cancelled" notice. If both players leave, a MongoDB TTL index on `expiresAt` deletes it (Mongo's TTL sweep runs every ~60s, so it can take up to an extra minute).

## Pictionary

- **Daily word**: `src/lib/server/words/draw-words.ts`, one word per calendar day (in `STREAK_TIMEZONE`) in list order, wrapping around. Append new words at the end so past days keep their word.
- **Drawing**: black pen only, mouse or finger (pointer events, `touch-action: none`), with Undo. Submitting is final; the unique `_id` per player per day blocks a second drawing.
- **Format** (`src/lib/pictionary/strokes.ts`): vector strokes on a 1000×1000 grid, delta-encoded as text — `x,y,dx,dy,…` per stroke, strokes separated by `;`. Points closer than 3 units are dropped while drawing. A typical drawing is a few KB. The same renderer draws live and replays, so a drawing looks exactly as drawn at any size. The server validates the format.
- **Visibility**: the opponent's drawing is only sent once you've submitted yours. While waiting (for their drawing or reaction) the page re-checks every 10s.
- **Reactions**: once both have drawn, react to the other drawing with 🤔 🤮 🤨 (changeable). The reaction you received shows under your own drawing.
- **Streak**: separate from Wordle's — consecutive days on which both players drew.

## Flags

- **Countries** (`src/lib/flags/countries.ts`): the 193 UN members plus Vatican City, Palestine, Kosovo and Taiwan, each with a continent and accepted alternative names. Central America and the Caribbean count as North America; Russia and Cyprus as Europe; Turkey and the Caucasus as Asia. Answers ignore case, accents, punctuation, "the"/"of" and "Saint"/"St".
- **Images** come from flagcdn.com (`https://flagcdn.com/<code>.svg`), all preloaded when a game starts.
- **Play**: flags are shuffled. Submit on a right answer moves to the next unnamed flag; a wrong one just shakes the input. ← / → cycle through the flags not yet named. Give up (or naming them all) ends the game.
- **Results**: the game runs in the browser; on finish the page posts `?/finish` (region, correct, time) and the server checks the numbers are possible before saving. The page lists the 30 most recent results.

## Piano

- **Editor** (`/piano/new`, `/piano/[id]`): a piano roll. The 88 keys run down the left (click one to hear it); time runs left to right, one column per sixteenth note. Click an empty cell to place a note, as many columns long as the Note length field on the controls pane (default 8, a half note; editor-only, not saved). Drag on empty space to select notes with a box (Shift adds to the selection); click a note to select it (Shift toggles it). Drag a note to move it along with the rest of the selection, drag its left/right edge to resize it, right-click it to delete it.
- **Selection**: Delete (or Backspace) removes the selected notes; Silence mutes them (`muted: true` on the note: drawn hatched, kept and saved, but not played) and turns into Unsilence when they're all muted. Escape clears the selection.
- **Trackline**: the ruler above the grid, with two marks. The black one is the playhead: it moves while playing and stays where playback stops. The blue one is where Play starts; drag it, or double-click the trackline, to move it (it's editor-only, not saved). Play (or Space) always plays from the blue mark; pressing anywhere else on the trackline moves the playhead there and plays from there. Notes already sounding at the start point play for what's left of them. Playback stops after the last note.
- **Controls pane**: play/pause, position and BPM on the left, then Delete/Silence for the selection and the Note length for new notes; the title and Save on the right. Save is solid green with unsaved changes and a washed-out, disabled green once saved.
- **Saving**: Save (or ⌘S) sends the whole composition as JSON (`POST /api/piano` the first time, then `PUT /api/piano/[id]`). The server rebuilds it through `parseComposition`, which keeps only known fields and checks ranges. A new composition's URL changes to its id after the first save without reloading. Leaving with unsaved changes asks first.
- **Model** (`src/lib/piano/types.ts`): a composition has `bpm` and `tracks`; each track has an `instrument` and `notes` (`pitch` as a MIDI number, `start`/`duration` in ticks at 480 per quarter note, `velocity` 0–1). Positions are in ticks, not seconds, so tempo changes never move notes.
- **Sound**: instruments are synthesised with Web Audio, no samples. `Player` schedules notes ~200ms ahead in short passes, so edits made while playing are heard.

### Extending it

- **Instruments**: implement `Instrument` (`src/lib/piano/instruments/`), add the id to `INSTRUMENT_IDS` and register it in `INSTRUMENTS`. A track picker in the editor is then just UI; the player already uses each track's instrument.
- **Per-note effects** (e.g. fade out): add the field to `Note`, to `parseNote` and pass it through; `Instrument.play` already receives the note.
- **Tempo changes**: all tick ↔ seconds conversion is in `src/lib/piano/timing.ts`. Replace `bpm` with a tempo map there; the player and editor only call `tickToSeconds` / `secondsToTick`.
- **Zoom / other grid sizes**: all pixel ↔ tick/pitch conversion is in `src/lib/piano/view.ts`.
- **Breaking model changes**: bump `version` and migrate old documents in `parseComposition`.

## Turf

- **Loop**: everything is made or mined somewhere and has to be carried to storage before it can be used or sold. Buy land, connect it, get a better House, and defend all of it from every side.
- **The game doesn't explain itself.** The UI shows names, prices, times and what a building does in numbers, and what can't be done is greyed out. A building's card has a small "i" with a sentence about it (`about` in `buildings/`) for whoever asks. Nothing announces enemies before they're there.
- **Buildings** (`buildings/`): one set for each world, in the categories of the build menu. Every one starts at its first version and gets better by upgrades. The level of the House decides which types and upgrades are possible (`from` of a level): some buildings get nothing at a level, others two upgrades at once. There's no limit to how many you build, and the price is always the same. An upgrade that takes more room (`size`) grows to whichever side is free, over paths if it has to (`spaceFor`).
- **Carrying** (`haul.ts`, `ways.ts`): a maker's own carriers bring what it makes to storage and fetch what it uses, over a way that's connected all along. Path, road and rails are three levels of the same building: a basket, a handcart, a mine cart. A trip counts as the worst piece of way on it. Carriers go straight through storage buildings, so what's connected to one is connected to everything behind it. Every storage building knows what's in it; the top of the screen adds them up. **Trains** run by themselves between stations, over rails, from those that send to those that receive.
- **Rows**: paths, gates, fences, spikes and pylons (`repeat` in `buildings/`) are laid by dragging, and a whole row can be selected, upgraded, called off or removed at once (`rowThrough`, `Game.row`). Shift-clicking a second one in the same row selects everything of that type from the first up to there, over gaps (`rowTo`, `Game.selectTo`). A button in the corner shows nothing but these and enemies, also at night, with a mark on the ground for everything else: that's how to reach a road behind a building (`inRows`, `Game.rowsOnly`). Selecting or placing anything else ends that view.
- **Day and night** (`clock.ts`, `light.ts`): a day is twenty minutes, about a third of it night. Workplaces stand still in the dark unless there's a light close by. Lanterns and gas lamps burn coal, which can be dug by hand before there are any mines. Underground it's always night.
- **Water and electricity**: wells need a spring in the ground and pumps make gardens grow faster. Power stations (level 7) burn coal, pylons bring the power to where it's used (`power.ts`), and what doesn't get enough goes slower.
- **Biomes** (`biomes.ts`): meadow, woods, hills, lakeside, snow and desert, each with its own trees, seams and raiders. Which is where, and everything on it, follows from the seed that's drawn when a game starts. Hills and a lake are always next door, snow and desert within five plots.
- **Land**: a grid of plots of 16 × 16 tiles. Any plot next to yours can be bought; each one makes the next dearer, and so does distance. The panel shows what's on it before you pay.
- **Underground** (`worlds/underground.ts`): a crack in the ground takes a mine shaft (level 6). Down there are coal, iron, copper and diamonds, in a base of its own with its own people. An elevator brings things up; you choose what. Diamonds are only used for the drills of level 7.
- **Raids** (`raids.ts`): enemies come out of the woods from any side of your land, every quarter to half an hour, twice as often and half as many again at night. After level 4 or so sometimes from two sides at once. Whoever has wrecked something goes home. **Nests** (`nests.ts`) on land you buy send parties too, until they're destroyed.
- **Strength** (`strength.ts`): enemies get stronger with your level and, ever more slowly, with the hours you've played. They drop a few coins at most: fighting is for defence, not for progress.
- **Weapons** differ in what they're good at: catapults hit everybody in a circle, crossbows and cannons one enemy hard and fast, kettles slow them down with tar, a machine gun and a lightning coil come late. Fences and walls hold them up in front of those.
- **Work** (`labour.ts`, `construction.ts`): building, upgrading, moving and clearing take workers and time. Jobs come before the workplaces: whoever has nothing to do goes first, then people leave their buildings, starting at the end of the line, and go back when it's done. A building without its worker has a sign; tap it, then another building, to bring that one's crew over. For half the coins and food a job goes twice as fast. Whatever can't be undone asks first (`Confirm.svelte`); calling off work gives back everything if nobody had started, otherwise half.
- **Market** (`trade.ts`): each stall sells one thing you choose and leaves in storage as much as you say. Buying goes in portions, which get bigger with the level of the stall.
- **Losing**: if the House falls, a quarter of the stores is gone, the House, gardens, homes and stalls are patched up for free (`spared`), and it stays quiet for twenty minutes. Other wrecks cost 40% of their price to rebuild.
- **Saving** (`store.ts`, `server/turf.ts`): one base per player in the `turf` collection, so it can be played on any device. This browser keeps a copy that's saved every few seconds, for when it closes or is offline before the last bit was sent. Every save has a number (`rev`): a device that has missed one can't overwrite it, and says that you're playing somewhere else. `parseSave` checks everything it reads, on the server too. A save from another `VERSION` is dropped.
- **Visiting** (`/turf/B`, `/turf/S`): you can look at the other player's base, but not change it. `Game` runs it as somebody else's (`mine` is false): every action goes through `#do`, which refuses, and there's no `Store`, so nothing is saved. The server only ever writes the base of whoever is asking. It goes on as if nobody is playing, without enemies, and `Peek` asks every ten seconds whether it was saved again.
- **Away**: when the page is closed, in the background or on a computer that sleeps, everything carries on at its usual pace (`Base.away`), without enemies. Stalls only sell what was in storage when you left.
- **Structure**: a `Sim` (`sim.ts`) is the state of one world and what can be looked up in it; the rules are modules of functions that take one. `Base` has all worlds and what they share. Neither knows about the DOM or Svelte, so they run in Node as they are. They report what happens as events; the renderer and `Sound` turn those into effects. `Game` steps the base 60 times a second and describes the world on the screen for the UI. All graphics are drawn in code (no image files) and all sound is synthesised.

### Extending it

The compiler asks for whatever is missing: a picture for every level of a building, an icon for every resource, a look for every biome and world.

- **A level of a building**: one more entry in its `levels`, and its picture in `render/art/`. An upgrade should earn itself back a little faster than another building of the first level, or nobody buys it.
- **A building**: a new name in the file in `buildings/` it belongs to. A level is a name, a price and a set of optional parts (`crew`, `produces`, `haul`, `stores`, `houses`, `boost`, `weapon`, `light`, `trade`, `way`, `train`, `lift`, `makes`, `draws`) that can be combined freely. The menu, the panel and saves pick it up.
- **A level of the House**: one more entry in `levels` of `house`. That raises the top level for everything.
- **A kind of behaviour**: a part of `Level`, a module that acts on it, and a line and an icon in `describe.ts`.
- **A resource**: an entry in `resources.ts` and an icon in `icons.ts`. Something new in the ground is an entry in `SEAMS` (`land.ts`), and `biomes.ts` says where it's found.
- **A biome**: an entry in `BIOMES`, and how it looks in `render/grounds/home.ts`.
- **An enemy**: an entry in `UNITS` (`units.ts`) and a drawing in `render/units.ts` or `render/creatures.ts`; `raiders` of a biome or `NESTS` say where it comes from. `act` and `falls` are hooks for anything special.
- **A world**: an id in `WORLD_IDS` (`worlds/index.ts`), a `WorldDef` in a file of its own, and a way to draw its ground. It needs a `heart`, and a building somewhere else that `opens` it.
- **Balance**: prices and speeds are in `buildings/`, what things are worth in `resources.ts`, how strong enemies are in `strength.ts` and how often they come in `raids.ts`, land in `config.ts` and each world. A scripted player that wastes no time takes about 2½ hours to level 2, 5 to level 3, 10 to 4, 16 to 5, 24 to 6 and 30 to 7.

### Playtesting

`playtest/` is for finding out whether a new feature is balanced without playing for hours. `play.ts` is the same `Sim` as text commands, in which waiting takes no time, so an AI agent (or you) can play a whole game and comment on it with `say`. `testers.md` is what to give an agent, along with a name and a style of play (planner, fighter, newcomer). `report.ts` puts the numbers of several games next to each other: time to each level, stretches with nothing to spend on, what was built and what never was.

```
node playtest/play.ts <name> new
node playtest/play.ts <name> 'build vegetable patch; play until done; look'
node playtest/report.ts planner fighter newcomer --comments
```

Games are kept in `playtest/runs/`, outside git. `play.ts` shows only what the screen does; a new kind of building works by itself (it needs a sign on the `map`), a new kind of action needs a command there. Weigh comments against the numbers, and don't expect them to say anything about how the real game looks or feels to click.

## Project layout

```
src/lib/
  wordle/                 pure game logic — no UI, no server
    evaluate.ts           scoring (handles repeated letters), keyboard colours
    types.ts, config.ts
  components/wordle/      reusable, mode-agnostic UI
    WordleGame.svelte     board + keyboard + input; evaluation delegated via `onGuess`
    Board / Tile / Keyboard / MiniBoard / GuessGrid (read-only board)
  components/match/       Wordle two-player screens (picker, enter button, waiting room, match, history)
  components/pictionary/  DrawCanvas (input) and Drawing (read-only replay)
  components/flags/       FlagsGame (one game, runs locally) and FlagsResults
  components/turf/        TurfGame = MapCanvas (map + input) + Hud, Catalogue, Inspector (with Stall), Card, Confirm, Fallen, and small parts (Price, Effort, Icon, InfoButton, Thumb)
  components/piano/       PianoEditor = Transport (controls) + PianoRoll (Ruler, Keyboard, NoteGrid)
  piano/                  composition model + validation, timing, pitch, view geometry, Player, instruments/
  turf/                   Turf: buildings/ and other game data, Sim + modules with the rules of a world, Base (all worlds), Game (session), save + store, sound, worlds/, render/ (art/ = pictures of buildings)
  flags/                  country list, answer matching, result types
  components/             Flame + StreakStats, shared by both games
  pictionary/             stroke encoding/rendering + shared types
  multiplayer/            client polling session + shared API types
  server/                 MongoDB, match logic, word lists, player cookie
routes/
  +layout.svelte          shared header
  +page.*                 player picker, then game choice with each game's streak
  wordle/+page.*          Wordle home (Enter match, matchmaking, match, history)
  wordle/match/[id]/      one finished match: both players' guesses
  pictionary/+page.*      today's word: canvas, or both drawings + reactions (form actions draw/react)
  flags/+page.*           region picker + results, game, result card (form action finish)
  piano/+page.*           list of saved compositions
  piano/[id]/+page.*      editor (`new` = unsaved composition)
  turf/+page.*            Turf (browser only, no server rendering)
  turf/[player]/+page.*   the other player's base, to look at
  api/state|queue|guess|ack|leave, api/piano (create) and api/piano/[id] (update), api/turf (save your base) and api/turf/[player] (look at one)
```

### Adding a solo mode

`WordleGame` doesn't know about multiplayer. A solo mode just supplies a local `onGuess`:

```svelte
<script lang="ts">
	import WordleGame from '#lib/components/wordle/WordleGame.svelte';
	import { evaluateGuess } from '#lib/wordle/evaluate.ts';

	let { answer }: { answer: string } = $props(); // e.g. from randomAnswer() in a +page.server.ts

	// Add dictionary validation by calling a small endpoint that uses isValidWord().
	const onGuess = async (word: string) => ({ ok: true as const, result: evaluateGuess(word, answer) });
</script>

<WordleGame {onGuess} length={answer.length} onFinish={(solved) => console.log(solved)} />
```

### Other word lengths

Everything (scoring, board, server validation) is length-agnostic. To add 6- or 7-letter words, create `src/lib/server/words/answers-6.ts` and register it in `src/lib/server/words/index.ts`; guess validation already covers all lengths via the dictionary. Then pass the length into `createMatch` in `src/lib/server/matches.ts` (currently `DEFAULT_WORD_LENGTH`).
