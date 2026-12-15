# Slumlord Oslo • Desktop work log

15 December 2026

The root page is the current multiplayer game. The historical standalone build and its own notes remain in `prototypes/budkrig`.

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
