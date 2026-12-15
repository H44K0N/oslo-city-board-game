# Slumlord Oslo • Desktop work log

15 December 2026

The root page is the current multiplayer game. The historical standalone build and its own notes remain in `prototypes/budkrig`.

## Desktop release 46 · Balance pass

- Rent escapes are harder. A simulation of each minigame showed dodge was escaped about 95% of the time and mash was won almost every time by drumming two keys.
- Difficulty now starts at 0.35 instead of 0.15, so the cheap streets still cost something. It rises 0.045 for each price band and 0.07 for each upgrade (`MG_DIFFICULTY` in `js/data.js`).
- Dodge lasts 10 seconds instead of 7. 60% of the junk is aimed at you instead of 35%, and you move at 340 instead of 460.
- Mash counts only Space. Enter and mouse clicks no longer count. The target is lower (18 + 22 × difficulty in 4 seconds) so one finger can still win a cheap street.
- The reaction limit runs from about 267 ms down to 225 ms instead of dropping to 180 ms, so it stays humanly possible.
- Everyone starts with 10 000 kr instead of 15 000.
- The rent games run at full speed again. Release 42 slowed them by 1.5× along with the decision windows. That made reaction allow up to 450 ms and slowed the hazards and needle, which undid this tuning. Roll, buy, build, debt, trade and auction windows keep the longer 1.5× time, and so does the 67.5-second challenge deadline.
- A win now has to carry a score report (reaction time, press times, hit times or survival time). The host checks it against the rules and how long the attempt could have taken. A bare "I won" counts as a fail. A fully forged report can still get through.
- `tests/minigames.cjs` checks the rent games at full speed, including Space-only mash. `tests/rent-checks.cjs` covers difficulty and the host's report check. Tests built on a 15 000 kr bankroll either pin it as a fixture or use `BALANCE.startMoney`. `readability` already failed on main before this change, with "wrong balance for Ada", and still fails at the same step.

## Desktop release 45

- Due-Dag has one English voice. I rendered 160 short clips in Kokoro's George voice, levelled them and wired them to the host's event cues. Clients fetch individual recordings as needed. The former robot and computer speech engines are outside the playback path.
- I wrote a first visit, a return and a purchase line for each street. Anonymous Tip advances a story across four cards. The host remembers sales, rent in both directions, repeat escapes, visits to the tank and changes in the lead. Saved matches keep the story and seat history.
- I kept the three voice previews and per-player commentary controls. Say player names is optional. It loads a local model and gives a personalised delivery up to 1.8 seconds to start. A slow or unavailable model uses the corresponding recorded line. Neither the board nor the other seats wait for speech.
- I tested playback and cancellation with simulated Web Audio and worker messages, played samples from the rendered MP3s, and checked the actual host and listener against the street and rent stories. The game tests covered 250 matches and 34,802 rolls. The optional in-browser speech model needs a compatible browser and a successful model download.

## Desktop release 44

- Due-Dag speaks English throughout. The three local samples in Sound use his actual lines and portraits. He shares the bathroom in Brugata, gets his own at Majorstuen and checks his gold watch at Barcode. Room saves remember which of those lines have played.
- Most arrivals speak just the street. Prices and rent stay in the caption. Ordinary purchases, small rent payments, individual bids and your own properties get no spoken receipt. He still calls the auction winner, notices who passed and then overpaid, and reacts to big losses, completed sets, streaks and bankruptcy.
- Each listener can choose My turns + highlights, My turns only or Every turn. Previous explicit choices carry over. Muted players can test a voice privately without changing saved volume or mute. The English desktop and bundled voices use a lower, calmer delivery. The exact sound depends on the computer.
- New tests cover the three story moments, four-bid auctions, personal listening preferences, local samples, prompt privacy, cancellations and quiet turns. The bundled voice measured 2.62 seconds for the first Barcode purchase sequence, down from 10.11 seconds. Tested 250 simulated matches and 34,802 rolls. The installed desktop voices were tested with mocks.

## Desktop release 43

- The two adult swimmers at the central pier now wear a red polka-dot halter bikini and a turquoise bikini with gold rings. Both have side ties and knotted backs. Small details drop away at map scale, and the fabric follows each dive and clips at the waterline.
- Checked the swim loop from eight directions at three camera distances over 14,568 rendered frames, including reduced motion. Reviewed the cutouts in a local drawing harness. Turn timing and multiplayer rules are unchanged.

## Desktop release 42

