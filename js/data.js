// ============================================================================
// BOARD, CARDS, SCENES — all game content lives here so it is easy to tweak.
// Money is in kroner. Everything balance-related is in BALANCE.
// ============================================================================
'use strict';

// Shared by the host timeline and every client's physical throw, including the hold.
const ROLL_MS = 3400;
const BALANCE = {
  startMoney: 15000,
  passStart: 2000,
  jailFine: 1000,
  maxLevel: 4,                       // upgrades per street
  rentMult: [1, 3, 6, 10, 15],      // rent = baseRent * rentMult[level] (x2 for full set at level 0)
  upgradeCostFactor: 0.6,            // upgrade cost = price * factor
  sellBackFactor: 0.5,               // construction refund and mortgage advance
  streetSaleFactor: 0.65,            // street resale, before settling any mortgage
  challengeTimeoutMs: 45000,         // minigame result must arrive within this
};

// Street groups, from the gutter to the glass towers.
const GROUPS = [
  { id: 1, name: 'The Gutter',      color: '#97664a' },
  { id: 2, name: 'Kebab Belt',      color: '#cf7950' },
  { id: 3, name: 'Night Shift',     color: '#e5ae37' },
  { id: 4, name: 'Hipster Swamp',   color: '#8dac40' },
  { id: 5, name: 'Wannabe Posh',    color: '#218a74' },
  { id: 6, name: 'Old Money',       color: '#2287ae' },
  { id: 7, name: 'Tourist Trap',    color: '#5051b6' },
  { id: 8, name: 'Glass Towers',    color: '#8d3ca7' },
];

// slug is used for asset filenames: assets/backgrounds/<slug>.png, assets/characters/<character>.png
// game: dodge | timing | mash | reaction
const SQUARES = [
  { type: 'start',  name: 'Oslo S', sub: 'Collect 2000 kr' },
  { type: 'street', name: 'Brugata', slug: 'brugata', group: 1, price: 600 },
  { type: 'tip',    name: 'Anonymous Tip' },
  { type: 'street', name: 'Vaterland', slug: 'vaterland', group: 1, price: 700 },
  { type: 'tax',    name: 'Toll Ring', amount: 1000, sub: 'Pay 1000 kr' },
  { type: 'street', name: 'Grønland', slug: 'gronland', group: 2, price: 1000 },
  { type: 'street', name: 'Tøyen', slug: 'toyen', group: 2, price: 1100 },
  { type: 'jail',   name: 'Drunk Tank', sub: 'Just visiting' },
  { type: 'street', name: 'Storgata', slug: 'storgata', group: 3, price: 1400 },
  { type: 'street', name: 'Torggata', slug: 'torggata', group: 3, price: 1500 },
  { type: 'tip',    name: 'Anonymous Tip' },
  { type: 'street', name: 'Thorvald Meyers gate', slug: 'thorvald-meyers', group: 4, price: 1800 },
  { type: 'tax',    name: 'Ticket Inspector', amount: 1150, sub: 'Fine 1150 kr' },
  { type: 'street', name: 'Markveien', slug: 'markveien', group: 4, price: 1900 },
  { type: 'park',   name: 'Sofienberg Park', sub: 'Smells like piss. Nothing happens.' },
  { type: 'street', name: 'St. Hanshaugen', slug: 'st-hanshaugen', group: 5, price: 2200 },
  { type: 'street', name: 'Bislett', slug: 'bislett', group: 5, price: 2300 },
  { type: 'tip',    name: 'Anonymous Tip' },
  { type: 'street', name: 'Majorstuen', slug: 'majorstuen', group: 6, price: 2600 },
  { type: 'booze',  name: 'Liquor Store', sub: 'Closes at 18. Good luck.' },
  { type: 'street', name: 'Frogner', slug: 'frogner', group: 6, price: 2800 },
  { type: 'gotojail', name: 'Arrested', sub: 'Straight to the drunk tank' },
  { type: 'street', name: 'Karl Johan', slug: 'karl-johan', group: 7, price: 3000 },
  { type: 'street', name: 'Aker Brygge', slug: 'aker-brygge', group: 7, price: 3200 },
  { type: 'tax',    name: 'Tax Office', amount: 2000, sub: 'Pay 2000 kr' },
  { type: 'street', name: 'Tjuvholmen', slug: 'tjuvholmen', group: 8, price: 3500 },
  { type: 'tip',    name: 'Anonymous Tip' },
  { type: 'street', name: 'Barcode', slug: 'barcode', group: 8, price: 4000 },
];
SQUARES.forEach((s, i) => { s.idx = i; if (s.type === 'street') { s.baseRent = Math.round(s.price * 0.25 / 10) * 10; s.tier = s.group; } });
const JAIL_IDX = SQUARES.findIndex(s => s.type === 'jail');

