// Pavement signs share the street's local axes. Prices come from the displayed
// game state, so a roll cannot reveal a new owner or a city event ahead of time.
'use strict';
window.OsloSigns=(()=>{
 const ink='#191829',paper='#fff6db',gold='#ffca37',red='#c43340',teal='#217168';
 const quiet=matchMedia('(prefers-reduced-motion: reduce)');
 const panels=[],owners=[],sales=[];
 const money=n=>n.toLocaleString('nb-NO').replace(/\s/g,' ')+' kr';
 const types=['LOT','TENT','HOUSE','FLATS','HOTEL'];
 // The printed artwork includes the numbers. Scale its frame once in world
 // space so the lettering, posts and shadow all grow in the same proportion.
 const scale=1.35,left=-2.96,ridge=22.65,width=3.02;
 const margin=2.6*scale;
 // Each printed face has its own silhouette. All three rows keep a common
 // reading order so that price, rent and the building survive a quick pan.
 function print(c,slug,main,heading,foot,event){
  const g=c.getContext('2d');
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);
  g.setTransform(1.5,0,0,1.5,246,42);
  g.lineJoin='round';g.lineCap='round';g.textAlign='center';g.textBaseline='middle';
  function stroke(col,w){if(col){g.strokeStyle=col;g.lineWidth=w;g.stroke()}}
  function fill(col,line,w){if(col){g.fillStyle=col;g.fill()}stroke(line,w)}
  function box(x,y,w,h,r,col,line=ink,l=5){
   g.beginPath();g.roundRect(x,y,w,h,r);fill(col,line,l)
  }
  function dot(x,y,r,col,line=ink,l=3){
   g.beginPath();g.arc(x,y,r,0,Math.PI*2);fill(col,line,l)
  }
  function path(pts,col=null,line=ink,l=4){
   g.beginPath();g.moveTo(pts[0],pts[1]);
   for(let j=2;j<pts.length;j+=2)g.lineTo(pts[j],pts[j+1]);
   if(col)g.closePath();
   fill(col,line,l)
  }
  function awning(a,b){
   for(let j=0;j<11;j++){
    const x=-154+j*28;
    path([x+4,-10,x+24,-10,x+28,5,x+24,11,x+4,11,x,5],j%2?a:b,ink,3)
   }
  }
  function screws(col){
   for(const x of [-133,133])for(const y of [14,158]){
    dot(x,y,5.4,col,ink,2.5);path([x-2,y+2,x+2,y-2],null,ink,2)
   }
  }
  function brass(x,y,w,h){
   const shine=g.createLinearGradient(x,y,x+w,y+h);
   for(const [offset,col] of [[0,'#bc782c'],[.31,'#f0bc52'],[.44,'#ffe697'],[.68,'#dfa23c'],[1,'#ab5e21']])shine.addColorStop(offset,col);
   return shine
  }
  function slab(face,rim,rule,curve=10){
   box(-150,0,300,173,curve,rim,ink,6);
   box(-141,9,282,155,Math.max(1,curve-4),face,rule,3)
  }
  const hand='"Comic Sans MS", "Trebuchet MS", cursive',heavy='Impact, "Arial Black", Arial, sans-serif';
  let text=ink,feature=red,font=heavy,body=paper,top=34;
  switch(slug){
   case 'brugata':
    // Salvaged cardboard, one torn corner and strips of masking tape.
    g.rotate(-.035);body='#e6b370';font=hand;feature='#933525';
    path([-151,5,-47,-1,-36,4,148,0,145,77,151,83,147,159,101,168,-94,176,-99,168,-111,175,-151,169,-146,115,-152,80],body,ink,6);
    for(let j=0;j<14;j++)path([-145,12+j*11,139,6+j*11],null,'#91512142',2);
    path([89,4,133,-12,148,15,102,29],'#fff1c7d9','#9a6835',2);
    path([-152,127,-106,154,-118,175,-160,152],'#fff1c7d9','#9a6835',2);
    path([-148,5,-122,8,-146,32],'#b67437',ink,3);
    break;
   case 'vaterland':
    slab('#f9dd99','#ac463d',ink,6);feature='#862936';
    for(const side of [-1,1]){
     const x=side*127;
     for(let j=0;j<8;j++)path([x,17+j*18,x,23+j*18],null,'#9b5235',3);
     dot(side*145,87,10,ink,null)
    }
    break;
   case 'gronland':
    body='#fff1bc';slab(body,'#508440',ink,6);awning('#258452','#fff7cd');top=36;
    for(const x of [-121,121]){dot(x,145,11,'#db4728');path([x-5,133,x+2,129,x+8,133],'#539b44')}
    break;
   case 'toyen':
    body='#e7f3b3';feature='#1e5e42';slab(body,'#529663','#377054',24);
    for(const d of [-1,1]){
     path([d*116,43,d*119,23,d*137,15,d*135,34],'#619549',feature,3);
     path([d*116,43,d*128,28],null,feature,3)
    }
    break;
   case 'storgata':
    body='#fff4cb';slab(body,'#5599c8',ink,15);feature='#244776';
    for(const x of [-117,117]){
     box(x-14,20,28,27,4,red,ink,2);
     path([x-8,28,x+8,28,x,28,x,41],null,paper,4)
    }
    break;
   case 'torggata':
    body='#462743';text=paper;feature='#ffbb3e';slab(body,red,gold,14);
    for(const x of [-130,130])for(let j=0;j<6;j++)dot(x,23+25*j,5,j===1&&x<0?'#723651':gold,null);
    break;
   case 'thorvald-meyers':
    body='#233f3a';font=hand;text='#fffce0';feature='#adf2da';
    slab(body,'#a6683d','#5a3631',4);
    for(const [x,y] of [[-131,29],[-122,21],[117,149]])path([x,y,x+13,y-4],null,'#f6f2ce78',3);
    path([-111,151,-101,141,-96,147,-87,139],null,'#faf0b380',2);
    break;
   case 'markveien':
    g.rotate(.024);body='#ffe7c8';font=hand;feature='#983756';
    path([-147,6,119,2,150,33,148,139,117,171,-152,173],body,ink,6);
    dot(127,40,9,'#8f464f');
    path([125,38,141,10,124,-11,100,-6],null,'#69413a',4);
    for(let x=-129;x<110;x+=16)path([x,161,x+6,161],null,feature,2);
    break;
   case 'st-hanshaugen':
    body='#174b47';text=paper;feature='#ffd675';
    path([-149,170,-149,25,-112,25,-87,4,88,4,111,25,149,25,149,170],body,ink,6);
    path([-138,156,-138,37,-105,37,-81,14,81,14,105,37,138,37,138,156,-138,156],null,feature,3);
    top=36;break;
   case 'bislett':
    body='#262336';text='#fafadc';feature='#ffcc48';slab(body,'#bc3d39',paper,4);
    for(let j=0;j<7;j++)for(let k=0;k<2;k++){
     box(-64+j*18,-14+k*8,18,8,0,(j+k)%2?paper:ink,ink,1)
    }
    break;
   case 'majorstuen':
    body='#fffaf0';feature='#1b5a84';slab(body,paper,feature,4);
    path([-142,0,-142,-14,142,-14,142,0],'#c0dee8');
    for(let x of [-117,117])dot(x,-5,4,ink,null);
    break;
   case 'frogner':
    body=brass(-150,0,300,175);feature='#541e1b';text='#251d27';
    slab(body,'#85532e','#ffe9a7',18);screws('#f8dd8e');
    for(const d of [-1,1])path([d*93,30,d*108,30,d*116,21],null,feature,3);
    break;
   case 'karl-johan':
    body='#742336';feature='#ffdb77';text=paper;
    slab(body,brass(-147,6,295,143),'#e1ad55',15);
    path([-27,4,-36,-19,-12,-9,0,-24,13,-9,34,-19,26,4],gold);
    for(const d of [-1,1])path([d*111,33,d*116,24,d*121,33,d*116,42],gold,null);
    break;
   case 'aker-brygge':
    body='#244564';text=paper;feature='#8cecdd';slab(body,'#ae7145',ink,8);
    for(const x of [-115,115]){
     dot(x,28,6,body,paper,3);
     path([x,34,x,49,x-10,42,x,49,x+10,42],null,paper,3)
    }
    break;
   case 'tjuvholmen':
    body='#f8faf3';feature='#125266';
    path([-150,0,150,0,150,173,-150,173],body,ink,6);
    path([-148,64,-148,2,-79,2],'#e9673f',null);
    path([148,91,148,170,103,170],'#2b9dae',null);
    dot(123,31,11,'#dd9627',null);
    break;
   case 'barcode':
    body='#172239';text='#91ffeb';feature='#d6f8ff';font='Consolas, "Courier New", monospace';
    slab(body,'#404865','#5cebd7',6);
    for(const d of [-1,1])for(let j=0;j<4;j++){
     const x=d*(100+j*8);
     path([x,21,x,42],null,j%2?'#5cebd7':feature,j%2?6:3)
    }
    for(let y=47;y<155;y+=6)path([-138,y,138,y],null,'#77eaff21',1.6);
    break;
   default:slab(paper,'#d19a62',ink)
  }
  function line(value,y,size,col,max,f=heavy){
   g.font='900 '+size+'px '+f;g.fillStyle=col;g.fillText(value,0,y,max)
  }
  line(heading,top,34,feature,189);
  line(main,86,65,text,232,font);
  if(event){
   box(-115,119,230,39,7,gold,ink,3);line(foot,140,34,ink,213)
  }else line(foot,139,35,text,218);
 }
 // Invalidate a single print when the quote changes, including pair bonuses
 // and short-lived city modifiers. Never cache a player or an entire snapshot.
 function face(i,info,bid,modifier){
  const {q,owner,rent,pr}=info;
  const mortgage=pr?.mortgaged,alert=modifier&&!mortgage;
  const heading=mortgage?'MORTGAGED':owner?'RENT':bid?(bid.bid?'TOP BID':'BIDS FROM'):'FOR SALE';
  const value=owner?rent:bid?(bid.bid||bid.min):q.price;
  const foot=mortgage?'NO RENT':owner?(alert?'Rent '+(modifier>0?'+':'')+modifier+'%':types[pr.level||0]):'Rent '+money(rent);
  const key=heading+'|'+value+'|'+foot+'|'+!!alert;
  if(panels[i]?.key!==key){
   const c=panels[i]?.c||document.createElement('canvas');
   if(!panels[i]){c.width=492;c.height=321}
   print(c,q.slug,money(value),heading,foot,alert);
   panels[i]={key,c}
  }
  return panels[i].c
 }
 // Two brass posts, the obligatory red rope and a very well paid doorman.
 // His cutout is rooted just in front of the right-hand hotel footprint.
 function doorman(e,i){
  const u=i+.31,r=23.66;
  e.add(e.quay(u,r),(x,y,z)=>{
   if(z<14||y-z*2.6>e.H)return;
   const {ctx:g,shape:p,ellipse:o,roundBox:b}=e;
   g.save();e.stand(u,r);g.scale(.01,.01);
   o(2,0,76,9,'#36253a44');
   p([[-33,-91],[-29,-13],[-41,-9],[-41,0],[-6,0],[-2,-58],[6,0],[43,0],[42,-10],[27,-16],[34,-86]],'#242338',ink,5);
   p([[-42,-130],[-40,-59],[40,-60],[41,-108],[49,-73],[68,-75],[55,-133],[19,-149],[-22,-149],[-54,-133],[-73,-97],[-52,-90]],'#34344b',ink,5);
   o(59,-70,10,13,paper,ink,4);
   p([[-29,-145],[1,-90],[30,-144]],paper,ink,4);
   p([[-17,-143],[0,-136],[16,-143],[15,-125],[0,-132],[-17,-125]],red,ink,4);
   for(const y of [-87,-72])o(2,y,3,3,gold);
   o(0,-177,39,36,'#dc9066',ink,5);
   p([[-39,-181],[-21,-192],[12,-190],[30,-176],[39,-163],[44,-193],[27,-210],[-14,-211],[-42,-201]],'#613f38',ink,4);
   b(-36,-221,72,26,8,'#a32a39',ink,5);
   b(-47,-205,85,9,4,gold,ink,4);
   p([[-30,-182],[-15,-177]],null,ink,5);p([[-2,-177],[15,-182]],null,ink,5);
   for(const a of [-21,5])o(a,-171,3,4,ink);
   p([[-8,-163],[-22,-165],[-32,-155],[-8,-158],[17,-154],[6,-165]],'#462d31',ink,3);
   p([[-11,-151],[-4,-149],[5,-152]],null,ink,3);
   g.save();g.translate(-67,-109);g.rotate(-.14);
   b(-23,-37,45,62,6,'#5d6172',ink,5);
   b(-17,-31,33,20,3,'#8bfbb3',ink,3);
   for(let k=0;k<3;k++)for(let j=0;j<3;j++)b(-15+11*k,-5+j*9,7,5,1,j===2?[red,gold,'#66ec9f'][k]:paper,null);
   o(-21,17,11,13,paper,ink,4);g.restore();
   const rope=[[-102,-56],[-81,-38],[-47,-31],[5,-41],[52,-31],[85,-39],[110,-59]];
   p(rope,null,ink,11);p(rope,null,red,6);
   for(const a of [-101,110]){
    b(a-4,-57,8,59,2,'#daa13e',ink,3);b(a-14,-4,28,7,3,'#dfa64a',ink,3);
    o(a,-59,10,10,gold,ink,3);o(a-2,-63,3,3,paper)
   }
   g.restore()
  },1.6)
 }
 function pennant(e,i,col,t,height){
  const rise=e.clamp((t-380)/520);
  if(!rise)return;
  const h=height+1.13*(1-(1-rise)**3+.09*Math.sin(Math.PI*rise));
  const pole=left-1.24*scale;
  const p=(x,y)=>e.quay(i,ridge,h+y*rise,pole+x);
  const w=e.clamp(e.cam.f/e.screen(p(0,0))[2]*.055,1,3);
  const wave=quiet.matches?0:.08*Math.sin(e.tm*3.7+i);
  e.poly([e.quay(i,ridge,height-.22,pole),p(0,0)],null,ink,w*1.62);
  e.poly([p(0,-.05),p(1.63,wave),p(1.32,-.41+wave),p(1.63,-.8+wave),p(0,-.87)],col,ink,w);
  e.poly([p(.18,-.05),p(.18,-.85)],null,paper,w*.87);
  e.poly([p(.69,-.19),p(.88,-.45),p(.66,-.68),p(.44,-.44)],paper,ink,w*.62)
 }
 function stamp(e,t){
  if(t<800||t>1760)return;
  const g=e.ctx;
  g.save();g.translate(0,83);g.rotate(-.18);
  g.globalAlpha*=Math.min(1,(t-800)/100,(1760-t)/240);
  const k=quiet.matches?1:1+.9*e.clamp((900-t)/100)**2-.076*e.clamp((1080-t)/180);
  g.scale(k,k);
  e.roundBox(-125,-43,250,86,7,paper,red,8);
  e.roundBox(-116,-33,232,66,3,'#0000',red,2.5);
  e.label('SOLGT',0,2,67,red,null,0,210);g.restore()
 }
 // At map scale a full print is narrower than a fingernail. Keep one price
 // on a small ticket anchored to the same lot. The full inspection remains
 // available on hover, including for streets seen edge-on.
 function tag(e,i,info,bid,event,t,z,s){
  const {owner,rent,q,pr}=info;
  // The long axis of a ticket is horizontal on the map. Move side-street
  // tickets away from the name band and downstage of occupied pawn slots.
  const axis=e.cam.yaw-e.road(i).a,side=Math.sin(axis);
  const across=side*side,occupied=side<0&&s.players.some(p=>!p.bankrupt&&p.pos===i);
  const offset=-2.06+(occupied?3.7*across:0);
  const [x,y]=e.screen(e.quay(i,22.35+1.6*across,.12,offset));
  if(x<0||x>e.W||y<0||y>e.H)return;
  const sold=t>=900&&t<1560;
  const available=!sold&&!owner&&!bid;
  const value=sold?'SOLGT':pr?.mortgaged?'BANK':available?'"'+q.price+'"':String(owner?rent:bid.bid||bid.min);
  const size=e.clamp(z*.97,9,16)*scale,w=Math.min(size*(value.length*.58+1),e.clamp(z*4.2,26,69)*scale);
  // Keyline the white figures so they also read on the white sale ticket
  // and on bright player colours. Keep the permanent district band visible.
  const fill=available?'#ffffff':sold?red:owner?owner.color:paper;
  const outlined=available||!!owner;
  const digits=owner&&event&&!sold?gold:outlined?'#ffffff':ink;
  e.roundBox(x-w/2,y-size*.72,w,size*1.44,2.4*scale,fill,ink,1.25*scale);
  e.label(value,x,y+.4*scale,size,digits,outlined?ink:null,size*.21,w-4*scale)
 }
 function place(e,s,info){
  const {q,owner,pr}=info,i=q.idx;
  const {ctx:g,quay,poly,screen,cam}=e;
  // Ignore a restored game, a trade and a building change. Only an actual
  // transition from an unowned lot to a signed deed gets the sale animation.
  const seat=s.phase==='playing'?(owner?.id??null):undefined;
  if(owners[i]!==seat){
   sales[i]=owners[i]===null&&seat!=null?performance.now():undefined;
   owners[i]=seat
  }
  const age=sales[i]==null?Infinity:performance.now()-sales[i];
  if(age>1760)sales[i]=undefined;
  if(q.slug==='karl-johan')doorman(e,i);
  const base=quay(i,ridge,0,left);
  // Use one decision for both ends of this lot. When the rent ticket
  // carries the owner's colour the curb marker could obscure the next lot.
  const small=e.camAmount>=.9||cam.f<20*screen(base)[2];
  // Fold the sign down when other players occupy the narrow left slot.
  // The faces of a crowd should remain visible above the price.
  const crowded=s.players.filter(p=>p.pos===i&&!p.bankrupt).length>2;
  const height=crowded?1.02:1.77;
  if(owner&&!small){
   e.add(base,(x,y,z)=>{
    if(y-z*3.3*scale<=e.H&&y+z*scale>=0)pennant(e,i,owner.color,age,height*scale)
   },margin,crowded?2.45:.02);
   e.add(quay(i,22.18,.04,3.46),(x,y,z)=>{
    const k=e.clamp(z*.71,5,32)*1.5;
    g.save();g.translate(x,y);g.scale(k,k);g.rotate(-.07);
    e.roundBox(-.82,-1.39,1.73,1.7,.23,ink,null);
    e.roundBox(-.87,-1.48,1.73,1.7,.22,owner.color,ink,.105);
    g.restore()
   },2.1,-.55)
  }
  e.add(base,(x,y,z,d)=>{
   if(d<1.6||y-z*3.3*scale>e.H||y+z*scale<0)return;
   const bid=s.auction?.idx===i?s.auction:null;
   const event=s.cityEvent?.group===q.group&&!pr?.mortgaged?s.cityEvent.percent:0;
   const dir=e.road(i),depth=(cam.x-base[0])*dir.s+(cam.z-base[1])*dir.c;
   const side=depth<0?-1:1;
   const at=(dx,h,r=0)=>quay(i,ridge+r*scale,h*scale,left+dx*scale);
   const stroke=e.clamp(z*.052,.8,3.4)*scale;
   if(!small){
    poly([at(-1.57,.02,-.72),at(1.53,.02,-.78),at(1.72,.02,.55),at(-1.45,.02,.68)],'#311d3754',null);
    // The two sides of the A-frame meet at the hinge. Switch to its
    // opposite print when the lens crosses the street, never mirror type.
    // Inset the legs to keep both feet on the street's own paving.
    for(const dx of [-1.26,1.26]){
     poly([at(dx,0,-.73),at(dx,height),at(dx,0,.73)],null,ink,stroke*2);
     poly([at(dx,.03,-.73),at(dx,height),at(dx,.03,.73)],null,'#bc8157',stroke*.9);
     poly([at(dx,.69,-.45),at(dx,.69,.45)],null,ink,stroke)
    }
   }
   // Project the horizontal and downslope edges of the printing surface.
   // Its local width foreshortens exactly as the road does while orbiting.
   const a=screen(at(0,height)),b=screen(at(0,.14,.70*side));
   const mid=(height+.14)/2;
   const l=screen(at(side*width/2,mid,.35*side)),r=screen(at(-side*width/2,mid,.35*side));
   if(Math.min(a[2],b[2],l[2],r[2])<.4)return;
   const dx=r[0]-l[0],dy=r[1]-l[1],vx=b[0]-a[0],vy=b[1]-a[1];
   if(!small){
    g.save();g.transform(dx/300,dy/300,vx/173,vy/173,a[0],a[1]);
    g.drawImage(face(i,info,bid,event),-164,-28,328,214);
    stamp(e,age);
    g.restore()
   }
   if(s.phase==='playing'&&(small||dx*vy-dy*vx<z*z*2*scale*scale))tag(e,i,info,bid,event,age,z,s)
  },margin,e.camAmount>.35?-3.6:0)
 }
 return {place}
})();