- Zoomed-out unsold lots show only the quoted asking price, such as "4000", in white with a dark outline on a white ticket. After purchase, the ticket takes the owner's colour and shows current rent. A larger solid colour marker replaces the portrait up close. The district bands stay fixed.
- Players get 50% more response time. Rolls allow 37.5 seconds, purchases 30, upgrades 22.5, debts 60 and trade offers 90. Auctions open for 18 seconds with 4.5-second extensions up to 54. The four rent games and their spectator clocks follow the longer input windows. Match length, movement and automatic handoffs keep their original pace. Older saves convert the remaining response time once.
- All four Anonymous Tip spaces use a single amber surface with a question-mark card. A patrol car and beacon animate at the arrest corner, and the tank gate closes on arrival and opens on release. Two swimmers dive from a new wooden pier on the central island, swim and climb back up.
- Verified 640 map tickets across five desktop sizes, four rotations and two ownership layouts, plus each owner's colour, bids, rent and mortgages. Ran timing, minigame, five-seat auction, deed, cash, independent turn, purchase and commentary tests and simulated 250 games with 34,802 rolls. The local rendering check used a canvas test harness. A live browser multiplayer check was unavailable.

## Desktop release 41

- Enlarged each pavement sign and the prices, bids and rent figures printed on it by 35%. The compact map tickets and their numbers use the same scale. Adjusted the stands to keep the figures clear of the active pawn and the feet on their own paving.
- Checked all 16 streets with one and eight pawns, including sale, bid, rent and mortgage states. The projection checks passed for close, purchase and normal framing. No map tickets overlapped in the four board orientations at five desktop sizes.

## Desktop release 40

- A shared auction opens automatically on each active player's screen after the pawn arrives. It works for passes, timeouts, players short on cash and players who reconnect during bidding. Esc minimizes it and A reopens it. Bids and time extensions leave a minimized auction alone. Your camera stays put and a trade draft survives the interruption. Room invites include the new version.
- Each of the 16 streets has a physical price sign. A sale gets a SOLGT stamp and an owner flag. Rent updates with development, district events, group ownership and mortgages. At map scale the signs become compact price tags. The street colour still shows its price group.
- Buying shows how much cash you will keep, rent and the number of full payments it would take to recover the price at that rate. Bid buttons preview the same cash consequence. Below 1,500 kr the wallet warns you and the pawn starts sweating.
- Animated Oslo banknotes and sounds follow actual payments. A rent receipt lands on the owner's private deed. The card turns gold when rent covers what the owner paid, including winning bids. Trades reset the ledger. Mixed trades and old saves without a known price show earnings only. Due-Dag reacts to the host's actual settlement and remaining balance.
- Five simulated seats tested bidding on someone else's turn, a rejoin and trade recovery. Checked 192 purchase scenarios, 30,001 cash amounts, 250 simulated matches, camera independence, saved ownership, card receipts and narration. Reviewed close and distant board views with a canvas preview. The local browser runners returned no output, so live browser and audio checks remain unverified.

## Desktop release 39

- Each player starts with a private camera on their own pawn. W or Watch follows the moving player. W again returns to your own position with your framing intact. C resets your view. Camera changes never go into a room packet.
- Another player's turn appears in a bottom strip with their portrait, name, roll and destination. Their pawn still walks through the city. Dice and card reveals use the same clock across screens. Only the roller and people who opt in see the full effects. A short chime and a highlighted control bar signal your turn. Sound settings can silence off-turn commentary while keeping captions.
- H opens your deed hand during someone else's turn. Build and manage property before anyone rolls. Once a throw starts, rent and ownership are locked for that landing. You can inspect streets, draft trades and send offers during the walk. The host checks the property level and roll number before applying an off-turn upgrade. An unrelated action never restarts the turn clock.
- A joins a live auction. Remote rent games have a collapsible video panel. Other players can keep their bank and trade windows open when someone owes money or goes bankrupt.
- Tested independent cameras under automatic and manually adjusted framing, rolls, redirects, handoffs and mid-roll switches. The independent-action, deed, narration and economy checks passed with 160 simulated matches and 22,063 rolls. Added a three-tab browser regression in `tests/viewports.cjs`. The local Edge runner exited without producing browser output.

## Desktop release 38

### Live review and 38.1