// Per-street cutscene + minigame skin.
// character: assets/characters/<character>_normal.png and _angry.png. emoji: fallback if the PNG is missing.
// bg: fallback gradient until assets/backgrounds/<slug>.png exists.
// lines: what is said in the cutscene (narrator reads the first one).
const SCENES = {
  brugata: {
    character: 'shady_guy', emoji: '🧟', bg: ['#3b3326', '#1c1812'],
    lines: ['A man with nine teeth slides up to you.', '"Psst. You want a really good deal? It\'s mostly baking soda."'],
    game: 'dodge', title: 'Dodge the used needles', hint: 'Move with mouse or arrow keys. Survive.', sprite: '💉',
  },
  vaterland: {
    character: 'taxi_driver', emoji: '🥴', bg: ['#2d3a3a', '#101818'],
    lines: ['Outside the bus terminal, a taxi driver offers you a "fixed price" of 900 kroner.', 'For a 400 meter ride. The doors are about to lock. Jump out the moment they open.'],
    game: 'reaction', title: 'Bail out of the taxi', hint: 'Click the moment it says NOW. Too early and the meter keeps running.', sprite: '🚕',
  },
  gronland: {
    character: 'kebab_boss', emoji: '🧔', bg: ['#5a3a22', '#2a1a10'],
    lines: ['The kebab boss of Grønland wants 400 kroner for a "large" kebab the size of a thumb.', 'Haggle, you cheap bastard. Haggle like your rent depends on it. Because it does.'],
    game: 'mash', title: 'Haggle the kebab price down', hint: 'Mash SPACE (or click) as fast as humanly possible.', sprite: '🥙',
  },
  toyen: {
    character: 'road_worker', emoji: '🍺', bg: ['#3d4a2a', '#1a2010'],
    lines: ['Tøyen has been a construction site since 2009. This guy has been on break since 2011.', 'Time your sprint through the roadworks before he drops the jackhammer on your foot.'],
    game: 'timing', title: 'Sprint through the roadworks', hint: 'Click / SPACE when the needle is in the green zone. Twice.', sprite: '🏃',
  },
  storgata: {
    character: 'football_fan', emoji: '🤮', bg: ['#3a2440', '#170e1a'],
    lines: ['Storgata, 2 AM. The football fans lost again and drank twelve beers each about it.', 'They are projectile vomiting. In every direction. At once.'],
    game: 'dodge', title: 'Dodge the football puke', hint: 'Move with mouse or arrow keys. Do not get splashed.', sprite: '🤮',
  },
  torggata: {
    character: 'barista', emoji: '🧑‍🎤', bg: ['#4a3020', '#20140c'],
    lines: ['The barista has a moustache you could hang laundry on and an opinion about your shoes.', '"Oat flat white, 89 kroner. Pour it yourself. Exactly to the line or I post you on Instagram."'],
    game: 'timing', title: 'Pour the oat flat white to the line', hint: 'Click / SPACE when the needle is in the green zone. Twice.', sprite: '🍺',
  },
  'thorvald-meyers': {
    character: 'scooter_rider', emoji: '🛴', bg: ['#4a3a1a', '#201808'],
    lines: ['Thorvald Meyers gate. Electric scooters everywhere.', 'Every single one is driven by a drunk guy in a fisherman hat who does not brake.'],
    game: 'dodge', title: 'Dodge the scooter bros', hint: 'Move with mouse or arrow keys. They will not stop.', sprite: '🛴',
  },
  markveien: {
    character: 'vintage_hipster', emoji: '🧔‍♂️', bg: ['#4a2a3a', '#200e18'],
    lines: ['A hipster corners you outside a vintage store.', '"Have you heard of this band? They are SO underground." Say no before he says the name.'],
    game: 'reaction', title: 'Shut down the hipster', hint: 'Click the moment it says NOW. Early clicks count as listening to his playlist.', sprite: '🎧',
  },
  'st-hanshaugen': {
    character: 'stroller_mum', emoji: '👩‍🍼', bg: ['#2a4a3a', '#0e2018'],
    lines: ['A pack of yummy mummies with three-wheeled strollers block the hill.', 'Pedal up the hill past them. Your thighs will hate you.'],
    game: 'mash', title: 'Pedal up St. Hanshaugen', hint: 'Mash SPACE (or click) until your fingers bleed.', sprite: '🚲',
  },
  bislett: {
    character: 'ski_fanatic', emoji: '🏃‍♂️', bg: ['#2a3a5a', '#0e1428'],
    lines: ['A ski fanatic in a full flag suit corners you at Bislett. He has not missed a cross-country race since 1994.', '"Real Norwegians are born with skis on. Time your jump or admit you are Swedish."'],
    game: 'timing', title: 'Nail the ski jump takeoff', hint: 'Click / SPACE when the needle is in the green zone. Twice.', sprite: '🎯',
  },
  majorstuen: {
    character: 'ticket_inspector', emoji: '🚇', bg: ['#3a3a3a', '#141414'],
    lines: ['Majorstuen. Ticket inspectors just boarded the metro. You did not tap your card. Obviously.', 'Bolt out the door the second it opens, or it is a 1150 kroner fine and a lecture.'],
    game: 'reaction', title: 'Escape the ticket inspector', hint: 'Click the moment it says NOW. Too early and you face-plant the door.', sprite: '🚪',
  },
  frogner: {
    character: 'frogner_lady', emoji: '👵', bg: ['#2a4a2a', '#0e180e'],
    lines: ['A Frogner lady in a fur coat and a 30 000 kroner dog is watching you park.', '"Stop the meter at exactly the line, peasant, or I am calling my lawyer. He is also my son."'],
    game: 'timing', title: 'Stop the parking meter', hint: 'Click / SPACE when the needle is in the green zone. Twice.', sprite: '🅿️',
  },
  'karl-johan': {
    character: 'tourist', emoji: '📋', bg: ['#2a3a5a', '#0e1424'],
    lines: ['Karl Johan. A cruise ship just dumped four thousand tourists who all stop walking at the same time.', 'They are waving selfie sticks and maps. Make eye contact and you are giving directions for an hour.'],
    game: 'dodge', title: 'Dodge the cruise ship tourists', hint: 'Move with mouse or arrow keys. Eye contact is death.', sprite: '🤳',
  },
  'aker-brygge': {
    character: 'yacht_owner', emoji: '🤵', bg: ['#1a3a5a', '#081422'],
    lines: ['Aker Brygge. A yacht owner invites you aboard and pours you champagne. 1900 kroner a glass. He bills you.', 'Chug it and jump off the boat before he finds the card machine.'],
    game: 'mash', title: 'Chug the yacht champagne', hint: 'Mash SPACE (or click). Do not breathe.', sprite: '🍾',
  },
  tjuvholmen: {
    character: 'finance_bro', emoji: '🖼️', bg: ['#2a2a4a', '#0e0e20'],
    lines: ['Tjuvholmen. A rich kid is selling you an NFT of his own fart.', 'The price is pumping. Dump it at the exact peak.'],
    game: 'timing', title: 'Dump the fart NFT at the peak', hint: 'Click / SPACE when the needle is in the green zone. Twice.', sprite: '📈',
  },
  barcode: {
    character: 'consultant', emoji: '🦺', bg: ['#1a1f4a', '#080a1e'],
    lines: ['Barcode. A consultant in a fleece vest blocks the elevator.', '"Let\'s circle back and leverage some synergies." The slides are coming at you.'],
    game: 'dodge', title: 'Dodge the synergy slides', hint: 'Move with mouse or arrow keys. Do not get leveraged.', sprite: '📊',
  },
};

