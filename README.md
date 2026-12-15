# Slumlord Oslo

A crude browser board game for 2 to 8 friends (best with 4 to 7). Buy Oslo streets from Brugata up to Barcode, bleed your friends with rent, and escape paying by beating short, stupidly hard minigames. A robot narrator heckles everything that happens.

## Play on desktop

[Play Slumlord Oslo](https://h44k0n.github.io/oslo-city-board-game/)

The main game now uses the cinematic board in solo and online matches. Drag to look around and click a space to inspect it. Press **C** to change cameras, **M** for the map, **P** for the roster, **F** for full screen and **Space** to roll or end your turn. Press **S** to test Due-Dag, switch voice, change volume, mute speech or toggle captions. For a quick game, select **Play solo vs. a bot**.

- **Online:** open the GitHub Pages link, type your name, press **Create room**, and send the invite link (or the 4-letter code) to your friends.
- **Locally:** any static file server works, for example `python3 -m http.server 8000` in this folder, then open `http://localhost:8000`.
- **Test alone:** create a room and press **+ Add bot** a few times. Or open `?local=1` in several tabs of the same browser to fake several players without internet.

There is no build step and no server. Plain HTML, CSS and JavaScript, no dependencies to install. Multiplayer is peer-to-peer over WebRTC through PeerJS (`js/peerjs.min.js`, v1.5.5, vendored). The host's browser runs the rules; everyone else just sends actions. If the host closes the tab, the game pauses: the host can reopen the page and press **Resume** within six hours, and the others reload the invite link.

## Rules in short

- Roll, move, buy the street you land on. Owning both streets in a colour doubles base rent and unlocks upgrades (up to 4 stars).
- Land on someone else's street: you get a short cutscene for that street, then a 4 to 8 second minigame. Win and you pay nothing. Lose and you pay full rent. Pricier streets and higher upgrades make the minigame harder.
- Pass Oslo S for 2000 kr. Anonymous Tips and the Liquor Store are random cards. Three doubles in a row or the Arrested corner sends you to the drunk tank.
- Can't pay? Upgrades and streets are sold back to the bank automatically at half price. Still can't pay, you're bankrupt.
- Last one standing wins, or the richest (cash plus property) when the time limit runs out.

## Code map

| File | What it does |
| --- | --- |
| `index.html` | Page and controls |
| `js/data.js` | **All content and balance**: board squares, prices, street groups, per-street cutscene lines and minigame skins, Tip and Liquor Store cards, `BALANCE` numbers |
| `js/engine.js` | Game rules (host only): turns, buying, upgrades, rent challenge, money, bankruptcy, game over, bots |
| `js/narrator.js` | Narrator lines (`LINES`), line picking (host), and voice playback (every client). Voice backend is swappable |
| `js/mespeak.bundle.js`, `js/tts-worker.js` | Bundled robot voice (eSpeak) and the worker that renders it |
| `js/scenes.js` | Cutscenes and the four minigame types (`MINIGAMES.timing`, `dodge`, `mash`, `reaction`) |
| `js/net.js` | PeerJS transport and a BroadcastChannel transport for `?local=1` testing |
| `js/app.js`, `oslo.css` | Lobby, HUD, keyboard controls and presentation |
| `js/director.js`, `js/city.js` | Local camera, synchronized routes and the 28-space city |
| `js/actors.js`, `js/props.js`, `js/dag.js`, `js/foley.js` | Cast, scenery, speaking pigeon and sound effects |
| `js/session.js` | Room membership, private seat keys and the host’s most recent six-hour save |

## Art

- Characters: `assets/characters/<character>_normal.png` and `<character>_angry.png`, transparent background. The normal face shows first in the cutscene, the angry face on the last line, and on the result screen when the player escapes. Which character belongs to which street is the `character` field in `SCENES` in `js/data.js`.
- Street backgrounds: `assets/backgrounds/<street-slug>.png`, 16:9. Until a file exists the cutscene uses a coloured gradient with the street name. Street slugs: `brugata`, `vaterland`, `gronland`, `toyen`, `storgata`, `torggata`, `thorvald-meyers`, `markveien`, `st-hanshaugen`, `bislett`, `majorstuen`, `frogner`, `karl-johan`, `aker-brygge`, `tjuvholmen`, `barcode`.
- Missing files fall back to placeholders automatically, so you can add art one file at a time.

## Changing things

- **New narrator line:** add a string to the right list in `LINES` in `js/narrator.js`. `{p}` is the player, `{o}` the owner, `{s}` the street, `{a}` an amount, `{n}` a number, `{g}` a street group.
- **New narrator trigger:** call `this.brain.line('yourKey', { p: ... }, prio)` from `js/engine.js` and add `yourKey` to `LINES`. Priority 2 and up cuts in front of queued chatter.
- **Retheme a street's minigame:** edit its entry in `SCENES` (`game`, `title`, `hint`, `sprite`, `lines`).
- **New minigame type:** add a function to `MINIGAMES` in `js/scenes.js` with the signature `(canvas, { d, rand, sprite, bg }, done) => ({ stop })`, where `d` is difficulty 0 to 1 and `done(true|false)` reports the result. Then set `game: 'yourType'` on a street in `SCENES`.
- **Balance:** `BALANCE` and the prices in `js/data.js`. Minigame difficulty is computed in `_startChallenge` in `js/engine.js`.

## Narrator voice

Two voices, picked in the dropdown next to the volume slider (saved per browser):

- **Robot voice** (default): eSpeak compiled to JavaScript (`js/mespeak.bundle.js`, from the `mespeak` npm package), rendered in a Web Worker (`js/tts-worker.js`) so it never stutters the game. Works the same in every browser and OS, including Firefox on Linux, which often has no speech voices installed.
- **Browser voice**: the browser's built-in speech synthesis. Depends on what voices the OS has.

Audio starts after the first click or key press on the page, because browsers block sound before that.

Due-Dag’s script is picked by the host and broadcast as text. Each computer speaks locally, so voices can sound different. New lines live in `LINES` in `js/narrator.js`. No cloud voice key is needed.

## Contributing

Working on this with an AI assistant (any brand)? Start with [CONTRIBUTING.md](CONTRIBUTING.md). The rules every AI tool follows are in [AGENTS.md](AGENTS.md). Run `node tools/check.mjs` before opening a pull request.
