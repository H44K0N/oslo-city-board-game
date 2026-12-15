// ============================================================================
// BOARD, CARDS, SCENES — all game content lives here so it is easy to tweak.
// Money is in kroner. Everything balance-related is in BALANCE.
// ============================================================================
'use strict';

// Shared by the host timeline and every client's physical throw, including the hold.
const ROLL_MS = 3400;
const DRAW_MS = 4200;  // Shared reading time before a redirect or a financial decision.
// Only player input windows use this scale. Travel, automatic transitions,
// bot delays and the overall match timer keep their own clocks.
const RESPONSE_SCALE = 1.5;
const responseMs = seconds => Math.round(seconds * 1000 * RESPONSE_SCALE);
const RESPONSE_MS = Object.freeze({
  roll: responseMs(25), buy: responseMs(20), build: responseMs(15),
  auction: responseMs(12), extension: responseMs(3), auctionCap: responseMs(36),
  debt: responseMs(40), trade: responseMs(60), challenge: responseMs(45),
});
const BALANCE = {
  startMoney: 10000,
  passStart: 2000,
  jailFine: 1000,
  maxLevel: 4,                       // upgrades per street
  rentMult: [1, 3, 6, 10, 15],      // rent = baseRent * rentMult[level] (x2 for full set at level 0)
  upgradeCostFactor: 0.6,            // upgrade cost = price * factor
  sellBackFactor: 0.5,               // construction refund and mortgage advance
  streetSaleFactor: 0.65,            // street resale, before settling any mortgage
  challengeTimeoutMs: RESPONSE_MS.challenge,
};

// Rent-escape minigames. d is the challenge difficulty, 0..1 (see MG_DIFFICULTY).
// The clients play with these numbers and the host checks reported wins against them.
const MG_DIFFICULTY = { floor: 0.35, perTier: 0.045, perLevel: 0.07 };
const MG_COUNTDOWN_MS = 2400;
const MG_RULES = {
  timing: d => ({ zoneW: 0.13 - d * 0.06, base: 0.9 + d * 1.2, need: 2, limit: 8 }),
  dodge: d => ({ dur: 10, spawnEvery: 0.26 - d * 0.15, fall: 300 + d * 360, aimed: 0.6, maxV: 340 }),
  mash: d => ({ dur: 4, need: Math.round(18 + d * 22), minGapMs: 45 }), // Space only
  reaction: d => ({ limit: Math.round(290 - d * 65), minMs: 100 }),
};

// A win must come with a report that fits the rules, and the host must have
// waited at least as long as that attempt could take. A failure needs no proof.
// This stops a bare "I won" message. It cannot stop a fully forged report.
function mgWinReport(game, d, r, elapsedMs) {
  const rules = MG_RULES[game]?.(d);
  if (!rules || !r || typeof r !== 'object') return false;
  const nums = (a, max) => Array.isArray(a) && a.length <= max && a.every(Number.isFinite);
  let playMs;
  switch (game) {
    case 'timing':
      if (!nums(r.hits, rules.need) || r.hits.length !== rules.need) return false;
      if (r.hits.some((h, i) => h <= 0 || h > rules.limit || (i && h <= r.hits[i - 1]))) return false;
      playMs = r.hits[rules.need - 1] * 1000; break;
    case 'dodge':
      if (!Number.isFinite(r.survived) || r.survived < rules.dur) return false;
      playMs = rules.dur * 1000; break;
    case 'mash':
      if (!nums(r.presses, 400) || r.presses.length < rules.need) return false;
      if (r.presses.some((ms, i) => ms < 0 || ms > rules.dur * 1000 || (i && ms - r.presses[i - 1] < rules.minGapMs))) return false;
      playMs = r.presses[rules.need - 1]; break;
    case 'reaction':
      if (!Number.isFinite(r.rt) || r.rt < rules.minMs || r.rt > rules.limit) return false;
      playMs = 1200 + r.rt; break;
    default: return false;
  }
  return elapsedMs >= MG_COUNTDOWN_MS + playMs - 500;
}