// Anonymous Tip cards. kind drives the effect in engine.js.
const TIPS = [
  { text: 'You found a 500 kr note in a puddle of piss on Brugata. You keep it. Obviously.', kind: 'gain', amount: 500 },
  { text: 'Your Finn ad for a "lightly used" mattress actually sold. Do not ask what the stains are. Collect 800.', kind: 'gain', amount: 800 },
  { text: 'Your mom Vipps\'d you "for food". You spent it on snus. Collect 1000.', kind: 'gain', amount: 1000 },
  { text: 'Your crypto portfolio got rugpulled by a 14 year old in Bærum. Pay 1200.', kind: 'pay', amount: 1200 },
  { text: 'Parking ticket on Frogner. You were gone for 40 seconds. Pay 900.', kind: 'pay', amount: 900 },
  { text: 'You drunkenly bought a round of shots for the whole bar. Pay 200 to every player.', kind: 'payEach', amount: 200 },
  { text: 'Everyone Vipps\'d you for the cabin trip you never booked. Collect 300 from every player.', kind: 'collectEach', amount: 300 },
  { text: 'The tax office found your Vinted side hustle. Pay 10% of your cash.', kind: 'payPct', pct: 10 },
  { text: 'You wake up at Oslo S with no memory and one shoe. Go to Oslo S and collect your 2000.', kind: 'moveTo', to: 0 },
  { text: 'You took the wrong night bus and ended up at Barcode. Go there.', kind: 'moveTo', to: 27 },
  { text: 'You pissed on a police car. Go directly to the drunk tank.', kind: 'jail' },
  { text: 'Your cousin is a cop. Get out of the drunk tank free, once.', kind: 'jailCard' },
  { text: 'You dropped your kebab and walked back to cry over it. Move back 3 squares.', kind: 'back', steps: 3 },
  { text: 'Your tenants complained about the rats. Pay 300 per upgrade you own.', kind: 'perLevel', amount: 300 },
  { text: 'You sold a kidney on the dark web. Turns out you needed it. Net result: collect 1500.', kind: 'gain', amount: 1500 },
];

const BOOZE = [
  { text: 'The liquor store closed at 18:00 and you arrived at 18:01. You buy kiosk beer for 400 kr and weep.', kind: 'pay', amount: 400 },
  { text: 'You got the last box of cheap red wine. Pre-party at yours. Collect 150 from every player.', kind: 'collectEach', amount: 150 },
  { text: 'You bought aquavit "for grandma". Grandma is you. Pay 600.', kind: 'pay', amount: 600 },
  { text: 'Somebody dropped a full bag of booze outside. Finders keepers. Collect 700.', kind: 'gain', amount: 700 },
];

const PLAYER_COLORS = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6'];
const PLAYER_TOKENS = ['💩', '🐀', '🍆', '🥴', '🐷', '🦝', '🤡', '🐸'];
