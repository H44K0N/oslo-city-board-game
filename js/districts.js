'use strict';
// Local observations from OSLO-RESEARCH.md are separate from the fictional
// property adverts and pigeon jokes. Only the observation goes to the model.
const DAG_DISTRICTS = {
  brugata: {
    tag: 'Stable converted into studio',
    local: "Brugata's old trading courtyard had horse stalls. Teddy's Softbar here had a fifties jukebox. Commuters once squeezed onto crowded tram islands.",
    lines: [
      'Former horse stall. Advertised as open plan.',
      'The jukebox takes your deposit.',
      'Those hoofprints count as period features.',
      'You get half the courtyard toilet.',
      'Nice stable. Shame about the finances.',
      'That tram queue needed planning permission.'
    ],
    bought: 'The horse wants its room back.'
  },
  vaterland: {
    tag: 'Plaza views from bus platform',
    local: 'The Akerselva bridge, the coach terminal, Oslo Spektrum arena and the towering Plaza hotel share a tiny patch of Oslo.',
    lines: [
      'Panoramic views of a reversing coach.',
      'Even the bus has a better seat.',
      'Riverfront living. Under the bridge.',
      'The Plaza casts a very expensive shadow.',
      'Concert downstairs. Last bus gone.'
    ],
    bought: 'That coach bay is a penthouse now.'
  },
  gronland: {
    tag: 'Market stall with cucumber futures',
    local: 'Bargain hunters compare produce prices at Grønlands Torg. The cucumber stood out in a local basket test.',
    lines: [
      'Finally, a cucumber within budget.',
      'Lovely flat. Formerly a fruit crate.',
      'Cheap greens. Brutal square metres.',
      'The cucumbers have better margins.',
      'My broker trades in onions.'
    ],
    bought: 'Congratulations on your vegetable empire.'
  },
  toyen: {
    tag: 'Festival bass through every wall',
    local: 'Øya festival takes over Tøyenparken. Nearby, the Botanical Garden has a palm house.',
    lines: [
      'The palm trees got central heating.',
      'Free festival bass through your toilet.',
      'That wristband doubles as a lease.',
      'Even the greenhouse has better insulation.',
      'Front row seats from the bathroom.'
    ],
    bought: 'Your festival wristband is legally binding.'
  },
  storgata: {
    tag: 'Wake up with the tram',
    local: 'Trams and buses stop right outside the Gunerius shopping centre on Storgata.',
    lines: [
      'Tram bell included. Snooze button extra.',
      'Gunerius downstairs. Tram upstairs, somehow.',
      'Every window seat is public transport.',
      'The tram does the morning alarm.',
      'Shopping bags get their own platform.'
    ],
    bought: 'Your front door goes ding ding.'
  },
  torggata: {
    tag: 'Poolside dining, water removed',
    local: 'The old Torggata Bad swimming hall now hosts street food stalls and nightlife.',
    lines: [
      'They drained the pool for tacos.',
      'Deep end. Shallow pockets.',
      'I wore goggles to dinner.',
      'Swimming lessons replaced by bar tabs.',
      'Even the chips know the backstroke.'
    ],
    bought: 'You own the deep end now.'
  },
  'thorvald-meyers': {
    tag: 'Terrace with tram service',
    local: 'On Grünerløkka, café tables sit so near the tram line that chains and granite bollards separate them in places.',
    lines: [
      'The tram stirs your coffee.',
      'Espresso with a side of tram.',
      'Window table. Mind the overhead wires.',
      'Your latte just left the stop.',
      'The rails come with outdoor seating.'
    ],
    bought: 'First round goes to the tram driver.'
  },
  markveien: {
    tag: 'Tastefully distressed, mostly by damp',
    local: 'Markveien is a Grünerløkka vintage shopping street. Shops curate second-hand clothes.',
    lines: [
      "That's the jacket I donated.",
      'Secondhand trousers. First class overdraft.',
      'The stain has a backstory.',
      'Grandad wants his coat back.',
      'Curated rubbish. My favourite kind.'
    ],
    bought: 'Those holes are designer ventilation.'
  },
  'st-hanshaugen': {
    tag: 'Unobstructed views, regrettable climb',
    local: 'The hilltop park has a panoramic lookout. The hill used to be a horse burial ground.',
    lines: [
      'Great view. Lungs sold separately.',
      'The horses are still downstairs.',
      'Even the rent goes uphill.',
      'I flew. How was the climb?',
      'Nice view of your last mistake.'
    ],
    bought: 'The uphill commute builds character.'
  },
  bislett: {
    tag: 'Trackside studio, personal worst',
    local: 'Bislett stadium hosts the Dream Mile. People train on the track and run up the stands.',
    lines: [
      'Dream mile. Nightmare mortgage.',
      'Your overdraft just lapped you.',
      'Personal best for running out of cash.',
      'Stadium stairs. Free leg day.',
      'Even the pacemaker wants a deposit.'
    ],
    bought: 'You bought the entire bloody treadmill.'
  },
  majorstuen: {
    tag: 'Metro access, shopping damage',
    local: 'The major metro interchange meets Bogstadveien, a shopping street full of shoes and clothes on the west side. People say both Majorstuen and Majorstua.',
    lines: [
      'Change here for expensive shoes.',
      'The metro goes straight through your wallet.',
      'Next stop, another bloody shoe shop.',
      'Your shopping bags need separate tickets.',
      'Even the escalator wears loafers.',
      'Majorstua sounds cheaper. It isn’t.'
    ],
    bought: 'Your shoe cupboard has a station.'
  },
  frogner: {
    tag: 'Embassy row, diplomatic parking',
    local: 'Grand villas on Oscars gate house embassies. The famous angry bronze boy stamps his foot on the park bridge. Frognerparken has a dedicated dog area.',
    lines: [
      'Even the bronze kid hates rent.',
      'My pigeon shit has diplomatic immunity.',
      'Lovely villa. Which country are you?',
      'The guest bathroom needs a visa.',
      'That tantrum belongs in a museum.',
      'The poodle has diplomatic plates.'
    ],
    bought: 'Your doormat just declared independence.'
  },
  'karl-johan': {
    tag: 'Parade views, royal overheads',
    local: 'The main parade street leads from the station square towards the Royal Palace past shops and parliament.',
    lines: [
      'Palace view behind somebody’s selfie stick.',
      'Royal neighbours. Common plumbing.',
      'Every suitcase here has right of way.',
      'Excellent exposure to marching bands.',
      'The king gets the quiet end.'
    ],
    bought: 'The palace was sold separately.'
  },
  'aker-brygge': {
    tag: 'Shipyard loft, yacht sold separately',
    local: 'The former shipyard is now a restaurant promenade and marina where gulls feast on stolen buns. Wine collectors have even camped for a Burgundy release here.',
    lines: [
      'Used to build ships. Now bar tabs.',
      'That yacht has a better kitchen.',
      'The gulls make dinner reservations.',
      'Even the chips come with mooring fees.',
      'Camp for wine. Sleep on deck.',
      'The gull just repossessed your bun.'
    ],
    bought: 'The waiter just offered you financing.'
  },
  tjuvholmen: {
    tag: 'Waterfront sculpture with plumbing',
    local: 'Contemporary sculptures sit outdoors between the Astrup Fearnley museum, the quayside and a city beach.',
    lines: [
      'That bench might be contemporary art.',
      'My droppings got a solo exhibition.',
      'The towel is a limited edition.',
      'I landed on a masterpiece. Allegedly.',
      'The seagulls are doing performance art.'
    ],
    bought: 'Your receipt belongs in a gallery.'
  },
  barcode: {
    tag: 'Corner office, permanent meeting',
    local: 'Narrow towers with gaps between them form stripes in Bjørvika. The offices house a huge workforce. A familiar Norwegian finance cliché is the fleece vest.',
    lines: [
      'I flew into a quarterly report.',
      'Scan the skyline for your receipt.',
      'Another meeting about fewer meetings.',
      'My reflection just got promoted.',
      'Even the windows bill by the hour.',
      'My fleece vest got promoted first.'
    ],
    bought: "That purchase could've been an email."
  },
  'Oslo S': {
    tag: 'Meet by the tiger',
    local: 'A bronze tiger greets commuters in the square outside the central station. Oslo is nicknamed Tiger City.',
    lines: ['The tiger guards my change.', 'Tiger selfie. Then straight to payroll.', 'Even the tiger wants a cut.']
  },
  'Sofienberg Park': {
    tag: 'Ping pong and pigeon lunch',
    local: 'The park has outdoor table tennis, a fountain and a dog area.',
    lines: ['My ping pong serve is lethal.', 'Keep the dog away from my lunch.', 'The fountain is my en suite.']
  },
  'Toll Ring': {
    tag: 'Pay as you go',
    local: 'Oslo has multiple toll rings around the city.',
    lines: ['I fly over the bloody things.', 'Another ring. Still no commitment.', 'They charge for going in circles.']
  },
  'Ticket Inspector': {
    tag: 'Sudden interest in phone battery',
    local: 'Ruter asks riders to buy before boarding. A last second ticket scramble is the joke.',
    lines: ['Suddenly everyone checks their phone.', 'Funny time to lose your signal.', 'Battery dead. Inspector very much alive.']
  },
  'Tax Office': {
    tag: 'An exciting letter from Skatteetaten',
    local: 'The Norwegian tax settlement can bring either a refund or a bill for unpaid tax.',
    lines: ['Big day for the treasury.', 'Some refund that was.', 'Should have declared the crumbs.']
  },
  'Liquor Store': {
    tag: 'Wine queue with camping rights',
    local: 'Collectors have slept outside the Aker Brygge Vinmonopolet ahead of a Burgundy release.',
    lines: ['You brought a corkscrew. They brought tents.', 'Sleeping bags for a bloody Burgundy.', 'Vintage queue. Excellent legs.']
  },
  'Drunk Tank': {
    tag: 'Breakfast and dignity excluded',
    local: 'Fictional holding cell in the game with a toilet and a hangover. Distinguish visiting from being detained.'
  },
  'Anonymous Tip': {
    tag: 'Consider the source',
    local: 'Fictional tip card. The host supplies the financial effect.',
    lines: ['Reliable source. Probably a seagull.', 'My informant works for chips.', 'Never trust a beak in a trenchcoat.']
  },
  Arrested: {
    tag: 'One way transfer',
    local: 'Fictional transfer to the drunk tank.'
  }
};
