'use strict';

// Three beats for each address: the viewing, a return visit and the keys.
// Due-Dag gets a better wardrobe before he gets a better memory.
const DAG_STORIES = {
  streets: {
    brugata: [
      'Brugata. The horse moved out. I kept the deposit.',
      'Brugata. The horse is disputing the cleaning fee.',
      'Those hoofprints are your problem now.'
    ],
    vaterland: [
      'Vaterland. I said you could see the Plaza.',
      'Vaterland. There. Between the buses. You missed it.',
      'For a better view, stand on the toilet.'
    ],
    gronland: [
      'Grønland. I spent twenty minutes haggling over a cucumber.',
      'Grønland. He saw me coming. Put the cucumbers away.',
      'You could’ve tried that with the asking price.'
    ],
    toyen: [
      'Tøyen. You get the whole festival through this wall.',
      'Tøyen. Put your ear to the toilet. That’s the second stage.',
      'I’ve listed the bass under shared expenses.'
    ],
    storgata: [
      'Storgata. Your bedroom window lines up beautifully with the tram doors.',
      'Storgata. The morning commuters have seen that dressing gown before.',
      'May I suggest curtains?'
    ],
    torggata: [
      'Torggata. I taught swimming here. Now I recommend the pork.',
      'Torggata. The trick is to get a table in the shallow end.',
      'I’ve kept my whistle for last orders.'
    ],
    'thorvald-meyers': [
      'Thorvald Meyers gate. Elbows in, please. Tram.',
      'Thorvald Meyers gate. Your coffee’s fine. We lost the spoon.',
      'I’ve chained the tables down. You’re on your own.'
    ],
    markveien: [
      'Markveien. That’s my old coat in the window. How fucking much?',
      'Markveien. They’ve put my coat behind glass.',
      'Check the lining. There’s a fiver in there.'
    ],
    'st-hanshaugen': [
      'St. Hanshaugen. They used to bury horses up here.',
      'St. Hanshaugen. Relax. The one from Brugata’s in Drammen.',
      'I’d leave the cellar as it is.'
    ],
    bislett: [
      'Bislett. I once showed a flat here in under four minutes.',
      'Bislett. Three fifty-nine. Including the cigarette.',
      'Would you like to see the kitchen now?'
    ],
    majorstuen: [
      'Majorstuen. I take the metro one stop to protect the loafers.',
      'Majorstuen. I’ve got a chap who breaks the loafers in.',
      'I’ll wear the good pair to the signing.'
    ],
    frogner: [
      'Frogner. Let the ambassador’s poodle sniff you first.',
      'Frogner. Same poodle. It’s got diplomatic plates now.',
      'I need your signature. And one paw print.'
    ],
    'karl-johan': [
      'Karl Johan. You can wave at the palace from here.',
      'Karl Johan. Still no reply. I’m certain he’s seen us.',
      'You own the street. He can wave first.'
    ],
    'aker-brygge': [
      'Aker Brygge. That gull who nicked your lunch? My accountant.',
      'Aker Brygge. My accountant’s got half a lobster. Business is good.',
      'Keep the receipt. He’ll eat that too.'
    ],
    tjuvholmen: [
      'Tjuvholmen. That’s my ashtray. Why’s there a plaque?',
      'Tjuvholmen. The plaque says it’s about my father.',
      'I’ll have to smoke into my hand now.'
    ],
    barcode: [
      'Barcode. Shared a bathroom? I think you’ve got the wrong pigeon.',
      'Barcode. Yes, I know where Brugata is. In principle.',
      'I’ll have my assistant forget your number.'
    ]
  },

  // The host supplies names and figures only after it has picked a line.
  events: {
    repeatRent: [
      '{p}, that’s {n} payments. {o}, give them a drawer.',
      'Are you paying rent or putting {o} through university, {p}?',
      '{o}, you might as well take the wheels off {p}’s suitcase.'
    ],
    serialEscape: [
      '{o}, have you considered getting paid in advance?',
      '{p}, {n} escapes. I’m going to start charging for the chase.',
      'Another lovely invoice, {o}. Shall I put it with the others?'
    ],
    revenge: [
      'From {o} to {p} and back again. Did it enjoy the trip?',
      'You two could just share a wallet. I’ll hold it.',
      'I recognise that money, {p}. It came from {o}.'
    ],
    soldThenHit: [
      'You sold {s}, {p}. You could’ve kept a spare key.',
      'Paying rent on your old place. How’s that freedom treating you?',
      'Your name’s still on the bloody buzzer, {p}.'
    ],
    comeback: [
      '{p}, from last to first. You’ll remember who believed in you.',
      'I always rated {p}. Please disregard the earlier minutes.',
      'Last to first. {p}, my schedule’s just opened up.'
    ],
    bargain: [
      'For {a}, {p}? Did they know it was the whole street?',
      'That little cough from the seller was a scream.',
      'At that price I’d change the locks before they sober up.'
    ],
    overbid: [
      'At {a} I’m beginning to feel a professional obligation to stop you.',
      'I’d have taken less, {p}. But I respect your decision.',
      'Give me a moment. I’ve never had to count this high.'
    ],
    lowCash: [
      '{p}, {a} left. Shall I save you half this cigarette?',
      'Do you want the receipt, {p}? It’s quite filling.',
      '{a} left. Sit down, {p}. Standing burns calories.'
    ],
    thirdJail: [
      'Third stay, {p}. You can leave a toothbrush here.',
      'They’ve stopped asking {p} to empty those pockets. They know.',
      'I’ve changed your mailing address, {p}. Saves the postman a trip.'
    ],
    hotel: [
      '{p} has opened a hotel. I’ve signed for the minibar.',
      'Lovely hotel, {p}. I see the shower overlooks the bed.',
      'I’ve left a mint on every pillow. Count them.'
    ],
    pair: [
      'Both streets, {p}. I’ll print the same number on both gates.',
      'You’ve got both. I’ll tell each side the other complained.',
      'Two streets. One landlord. I’ll still need two commissions.'
    ],
    noBids: [
      'Nobody wants {s}? I’ll get the wide angle lens.',
      'No bids. Who let you lot read the survey?',
      'We’ll take the same photos in July and try again.'
    ],
    trade: [
      'Both parties look pleased. Someone’s misread it.',
      'Lovely handshake. I’d like to see the other two hands.',
      'I’ll keep the original. You’ll both remember this differently.'
    ],
    bankrupt: [
      '{p}, you’re bankrupt. Take your time. The viewing’s in five minutes.',
      'Bankrupt. {p}, could you look a little less at home?',
      '{p}, the court will see you now. I’ll watch your stuff.'
    ],
    win: [
      '{p} wins. My oldest friend. How are we spelling that?',
      'To {p}, the new owner of Oslo. I’ve saved you a seat.',
      '{p} wins. If anyone asks, I was here from the start.'
    ]
  }
};
