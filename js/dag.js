// Due-Dag. The caller chooses the background and scales this 100 × 100 portrait.
const dagStill = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
function drawDag(ctx, t = 0, talking = true, tier = 0) {
  if (dagStill?.matches) t=0;
  const ink='#191829', white='#fffdf4', gold='#ffbf25', gray='#9894bb';
  const sin=Math.sin, wave=t*25+.68*sin(t*11);
  const rich=tier===2;
  const check=rich ? Math.min(1,Math.max(0,.55+sin(t*2.8+.7))) : 0;
  const lift=check*check*(3-2*check);
  const speech=talking ? Math.pow((1+sin(wave))/2,1.2)*(.76+.24*sin(t*8)) : 0;
  const rise=talking ? 1.1*sin(t*10)-speech*1.1 : .75*sin(t*2.7);
  const blink=(t+1.22)%3.7;
  const closed=(blink>3.03 && blink<3.16) || (blink>3.26 && blink<3.32);
  ctx.save();
  ctx.lineJoin=ctx.lineCap='round';
  function paint(d,fill,width,edge=ink) {
    if(fill) {ctx.fillStyle=fill;ctx.fill(d)}
    if(width) {ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke(d)}
  }
  function p(path,fill,width=3,edge=ink) {paint(new Path2D(path),fill,width,edge)}
  function e(x,y,rx,ry,fill,width=0,angle=0) {
    const d=new Path2D();
    d.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
    paint(d,fill,width);
  }

  p('M6 105Q4 78 21 67L25 47L73 46L74 61Q94 79 94 105Z',rich?'#233254':tier===1?gray:'#a34936',3.6);
  if(rich){
    // Tailoring, silk tie and pocket square.
    p('M34 67L61 104L73 63Z',white,2.6);
    p('M49 71L65 71L60 80L66 93L59 102L52 96L55 80Z','#d33148',2);
    p('M25 60L16 76L30 75L27 82L57 105Z M74 60L82 73L73 74L77 80L60 104Z','#425978',2.8);
    p('M73 87L77 81L81 84L85 82L85 88Z',white,1.8);
  }else if(tier===1){
    // The first commission buys a ridiculous chain with a landlord's key.
    p('M8 99Q5 82 25 72L44 91Q23 84 21 102Z','#77739e',0);
    p('M4 105Q5 81 22 77Q26 83 15 91Q29 84 25 98L24 104Z','#b5b1d4',2.8);
    p('M25 64Q51 98 77 66',null,7.5);
    for(let i=0;i<12;i++) {
      const x=i/11;
      e(25+52*x,64+2*x+65*x*(1-x),3.8,2.9,gold,1.25,1.7-3.1*x);
    }
    p('M50 87L59 94L56 98L53 95L50 96L47 87Z',gold,1.9);
    e(50,84,6.3,6.3,gold,2);
    e(50,84,2.6,2.6,ink);
    p('M29 70L32 74M37 78L41 80M64 79L68 77',null,1.8,white);
  }else{
    // A frayed coat, mended with someone else's thread.
    p('M13 77L11 61L23 56L49 88L77 59L85 69L83 80L71 78L53 103L26 78Z','#d6774d',3.2);
    p('M34 86L22 90M24 85L27 93M29 84L32 91',null,2,white);
    p('M44 85L41 97M59 85L61 93',null,2.2,ink);
  }

  ctx.save();
  ctx.translate(0,2+rise);
  p('M15 64Q25 56 21 38Q20 15 39 12L33 5Q42 4 48 11L51 6L55 12Q76 12 77 30Q78 49 73 55L77 67Q72 73 65 69Q59 82 54 73Q42 82 39 71Q27 77 27 67Q19 71 15 64Z',gray,3.7);
  p('M24 47Q35 61 53 58L72 55L77 67Q72 73 65 69Q59 82 54 73Q42 82 39 71Q27 77 27 67Q19 71 15 64L21 55Z','#715797',2.6);
  p('M21 62L26 54L34 58L38 57L45 62L35 60L34 64L29 59Z','#8dd4be',0);
  p('M23 45L25 47M24 41L27 43M33 51L36 52',null,1.6);

  if(closed){
    p('M29 39Q40 30 53 39 M57 37Q65 28 76 36',null,3.8);
  }else{
    const glance=rich?4-9*lift:sin(t*2.1)>.59?-3:2,down=5.1*lift;
    e(66,35,12.3,13,'#ffe824',3.2,-.15);
    e(41.6,36,15.2,15.9,white,3.4,.12);
    e(42+glance,36+down,4.8,5.4,ink);
    e(65+glance,37+down,3.8,4.35,ink);
    e(43.3+glance,34+down,1.55,1.6,white);
    e(66+glance,35.5+down,1.2,1.2,white);
    if(rich)p('M27 35Q28 19 43 20Q54 21 56 33Z M55 33Q56 21 67 22Q77 22 78 36Z',gray,2.5);
    p('M34 53Q40 56 45 53',null,1.7);
  }
  ctx.save();
  ctx.translate(0,1.1*sin(t*3)-(talking?1.9*speech:0));
  p('M25 24Q33 9 48 16Q34 15 25 24Z',ink,2);
  ctx.restore();
  p('M57 19L78 22Q70 28 57 22Z',ink,2.2);
  if(tier===0){
    p('M17 23Q15 6 35 3Q60 -3 72 12L68 17Z','#226067',3.2);
    p('M15 19Q39 7 73 11L74 18Q42 15 16 30Z','#358c88',3);
    p('M22 19L24 25M29 16L31 22M36 14L38 19M44 13L45 18M52 12L53 17M61 12L61 17',null,1.7);
    p('M18 20L30 15L34 25L22 30Z','#f6ce91',2.2);
    p('M23 20L29 25M27 19L24 26',null,1.7);
  }else if(rich){
    p('M19 31Q18 20 10 15L24 15L17 7L36 9L30 2Q68 -1 76 17L54 14Q39 12 32 21L29 17Z','#282639',2.5);
    p('M37 7Q50 4 64 10M29 12L34 12',null,2.2,'#8987a8');
  }

  // The beak hinges at the left corner. The cigarette rides on its upper lip.
  const gap=speech*11;
  p('M47 52L76 52Q75 '+(59+gap)+' 64 '+(60+gap)+'Q50 61 47 52Z',ink,2);
  if(gap>3){
    e(63,57+gap*.71,6.5,2.6,'#ff7682',0,-.1);
    p('M52 52L58 52L58 58L54 58Z',gold,1.2);
  }
  ctx.save();
  ctx.translate(47,53);ctx.rotate(.07+.40*speech);
  p('M0 0Q8 6 27 2Q14 18 0 0Z','#ef7521',2.6);
  ctx.restore();
  ctx.save();
  ctx.translate(64,52);ctx.rotate(.25+.05*sin(t*6)-speech*.065);
  p('M0 -2L29 -2L29 4L0 4Z',white,2.6);
  p('M0 -1L8 -1L8 3L0 3Z','#e99947',0);
  p('M23 -2L29 -2L29 4L23 4Z','#ef402d',1.7);
  e(26,.5,1.4,1.4,gold);
  ctx.restore();
  ctx.save();ctx.translate(90,55);ctx.rotate(.048*sin(t*2.3));
  p('M0 -1C-9 -11 5 -10 -4 -18Q-11 -24 -4 -31Q-4 -26 0 -23C11 -15 -3 -9 0 -1Z','#fff7dc',1.9);
  ctx.restore();
  p('M47 52Q54 42 65 45Q74 46 79 55Q70 52 59 54Q54 56 47 52Z','#ff981f',3);
  p('M54 50Q58 46 63 47',null,2,white);
  e(67.5,49.4,2.2,1.1,ink,0,.45);
  ctx.restore();
  if(rich){
    // Keep the dial inside the circular crop even at the bottom of the gesture.
    ctx.save();
    ctx.translate(30-6*lift,79-11*lift);ctx.rotate(-.12-.24*lift);
    p('M-24 29L-26 -6L-11 -11L-5 12Z','#233254',3);
    p('M-15 -10L-8 -10L-6 10L-14 13Z',white,2.4);
    p('M4 -7Q16 -10 20 -7L19 -4Q27 -6 24 0L21 3Q23 11 5 10Z',gray,2.8);
    p('M-9 -15L7 -15L8 16L-8 16Z',gold,2.8);
    e(0,0,13.4,13.4,gold,3);
    e(0,0,8.5,8.5,white,2.2);
    p('M0 -5L0 0L5 2',null,2.8);
    if(lift>.88)p('M-10 -20L-8 -13L-2 -11L-8 -9L-10 -3L-12 -9L-18 -11L-12 -13Z',white,1.3);
    ctx.restore();
  }
  ctx.restore();
}