// Street groups, from the gutter to the glass towers.
const GROUPS = [
  { id: 1, name: 'The Gutter',      color: '#97664a' },
  { id: 2, name: 'Kebab Belt',      color: '#cf7950' },
  { id: 3, name: 'Night Shift',     color: '#e5ae37' },
  { id: 4, name: 'Hipster Swamp',   color: '#8dac40' },
  { id: 5, name: 'Wannabe Posh',    color: '#218a74' },
  { id: 6, name: 'High Street',     color: '#137fb6' },
  { id: 7, name: 'Waterfront',      color: '#3c44a5' },
  { id: 8, name: 'Top Floor',       color: '#972886' },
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
  { type: 'street', name: 'Frogner', slug: 'frogner', group: 8, price: 3800 },
  { type: 'gotojail', name: 'Arrested', sub: 'Straight to the drunk tank' },
  { type: 'street', name: 'Karl Johan', slug: 'karl-johan', group: 6, price: 3000 },
  { type: 'street', name: 'Aker Brygge', slug: 'aker-brygge', group: 7, price: 3200 },
  { type: 'tax',    name: 'Tax Office', amount: 2000, sub: 'Pay 2000 kr' },
  { type: 'street', name: 'Tjuvholmen', slug: 'tjuvholmen', group: 7, price: 3500 },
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
    game: 'mash', title: 'Haggle the kebab price down', hint: 'Mash SPACE as fast as humanly possible. Only Space counts.', sprite: '🥙',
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
    game: 'mash', title: 'Pedal up St. Hanshaugen', hint: 'Mash SPACE until your fingers bleed. Only Space counts.', sprite: '🚲',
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
    game: 'mash', title: 'Chug the yacht champagne', hint: 'Mash SPACE. Only Space counts. Do not breathe.', sprite: '🍾',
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

// Keep existing draw positions stable for saved games. The host shuffles both packs.
// Outcomes are generated from rule data, so cash, debt and loan amounts stay accurate.
const TIPS = [
  { title: 'Liquid assets', art: 'cash', text: 'A banknote floats past your shoe on Brugata. You decide the smell is temporary.', kind: 'gain', amount: 500 },
  { title: 'Barely used', art: 'sofa', text: 'Your stained mattress sells on FINN. The buyer calls it a vintage daybed.', kind: 'gain', amount: 800 },
  { title: 'For groceries', art: 'phone', text: 'Mum sends you money on Vipps. Snus comes from a plant. Close enough.', kind: 'gain', amount: 1000 },
  { title: 'To the moon', art: 'phone', text: 'A kid in Bærum sells you FjordCoin. He now owns a boat. You own a JPEG.', kind: 'pay', amount: 1200 },
  { title: 'Forty seconds', art: 'ticket', text: 'You park on Frogner to buy a bun. The warden gets there before the icing dries.', kind: 'pay', amount: 900 },
  { title: 'Big spender', art: 'bottle', text: 'You yell “this round’s on me” on Torggata. Suddenly everybody knows you.', kind: 'payEach', amount: 200 },
  { title: 'Cabin deposit', art: 'cabin', text: 'Everyone pays for the Easter cabin. You still have the booking tab open.', kind: 'collectEach', amount: 300 },
  { title: 'Just a hobby', art: 'ticket', text: 'Skatteetaten has questions about the 84 identical jackets in your wardrobe.', kind: 'payPct', pct: 10 },
  { title: 'One shoe short', art: 'tram', text: 'You wake up on the last train. Your left shoe has gone on to Lillestrøm.', kind: 'moveTo', to: 0 },
  { title: 'Wrong night bus', art: 'tram', text: 'You asked for a kebab. The driver drops you at Barcode with the consultants.', kind: 'moveTo', to: 27 },
  { title: 'Public fountain', art: 'siren', text: 'You piss on a police car. There are two officers sitting in it.', kind: 'jail' },
  { title: 'Family discount', art: 'siren', text: 'Your cousin joins the police. He owes you one for keeping quiet at Christmas.', kind: 'jailCard' },
  { title: 'Extra sauce', art: 'kebab', text: 'You drop your kebab. Walk back three squares to see if the foil saved it.', kind: 'back', steps: 3 },
  { title: 'Extra tenants', art: 'rat', text: 'The rats have started a tenants’ union. They want the wiring replaced.', kind: 'perLevel', amount: 300 },
  { title: 'Balcony rental', art: 'cabin', text: 'A ski fan needs somewhere to sleep. You list the balcony as a mountain lodge.', kind: 'gain', amount: 1500 },
  { title: 'Cruise invasion', art: 'ship', text: 'Two cruise ships dock at once. Somebody just paid 90 kr to sit on a bollard.', kind: 'city', group: 7, percent: 50 },
  { title: 'Fellesferie', art: 'sun', text: 'The suits are all in Kragerø. A pigeon has been put in charge of payroll.', kind: 'city', group: 8, percent: -50 },
  { title: 'Last tram cancelled', art: 'tram', text: 'Storgata fills up. Torggata takes them in. Every sofa is a hotel tonight.', kind: 'city', group: 3, percent: 50 },
  { title: 'The hype tax', art: 'sofa', text: 'A blogger calls Grünerløkka a hidden gem. Four vintage shops open by lunch.', kind: 'city', group: 4, percent: 50 },
  { title: 'Bus for tram', art: 'tram', text: 'The replacement bus stops at the stop that replaced the replacement stop.', kind: 'moveTo', to: 18 },
  { title: 'The midnight shift', art: 'kebab', text: 'You lend the kebab shop a charger. The owner cuts you in on the midnight rush.', kind: 'gain', amount: 650 },
];

const BOOZE = [
  { title: '18:01', art: 'bottle', text: 'The shutters come down at Vinmonopolet. You buy the saddest six-pack in Oslo.', kind: 'pay', amount: 400 },
  { title: 'Pre-party at yours', art: 'bottle', text: 'The last box of red is yours. Charge your friends a corkage fee. It has a tap.', kind: 'collectEach', amount: 150 },
  { title: 'For grandma', art: 'bottle', text: 'You buy a bottle of aquavit for grandma. You are grandma.', kind: 'pay', amount: 600 },
  { title: 'Return on empties', art: 'cash', text: 'You take the cans from Sofienbergparken to the bottle bank. It runs out of paper.', kind: 'gain', amount: 700 },
  { title: 'Day after', art: 'phone', text: 'Your phone remembers a karaoke tab on Torggata. You remember nothing.', kind: 'pay', amount: 850 },
  { title: 'The wine queue', art: 'cabin', text: 'You rent camping chairs to collectors queueing for Burgundy on Aker Brygge.', kind: 'gain', amount: 950 },
  { title: 'Last call', art: 'tram', text: 'The tram doors shut on your bag. Your bottles get off at Grønland.', kind: 'moveTo', to: 5 },
  { title: 'Afterwork', art: 'sun', text: 'The first sunny Friday in Oslo. The entire waterfront suddenly has a cover charge.', kind: 'city', group: 7, percent: 50 },
];

const PLAYER_COLORS = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6'];
const PLAYER_TOKENS = ['💩', '🐀', '🍆', '🥴', '🐷', '🦝', '🤡', '🐸'];