- I checked the published build in a solo match and a two-tab multiplayer room. Majorstuen came with a blue deed and a 650 kr rent quote. A rival drew “For groceries” and collected 1,000 kr. When the host bought Thorvald Meyers gate, both screens showed ownership. Only the host received the card.
- I used the space beside a single deed to show its matching street, the owner or asking price and the combined rent if you complete the pair. Select the suggestion to inspect that street. The projection applies active city events and indicates when a mortgage needs redemption.
- The extended run covered 160 simulated matches and 22,307 rolls. The city renderer completed 84 checks across all squares and three zoom levels. The browser test used two tabs on one machine. A cross-network match remains unverified.

### Street ownership and city cards

- I separated ownership from street value. Each street keeps its colour when bought, upgraded, mortgaged, traded or sold. The owner portrait sits at the curb. Your own streets have a crown. Select a square to see its owner.
- Press **H** or open **My deeds** to see your own hand. Buy a street, win an auction or trade to receive an illustrated deed. The card tracks rent actually received during your ownership. A sale or trade clears that counter. Cop Cousin passes appear beside your deeds.
- I paired Majorstuen with Karl Johan, Aker Brygge with Tjuvholmen, and Frogner with Barcode. Frogner moved from 2,800 to 3,800 kr. Barcode stays at 4,000 kr. Everyone should open the same build and start a fresh room to use these new pairs.
- The host now shuffles 21 Anonymous Tips and 8 Liquor Store cards separately. Each draw pauses the pawn for 4.2 seconds before the next move or decision. All players can read the same result. Five cards change rents for four subsequent rolls. The affected streets fly flags until the event runs out or another event replaces it.
- I ran the card, economy and commentary checks. The economy simulation covered 100 matches and 13,983 rolls. The card checks cover all draws, two simulated seats, saving, expiry, mortgages, payment and ownership transfers. I rendered the city at street and map zoom with the canvas renderer. The local Edge runner exited before launch, so I could not run its browser suite.

## Desktop release 37

Player review began at 02:30 Oslo time on 15 December 2026. The release uses original designs for this game, including its cartoon cutouts, 3D streets and dice.

| What changed | What to try |
| --- | --- |
| One camera through the full zoom range | Rotate on Frogner, zoom out with the wheel, then scroll back to street level. M fits the board. Hover over a distant tile to check rent without moving the lens. |
| Dice and suspense | Hover over a total before rolling. The host picks both faces. The dice tumble and hold the result for a combined 3.4 seconds before the walk. Card redirects are revealed on the first landing. |
| The living board | Look for the jukebox on Brugata, a market, trams, the harbour and the cell toilet. Night, precipitation and local street activity change as play goes on. The eight price bands run from brown to purple. Player colours mark ownership separately. |
| Every player and their portfolio | Click a seat for cash, net worth, completed pairs and individual deeds. Press E to react. The other players see the gesture, including while waiting for their turn. |
| Trading and auctions | Press T for an offer or counter. A pass, a missed purchase deadline or a shortage of cash opens a 12-second auction. Late raises add three seconds up to a 36-second cap. |
| Raising money | Press B on your turn. A shortfall gives the debtor 40 seconds to choose buildings, streets, mortgages, a loan or bankruptcy. A timeout can liquidate assets but cannot take a loan for a human. |
| Rent and elimination | Both participants appear with the actual payment, escaped rent or outstanding bill. Elimination goes through the arrest, courtroom and cell sequence. At the end, choose a trophy for Due-Dag’s verdict. |
| Commentary | The host supplies the game facts. The model can add one joke based on anonymized match history and local references. The scripted alternative includes 85 landing jokes and 16 purchase lines. |

### What the review caught

- Moved wide-zoom captions away from the board. Distant tiles now have a hover readout. The same mouse drag rotates the lens at all distances.
- Corrected a close-up jump at handoff, stale auction results, outstanding rent after a failed challenge, post-loan payday previews and an auction cap on resume.
- Kept emote badges clear of balances. The rent result identifies both parties while the board is covered.
- Added synchronization checkpoints for the three-client regression so one guest cannot start the next turn before the other checks the last deadline.

### Release checks

The 200-match host simulation covered 29,012 rolls, 267 auction sales and 131 bankruptcies. Browser checks covered all 36 dice pairs, two through eight seats, portfolio and deed navigation, the live rent challenge, character reuse, trades, late bids, sale selection, emotes, reconnects, three movie endings and nine awards. The clients used the local room transport. External AI responses were simulated. The remote game tree preserves the six original backgrounds and all 32 character PNGs.

