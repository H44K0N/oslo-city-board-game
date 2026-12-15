# Slumlord Oslo

A crude browser board game for 2 to 8 friends (best with 4 to 7). Buy Oslo streets from Brugata up to Barcode, bleed your friends with rent, and escape paying by beating short, stupidly hard minigames. Due-Dag, a pigeon with a growing property portfolio, remembers the deals you’d rather forget.

## Play on desktop

[Play Slumlord Oslo](https://h44k0n.github.io/oslo-city-board-game/)

**Your camera stays on your pawn.** Your friends’ turns appear in the bottom strip with their portrait, dice, destination and choices. **W** or **Watch** follows the current player with full dice and card animations. Press **W** again to return with your zoom and angle intact, or **C** to reset your camera. These choices affect your screen alone. Open Sound with **S** to silence off-turn speech while keeping captions.

Between turns, inspect properties, open **H** to build, **B** to manage your holdings or **T** to draft and send an offer. Build and sell before anyone rolls or in your own build phase. The host locks property changes for a throw so the rent stays fair. You can keep planning during the walk. A small live window shows a rival's rent escape, with controls to enlarge or hide it.

Auctions open automatically for everyone still playing, even on another player's turn. Press **Esc** to minimize the auction and return to your board or trade draft. Press **A** or click the auction countdown to rejoin. Bidding keeps your own camera position. A bid shows how much cash you would keep. Below 1,500 kr your wallet shows a warning.

Before buying, check the rent and the number of full payments needed to earn back your price at today's rate. A successful escape pays nothing. Watch the notes leave your stack and the street get stamped **SOLGT**. Your deed records rent from this ownership only. It turns gold once the rent covers your actual price, including a winning bid or a single cash purchase from a friend. Bundled trades and older saves without a known price show rent collected alone.

Press **H** or select **My deeds** to open your hand. You get an illustrated card when you buy or win a street. Each card shows current rent, what you’ve collected since taking ownership and the other half of the pair. Click it to inspect the street. Scroll through long hands. Other players can check the public property register. Only your hand appears on your screen.

The eight street colours stay fixed. A solid marker on each street matches its owner's player colour. Zoom out to see the asking price in quotes on a white ticket. A coloured ticket shows the owner's current rent. Frogner and Barcode share the highest band. Everyone should refresh to the same version before starting a room.

Watch the pawn stop on Anonymous Tip or Liquor Store. The host draws once for the whole table. Some cards change rents on a pair of streets for four more rolls. Flags mark those streets. A new district event replaces the previous one. **Fellesferie** halves rent on Frogner and Barcode. **Cruise invasion** adds 50% on Aker Brygge and Tjuvholmen.

- Choose **Create character** next to your name. Save your outfit, or download a transparent PNG. You can edit it again in the waiting room.
- Select **Create room**, send your invite link or four-letter code, and start when the crew has joined. Add bots if you want. Choose **Play solo vs. a bot** for a quick game.
- Scroll or press **− / +** for continuous zoom. Drag to turn the camera. Click any square for details. **M** fits the board using that same lens and restores your previous framing on a second press. Hover over a distant square to magnify its street name, ownership and rent.
- **Space** rolls. **T** opens trades, **B** opens the bank and **E** opens reactions. **P** opens players, property and the log. **S** opens Due-Dag’s voice and captions. **F** toggles full screen.
- The host runs the game. Keep that tab open. Reopen the page in the same browser and press **Resume** within six hours to recover your latest match. Guests should rejoin with the same browser, name and code.

## Running the game

Serve the root on a static web server, for example with `python -m http.server 8000`. Open `http://localhost:8000`. No build step or package install is required. Online rooms use WebRTC and the bundled PeerJS client for signaling. Everyone should load the same release. For an isolated same-browser test, use `?local=1` in several tabs with different names.

## Reading the board

The gold tab marks the active player. Select any player to see their properties, cash, net worth and complete pairs. Click a deed to check an upgrade or start a deal from their portfolio. The arrows and step counter show the current leg of the roll. An unexpected card reveals its destination when the player reaches it. Click any square to check ownership, its partner and the rent schedule. Press **Esc** to close the details. [Compare the old and new Vaterland camera shots](CAMERA-NOTES.md).

## How a turn works

1. Start at Oslo S. The strip above the roll button previews totals from 2 to 12. Red warns of rent, a fine or arrest. Green marks available property. Hover for details and click for the deed. Roll within 37.5 seconds or the host rolls automatically. The two dice bounce, settle and hold the total before the walk. The gold marker shows whose turn it is.
2. On an unowned street, buy within 30 seconds or pass. Passing, running out of time or having too little cash starts an open auction. Own both streets in a group to double base rent and unlock construction. Street signs, squares and the match log show ownership and rent.
3. Build a tent, house, apartments and finally a hotel. Before rolling, press **Build** to open your options. During the 22.5-second building decision they open automatically. Select the street, check the new rent and remaining cash, then press the button showing the building and price. **Done** skips unused building time. Other turns advance automatically.
4. On a rival’s property, beat a minigame or pay rent. Friends watch the live attempt. You have 6 seconds to mash, 12 seconds to hit the target twice, or 10.5 seconds to dodge the same sequence of hazards at a slower pace. The reaction test shows its limit in milliseconds. A timed-out attempt charges rent. Bot outcomes are simulated.
5. Passing Oslo S pays 2,000 kr. Three doubles or the Arrested corner sends you to the drunk tank. If you owe more than your cash, choose how to raise it in the bank. An eliminated player gets one of three short court and prison endings. The rest of the table sees the same ending.
6. Highest net worth wins after the timer runs out. With no timer, play until only one player remains.

## Bids, deals and the bank

- Auctions open at 100 kr for 18 seconds. Each raise must add at least 100 kr. A valid higher bid during the final 4.5 seconds adds 4.5 seconds. The host caps the auction at 54 seconds.
- Open a player's portfolio and choose **Trade**. You can exchange streets and include cash on one side. Both parties see the effect on their money, rent and complete pairs. You can negotiate during another player's turn. An offer lasts 90 seconds and the turn clock keeps running. Either player can walk away. A counter replaces the previous offer.
- The bank buys a building back for 50% of its construction price. Selling a street yields 65% of its list price plus the resale value of its buildings. Mortgaging an unimproved street raises 50%. Redeeming the mortgage costs 55% of list price. Selling a mortgaged deed deducts that cost. A mortgaged property earns no rent, blocks the pair bonus and cannot be traded.
- A shortfall opens the affected player's bank for 60 seconds. Pick the assets yourself and check the projected shortfall before confirming. One emergency advance of 1,500 kr is available. Its 1,800 kr repayment leaves 200 kr on the next pass of Oslo S. At timeout the host sells buildings, then uses mortgages and street sales as needed. It never takes a loan on behalf of a human.
- A failed rent challenge shows who pays and who receives the money. If a bill is unaffordable, the amount remains pending until settlement. At the end, select an award to see Due-Dag's verdict.

## Code map

| File | What it does |
| --- | --- |
| `index.html` | Page and controls |
| `js/data.js` | **All content and balance**: board squares, prices, street groups, per-street cutscene lines and minigame skins, Tip and Liquor Store cards, `BALANCE` numbers |
| `js/market.js`, `market.css` | Auctions, deals, debt and voluntary banking |
| `js/signs.js` | Street signs, sales stamps, owner flags and map prices |
| `js/cash.js`, `cash.css` | Wallet stacks, banknotes and payment animations |
| `js/dice.js`, `dice.css` | Throw renderer and destination previews |
| `js/life.js`, `js/social.js`, `social.css` | Street life, atmosphere, player portfolios and reactions |
| `js/ending.js`, `ending.css` | Bankruptcy reel, final rankings and match awards |
| `js/districts.js`, [Oslo research](OSLO-RESEARCH.md) | Local references, property descriptions and Due-Dag's street jokes |
| `js/engine.js` | Game rules (host only): turns, buying, upgrades, rent challenge, money, bankruptcy, game over, bots |
| `js/narrator.js`, `js/dag-memory.js` | Host commentary, callbacks, captions and listening preferences |
| `js/dag-stories.js`, `js/dag-lines.js` | English script, recorded takes and speech pronunciation |
| `js/dag-voice.js`, `js/dag-worker.js`, `assets/dag` | Web Audio playback and optional local synthesis |
| `js/scenes.js` | Cutscenes and the four minigame types (`MINIGAMES.timing`, `dodge`, `mash`, `reaction`) |
| `js/net.js` | PeerJS transport and a BroadcastChannel transport for `?local=1` testing |
| `js/looks.js`, `js/studio.js`, `studio.css` | Character options, preview and editor |
| `js/commentary.js` | Host-side AI prompt, availability checks and fallback |
| `js/app.js`, `oslo.css` | Lobby, HUD, keyboard controls and presentation |
| `js/director.js`, `js/city.js`, `js/scenery.js` | Local camera, synchronized routes and the 28-space city |
| `js/actors.js`, `js/props.js`, `js/dag.js`, `js/foley.js` | Cast, scenery, speaking pigeon and sound effects |
| `js/session.js` | Room membership, private seat keys and the host’s most recent six-hour save |

## Art

- Characters: `assets/characters/<character>_normal.png` and `<character>_angry.png`, transparent background. The normal face shows first in the cutscene, the angry face on the last line, and on the result screen when the player escapes. Which character belongs to which street is the `character` field in `SCENES` in `js/data.js`.
- Street backgrounds: `assets/backgrounds/<street-slug>.png`, 16:9. Until a file exists the cutscene uses a coloured gradient with the street name. Street slugs: `brugata`, `vaterland`, `gronland`, `toyen`, `storgata`, `torggata`, `thorvald-meyers`, `markveien`, `st-hanshaugen`, `bislett`, `majorstuen`, `frogner`, `karl-johan`, `aker-brygge`, `tjuvholmen`, `barcode`.
- Missing files fall back to placeholders automatically, so you can add art one file at a time.

## Changing things

- Add English takes to `js/dag-lines.js` or the street stories. Wire new triggers through `brain.line` and give each personalised joke a matching recorded version. Host captions keep the exact figures.
- To rebuild new MP3s use Node 22 and FFmpeg, install `kokoro-js@1.2.1` and `@huggingface/transformers@3.5.1`, then run `node tools/dag-record.mjs` at the project root. To retake an existing clip, pass its eight-digit hash after `0 1`. Keep the renderer and worker on the same voice and speed.
- **Retheme a street's minigame:** edit its entry in `SCENES` (`game`, `title`, `hint`, `sprite`, `lines`).
- **New minigame type:** add a function to `MINIGAMES` in `js/scenes.js` with the signature `(canvas, { d, rand, sprite, bg }, done) => ({ stop })`, where `d` is difficulty 0 to 1 and `done(ok, report)` reports the result with a small score report. Put its tuning numbers in `MG_RULES` and teach `mgWinReport` in `js/data.js` to check that report, because the host rejects a win it cannot check. Then set `game: 'yourType'` on a street in `SCENES`.
- **Balance:** `BALANCE` and the prices in `js/data.js`. Minigame tuning lives in `MG_RULES` and `MG_DIFFICULTY` in `js/data.js`: difficulty is 0.35 on the cheapest street and rises with the price band and each upgrade.

## Due-Dag

Press **S** and try **Brugata**, **Majorstuen** and **Barcode**. Each preview plays privately, including when game commentary is muted. The game uses 160 short English AI recordings in one voice, George from Kokoro. The standard setting plays them on demand. If audio fails, the caption still works.

**Say player names** is optional. It downloads the speech model and runtime (roughly 115 MB on first use) from external hosts. The browser renders personalised speech locally. If the model is unavailable or misses a line’s deadline, the game can play a matching recording. No one waits on a voice to roll. The host remembers recurring visits, trades and rent between players, including after a save.

**My turns + highlights** is the default for new listeners. **My turns only** keeps other turns quiet. **Every turn** adds the other players’ street calls. Captions are independent and show the host’s actual prices, rent and results. Ordinary purchases and small bills get a cash sound. Auctions get one winner announcement. Due-Dag recognises when the winner personally passed at a lower price. A timeout or a forced auction is no basis for a roast.

The host can use the browser’s on-device Prompt API. If the model is already installed it is used automatically. If a download is available, the Sound panel offers **Enable on-device AI**. Only enable this if you want the browser to download the model. The prompt receives game events, finances, streaks, previous visits and recent jokes. Player names and room credentials stay out of the prompt. Only a short aside is generated. All game facts come from the host’s rules.

On other machines, or if generation misses the arrival, Due-Dag uses street-specific jokes and rotating lines. A private deployment can optionally define `window.OSLO_NARRATOR_API` before loading the scripts to use its own HTTPS service. The service should accept a POST with `instructions`, the place observation and the anonymized event fields from `js/narrator.js` and return JSON such as `{"line":"Even the pigeons rent here."}`. The game accepts a single line of up to 60 characters without digits. Keep API credentials on the server.

## Regression checks

Run `node tests/timing.cjs` to check player deadlines and save migration. Run `node tests/minigames.cjs` to check the rent games and spectator clocks, and `node tests/rent-checks.cjs` for minigame difficulty and the host's check of reported wins. Run `node tests/independent.cjs` to check turn deadlines, stale building requests, offers and settlement. Run `node tests/viewports.cjs` with Chromium for three independent cameras. Run `node tests/cards.cjs` to check the decks, event duration, payments and two players’ hands. Run `node tests/economy.cjs 160` to replay 160 seeded matches including auctions, bank decisions and bankruptcies. Run `node tests/dice.cjs` to check every pair of dice, `node tests/exchange.cjs` for cross-client bids, trades and emergency sales, `node tests/market.cjs` to check finance controls and `node tests/ending.cjs` for the bankruptcy sequence and awards.

Run `node tests/readability.cjs` to check 2–8 players, card timing, balances and the buy/build decisions. Run `node tests/qa35.cjs` for three desktop clients, `node tests/commentary.cjs` for prompt and fallback behavior, and `node tests/dag.cjs` for the English voice samples, auction dialogue and listening modes. Run `node tests/dag-stories.cjs`, `node tests/dag-memory.cjs`, `node tests/dag-voice.cjs` and `node tests/dag-worker.cjs` for live event selection, memory and mocked audio backends. Run `node tests/looks.cjs` for character creation and persistence. The browser checks need a local Chrome, Edge or Chromium installation. Set `CHROME_BIN` to its executable if necessary.
