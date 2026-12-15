// Local to the painted board. Never put animation state on a saved player.
globalThis.PawnCash = (() => {
  const hits = new Map();
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let nervous;
  function update(s, prev) {
    nervous = null;
    if (!prev || prev.phase !== 'playing') hits.clear();
    if (s.phase !== 'playing') return hits.clear();
    const buyer = s.players[s.turn];
    if (s.decision === 'buy' && s.offer != null && buyer.money - SQUARES[s.offer].price < Finance.lowCash) {
      nervous = buyer.id;
    } else if (s.auction?.leader && s.players.find(p => p.id === s.auction.leader)?.money - s.auction.bid < Finance.lowCash) {
      nervous = s.auction.leader;
    } else if (s.debt) nervous = s.debt.pid;
    if (prev?.phase !== 'playing') return;
    const ch = s.challenge;
    // A loan or a sale can cover rent within the same snapshot. The payer
    // still parted with the money even if the net change was positive.
    const paid = ch?.paid > 0 && (ch.id !== prev.challenge?.id || !prev.challenge.paid);
    for (const p of s.players) {
      const old = prev.players.find(q => q.id === p.id);
      if (!old || p.bankrupt) continue;
      const delta = paid && p.id === ch.victim ? -ch.paid : p.money - old.money;
      if (!delta) continue;
      const bought = delta < 0 && Object.keys(s.props).some(i => s.props[i].owner === p.id && prev.props[i]?.owner !== p.id);
      const kind = delta > 0 ? 'earn' : bought ? 'buy' : 'pay';
      hits.set(p.id, {kind, start:performance.now(), duration:paid ? 2.2 : 1.55});
    }
  }
  function pose(actor) {
    const p = actor.player;
    if (!p || actor.walk || actor.moving || actor.mood === 'roll') return;
    // Reuse the same hand poses in the close-up of a settled rent payment.
    // Otherwise player-triggered emotes always take precedence.
    if (actor.cashResult) return {kind:actor.mood === 'happy' ? 'earn' : 'pay',
      age:actor.still ? .84 : actor.time, duration:2.2};
    if (actor.gesture) return;
    if (p.id === nervous) return {kind:'risk', age:still?.matches ? .84 : actor.time};
    const hit = hits.get(p.id);
    if (!hit) return;
    const age = (performance.now() - hit.start) * .001;
    if (age >= hit.duration) return void hits.delete(p.id);
    return {kind:hit.kind, age:still?.matches ? .84 : age, duration:hit.duration};
  }
  return {update, pose};
})();