[Local references and prompt contract](OSLO-RESEARCH.md) · [Rules, controls and test commands](README.md)

## Earlier desktop work

### Camera and turn clarity

See [Camera notes and the Vaterland comparison](CAMERA-NOTES.md) for the reference observations and two screenshots of the same decision.

- The default shot looks diagonally along the route. It follows a few squares ahead and settles at the destination. The camera eases between players. Scroll to zoom closer or farther, drag to rotate, and press M twice to return to your framing. C resets it.
- Arrows show the current leg. The turn strip shows the origin, destination, total and remaining spaces. The first destination of a card draw stays visible until the player reaches the card.
- The player strip keeps every balance in turn order at every zoom level. Purchases and builds show their financial effects next to the action, and the affected lot briefly lights up. Landing balance changes wait for arrival on clients watching the roll.
- Clicking a lot shows the pair and upgrade rents beside the board. Inspection leaves the timer and action buttons accessible. Press Esc to dismiss.
- The game uses the existing host rules, timers, minigames, narrator, original cutouts and street images.

### Camera test results

Eight local desktop cases covered two through eight seats from 1120 × 680 to 1440 × 900. These exercised changing zoom and returning from the map, delaying the Toll Ring loss, revealing an Anonymous Tip diversion to Barcode in sequence, buying Vaterland after passing Oslo S, building a tent on Brugata, and handing off to the next player. The three-client regression, character tests and commentary checks also passed. These tests used local rooms on one computer. A new internet match across separate computers was not part of this check.

## Work from the playtest

| Task | What to verify |
| --- | --- |
| Make your own character | Create a character by your name, rotate the preview, choose clothes, save and reopen the room. Check that the same look reaches the board, map and rent scene. |
| Keep identity separate from ownership | Two people can wear the same jacket. Their map markers, portraits and property borders keep distinct seat colors. |
| Export a cutout | Download a 1024 × 1536 transparent PNG with the player’s name. |
| Fix Due-Dag | Each arrival announces the destination and relevant price or rent. Switch voice in Sound, mute speech and check that captions stay available. |
| Reduce repeated lines | The host asks the on-device Prompt API for a short reaction using district, money, streak and visits. Verify the local fallback when the model is absent or too slow. |
| Replace the oversized circle | Follow the compact four-sided path, start at Oslo S, check the direction arrows and inspect all 28 squares. |
| Make the city feel lived in | Compare battered storefronts, broken windows and street rubbish near Brugata with the cleaner glass and waterfront at Barcode. Check the center and perimeter streets when zooming out. |
| Fix camera perspective | Scroll through a continuous zoom, drag to turn, and watch the tram follow its rails around corners. Press C to refocus. |
| Keep the map playable | Read the highlighted player, destination, price, current rent and owner directly. Roll, buy and build from the overview. |
| Remove unnecessary turn clicks | Time a 25-second roll, 20-second purchase and 15-second build. Check that an empty decision hands off automatically. |
| Show real improvements | Complete a group, then build the tent, house, apartments and hotel. Check the cost and rent after every level. |
| Show rent escapes live | A third player and the owner should see the challenger’s countdown, inputs and outcome. Bots have simulated outcomes. |
| Keep original assets | Preserve the six original street PNGs, existing NPC art, cards, minigames and archived build. |

## Verification

- Three local desktop clients saw matching landing commentary, watched a real attempt, synchronized charges and restored a guest after a disconnect. All 28 squares had reachable hit targets. Tested the idle roll and tax resolution.
- Checked four levels at Markveien. Rent increased to 1,440, 2,880, 4,800 and 7,200 kr. Extra construction did not extend the build timer.
- The turn engine passed 18 targeted tests and 84 simulated games with 2–8 players and 16,316 rolls. These included inactive humans, bots, jail, doubles, timeout, bankruptcy, resume and stale timers.
- Compared 84 minigame frames across the four game types. Checked malformed updates, the wrong player and outdated attempts.
- Generated audio with the bundled voice engine and tested the host’s prompt with a simulated model. The unconfigured public build uses the desktop browser’s model when supported and a scripted fallback elsewhere.
- Checked that a player can change appearance in the lobby, restore it after disconnect and keep a stable seat color. Old saves without appearance data retain the original avatars.

## Practical limits

The host must keep the tab open. Some networks block WebRTC. The latest match can be resumed in the host’s browser for six hours. The player's browser runs its minigame and reports the outcome, so this remains a game for friends.
