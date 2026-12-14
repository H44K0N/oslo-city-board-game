// Cutout puppets. The ground is at local y=0, the crown at about y=-200.
function drawActor(ctx, who, pose = {}) {
  const rival = who === 1, view = pose.view || 'front', rear = view === 'back';
  const turn = view.endsWith('3') ? .63 : /^(left|right)$/.test(view) ? 1 : 0;
  const side = turn === 1;
  const t = pose.time || 0, a = pose.phase || 0, walk = pose.walk || 0;
  const win = pose.mood === 'happy', lose = pose.mood === 'sad', roll = pose.mood === 'roll';
  const sin = Math.sin, cos = Math.cos, max = Math.max;
  const ink = '#191829', white = '#fff9e6', trim = '#cec4be';
  const skin = rival ? '#c37c50' : '#ffb684', shade = rival ? '#905039' : '#e07b5d';
  const blush = rival ? '#ac593c' : '#fa886e', hair = rival ? '#271e30' : '#763a24';
  const coat = rival ? '#1bb7ad' : '#ff572c', dark = rival ? '#087380' : '#ca3629';
  const high = rival ? '#88ebc7' : '#ffa75f', hat = rival ? '#9651f2' : '#3065ee';
  const hatDark = rival ? '#5630a5' : '#213cb4', hatHi = rival ? '#cf94ff' : '#72b9ff';
  const pants = rival ? '#373451' : '#323142', gold = '#ffcb40';

  ctx.save();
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
  const pop = win ? max(0, sin(t * 9.3)) : 0;
  const sway = sin(a) * walk * (rear ? -1 : 1);
  const bob = 1.1 * breathe + 1.7 * cos(2 * a) * walk + (lose ? 3 : 0) - 4 * pop;
  const lean = 2 * turn * walk + 2.4 * (1-turn) * sway + (roll ? 1.8 * sin(19*t) : 0);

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
    path(coat, 0, -10,-12, -4,-14, 4,-7, -10,-6);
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
      path('#53516b', 0, hip-9,hy+4, hip-6,hy+4, knee-6,ky-3, knee-8,ky-1);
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
    const shadeArm = (turn && s > 0) || rear;
    // A rounded strip using the local normals keeps the cuff on the wrist.
    const upper = Math.atan2(elbowY - shoulderY, elbowX - shoulderX);
    const lower = Math.atan2(handY - elbowY, handX - elbowX);
    function sleeve(x, y, endX, endY, angle, r, half) {
      const l = Math.hypot(endX - x, endY - y);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      path(shadeArm ? dark : coat, 3.2, 0,-r, [l*.5,-r-2,l,-r+1],
        [l+r,-r+1,l+r,r-1,l,r-1], [l*.5,r+2,0,r],
        [-r*1.25,r,-r*1.25,-r,0,-r]);
      if (!shadeArm && half) path(high, 0, -4,6, [-4,10,10,8], 10,5, [4,7,-4,6]);
      ctx.restore();
    }
    const wristX = handX - cos(lower)*9, wristY = handY - sin(lower)*9;
    sleeve(shoulderX,shoulderY,elbowX,elbowY,upper,12,true);
    sleeve(elbowX,elbowY,wristX,wristY,lower,10,false);
    ctx.save();
    ctx.translate(handX,handY);
    ctx.rotate(lower);
    path(ink, 2, -12,-9, -5,-8, -5,8, -12,9);
    path(skin, 2.9, -5,-7, [3,-10,8,-6], [11,-3,8,3], [6,10,-5,7]);
    path(skin, 2.4, -4,5, [4,3,4,7], [3,11,-3,8]);
    path(null, 1.6, 8,-3, 5,-3);
    ctx.restore();
  }

  function body() {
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
    path(rival?white:dark, 3, -30,92, [-20,85,23,88],
      [33,88,31,101], [12,110,-15,106], [-31,104,-30,92]);
  }

  function cap() {
    if (!rival) {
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
    if (blink || (win && which < 0)) {
      path(null,3.4,x-rx+2,y+2,[x,y-6,x+rx-2,y+2]);
    } else {
      oval('#fffefa',x,y,rx,ry,2.9);
      const px = x + (turn ? 4 : sin(t*1.7) > .45 ? -2 : 2);
      const py = y + (lose ? 4 : win ? -1 : 1);
      oval(ink,px,py,3.8,4.8);
      oval(white,px+1.2,py-1.6,1.3,1.4);
    }
    const dir = which * (lose ? 1 : rival || roll ? -1 : .25);
    const b = y - ry - (which < 0 ? 3.8 : 1);
    path(ink,1.6,x-rx+1,b-dir*5, [x-4,b-5,x+rx-1,b+dir*5],
      x+rx-1,b+dir*5+2, [x,b+1,x-rx+3,b-dir*5+4]);
    if (rival && which < 0) path(skin,0,x-7,b-1,x-5,b-2,x-2,b+6,x-4,b+5);
  }

  function face() {
    const mid = turn * 30;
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
      if (rival && s < 0) oval(gold,ex-1,76,3.6,4,1.7);
    }
    if (rear) {
      path(hair,3,-31,69, -35,53, -35,36, 34,35, 32,67,
        24,81, 23,75, 9,89, 8,83, -7,88, -6,83, -18,86, -21,78, -26,82);
      path(rear&&rival?'#4e3642':'#a6582e',0,-27,46,21,43, -12,51,-9,48,-28,55);
      cap();
      return;
    }
    if (rival) {
      path(hair,2.2, -27+turn*9,65, [-11+mid*.5,83,mid,75],
        [24+turn*11,76,34+turn*3,67], [39+turn*5,94,17+turn*10,100],
        [1,104,-19,95], [-25,87,-27+turn*9,65]);
    } else {
      oval(blush,-19+turn*23,74,7,4.3);
      if (!turn) oval(blush,21,73,6,3.8);
      for (let j=0; j<4; j++) {
        const x=-17+turn*20+j*6;
        const y=87+j*(4-j)*1.1;
        path(null,1.65,x,y,x+1.5,y+2.6);
      }
    }
    if (!side) eye(13+turn*20,58,12.5-turn*3,12.7,1);
    eye(-11+turn*28,59,14,14,-1);
    cap();
    const mx = mid*.92, my = lose ? 86 : 81;
    ctx.save();
    ctx.translate(mx,my);
    if (side) ctx.scale(.75,1);
    if (lose) {
      path(null,rival?0:3,-11,2, [-2,-6,9,1]);
      if (rival) path(white,0,-11,3, [-2,-8,9,1], [0,-2,-11,3]);
    } else if (roll) {
      oval(ink,0,2,5,6,rival?1.6:0);
      oval('#ff8282',0,5,3.4,2.2);
    } else if (win) {
      path(ink,2,-15,-3, [1,0,15,-5], [11,13,-9,13,-15,-3]);
      path(white,0,-11,-1, [3,1,12,-3], 9,1, [-4,5,-11,2]);
      path('#ff8582',0,-6,7, [1,3,7,5], [0,11,-6,7]);
    } else {
      path(white,2.4,-12,-1, [1,1,13,-4], [9,8,-8,7,-12,-1]);
      path(ink,0,-4,0,-1,0,-1,4,-3,3);
    }
    ctx.restore();
    const nx = mid + 1;
    path(blush,2.5,nx+1,63, [nx+8,62,nx+11+turn*4,69], [nx+12+turn*3,76,nx-2,73]);
    if (lose) oval('#73ccff',-19+turn*29,74+2*sin(t*7),2.1,3.9,1.4);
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
  ctx.rotate((lose ? .13 : win ? -.10 : -.02) + .027*sway + .012*breathe);
  ctx.translate(0,-95);
  face();
  ctx.restore();
  ctx.restore();
}
