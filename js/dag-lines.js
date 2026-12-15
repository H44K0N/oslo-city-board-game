'use strict';
// Fixed takes only. The renderer uses the same script and speech-only pronunciation.
// Never look up a player-authored line on a server, even as a hash.
const DAG_SAMPLES = [
  "Congratulations on the studio in Brugata. You'll be sharing the bathroom with me.",
  "Majorstuen. I've got my own bathroom now.",
  "Barcode. Sorry. Have we met?"
];
const DAG_CUTS = {
  start: ["I'm Due-Dag. I'll be taking a small percentage.", "Welcome to Oslo. I’ve just put the rent up.", "Before we start, does anyone here actually read contracts?"],
  tip: ["Anonymous Tip. I recognise that handwriting.", "Anonymous Tip. My wife does the little circles over the i’s.", "Anonymous Tip. Who gave my wife a printer?", "Anonymous Tip. I’m changing the locks when I get home."],
  booze: ["Liquor Store. You hold the door. I’ll get the expensive stuff.", "Liquor Store. I’m only here for the cardboard boxes."],
  paid: ["Funny. I hardly felt a thing.", "I’d count that again. Slowly. I like the sound.", "Do you need the envelope back?", "I’ve put that through as a voluntary contribution.", "I’ll give you two a moment.", "I think you’ve just paid for my watch."],
  heavy: ["For that kind of money I’d have stayed for breakfast.", "Look at that. My watch has a little brother.", "That was the nightly rate.", "Breakfast wasn’t included.", "Lovely. I can afford to be rude again."],
  repeatRent: ["You know the Wi-Fi password by now, surely.", "Did you leave something here? Apart from the money.", "At this point, I’d ask for a drawer.", "Shall I set up a direct debit?", "I’ll get your usual room ready."],
  soldThenHit: ["Paying rent on your old place. How’s that freedom treating you?", "Your name’s still on the bloody buzzer.", "You used to get that money."],
  revenge: ["You two could just share a wallet. I’ll hold it.", "That money’s come straight back. Didn’t even take its coat off."],
  serialEscape: ["Another unpaid invoice. Lovely collection you’ve got there.", "Have you considered getting paid in advance?", "I’ve stopped licking the envelopes."],
  escape: ["Lovely footwork. Shame about the deposit.", "Well, there goes my cut.", "I’ll tell the landlord you died.", "I saw nothing. I’ll need a little something for that."],
  comeback: ["Last place to first. I always believed in you. As of now.", "Top of the table. Forget what I said when you were last."],
  bargain: ["That little cough from the seller was a scream.", "At that price I’d change the locks before they sober up."],
  overbid: ["I’d have taken less. But I respect your decision.", "Give me a moment. I’ve never had to count this high."],
  changedMind: ["You passed, then paid more. Walk me through that."],
  sold: ["Sold. My fee’s on the back.", "It’s yours. I’ll tell the tenants.", "Sold. You can put your hand down now."],
  lowCash: ["I’d offer to lend you some money. I’ve met you, though.", "Shall I save you half this cigarette?", "Do you want the receipt? It’s quite filling.", "Sit down. Standing burns calories."],
  empty: ["There goes the last of it. Need bus fare?", "No cash left. I’ll cancel the car."],
  debt: ["We’re a little short. What can we sell?", "I’ll give you a minute with the bank."],
  covered: ["That’s the purchase price back. The rest is between you and the tax office."],
  personal: ["You’ve paid more in rent than they paid to buy it. They still own it."],
  thirdJail: ["You can leave a toothbrush here now.", "I’ve changed your mailing address. Saves the postman a trip."],
  hotel: ["I’ve left a mint on every pillow. Count them.", "I’ve taken the penthouse. You won’t know I’m there."],
  pair: ["Two streets. One landlord. I’ll still need two commissions.", "You’ve got both. I’ll tell each side the other complained."],
  noBids: ["No bids. Who let you lot read the survey?", "We’ll take the same photos in July and try again."],
  trade: ["Both parties look pleased. Someone’s misread it.", "I’ll keep the original. You’ll both remember this differently."],
  bankrupt: ["Bankrupt. Take your time. The viewing’s in five minutes.", "The court will see you now. I’ll watch your stuff."],
  win: ["And there’s our winner. My oldest friend. How are we spelling that?", "To the new owner of Oslo. I’ve saved you a seat."],
  timeLow: ["Five minutes left."],
  jail: ["Drunk Tank. I see you kept the room.", "Drunk Tank. The view’s better from this side of the bars."],
  park: ["Sofienberg Park. That bench was my first office.", "Sofienberg Park. My old desk’s gone. Some bastard’s sitting on it."],
  startSquare: ["Oslo S. In comes the salary. Enjoy the next six seconds."],
  toll: ["Toll Ring. This is why I fly."],
  inspector: ["Ticket Inspector. That was a very expensive two stops."],
  tax: ["Tax Office. I’d like a word with my accountant."],
  rent: ["I know that doormat. You’re in trouble.", "They’ve left a light on. That’s never good."],
  returnHome: ["Your own place. Try the key before you kick it in."]
};
const DAG_AWARDS = {
  "Richest landlord": "All that rent. Still waiting on that radiator, are we?",
  "Biggest bill": "For that money, I’d have kept the fucking building.",
  "Rent dodger": "I’ve put the next invoice on the back of a tram.",
  "Worst bid": "I was scratching my nose. Who were you bidding against?",
  "Tank regular": "You’ve had more privacy in there than I’ve got at home.",
  "Biggest comeback": "Oh. I’d already promised your flat to my nephew.",
  "Most annoying": "I took the batteries out. I can still hear you.",
  "Deal maker": "Lovely handshake. Check you’ve still got your watch.",
  "Auction shark": "You can put your arm down. We’ve sold the chairs.",
  "Deepest pockets": "That’s a decent deposit. On a parking space.",
  "Key collector": "Don’t worry. I’ve kept a spare.",
  "Early finish": "I’ve stood in longer queues for a hot dog."
};
const DagTape = (()=>{
  const reading = {
    'Due-Dag':'Doo-eh Dahg','Oslo S':'Oslo Ess','Brugata':'Broogata','Vaterland':'Vah-ter-lahn',
    'Grønland':'Grunland','Tøyen':'Tuh yen','Storgata':'Stoorgata','Torggata':'Torgata',
    'Thorvald Meyers gate':'Torvald Myers gahteh','Markveien':'Markvayen','Sofienberg':'Sofienberg',
    'St. Hanshaugen':'Sankt Hahns how gun','Bislett':'Biss-lett','Majorstuen':'Mayoorstuen',
    'Frogner':'Frogner','Karl Johan':'Karl Yohann','Aker Brygge':'Ah-ker Brigg-eh','Tjuvholmen':'Choov hol men',
  };
  const names=new RegExp('\\b('+Object.keys(reading).join('|').replace(/\./g,'\\.')+')\\b','g');
  function spoken(text){
    return text.replace(/[\[\]<>]/g,' ').replace(names,n=>reading[n])
      .replace(/(\d)\s*kr\b/gi,'$1 kroner').replace(/\b(\d{1,3})(\d{3})\b/g,'$1,$2')
      .replace(/[’]/g,"'").replace(/\s+/g,' ').trim();
  }
  const clips=new Map();
  for(const line of [...DAG_SAMPLES,...Object.values(DAG_STORIES.streets).flat(),
    ...Object.values(DAG_STORIES.events).flat().filter(x=>!x.includes('{')),
    ...Object.values(DAG_CUTS).flat(),...Object.values(DAG_AWARDS),...new Set(SQUARES.map(q=>q.name+'.'))]){
    if(clips.has(line))continue;
    let hash=2166136261;
    for(const c of line) hash=Math.imul(hash^c.charCodeAt(0),16777619);
    clips.set(line,(hash>>>0).toString(16).padStart(8,'0'));
  }
  return {clips,spoken};
})();
