# Slumlord Oslo • Desktop integration

Updated 15 December 2026

## Current game

The entry point is the repository root. The Budkrig prototype remains available as a historical snapshot. Its status file describes the standalone demo.

- Combined the city renderer with the host’s 28-space rules, eight player characters, purchases, upgrades, cards, rent challenges, bots and timed games.
- Routed real rooms through PeerJS and WebRTC. The host computes the dice, movement and money. Each desktop renders the route and controls its own camera. The host must keep the game open. Resume is available for six hours in the same browser, using the latest saved match.
- Connected Due-Dag’s animated portrait, captions and voice to solo and hosted matches. The host selects each line. Each player controls local speech, captions and effects. The built-in voice uses meSpeak in a worker. Browser speech is an alternate voice.
- Kept the six original PNGs for Brugata, Vaterland, Grønland, Tøyen, Storgata and Barcode. Other streets use existing fallback scenery where PNGs are missing.
- Left the separate prototype files and original character images in place. No new background art was generated.

## Checks before publishing

- Tested real local browser messaging between two game clients through movement, purchase, a rent challenge, payment, disconnect and rejoin. Checked simultaneous room creation and retry handling with a simulated PeerJS transport.
- Exercised 2–8 player rule simulations. Verified the bundled speech engine generated audio and checked the opening line, speaking callbacks and muted captions.
- Inspected the desktop lobby, opening shot, sound settings and dice. Desktop mouse and keyboard are the target. Use S for sound, C for cameras, M for map, P for players, F for full screen and Space for rolling or ending a turn.

## Limits

A restrictive network can block WebRTC. The rent challenge runs on the player's own computer and reports the result to the host. This is a friends-only game without a competitive anti-cheat service.
