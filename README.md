# B vs S

Two-player games. `/` picks the player (once) and then the game:

- **Wordle** (`/wordle`) — race Wordle. Both players get the same word; first to solve it wins.
- **Pictionary** (`/pictionary`) — one hard-to-draw word a day; both draw it, then compare and react.
- **Flags** (`/flags`) — name every flag of a continent or the whole world, against the clock. No waiting for the other player and no streak.
- **Piano** (`/piano`) — a single-player piano roll editor. Write, play and save compositions. Desktop only.
- **Turf** (`/turf`) — a single-player base builder. Grow food, trade, build, and buy land in the woods around you, where garden gnomes, wolves and trolls live.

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

- **Loop**: gardens, chopping blocks and stone pits fill up slowly; tap them, or the icon that appears over them, to harvest, put things out for sale at a stall, build and upgrade. Save up for more land, and deal with whoever lives there.
- **The game doesn't explain itself.** The UI shows names, prices, times and what a building does in numbers, and what can't be done is greyed out. A building's card has an icon for what it's good for, and a small "i" with a sentence about it (`about` in `buildings.ts`) for whoever asks. Why, what's needed for it and what's coming is for the player to find out, enemies included: nothing announces them.
- **Numbers are small on purpose**: a coin is worth a lot. The first five take about twelve minutes and a second vegetable patch costs eight, so that later levels can climb without ending in billions.
- **Levels** (`buildings.ts`): the house is your level (shack, cabin, farmhouse, town house, mansion), and each level brings a slightly better version of every building: vegetable patch, raised beds, kitchen garden, glasshouse; catapult, giant crossbow, small cannon, steel cannon. A new version can be built from scratch, or upgraded to for its price less half of what the old one cost. A producer makes four times as much at level 2 and then three times as much with every level, so that an upgrade earns itself back in about an hour and a half; much of the price is stone and wood, so it takes a while to get going at a new level. There's no limit to how many of anything you build, but every one you have makes the next of its kind dearer (`dearer`, fences excepted) while upgrades keep their price, so that sooner or later a better one is worth more than another one. Guards come in two kinds per level: one weapon and one fence.
- **Some upgrades need more room** (`size` of a level): from the cottage, timber works and warehouse on, those are 3 × 3 instead of 2 × 2, and the mansion is 4 × 4. The bigger plot is marked out as soon as the work begins, towards whichever side is free of buildings, fences and trees (`Sim.spaceFor`); if none is, the upgrade is greyed out until something is moved or cleared. Buildings from before this keep the size they had until their next upgrade.
- **Worlds** (`worlds/`): a world is a map of its own, with its own land, buildings, workers and way of looking. There are two, home and underground, and the structure is meant for more. Time goes on in all of them, whichever is on the screen. Coins, food, wood, stone, gems and hats are yours everywhere. What's heavy (`hauled`: coal, iron, copper, steel) is where it is: each world counts its own.
- **Land**: the map is a grid of plots of 16 × 16 tiles, and you start with one. Any plot next to yours can be bought; each one makes the next dearer, and at home so does distance. What's on a plot follows from the save's seed (`survey` of the world), so the panel can show it before you pay. Your land can have any shape and grow in any direction, including into negative coordinates. At home it never ends.
- **The way underground**: land two or more plots away from home sometimes has a crack in the ground, and one of the plots exactly two away always does (`crackOn` in `worlds/home.ts`). At level 5 a mine shaft fits on it. It's the most expensive thing there is, and when it's done it opens the underground (`opens`). It can't be moved or taken down again.
- **Underground** (`worlds/underground.ts`) is small: one plot, and four more to dig out, each a lot dearer than land up above. Every one of them has coal, iron and copper, and crystals with a gem in them. Mines there are three to four times as fast as at home. People live in bunkhouses and only work in the world they live in, nothing grows and, so far, nobody else lives there.
- **The lift** (`Level.lift`, `Base.#hoist`): carriers bring everything underground to the elevator, except what a steelworks down there needs. The lift takes it up to the shaft, and carriers bring it from there to storage buildings, where anything can use it. In the panel of either end you choose what's sent up. It stops when there's no room left at the top, and then things pile up below.
- **Copper** is only found underground. It's good money (four coins each), and meant for the next levels.
- **Nests** (`nests.ts`): every new plot has one or more nests on it. A little over half are the gnomes', the rest belongs to animals and monsters (`wild`). Three minutes after the plot is opened the first party sets out, and each nest keeps sending them, more often while it's under attack. Enemies ignore building sites, so a weapon can still be put up next to an active nest. A nest left alone gains up to three ranks. Weapons within reach fire at a nest when nobody is near. Enemies drop no coins, only a gem now and then, whatever they are (`gems` in `units.ts`), and some also a hat, food or stone. A destroyed nest gives its gems, a gnome nest as many hats as well, plus everything stolen from you. There are no enemies at all until you open your first plot.
- **Enemies** (`units.ts`) differ in what they go for (`taste`), how they get there (`moves`) and what they're good at. Wolves are fast but bad at fences, bears go for beehives, crows fly in to steal food, slimes fall apart into two small ones, trolls heal, ghosts go straight through fences to where people live. Gnomes are drawn in `render/units.ts`, everybody else in `render/creatures.ts`.
- **What turns up by itself** (`nature.ts`): about once an hour per plot a tree or boulder comes up, if the spot is open field (two tiles from any building, not on a seam, and fewer than ten trees and boulders on that plot). Very rarely a nest does, at least ten tiles from every building except fences and paths, and never two at a time unless you have ten plots or more. Its first party takes seven minutes, as nobody asked for it. Trees also grow while you're away; nests only turn up while you're playing.
- **Which nest is where** is drawn apart from everything else on a plot (`moveIn` in `worlds/home.ts`), and so is where a crack is. Coal and iron keep clear of the nests, so a different draw there would move the seams from under mines that are already built.
- **Gems** go into the farmhouse, everything the house becomes after that, cannons and the mine shaft. They come from enemies and their nests, and from crystals underground, and can't be bought or sold. **Gnome hats** are only for selling. Bases from before there were gems start with as many as they have hats (`parseSave`), as those used to pay for the same things.
- **Steel** (level 4, the start of the industrial age): every level 4 building needs some, and it can be sold. Coal and iron are dug by mines that only fit on a seam. There are none on the land you start with; every other plot has one, now and then both, and the plots next to home always have coal and iron between them (`seamsOn` in `worlds/home.ts`). Seams follow from the seed too, so they also show up on land from older saves. A steelworks turns two coal and one iron into one steel.
- **Carrying**: coal, iron and steel aren't collected but carried, by people with a barrow, and only to and from storage buildings: mine → storage → steelworks → storage. Each storage building knows what's in it (`goods`), and what the top of the screen shows is all of them together. A carrier takes two at a time (`haul`) and walks one tile a second, so with storage more than about eight tiles from a mine they can't keep up. **Gravel paths** cost two stones a tile, are laid by dragging, and make carriers twice as fast; they pick the quickest way, not the shortest. Enemies don't care about paths and leave them alone. Selecting a mine or steelworks shows the way its carriers take. A wrecked storage building keeps what's in it until it's rebuilt. Railways are for a later level.
- **Work**: you start with two workers, and every shed houses one more. Building, upgrading, rebuilding and clearing trees all take workers and time, and most of it costs food. A tree is three minutes for one worker. Anything that can be paid for can be built, but a garden, block, pit or bigger stall without a worker stands idle; they get one in the order they were built. Jobs come before all that: whoever has nothing to do takes them first, then people leave their buildings for them, starting at the end of that line, and go back when the job is done. A building with nobody there has a "no worker" sign, also when its worker is only off on a job. Tap the sign, then another building, and that one's crew comes over (`Sim.call`); what needs three takes from as many buildings as that takes. If its own worker was off on a job, they'll go to the building that was left when they're done; if it never had one, it keeps this crew and the building they left is next in line for somebody new. Either way it has taken that building's place in the line, so the next job calls somebody else away first. Jobs are done in the order they were given ("Do this first" moves one up), and one with too few hands goes slower. Work on a building can be sped up (`Sim.rush`): for half the coins and food it cost and one more worker it goes twice as fast. The time shown stays what it was, and then runs at double speed (`clockOf`). The price goes down along with the work that's left, and applies to upgrades, repairs and moves too. A building does nothing while it's being built or upgraded, though homes and storage keep their room.
- **Moving** a building takes a sixth of its building time and the workers for it, so weapons can't be carried from nest to nest for free.
- **Bees and sprinklers** make the gardens next to them grow faster. Trees and boulders are only in the way: clearing them gives some wood or stone, and room.
- **Stalls**: each stall sells one thing you choose, to one customer at a time, and stops at an amount you want to keep. The coins wait in the stall, where a sneak can take them. From level 2 a stall sells to you, too.
- **Losing**: if the House falls, a quarter of the stores ends up in the nest most of the attackers came from, the House, gardens, homes and stalls are patched up for free at half strength (`spared`), and the nests stay quiet for twenty minutes, except one that's being attacked. Whatever happens, you can start again. Other wrecks cost 40% of their price and half their building time to rebuild.
- **Saving**: in this browser's `localStorage`, one base per player (`turf:B`, `turf:S`), so it doesn't follow you to another device. While you're away everything carries on at its usual pace and what's made waits in the buildings to be picked up. Workers only bring in what doesn't fit there any more (`#overflow` in `sim.ts`; `Base.away` takes all worlds through that time together, as they wait for each other's coal), so work goes on until the stores are full too. None of that is sold before you're back: stalls only sell what was in the stores when you left. Enemies and nests stand still. Away is when the page is closed, in a background tab, or on a computer that's asleep. `Game.frame` goes by the time of day for that, because the clock that times frames stops while a Mac sleeps. `save.ts` checks everything it reads. Bases from before worlds (version 3) go on where they were. Those from before levels (versions 1 and 2) can't; they're kept under `turf:B:old` and the player starts again.
- **Structure**: `Sim` (`src/lib/turf/sim.ts`, `combat.ts`) holds all rules of one world. `Base` (`base.ts`) has one for each world, along with what they share: the stores, the level and the lifts. Neither has any DOM or Svelte in it, so they also run in Node. It reports what happens as events; the renderer and `Sound` turn those into effects. A click on the map goes to the frontmost thing that can be seen at that point: `Renderer.pick` draws what's there once more on a single pixel, with the same code as the map, so new art can be clicked without extra work. `Game` steps the base 60 times a second, and draws and describes the world that's on the screen. All graphics are drawn in code (no image files) and all sound is synthesised.

