# How a turn should read in Slumlord Oslo

15 December 2026 · Notes taken before the desktop camera and interface pass

## What stood out in New Monopoly

I inspected the [Steam gallery and trailer](https://store.steampowered.com/app/2929170/NEW_MONOPOLY/) for [Ubisoft's 2024 release](https://www.ubisoft.com/en-gb/games/new-monopoly). These observations come from the published footage and screenshots. They do not establish exact camera timings or how the controls feel in a match.

| Moment | What is visible | What that buys the player |
| --- | --- | --- |
| Throw | Two large dice share the shot with a diagonal row of readable properties and a small set of relevant controls. | You can anticipate where a roll might take you. |
| Payment | A wide view keeps the city and board visible. The outgoing amount sits with the payer in the foreground. | You know whose money it is and which way it moves. |
| Overview | A high view leaves the board clear. Player names, balances and assets sit outside its edges. | You can compare holdings without losing your place. |
| Ownership | A colored edge and a recognizable piece mark the owner's lots beside the buildings. | You can connect an owner to multiple spaces before reading a price. |
| City | The dense miniature city sits behind a relatively quiet, high-contrast playing surface. | The scenery gives the board depth while the playable route stays legible. |

## What got in our way

In the previous Oslo build a tax payment could show up during the dice toss. The turn line named the final destination while the street sign flashed each passing square. A card sending you elsewhere could give away the ending before the draw. The camera swept across the walker while the road itself was turning. The map replaced balances with a separate list of lot counts.

## Priorities for the first pass

1. Give the route room. Follow from a steady raised angle, show the next few spaces and ease into the landing. Preserve manual framing through the map toggle.
2. Give the dice, each leg and the outcome their own moment. Indicate the route on the board. Delay financial feedback until the event that earned or cost the money.
3. Keep all players in stable positions at the edge, with matching seat colors, an active marker and readable balances. Make the current action the strongest control at any zoom.
4. Put the economics next to the decision. With Brugata owned, buying Vaterland for 700 kr completes the pair. Show the change from 180 to 360 kr rent and the cash left after buying.
5. Check an opponent's turn with sound muted. Can a spectator tell who is moving, where they are headed, what just changed and who acts next?

Keep the cutout characters, Due-Dag, the difference between Brugata and Barcode, and the existing rules. Use original art and interface elements throughout.

## The same purchase in both builds

Both images show a staged four-player turn in Slumlord Oslo at 1280 × 720. Liv owns Brugata and has 15,000 kr. The offer is Vaterland.

### Previous camera

The avatar fills the shot. Two of the four seats are visible and the price, street and decision sit in separate places. The two rent amounts need an explanation.

![Earlier street view with only Liv and Ole shown and the purchase details split across the screen](docs/Vaterland-before.png)

### New camera

A raised angle puts the toll ring and Grønland in view. The player strip includes Pia and Bo. The bottom bar shows the partner, current and future rent, cash left and the time until an automatic pass.

![The same turn with four balances, a wider view of the block and rent changing from 180 to 360 kr beside Buy](docs/Vaterland-after.png)

To compare the views yourself, scroll in toward street level, press **M** for the map and **M** again to return. Press **C** to resume the automatic camera.