// Cutout puppets. The ground is at local y=0, the crown at about y=-200.
function drawActor(ctx, who, pose = {}) {
  who = ((who | 0) % 8 + 8) % 8;
  const wardrobe = globalThis.window?.OsloLooks;
  const look = pose.look && wardrobe?.clean(pose.look);
  const head = look?.head ?? who;
  const outfit = look?.outfit ?? who % 2;
  const rival = outfit === 1, view = pose.view || 'front', rear = view === 'back';
  const turn = view.endsWith('3') ? .63 : /^(left|right)$/.test(view) ? 1 : 0;
  const side = turn === 1;
  const t = pose.time || 0, a = pose.phase || 0, walk = pose.walk || 0;
  const cash = pose.player && globalThis.PawnCash.pose(pose);
  const earned = cash?.kind === 'earn', paid = cash?.kind === 'pay';
  const risk = cash?.kind === 'risk';
  const pockets = (paid || cash?.kind === 'buy') && pose.player.money < Finance.lowCash;
  const win = !pockets && !risk && (earned || pose.mood === 'happy'), lose = paid || pockets || pose.mood === 'sad', roll = pose.mood === 'roll';
  const sin = Math.sin, cos = Math.cos, max = Math.max;
  const ink = '#191829', white = '#fff9e6', trim = '#cec4be';
  // Keep the original cast for seats without a saved look, including bots.
  let [team, skin, shade, blush, hair, shine, hat, hatDark, hatHi] = [
    ['#e6194b','#ffb684','#e07b5d','#fa886e','#763a24','#a6582e','#3065ee','#213cb4','#72b9ff'],
    ['#3cb44b','#c37c50','#905039','#ac593c','#271e30','#4e3642','#9651f2','#5630a5','#cf94ff'],
    ['#ffe119','#f8ca99','#b66e56','#e8876a','#22233a','#5e587c','#ec4861','#a81d4b','#ffb199'],
    ['#4363d8','#fec69d','#d6855f','#ef886b','#f2be5c','#ffe395','#42cbd6','#25869e','#e0fffc'],
    ['#f58231','#975842','#733634','#c5664e','#372138','#754058','#a2dc63','#66944b','#d4fe73'],
    ['#911eb4','#ebae88','#c1786d','#dc7368','#502532','#925147','#27baa7','#248b94','#8cffe9'],
    ['#42d4f4','#ffceb5','#d2826c','#e7816d','#c44519','#ec8631','#f86639','#98372e','#ffbc52'],
    ['#f032e6','#bc7155','#874746','#dd7255','#291c31','#61405b','#ffca35','#e3912a','#ffec87']
  ][who];
  const mix = (hex, scale, offset) => {
    const n = parseInt(hex.slice(1), 16);
    return 'rgb(' + [16,8,0].map(i => Math.round(((n>>i)&255)*scale+offset)).join(',') + ')';
  };
  if (look) {
    const swatch = k => wardrobe.options[k].colors[look[k]];
    skin = swatch('skin'); shade = mix(skin,.75,3);
    blush = ['#f2a193','#fa886e','#ec8f70','#d67360','#be5543','#ac514a','#a44743','#8e4040'][look.skin];
    hair = swatch('hair'); shine = mix(hair,.82,39);
    hat = swatch('accent'); hatDark = mix(hat,.68,3); hatHi = mix(hat,.55,114);
  }
  const pants = ['#323142','#373451','#203251','#262536','#495757','#303240'][outfit], gold = '#ffcb40';
  ctx.save();
  ctx.fillStyle = team;
  if (pose.color) ctx.fillStyle = pose.color;
  const seat = ctx.fillStyle, coat = look ? wardrobe.options.dye.colors[look.dye] : seat;
  const base = /^#[0-9a-f]{6}$/i.test(coat) ? coat : team;
  const dark = mix(base,.66,4), high = mix(base,.55,114);
  const facial = look?.facial ?? [1,2,5,3,0,3,5,0][who];
  const eyes = look?.eyes ?? (who===2 || who===5 ? 2 : 0);
  const beard = facial === 2;
  const hoop = head === 2 || head === 4 || head === 7;

  ctx.translate(0, -200);
  if (view.startsWith('left')) ctx.scale(-1, 1);
  ctx.lineWidth = 3;
  ctx.lineCap = ctx.lineJoin = 'round';

  // Pairs are corners. Four- and six-value arrays are quadratic and cubic bends.
  function path(fill, weight, x, y, ...points) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < points.length; i++) {
      let v = points[i];
      if (typeof v === 'number') ctx.lineTo(v, points[++i]);
      else if (v.length === 4) ctx.quadraticCurveTo(...v);
      else ctx.bezierCurveTo(...v);
    }
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (weight) {
      ctx.lineWidth = weight;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
  }
  function oval(fill, x, y, rx, ry, weight = 0, rotation = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (weight) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = weight;
      ctx.stroke();
    }
  }

  const breathe = sin(t * 2.65 + who * 2) * (1 - walk);
  const gesture = pose.cashResult ? null : pose.gesture, beat = pose.beat || 0;
  // Reach in, pull out the lining, then tuck it away before returning to idle.
  const age = cash?.age || 0;
  const reach = pockets || earned ? Math.min(1,age*5,max(0,(cash.duration-age)*5)) : 0;
  const pull = pockets ? Math.min(1,max(0,(age-.18)*4),max(0,(cash.duration-age-.07)*5)) : 0;
  const space = pose.crowd > 2 ? .72 : 1;
  const dance = gesture === 'dance' ? sin(beat * 12) : 0;
  const pop = win ? max(0, sin((earned ? age : t) * 9.3)) : 0;
  const sway = sin(a) * walk * (rear ? -1 : 1);
  const bob = -7 * Math.abs(dance) + 1.1 * breathe + 1.7 * cos(2 * a) * walk + (lose ? 3 : 0) - 4 * pop;
  const lean = 5 * dance + 2 * turn * walk + 2.4 * (1-turn) * sway + (roll ? 1.8 * sin(19*t) : 0);

  function shoe(s, swing, lift) {
    // Trainers turn outwards in front view and point down the street in profile.
    const out = turn + (1 - turn) * s * .27;
    if (out < 0) ctx.scale(-1, 1);
    // Roll over the heel at contact. Keep the lowest point touching the street.
    const pitch = (swing * -.13 + lift * .02) * turn;
    ctx.translate(0, -Math.max(0, pitch * 21, -pitch * 12));
    ctx.rotate(pitch);
    const toe = 14 + 9 * Math.abs(out), heel = -12;
    path(white, 3.1, heel, -3, heel+1, -13, [-9,-18,1,-16], 8,-16,
      [11,-10,toe-1,-13,toe,-6], toe,-2, [5,0,heel,-3]);
    path(look ? seat : coat, 0, -10,-12, -4,-14, 4,-7, -10,-6);
    if (rear) {
      path(hat, 2, -6,-15, 6,-15, 7,-6, -6,-6);
      path(null, 1.6, -3,-11,4,-11);
    } else {
      path(null, 1.8, 4,-12, 9,-13);
      path(null, 1.8, 7,-9, 13,-10);
    }
    path(trim, 2.6, heel-1,-6, [3,-4,toe,-7], toe+1,-2, [14,1,heel,-1]);
  }

  function leg(s) {
    const q = s < 0 ? a : a + Math.PI;
    const swing = cos(q) * walk, lift = 13 * max(0, -sin(q)) * walk;
    const hip = s * (13 - turn * 8) + lean * .35, hy = 144 + bob;
    const ankle = s * (15 - turn * 7) * (1 - turn * walk * .6) + swing * 22 * turn;
    const ay = 200 - lift - (1 - turn) * max(0, swing * (rear ? 1 : -1)) * 4;
    const knee = (hip + ankle) * .5 + turn * (2 + lift * .75), ky = (hy + ay - 13) * .5;
    const far = !!turn && s > 0;
    path(far ? '#232135' : pants, 3.3, hip-12,hy-4, hip+12,hy-4,
      knee+10,ky-2, knee+9,ky+4, ankle+9,ay-11, ankle-9,ay-10,
      knee-10,ky+4, knee-8,ky);
    if (!far) {
      path(null, 2, knee-8,ky+2, knee-1,ky+4);
      path(outfit===2 ? hat : '#53516b', 0, hip-9,hy+4, hip-6,hy+4, knee-6,ky-3, knee-8,ky-1);
      if (outfit===2) path(hat,0,knee-8,ky-1,knee-5,ky-3,ankle-4,ay-18,ankle-7,ay-19);
      if (outfit===4) path('#f4e583',1.4,ankle-9,ay-29,ankle+8,ay-28,ankle+8,ay-23,ankle-9,ay-23);
      path(null, 2, ankle-8,ay-18, ankle+7,ay-19);
    }
    ctx.save();
    ctx.translate(ankle, ay);
    shoe(s, swing, lift);
    ctx.restore();
  }

  function arm(s) {
    const action = s < 0 && !rear;
    const swinging = s * cos(a) * walk;
    const toward = max(0, rear ? -swinging : swinging) * (1 - turn);
    const shoulderX = s * (28 - 19 * turn), shoulderY = 107;
    let elbowX = s * (36 - turn * 28) + turn * (swinging * 17 - 2);
    let elbowY = 125 - Math.abs(swinging) * 4;
    let handX = s * (36 - turn * 26 - toward * 11) + turn * (swinging * 30 + 5);
    let handY = 145 - Math.abs(swinging) * 9 - max(0, swinging) * 6 - 6*toward - .5 * breathe;
    if (action && (win || roll)) {
      elbowX = win ? -43 : -32 + turn * 19;
      elbowY = win ? 108 - pop * 7 : 126;
      handX = win ? -49 : -15 + turn * 35 + 4 * sin(20 * t);
      handY = win ? 86 - pop * 8 : 111 + 4 * cos(20 * t);
    }
    if (lose) { handY += 2; handX += turn * 8; }
    const lining = pockets && (!turn || s < 0);
    const notes = earned && s < 0;
    if (lining) {
      elbowX += (s*(38-10*turn)-elbowX)*reach;
      elbowY += (119-elbowY)*reach;
      handX += (s*(20-9*turn+(32-3*turn)*pull*space)-handX)*reach;
      handY += (139+pull*(13+2*sin(12*age))-handY)*reach;
    } else if (notes) {
      elbowX += (-38+turn*6-elbowX)*reach;
      elbowY += (123-elbowY)*reach;
      handX += (-48-turn*2-handX)*reach;
      handY += (104+4*sin(12*age)-handY)*reach;
    }
    const shadeArm = (turn && s > 0) || rear;
    if (gesture === 'dance' || gesture === 'victory') {
      elbowX = s * 42;
      elbowY = 99 + dance * s * 14;
      handX = s * (48 + 6 * cos(beat * 10));
      handY = 74 + dance * s * 19 - pop * 4;
    } else if (gesture === 'cry' || gesture === 'sleep') {
      elbowX = s * 30;
      elbowY = 111;
      handX = s * 14 + 12 * turn;
      handY = gesture === 'cry' ? 68 + 4 * sin(beat * 20) : 91;
    } else if (action && (gesture === 'taunt' || gesture === 'slipper')) {
      elbowX = -45; elbowY = 108;
      handX = -55 + sin(beat * 13) * 13; handY = 88;
    }
    // A rounded strip using the local normals keeps the cuff on the wrist.
    const upper = Math.atan2(elbowY - shoulderY, elbowX - shoulderX);
    const lower = Math.atan2(handY - elbowY, handX - elbowX);
    function sleeve(x, y, endX, endY, angle, r, half) {
      const l = Math.hypot(endX - x, endY - y);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const sleeveColor = outfit===5 && !half ? skin : outfit===4 ? '#39364b' : shadeArm ? dark : coat;
      path(sleeveColor, 3.2, 0,-r, [l*.5,-r-2,l,-r+1],
        [l+r,-r+1,l+r,r-1,l,r-1], [l*.5,r+2,0,r],
        [-r*1.25,r,-r*1.25,-r,0,-r]);
      if (!shadeArm && half) path(high, 0, -4,6, [-4,10,10,8], 10,5, [4,7,-4,6]);
      if (outfit===2) {
        path(hat,1.2,-3,2,l+2,2,l+2,8,-3,8);
        path(white,0,-3,-4,l+2,-4,l+2,-1,-3,-1);
      }
      if (half && (outfit===4 || outfit===5)) path(outfit===4?'#f5ef87':hat,1.5,l-7,-r+1,l,-r+1,l,r-1,l-7,r-1);
      if (look && half) {
        oval(ink,4,-2,6.2,6.2);
        oval(white,4,-2,4.7,4.7);
        oval(seat,4,-2,3.6,3.6);
      }
      ctx.restore();
    }
    const wristX = handX - cos(lower)*9, wristY = handY - sin(lower)*9;
    sleeve(shoulderX,shoulderY,elbowX,elbowY,upper,12,true);
    sleeve(elbowX,elbowY,wristX,wristY,lower,10,false);
    if (lining && pull > .05) {
      // The seam stays pinned to the jacket. The hand holds the far corner.
      const baseX = s*(rear ? 28 : 18 - 9*turn), width = (handX-baseX)*s;
      ctx.save();
      ctx.translate(baseX,140);
      ctx.scale(s,1);
      const y = handY-140;
      path(white,3,-5,-4, width,y-1, [width-3,y+18*pull,10,y+16*pull], [1,y+12*pull,-5,-4]);
      path('#c6b7b1',0,-2,0,width-3,y,9,y+3);
      path(null,1.6,5,y+4,8,y+8);
      path(null,1.6,12,y+11,16,y+10);
      ctx.restore();
    }
    if (notes && reach > .1) {
      // Two bent banknotes pinched between the thumb and palm.
      ctx.save();
      ctx.translate(handX,handY);ctx.scale(reach,reach);
      ctx.rotate(.12*sin(12*age));
      path('#7bc0eb',2.6,-5,2,-19,-26,-4,-32,7,-3);
      path(white,0,-15,-25,-5,-29,-3,-24,-13,-21);
      path('#f6a34d',2.7,-8,-2,-5,-33,12,-31,7,1);
      path('#ffe2aa',0,-3,-31,10,-29,9,-23,-4,-25);
      oval('#af4e3d',2,-16,4.5,5.5,1,-.2);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(handX,handY);
    ctx.rotate(lower);
    path(ink, 2, -12,-9, -5,-8, -5,8, -12,9);
    path(skin, 2.9, -5,-7, [3,-10,8,-6], [11,-3,8,3], [6,10,-5,7]);
    path(skin, 2.4, -4,5, [4,3,4,7], [3,11,-3,8]);
    path(null, 1.6, 8,-3, 5,-3);
    ctx.restore();
  }

  function tailored() {
    const zip=turn*26;
    const suit=outfit===3, vest=outfit===4, shirt=outfit===5;
    const hem=suit?157:shirt?147:151;
    ctx.save();
    path(coat,3.8,-30,103,[-25,90,-13,90],18,91,[34,93,31,113],
      33,hem,[5,hem+6,-32,hem],-30,103);
    ctx.clip();
    path(dark,0,-32,97,-15,100,-22,137,[-21,148,36,hem-4],35,hem+7,-35,hem+7);
    path(high,0,10,107,[27,106,31,99],31,109,[18,114,10,110]);
    if (shirt) {
      for (let k=-2;k<=2;k++) {
        const x=k*23+zip;
        path(hat,1,x-6,96,x+5,95,x+6,151,x-5,151);
      }
      if (rear) {
        // Oversize, slightly mangled kit number.
        path(white,2.2,-14,109,14,109,13,116,1,142,-10,142,3,118,-15,118);
      } else {
        path(white,2.6,zip-17,94,zip+16,94,zip,114);
        path(skin,1.5,zip-11,95,zip+11,95,zip,108);
        path(white,2,zip+6,113,zip+21,111,zip+19,124,zip+14,128,zip+7,124);
        oval(seat,zip+14,119,4,4,1.2);
        path(white,1.5,zip-22,116,zip-9,115,zip-10,120,zip-21,122);
      }
      path(hat,2,-33,143,36,141,35,151,-34,151);
    } else if (vest) {
      // Reflective strips, little contractor badge and overly large pockets.
      for (const k of [-1,1]) {
        const x=zip+k*19;
        path('#eafa76',1.5,x-6,92,x+5,91,x+5,139,x-5,139);
        path(white,0,x-3,95,x+1,94,x+2,132,x-2,132);
      }
      path('#eafa76',2.2,-34,126,[0,131,34,126],33,138,[0,142,-34,137]);
      path(white,0,-33,129,[4,134,33,129],33,133,[0,138,-34,133]);
      if(!rear){
        path(ink,2,-12+zip,92,12+zip,92,zip,120);
        path(null,3,zip,117,zip+1,153);
        path(hat,1.7,zip-25,110,zip-9,108,zip-8,123,zip-23,124);
        path(white,0,zip-21,112,zip-12,111,zip-12,115,zip-21,116);
      }
      path(hat,1.8,-34,145,33,144,33,154,-34,154);
    } else if (suit) {
      if (rear) {
        path(null,2,-2,109,0,145,-5,158);
        path(null,2,-20,115,-16,132);
        path(hat,2,-24,96,25,99,7,111,-9,110);
      } else {
        path(white,2,zip-21,94,zip+19,94,zip+1,144);
        path(hat,2.3,zip-2,111,zip+3,111,zip+9,135,zip,142,zip-6,135);
        path(hat,2,zip-6,103,zip+7,102,zip+3,113,zip-2,113);
        for(const k of [-1,1]) {
          const x=n=>zip+k*n;
          path(dark,2.1,x(13),96,x(27),106,x(17),111,x(23),116,zip,139);
          path(null,2.1,x(13),141,x(26),139);
        }
        path(white,1.6,zip+14,125,zip+18,118,zip+20,121,zip+25,119,zip+26,125);
        oval(gold,zip,144,2.8,3.2,1.7);
        path(null,2.2,zip,146,zip+3,161);
      }
    } else {
      // A sharp V cut from a second layer of paper on the tracksuit.
      path(hat,2,-36,104,zip,123,36,102,36,119,zip,137,-36,120);
      path(white,1.7,-36,111,zip,130,36,109,36,114,zip,134,-36,116);
      if(!rear) {
        path(null,2.8,zip,100,zip+1,150);
        path(gold,1.8,zip-2,106,zip+3,105,zip+3,117,zip-2,117);
        path(null,2.5,zip-23,142,zip-14,134);
        path(null,2.5,zip+22,142,zip+14,134);
      }
      path(ink,2,-34,146,34,145,33,156,-34,156);
    }
    ctx.restore();
  }

  function body() {
    if (outfit >= 2) return tailored();
    const zip = turn * 28;
    path(coat, 3.7, -30,104, [-28,92,-16,90], 15,89,
      [31,92,31,109], [36,117,32,123], [36,132,33,137],
      [38,150,29,151], [2,158,-29,152], [-37,151,-32,137],
      [-36,129,-32,122], [-36,112,-30,104]);
    path(dark, 0, -30,107, [-19,113,4,109], [0,114,-21,114],
      -22,123, [-27,141,-12,148], [13,151,32,145],
      30,149, [4,155,-29,150], -30,138, -31,121);
    path(high, 0, 5,112, [24,111,29,109], 30,114, [16,118,5,116]);
    path(ink, 2.2, -31,147, [0,153,32,146], 31,152, [0,160,-30,153]);
    if (!rival) {
      path(null, 2.5, -32,121, [3,128,32,121]);
      path(null, 2.5, -31,137, [2,143,32,137]);
    }
    if (!rear) {
      if (!side) path(null, 3.2, zip,108, zip+1,150);
      if (!side) path(gold, 1.8, zip-2,108, zip+2,108, zip+3,119, zip-3,119);
      path(null, 3.5, zip-22,140, zip-13,129);
      if (!turn) path(null, 3.5, 22,140, 13,129);
      if (rival && !side) {
        for (let s of [-1,1]) {
          const pos = zip*.86 + s*10;
          path(null, 2.3, pos,107, pos+s,126);
          oval(white,pos+s,125,2.4,3.7,1.6);
        }
      }
    } else if (!rival) {
      path(hat, 2.5, -17,105, 16,105, 11,119, -13,119);
      path(white, 0, -11,116, -3,108, 0,112, 5,108, 10,116);
    }
    if (rear || side) {
      if (rival) {
        const dx = side ? -21 : 0;
        ctx.save();
        ctx.translate(dx,0);
        if (side) ctx.scale(.57,1);
        path(white,3.6,-29,90, [1,80,29,91], [36,115,10,124],
          [3,129,-10,123], [-38,114,-29,90]);
        path(null,2.2,-25,105, [-7,108,-5,120]);
        path(null,2.1,2,116, [9,107,24,105]);
        ctx.restore();
      }
    }
    path(look?hat:rival?white:dark, 3, -30,92, [-20,85,23,88],
      [33,88,31,101], [12,110,-15,106], [-31,104,-30,92]);
    if (look) path(hat,2,-31,145,[5,151,32,144],31,151,[0,157,-30,152]);
  }

  function cap() {
    if (head === 2) {
      // A crooked bun held up by two red chopsticks.
      path(hat,2.8,-26,0,-22,0,6,29,1,29);
      path(hat,2.8,-26,9,-26,5,5,24,2,28);
      oval(hair,-turn*8,15,21,14,3.4);
      path(shine,0,-15,13,[-12,3,6,6],[-8,9,-15,13]);
      path(hat,2.3,-19,22,[1,17,16,21],16,29,-19,30);
      path(hair,3.6,-35,50,[-43,17,-3,23],[38,16,35,48],
        [29,48,27,38],[23,44,4,44],10,38,[-8,45,-21,42],-18,36,[-30,39,-35,50]);
      path(shine,0,-30,35,[-20,20,3,26],[-8,30,-16,30],-14,32);
      return;
    }
    if (head === 3) {
      // Nordic skier with a bleached mullet and goggles on his forehead.
      path(hair,3.4,-35,49,-39,25,-32,28,-38,10,-19,15,-24,2,-4,9,
        7,0,9,9,37,1,29,15,42,12,34,43,-22,40);
      path(shine,0,-26,14,-9,20,-13,10,1,17,21,11,14,23,-19,22);
      path(hatDark,3,-37,25,[0,20,36,23],38,37,[-5,35,-37,41]);
      if (!rear) {
        const x=turn*20;
        for (let i of [-1,1]) {
          const g=x+i*16-turn*4;
          oval('#f4592b',g,30,16,12,3);
          oval(hat,g,30,12,8,2);
          path(white,0,g-8,31,g-2,24,g+2,24,g-4,31);
        }
      }
      return;
    }
    if (head === 4) {
      // The cloud of curls extends well past the ears in every view.
      for (let j=0;j<6;j++) {
        const x=j*14-35, y=j%2?28:23;
        oval(hair,x,y,13.5,j%2?17:19,3.1);
        path(shine,0,x-10,y,[x-12,y-15,x+3,y-13],[x-7,y-11,x-10,y]);
      }
      path(hat,2.7,-41,39,[-8,32,40,36],39,44,[-6,40,-40,48]);
      if (!rear) oval(white,-24+turn*5,41,3.5,3.5,1.6);
      return;
    }
    if (head === 5) {
      // Receding hairline and a single heroic comb-over.
      path(skin,3.8,-35,48,[-40,-7,28,-12,35,42]);
      path(skin,0,-33,45,[-30,29,33,35],33,47);
      oval(white,10,18,9,4,0,.44);
      if (!rear) {
        path(hair,2.5,-34,47,[-37,28,-18,29],[-31,44,-26,56]);
        for (let j=0;j<3;j++) path(null,1.9,-32,33+j*3,[-22,10+j*5,5+j*4,6+j*3]);
      } else path(hair,2.5,-35,40,[-7,58,35,36],33,62,-32,65);
      return;
    }
    if (head === 6) {
      // Red ear-flap hat lined with sheepskin.
      path(hat,3.7,-36,33,[-39,4,-3,4],[38,4,36,34],36,45,-35,46);
      path(hatDark,0,-34,33,[-36,14,-12,8],[-25,19,-21,36]);
      path(null,2.3,-3,5,[-10,9,-9,22]);
      path(hatHi,0,6,9,[24,10,26,21],[17,15,11,19]);
      path(white,3.3,-39,26,[-35,18,-24,23],[-20,17,-10,22],[-4,15,7,21],
        [17,15,25,22],[37,17,40,25],40,40,[24,44,16,40],[8,45,-5,40],[-17,46,-27,41],[-39,47,-39,37]);
      for (let k of [-1,1]) {
        if (turn && k>0) continue;
        const x=k*35+turn*7;
        oval(hatDark,x,53,11,21,3.1);
        oval(hat,x,50,10,18,2.6);
        path(null,2,x-4,61,x+4,61);
      }
      return;
    }
    if (head===7) {
      path(hair,3.7,-38,59,[-45,10,-9,12],[30,4,38,39],
        [27,49,7,35],9,41,[-10,42,-20,34],[-25,57,-38,59]);
      path(shine,0,-34,36,[-23,9,8,17],[-11,21,-14,29],-18,26);
      let x=-19+turn*3;
      path(hat,3,x,21,x-17,11,[x-22,22,x-16,30],x,23,x+16,28,[x+22,15,x+17,8]);
      oval(hatDark,x,20,6,7,2.3);
      return;
    }
    if (head===8) {
      // A strip of weatherproof hair gel, plus two fresh razor lines.
      path(skin,3.4,-34,48,[-37,13,2,12],[34,14,35,43],30,42,28,36,
        [-1,31,-27,43],-28,47);
      const x = turn*16;
      path(hair,3.7,x-17,36,-39,24,-26,19,-41,6,-19,11,-22,-5,-4,4,
        2,-9,13,5,28,-3,26,11,39,8,30,29,x+10,40,[x+1,33,x-17,36]);
      path(shine,0,-22,22,-14,19,-20,14,-8,18,0,4,0,21,15,11,7,27);
      if(turn) {
        path(null,2,-32,45,-19,38);
        path(null,2,-31,50,-18,43);
      }
      return;
    }
    if (head===9) {
      path(hair,3.9,-38,59,[-57,19,-21,7],[-6,-2,14,9],[40,10,41,35],
        38,56,[31,44,20+turn*7,28],[4+turn*16,43,-17+turn*13,44],-12+turn*7,36,
        [-23+turn*6,50,-38,59]);
      path(shine,0,-38,37,[-32,7,-5,11],[-20,15,-27,27],-27,22);
      if(!rear) {
        path(hat,2,-35,30,-21,36,-22,40,-36,34);
        oval(hatHi,-34,32,2,2);
      }
      return;
    }
    if (head===10) {
      path(hair,3.7,-35,48,[-39,9,-16,9,-2,8],[16,7,36,10,35,42],
        29,34,3,32,-12,34,-26,33,-29,44);
      path(shine,0,-28,25,[-24,11,3,13],[-18,18,-18,24]);
      for(let i=-3;i<=3;i++) {
        const x=i*8;
        path(null,1.7,x,24+(i%2)*4,x+2,20+(i%2)*4);
      }
      return;
    }
    if (head===11) {
      path(hat,3.6,-37,34,-26,6,[-20,1,28,7],37,36);
      path(hatDark,0,-35,30,-25,9,-16,8,-18,29);
      path(hatHi,0,-12,9,22,10,27,16,-8,14);
      path(hatDark,3.5,-48,43,-35,26,[6,19,35,25],48,40,[0,36,-48,43]);
      path(hat,2.2,-45,39,-34,26,[1,19,34,25],45,36,[1,31,-45,39]);
      if(!rear) {
        const x=turn*22;
        path(white,2,x-8,10,x+11,10,x+10,22,x-7,21);
        path(ink,0,x-5,18,x-2,13,x,16,x+5,12,x+8,18);
      }
      return;
    }
    if (head===0) {
      path(hat, 3.9, -37,34, [-39,14,-24,7], [-10,-1,10,3],
        [35,5,37,32], 28,40, -30,41);
      path(hatDark, 0, -35,29, [-35,10,-15,6], [-25,15,-23,26], 23,28);
      path(hatHi, 0, -11,9, [11,0,24,15], [10,10,1,12], -9,15);
      path(null,2.2, -21,23, [-22,13,-10,5]);
      path(null,2.1, 13,6, [24,16,22,26]);
      path(hat, 3.5, -41,30, [-40,23,-24,22], [4,18,38,23],
        [41,24,41,39], [18,36,-37,44], [-41,44,-41,30]);
      path(hatDark, 0, -38,29, [-30,26,-25,26], -28,40, -38,41);
      for (let i=-30; i<36; i+=9) {
        const dy = .002*i*i - i*.04;
        path(null,1.7,i,25+dy,i+1,35+dy);
      }
      if (!rear) {
        const x = 27*turn + 6;
        path(white, 2.2, x-9,23, x+6,22, x+7,37, x-8,38);
        path(coat, 0, x-6,34, x-1,25, x+4,34);
      }
    } else {
      path(hat,3.8,-37,39, [-41,6,-6,4], [27,0,37,24], 38,38,
        [-4,36,-37,39]);
      path(hatDark,0,-35,36, [-38,13,-15,8], [-25,20,-21,35]);
      path(null,2,-12,33, [-11,14,0,6]);
      path(hatHi,0, 2,11, [9,5,24,16], [15,14,7,17]);
      oval(hatDark,-3,5,6,3.3,2);
      if (rear) {
        path(hair,2.8,-15,37, [-12,17,11,17,15,37]);
        path(hatDark,2.4,-17,33,17,32,17,40,-17,41);
        for (let i=-10;i<13;i+=7) oval(ink,i,36.5,1.5,1.5);
      } else {
        const x = turn*25 + 4;
        path(white,0,x-6,26,x-1,14,x+1,20,x+6,18,x+1,29,x-1,24);
        path(hatDark,3.4,-34+turn*29,33, [-2+turn*31,26,35+turn*16,31],
          [43+turn*13,33,39+turn*14,39], [37+turn*11,43,22+turn*12,40],
          [10+turn*16,37,-34+turn*29,39]);
        path(hatHi,0,-18+turn*25,34, [10+turn*22,29,33+turn*16,33],
          [15+turn*19,32,-18+turn*25,36]);
      }
    }
  }

  function eye(x,y,rx,ry,which) {
    const u = (t + who*.74) % 3.84;
    const blink = u > 2.97 && u < 3.1 || u > 3.25 && u < 3.34;
    if (eyes===3) {
      // Oversized black shades with diagonal cut-paper reflections.
      path(ink,2,x-rx-2,y-10,x+rx+1,y-10,x+rx-1,y+5,
        [x+rx-4,y+14,x-3,y+12],[x-rx,y+11,x-rx-2,y-10]);
      path('#565675',0,x-rx,y-8,x+rx-1,y-8,x+rx-2,y+1,x-rx+1,y-1);
      path(white,0,x-rx+3,y-7,x-rx+8,y-7,x-rx+3,y+1);
      path(white,0,x-rx+10,y-7,x-rx+13,y-7,x-rx+5,y+4);
      return;
    }
    if (blink || gesture === 'sleep' || (win && which < 0)) {
      path(null,3.4,x-rx+2,y+2,[x,y-6,x+rx-2,y+2]);
    } else {
      oval('#fffefa',x,y,rx,ry,2.9);
      const px = x + (turn ? 4 : sin(t*1.7) > .45 ? -2 : 2);
      const py = y + (lose || risk ? 4 : win ? -1 : 1);
      oval(ink,px,py,3.8,4.8);
      oval(white,px+1.2,py-1.6,1.3,1.4);
      if (eyes===5) {
        path(skin,2.2,x-rx,y-1,[x-rx,y-ry*1.45,x+rx,y-ry*1.38,x+rx,y+1]);
        path(null,1.8,x-rx*.65,y+ry+1,[x-2,y+ry+6,x+rx*.6,y+ry+2]);
      }
    }
    const dir = which * (lose || risk ? 1 : rival || roll ? -1 : .25);
    const b = y - ry - (which < 0 ? 3.8 : 1);
    path(ink,1.6,x-rx+1,b-dir*5, [x-4,b-5,x+rx-1,b+dir*5],
      x+rx-1,b+dir*5+2, [x,b+1,x-rx+3,b-dir*5+4]);
    if (beard && which < 0) path(skin,0,x-7,b-1,x-5,b-2,x-2,b+6,x-4,b+5);
    if ((look ? eyes===1 : hoop) && !blink) {
      const k=which<0?-1:1;
      path(null,2.6,x+k*(rx-1),y-5,x+k*(rx+3),y-10);
      path(null,2.1,x+k*(rx-3),y-9,x+k*(rx+1),y-14);
    }
    if (eyes===4 && which<0) {
      oval(ink,x-12,y+12,4,5,1.6);
      path(null,3,x-12,y+13,[x-14,y+26,x-22,y+31]);
      for(let i=0;i<5;i++)oval(gold,x-13-i*1.8,y+15+i*3.8,1.7,2,1);
      oval('#fff7b62d',x,y,16.9,17.8,1.9);
      ctx.strokeStyle=gold;ctx.lineWidth=2.9;ctx.stroke();
      ctx.strokeStyle=ink;ctx.lineWidth=1.7;
      ctx.beginPath();ctx.ellipse(x,y,18.3,19.5,0,0,Math.PI*2);ctx.stroke();
      path('#ffffffbb',0,x-13,y+1,x-10,y-9,x-5,y-12,x+1,y-13);
    }
  }

  function face() {
    const mid = turn * 30;
    if (head===9) {
      path(hair,3.6,-37,38,[-50,63,-36,79,-51,98],[-39,100,-34,94],
        [-44,111,-31,117],[-26,103,-16,104],19,110,29,100,
        39,109,39,94,48,98,[39,73,45,29]);
      path(shine,0,-42,46,-40,82,-46,92,-41,88,-36,101,-38,71);
    }
    if (head===4) {
      for(let j=0;j<4;j++) {
        oval(hair,-34-turn*2,43+14*j,16,15,2.9);
        if(!turn)oval(hair,35,43+14*j,15,16,2.9);
      }
    }
    if (head===3 || head===7) {
      path(hair,3.7,-36,37,[-49,49,-46,99],-35,94,-30,103,-22,97,
        14,99,24,102,33,96,[44,93,39,37]);
      path(shine,0,-39,56,-38,87,-42,92);
    }
    path(rear?hair:skin, 3.7, -33,33, [0,11,33,32], [38,39,35,60],
      [35+turn*6,68,34+turn*4,79], [32+turn*6,98,6+turn*14,99],
      [-18+turn*6,102,-29,88], [-36,78,-33,33]);
    if (!rear) {
      path(shade,0,-29,40, [3,45,34,40], 34,45, [-2,43,-23,50],
        [-30,85,0,96], [-25,95,-30,78]);
      path(hair,2, -34,33,-14+turn*20,33, -21+turn*16,53,
        -25+turn*16,46, -29+turn*10,68, -35,67);
      if (!turn) path(hair,2, 22,35, 34,32, 34,65, 29,58, 27,45, 24,49);
    }
    for (let s of [-1,1]) {
      if (turn && s>0) continue;
      const ex = s*34+turn*10;
      oval(skin,ex,67,9,11,3.1);
      path(null,2.2,ex+s*4,65, [ex,59,ex-s*2,69]);
      if (beard && s < 0) oval(gold,ex-1,76,3.6,4,1.7);
      if (hoop) {
        oval(gold,ex,79,4.5,6.5,2.1);
        oval(hair,ex,79,1.8,3.3);
      }
    }
    if (rear) {
      path(hair,3,-31,69, -35,53, -35,36, 34,35, 32,67,
        24,81, 23,75, 9,89, 8,83, -7,88, -6,83, -18,86, -21,78, -26,82);
      path(shine,0,-27,46,21,43, -12,51,-9,48,-28,55);
      cap();
      return;
    }
    if (beard) {
      path(hair,2.2, -27+turn*9,65, [-11+mid*.5,83,mid,75],
        [24+turn*11,76,34+turn*3,67], [39+turn*5,94,17+turn*10,100],
        [1,104,-19,95], [-25,87,-27+turn*9,65]);
    } else {
      oval(blush,-19+turn*23,74,7,4.3);
      if (!turn) oval(blush,21,73,6,3.8);
      if(facial===5) {
        for(let j=0;j<4;j++)oval('#994023',-25+turn*23+j*4,73+j%2*3,1.25,1.25);
        if(!turn)for(let j=0;j<4;j++)oval('#994023',16+j*4,73+j%2*3,1.25,1.25);
      }
      if(facial===1 || (!look && who===6))for (let j=0; j<4; j++) {
        const x=-17+turn*20+j*6;
        const y=87+j*(4-j)*1.1;
        path(null,1.65,x,y,x+1.5,y+2.6);
      }
    }
    if(facial===4) {
      const x=mid*.85;
      path(hair,2.5,x-12,91,[x-5,95,x+9,91],x+5,103,x+2,102,x-6,110,x-7,103);
      path(shine,0,x-7,96,x-2,99,x-5,104);
    }
    if (eyes!==2) {
      if(eyes===3)path(null,4,-29+turn*11,57,-10+turn*22,55,18+turn*14,56);
      if (!side) eye(13+turn*20,58,12.5-turn*3,12.7,1);
      eye(-11+turn*28,59,14,14,-1);
    }
    if (eyes===2) {
      const g=look?hat:who===2?ink:'#683246',gy=60;
      const left=-12+turn*28,right=14+turn*20;
      path(null,3,-30+turn*11,58,left-11,59);
      if(!side){
        path(null,3,left,59,right,59);
        oval(g,right,gy,14-turn*3,15,1.6);
        oval(white,right,gy,11.5-turn*3,12);
        eye(right,gy,11.5-turn*3,12,1);
      }
      oval(g,left,gy,16,16,2);
      oval(white,left,gy,13,13);
      eye(left,gy,13,13,-1);
    }
    cap();
    const mx = mid*.92, my = lose ? 86 : 81;
    ctx.save();
    ctx.translate(mx,my);
    if (side) ctx.scale(.75,1);
    if (lose) {
      path(null,beard?0:3,-11,2, [-2,-6,9,1]);
      if (beard) path(white,0,-11,3, [-2,-8,9,1], [0,-2,-11,3]);
    } else if (risk) {
      path(white,2.3,-12,5,[-10,-5,7,-6,12,4],10,6,-10,7);
      path(null,1.4,-5,1,-4,6,3,6,2,0);
    } else if (roll) {
      oval(ink,0,2,5,6,rival?1.6:0);
      oval('#ff8282',0,5,3.4,2.2);
    } else if (earned) {
      path(white,2.4,-14,-1,[0,3,14,-6],[12,11,-8,11,-14,-1]);
      path(gold,1,-2,1,4,0,4,6,-1,6);
    } else if (win) {
      path(ink,2,-15,-3, [1,0,15,-5], [11,13,-9,13,-15,-3]);
      path(white,0,-11,-1, [3,1,12,-3], 9,1, [-4,5,-11,2]);
      path('#ff8582',0,-6,7, [1,3,7,5], [0,11,-6,7]);
    } else {
      path(white,2.4,-12,-1, [1,1,13,-4], [9,8,-8,7,-12,-1]);
      path(ink,0,-4,0,-1,0,-1,4,-3,3);
    }
    if(facial===3) {
      const myLip=(lose?-11:-6);
      ctx.translate(0,myLip);
      const curl=head===3?9:-5;
      path(hair,2.5,-1,-3,[-10,-9,-14,3,-22,curl],[-15,11,-3,5,0,1],
        [5,6,14,9,19,curl],[11,4,9,-9,-1,-3]);
      path(shine,0,-15,4,[-8,-3,-3,-2],[-9,2,-15,4]);
    }
    ctx.restore();
    const nx = mid + 1;
    path(blush,2.5,nx+1,63, [nx+8,62,nx+11+turn*4,69], [nx+12+turn*3,76,nx-2,73]);
    if (lose) oval('#73ccff',-19+turn*29,74+2*sin(t*7),2.1,3.9,1.4);
  }

  function cashDetails() {
    // Keep the drop and escaping moth inside the result portrait, including
    // in profile. The negative-x side is always the near arm after mirroring.
    if (risk || pockets) {
      const x=(49+turn*3)*space,y=43+17*Math.abs(sin(age*3.1));
      path('#59d4f4',2.8,x,y-16,[x+19,y+5,x+3,y+8],[x-10,y+8,x,y-16]);
      oval(white,x+4,y,2.1,3.4,0,-.42);
    }
    if (pockets && pose.player.money <= Finance.lowCash*.2 && age > .35) {
      const u=Math.min(1,(age-.35)/(cash.duration-.4));
      const x=(-52-9*sin(10*u)-4*u)*space, y=150-112*u+7*sin(21*u);
      const wing=3+6*Math.abs(sin(32*age));
      ctx.save();ctx.translate(x,y);ctx.rotate(.3*sin(12*u));
      ctx.globalAlpha*=Math.min(1,u*10,(1-u)*8);
      oval('#fff3bf',-5,-3,wing,5.5,2.2,.64);
      oval('#fff3bf',5,-3,wing,5.5,2.2,-.64);
      oval(ink,0,0,3,6);
      path(null,1.7,-4,-10,0,-4,4,-10);
      ctx.restore();
    }
    if (earned && reach) {
      const x=47*space,y=58, r=reach*(9+4*sin(11*age));
      path(gold,2,x,y-r*1.4,x+3,y-3,x+r,y,x+3,y+3,x,y+r*1.4,x-3,y+3,x-r,y,x-3,y-3);
    }
  }

  if (turn || cos(a) >= 0) { leg(1); leg(-1); }
  else { leg(-1); leg(1); }
  ctx.save();
  ctx.translate(lean,bob);
  if (turn || rear) arm(1);
  if (rear) arm(-1);
  body();
  if (!turn && !rear) arm(1);
  if (!rear) arm(-1);
  ctx.translate(turn * (2 + 2 * walk),95 + breathe*.6 + (lose?3:0));
  ctx.rotate(.16*dance + (gesture === 'sleep' ? .35 : 0) + (lose ? .13 : win ? -.10 : -.02) + .027*sway + .012*breathe);
  ctx.translate(0,-95);
  face();
  ctx.restore();
  if(cash) cashDetails();
  ctx.restore();
}