### Extending it

- **A world**: an id in `WORLD_IDS` (`worlds/index.ts`), then the compiler asks for the rest: a `WorldDef` in a file of its own in `worlds/` (how far it goes, what land costs, what's on it, what's there at the start, whether anything grows or moves in by itself), and a way to draw its ground in `render/grounds/`. It needs a `heart`, the building everything's about there, and a building somewhere else that `opens` it. Buildings say in `worlds` where they can be put up (home, if they don't), and a `lift` brings heavy things from one to the other. Tabs, camera, catalogue, saving, time away and carrying need nothing.
- **A level**: add an entry with the next number to the lines in `BUILDINGS` (`buildings.ts`), starting with `house`, and a picture for each to `ART` (`render/buildings.ts`; the compiler lists what's missing). The catalogue gets a tab for it by itself.
- **A building**: a new line in `BUILDINGS`, from the level it first appears. It has a size, which a level can change from there on, and a sentence about what it's for; a level is a name, a price and a set of optional parts (`crew`, `produces`, `haul`, `stores`, `houses`, `boost`, `weapon`, `trade`, `lift`) that can be combined freely; `on` ties it to a kind of seam and `flat` lets everyone walk over it; the catalogue, panel and saves pick it up.
- **New kinds of behaviour**: add a part to `Level`, act on it in `sim.ts` or `combat.ts`, and give it a line and an icon in `describe.ts`.
- **Enemies**: add an entry to `UNITS` (`units.ts`) and a drawing to `CREATURES` (`render/creatures.ts`), or a look to `LOOKS` (`render/units.ts`) if it's a gnome. `taste` picks what it goes for, `moves` how it gets there, `gems` how many gems a beaten one leaves on average and `drops` what it may leave besides; `act` and `falls` are hooks for anything special (the King calls for help, a slime falls apart).
- **Nests**: add an entry to `NESTS` (`nests.ts`), with who lives there and how far out it's found, and its drawing to `NEST_ART` (`render/nests.ts`). Give it `wild: true` and a size of 3: any other nest changes the draw that decides where coal and iron are, also on land people already have.
- **Resources**: add an id and entry in `resources.ts` and an icon in `icons.ts`. `from` is the level at which it first shows up, `hauled` means it's carried to storage instead of collected, `found` that it takes another world to come across it. Something new in the ground is an entry in `SEAMS` (`land.ts`).
- **Balance**: cost, time, builders and how much dearer the next one gets are in `buildings.ts` and each entry in `props.ts`, land prices in `config.ts` and each world, nests and the size of their parties in `nests.ts`, how often something turns up in `nature.ts`, what customers pay in `resources.ts`, and what you start with in `newGame` (`save.ts`).
- **Syncing or real opponents**: `save.ts` is the only place that touches storage. A `Save` is plain JSON.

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
  components/turf/        TurfGame = MapCanvas (map + input) + Hud, Catalogue, Inspector (with Stall), Card, Fallen, and small parts (Price, Effort, Icon, InfoButton, Thumb)
  components/piano/       PianoEditor = Transport (controls) + PianoRoll (Ruler, Keyboard, NoteGrid)
  piano/                  composition model + validation, timing, pitch, view geometry, Player, instruments/
  turf/                   Turf: game data, Sim (rules of a world), Base (all worlds), Game (session), save, sound, worlds/, render/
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
  api/state|queue|guess|ack|leave, api/piano (create) and api/piano/[id] (update)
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
