// Network and save format. Keep option indices stable when adding new looks.
(() => {
  'use strict';
  const palette = ['#e6194b','#3cb44b','#ffe119','#3560dc','#f58231','#9625c2',
    '#40d2eb','#f03294','#293249','#fff2cd','#10ac91','#a16542'];
  const names = ['Berry','Grass','Lemon','Royal','Orange','Plum',
    'Ice','Bubblegum','Midnight','Cream','Teal','Mocha'];
  const options = {
    head: {title: 'Hair & hats', labels: ['Beanie','Snapback','Top knot','Ski mullet','Big curls','Comb-over','Ear flaps','Ribbon','Mohawk','Long waves','Buzz cut','Bucket hat']},
    skin: {title: 'Skin tone', labels: ['Ivory','Peach','Honey','Amber','Caramel','Chestnut','Umber','Espresso'],
      colors: ['#ffdac2','#ffb684','#efb984','#d59566','#bd774e','#975842','#754235','#55302c']},
    hair: {title: 'Hair color', labels: ['Black','Brown','Copper','Blond','Silver','Pink','Mint','Blue'],
      colors: ['#271e30','#763a24','#c44519','#f2be5c','#e3e8f2','#ff57a1','#4dcead','#465ede']},
    facial: {title: 'Face', labels: ['Clean','Stubble','Full beard','Handlebar','Goatee','Freckles']},
    eyes: {title: 'Eyes', labels: ['Plain','Lashes','Specs','Shades','Monocle','Sleepy']},
    outfit: {title: 'Outfit', labels: ['Puffer','Hoodie','Tracksuit','Suit','High-vis','Football']},
    dye: {title: 'Outfit color', labels: names, colors: palette},
    accent: {title: 'Accents', labels: names, colors: palette}
  };
  const keys = Object.keys(options);
  const choices = {
    skin: [1,4,2,1,5,3,0,4], hair: [1,0,0,3,0,1,2,0],
    facial: [1,2,5,3,0,3,5,0], eyes: [0,0,2,0,1,2,0,1],
    outfit: [0,1,2,5,1,3,4,0], accent: [3,5,0,6,1,10,4,2]
  };
  function clean(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.keys(obj).length !== keys.length) return null;
    const look = {};
    for (const k of keys) {
      const n = obj[k];
      if (!Object.hasOwn(obj,k) || !Number.isInteger(n) || n < 0 || n >= options[k].labels.length) return null;
      look[k] = n;
    }
    return look;
  }
  function preset(seat = 0) {
    const i = ((seat|0) % 8 + 8) % 8;
    return Object.fromEntries(keys.map(k => [k, choices[k]?.[i] ?? i]));
  }
  function random() {
    return Object.fromEntries(keys.map(k => [k, Math.floor(Math.random() * options[k].labels.length)]));
  }
  window.OsloLooks = {options, clean, preset, random};
})();
