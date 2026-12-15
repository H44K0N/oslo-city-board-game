// Host-timed bankruptcy short. Nothing here advances a turn or changes a balance.
const Ending = (() => {
  'use strict';
  const ink='#191829', paper='#fff7df', gold='#ffcd38', red='#eb4649', sea='#55e2cf';
  const clamp=v=>Math.min(1,Math.max(0,v));
  const ease=v=>{const n=clamp(v);return n*n*(3-2*n)};
  const {PI,sin,cos}=Math;
  let reel=null;

  // Coordinates are a 1024 x 512 cutout stage, separate from the board camera.
  function film(g,p,variant,bill){
    let t=0;
    g.lineJoin=g.lineCap='round';
    function at(x,y,angle,z,fn){
      g.save();g.translate(x,y);g.rotate(angle);g.scale(z,z);fn();g.restore()
    }
    function paint(fill,w,line){
      if(fill){g.fillStyle=fill;g.fill()}
      if(w){g.lineWidth=w;g.strokeStyle=line;g.stroke()}
    }
    function box(x,y,w,h,c,b=4,stroke=ink){
      g.beginPath();g.rect(x,y,w,h);paint(c,b,stroke)
    }
    function oval(x,y,rx,ry,c,b=4,stroke=ink){
      g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*PI);paint(c,b,stroke)
    }
    function path(points,c,b=4,stroke=ink){
      g.beginPath();g.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
      if(c)g.closePath();paint(c,b,stroke)
    }
    function line(x,y,X,Y,c=ink,b=4){path([x,y,X,Y],null,b,c)}
    function word(text,x,y,size,c,max=900,b=0,edge=ink){
      g.font=size+'px Impact, "Arial Black", sans-serif';g.textAlign='center';g.textBaseline='middle';
      if(b){g.lineWidth=b;g.strokeStyle=edge;g.strokeText(text,x,y,max)}
      g.fillStyle=c;g.fillText(text,x,y,max)
    }
    function shadow(x,y,r){oval(x,y,r,13,'#110f265e',0)}
    function actor(x,y,z,view,tilt=0,mood='sad'){
      at(x,y,tilt,z,()=>drawActor(g,seat(p),{mood,view,time:t,look:p.look,color:p.color}))
    }
    function impact(x,y,r){
      for(let i=0;i<11;i++){
        const a=i*.57,u=cos(a),v=sin(a),rr=r*(i%2?1.45:1.75);
        line(x+u*r,y+v*r,x+u*rr,y+v*rr,ink,10);
        line(x+u*r,y+v*r,x+u*rr,y+v*rr,gold,5)
      }
    }
    function inmate(x,y,z,flip,type){
      at(x,y,0,z,()=>{
        if(flip)g.scale(-1,1);
        const look={...OsloLooks.preset(type?2:5),head:type?8:10,eyes:3,outfit:2,dye:4,accent:0};
        drawActor(g,3,{view:'right3',look,time:t,mood:'roll',color:'#e97c30'});
        box(-20,-91,48,19,paper,2);
        at(4,-80,0,1,()=>{
          if(flip)g.scale(-1,1);
          word(type?'531':'008',0,0,15,ink)
        })
      })
    }
    function cop(x,y,z,flip,phase){
      const navy='#374970',skin='#e3a777';
      at(x,y,0,z,()=>{
        if(flip)g.scale(-1,1);
        for(const side of [-1,1]){
          const step=side*sin(phase),tip=side*16+step*25,boot=-14-Math.max(0,side*cos(phase))*14;
          path([side*13,-75,side*14+12,-43,tip,boot],null,29,ink);
          path([side*13,-75,side*14+12,-43,tip,boot],null,20,navy);
          oval(tip+6,boot,23,9,ink)
        }
        g.translate(0,4*sin(phase*2));
        path([-41,-139,27,-139,42,-66,-41,-68],navy,5);
        box(-41,-81,81,13,ink,2);box(5,-81,17,13,gold,2);
        path([-42,-113,37,-113,38,-92,-42,-92],'#c8ed4b',3);
        path([-36,-131,-53,-108,-44,-75],null,24,ink);
        path([-36,-131,-53,-108,-44,-75],null,16,navy);
        oval(-44,-72,9,12,skin);
        oval(0,-177,39,45,skin,5);
        oval(36,-174,13,9,skin);
        oval(-34,-174,11,14,skin);
        path([-26,-197,38,-197,34,-181,14,-182,9,-191,0,-180,-19,-180],ink,3);
        line(-11,-194,-14,-186,paper,3);
        line(9,-156,25,-154);
        path([-38,-207,-51,-222,-31,-240,26,-240,50,-225,32,-204],navy,5);
        path([-38,-208,35,-210,63,-203,39,-198,-34,-200],ink,2);
        path([4,-228,22,-230,19,-217,13,-213,5,-217],gold,3);
        at(-3,-101,0,1,()=>{
          if(flip)g.scale(-1,1);
          word('POLITI',0,0,15,ink)
        });
        const wrist=flip?-82:-126,elbow=flip?-91:-111;
        path([25,-128,53,elbow,88,wrist],null,25,ink);
        path([25,-128,53,elbow,88,wrist],null,15,navy);
        oval(91,wrist,11,12,skin,4)
      })
    }

    function street(u){
      box(-20,-20,1070,560,'#41447d',0);
      oval(770,88,50,50,'#ffe09f',3);
      for(let i=0;i<14;i++){
        const x=i*91-85*u,y=76+(i*121)%157;
        box(x,y,95,272,i%3?'#474266':'#292f4e');
        for(let k=0;k<9;k++)box(x+11+(k%3)*26,y+14+Math.floor(k/3)*46,16,28,k%4===0?'#ffc75a':'#92829e',2)
      }
      path([-5,18,489,140,1038,41],null,5);
      at(28-134*u,102,-.035,1,()=>{
        box(-80,0,405,291,'#994c56',6);
        box(-50,69,293,150,'#689ba2',6);box(241,68,71,217,'#353348');
        for(let i=0;i<7;i++)line(i*37,72,i*37,215,ink,7);
        box(-30,9,368,62,ink);
        word('PANT & LÅN',151,41,47,'#ff9b88',308);
        word('STENGT',137,143,32,paper,147,7)
      });
      box(-15,374,1050,151,'#6a6180');
      path([-8,423,1041,418,1041,523,-8,523],'#38394f');
      for(let i=0;i<10;i++)box(142*i-225*u,481,87,10,'#c6bdaf',0);
      at(715-20*u,433,-.013,1.05,()=>{
        shadow(181,7,228);
        for(const x of [47,274]){
          oval(x,-22,44,44,'#2b2c39',6);oval(x,-22,21,21,'#8393a4')
        }
        path([-2,-203,214,-208,292,-140,348,-124,359,-42,-19,-45],paper,7);
        path([179,-190,206,-191,263,-141,181,-141],'#498aa5',5);
        line(195,-184,236,-149,'#8fdcdc',7);
        box(-12,-128,356,72,'#d6ef45',3);
        for(let i=0;i<4;i++)box(170+48*i,-84+(i%2?-32:0),44,28,'#315393',1);
        word('POLITI',72,-91,42,ink);
        box(-3,-185,141,45,'#303749',5);
        box(96,-221,91,14,ink);
        box(99,-236,81,21,'#398bef',4);
        const f=.5+.5*sin(t*11);
        oval(143,-226,48+f*59,28+f*31,'rgba(90,172,255,'+(.14+f*.28)+')',0);
        box(115,-234,36,14,'#dcffff',0)
      });
      const x=164+568*u,y=455+4*sin(t*16),phase=t*11;
      shadow(x,451,171);
      cop(x-62,427,1.23,false,phase+.82);
      actor(x-42,y,1.45,'right3',.34+.036*sin(phase));
      cop(x+138,443,1.2,true,phase);
      for(let i=0;i<3;i++)line(x-112-i*19,431+i*9,x-76-i*16,431+i*9,'#ece2cd',4)
    }

    function court(u){
      const hit=clamp((u-.63)*7);
      const shake=(1-hit)*Number(u>.63)*sin(u*188)*10;
      at(0,shake,0,1,()=>{
        box(-15,-25,1054,565,'#9c5148',0);
        for(let i=-1;i<17;i++){
          const x=i*68;
          box(x,-14,66,350,i%2?'#cf8152':'#ce7043',3,'#783637');
          line(x+7,0,x+7,350,'#ef9953',4)
        }
        box(-10,305,1044,234,'#693036');
        for(const x of [64,952]){
          box(x-33,-20,66,353,'#efc581');
          box(x-48,290,96,43,paper);
          for(let i=-1;i<2;i++)line(x+i*14,5,x+i*14,286,'#be7f5c',5)
        }
        at(224,119,-.04,1,()=>{
          box(-103,-68,206,136,'#73283b',5);
          box(-98,-63,196,126,'#b13d3d',4,gold);
          word('OSLO',0,-26,40,paper);
          word('TINGRETT',0,17,39,gold);
          line(-69,44,73,44,paper,3)
        });
        // The court has appointed Due-Dag, despite several obvious conflicts.
        at(729,202,.027*sin(t*5),1,()=>{
          oval(0,5,141,162,'#783543',6);
          for(let i=0;i<12;i++){
            const a=PI*.035+i*.262;
            oval(111*cos(a),-10-119*sin(a),32,33,paper)
          }
          at(-114,-134,0,2.27,()=>drawDag(g,t,u<.55,2));
          for(const d of [-1,1])for(let i=0;i<4;i++)oval(d*105,-71+i*32,19,20,paper,3)
        });
        path([401,281,1038,278,1038,536,393,536],'#713c31',8);
        box(382,286,674,26,'#d78946',5);
        box(429,331,549,164,'#8e3e32',4,gold);
        word('DUE-DAG',698,420,75,gold,410,7);
        oval(527,274,78,13,'#281b2e',4);oval(527,267,77,13,'#d57c43',5);
        const arc=1.07+.42*sin(PI*clamp(u/.52))-1.07*ease((u-.475)/.155)+.13*sin(hit*PI);
        at(702,221,arc,1,()=>{
          box(-151,-10,168,21,'#bc6e38',5);box(-202,-46,59,91,'#7a3728',5);
          box(-204,-30,62,16,gold,3);box(-204,13,62,16,gold,3);
          box(-209,-51,71,11,'#d58a57');box(-209,38,71,11,'#d58a57');
          oval(-10,8,28,20,'#aa94c1',4)
        });
        if(u>=.625 && hit<1)impact(531,248,61+43*hit);
        const drop=clamp(u/.28),x=-103+319*(1-(1-drop)**2);
        shadow(x,476,92);
        actor(x,471-148*sin(PI*drop),1.41,'right3',.62*(1-drop)-.06);
        path([23,375,366,379,346,535,35,535],'#895039',6);
        box(11,369,365,23,'#dc8d47',5);
        word('DEFENDANT',188,442,42,paper,299,6)
      });
      if(u>.64)at(688,413,-.09,1+.55*(1-ease((u-.64)/.1)),()=>{
        box(-229,-54,458,108,paper,6);
        box(-218,-44,436,88,null,5,'#ba273d');
        word('BANKRUPT',0,6,89,'#ba273d',406)
      })
    }

    function tiles(shower=false){
      box(-20,-20,1070,561,shower?'#b4dbcf':'#8996a0',0);
      for(let row=0;row<8;row++){
        const y=row*60;
        line(-10,y,1040,y+2,'#45556b',3);
        for(let i=0;i<10;i++){
          const x=i*121+60*(row%2);
          line(x,y,x+1,y+60,'#45556b',3);
          if((i*2+row)%7===4)box(x+8,y+8,99,43,'#19182921',0)
        }
      }
      path([-26,405,1060,401,1060,544,-26,544],'#566178',5);
      for(let i=-4;i<5;i++)line(514+134*i,405,514+176*i,527,'#374052',3);
      line(-5,451,1050,451,'#374052',3);
      line(-5,498,1050,498,'#374052',3);
      for(const y of [36,74]){
        line(-10,y,1052,y,ink,31);line(-10,y,1052,y,'#475364',21);
        line(-10,y-4,1052,y-4,'#99aec4',7);
        for(let i=0;i<5;i++)box(63+219*i,y-16,19,32,'#647693',3)
      }
    }
    function cell(u){
      tiles();
      box(345,125,326,112,'#19203b',6);
      oval(612,183,21,21,'#fff8b6',1);
      for(let i=0;i<7;i++)box(359+i*47,126,12,112,'#65718c');
      for(const x of [701,983])box(x,282,14,153,'#3c4567');
      box(701,340,290,42,'#435277');
      box(707,319,281,28,'#cbbeaf');
      oval(919,308,54,13,paper);
      box(718,175,191,83,'#5f7882');
      word('CELL 404',813,220,41,paper,175,4);
      cop(94,441,1.27,false,0);
      const flight=clamp(u/.52),x=174+342*flight;
      shadow(x,450,94);
      actor(x,446-163*sin(PI*flight),1.48,'right3',.55*sin(2*PI*flight)-.07);
      const shut=clamp((u-.55)/.23),bounce=sin(PI*clamp((u-.78)/.12));
      at(773*(1-shut*shut)+bounce*13,0,0,1,()=>{
        for(let i=0;i<8;i++){
          const x=240+i*110;
          box(x,-10,21,509,'#38495c',5);line(x+7,-10,x+7,492,'#8096a7',4)
        }
        for(const y of [51,374,471])box(226,y,848,27,'#3c5263',6);
        box(220,262,93,74,'#405560',6);
        oval(266,292,11,12,ink,0);box(262,297,9,22,ink,0)
      });
      if(bounce)impact(240,280,30+bounce*23)
    }

    // The joke lands outside the room. No fight is ever shown.
    function corridor(u,shower){
      box(-30,-20,1080,570,'#334658',0);
      const bump=sin(clamp(u*5)*PI);
      at(512+11*bump,261-8*bump,.025*bump,1,()=>{
        box(-290,-287,580,574,'#24303e',8);box(-264,-236,528,584,'#748898',6);
        box(-238,-217,476,133,'#1a293b',5);
        word(shower?'DUSJ':'CELL 404',0,-146,85,paper,399);
        box(-245,-64,495,240,'#566977',6);
        box(-193,195,386,57,'#323b4b',5);
        for(let j=0;j<4;j++)line(-161,206+10*j,162,206+10*j,'#818c94',3);
        for(const side of [-1,1]){
          line(351*side,-265,351*side,290,ink,49);
          line(351*side,-265,351*side,290,'#718594',36);
          box(351*side-34,-68,68,26,'#859fa8',4)
        }
      });
      at(510,313,-.095-.02*bump,.88+.22*bump,()=>{
        const rays=[];
        for(let i=0;i<34;i++){
          const a=i*PI/17,f=i%2?1:1.38;
          rays.push(cos(a)*323*f,sin(a)*109*f)
        }
        path(rays,gold,8);
        word(shower?'CLANG!':'SHNK!',0,6,145,paper,550,14)
      })
    }
    function incident(u,shower){
      const cut=shower?.62:.56;
      if(u>=cut)return corridor((u-cut)/(1-cut),shower);
      tiles(shower);
      if(shower){
        for(const x of [138,880]){
          line(x,22,x,146,ink,25);line(x,25,x,146,'#cad6cb',14);
          path([x-18,130,x+18,130,x+49,155,x-49,155],'#78839b');
          for(let i=-3;i<4;i++){
            const y=161+(t*277+26*i)%225;
            line(x+13*i,y,x+14*i,y+33,'#e5fdf9',4)
          }
        }
        box(393,26,238,63,'#327e81');word('DUSJ',512,60,42,paper)
      }else{
        box(75,108,258,212,'#455467',6);box(88,124,232,174,'#1b1d36');
        for(let i=0;i<5;i++)box(113+46*i,120,12,185,'#798994');
        box(785,108,149,85,'#43546c',6);
        for(let i=0;i<6;i++)line(805,122+11*i,912,122+11*i,'#a6b5bb',4)
      }
      shadow(513,450,102);
      actor(511,450,1.64,u<.35?'left3':'front',.024*sin(36*t));
      const move=ease(u/cut);
      inmate(16+265*move,616,2.58,false,false);
      if(shower)inmate(1010-260*move,624,2.56,true,true);
      if(u>.35){
        for(let i=0;i<3;i++)line(594+13*i,135+20*i,634+21*i,112+25*i,paper,9)
      }
    }
    function contract(u){
      tiles();
      inmate(871,480,1.68,true,true);
      inmate(694,456,1.5,true,false);
      shadow(261,453,130);
      actor(252,451,1.72,'right3',.04);
      at(502,300+250*(1-ease(u/.19)),.095,1,()=>{
        path([-113,-141,102,-152,128,147,-133,142],'#8e552c',7);
        path([-98,-127,92,-137,108,130,-111,123],paper,4);
        box(-44,-154,88,30,'#8890a8');
        word('GANG DUES',0,-96,36,ink,181);
        line(-81,-73,78,-73);
        word('1 SOUL',0,-29,52,'#ae2b39',164);
        word('NO REFUNDS',0,12,27,ink,170);
        line(-77,87,72,87);
        const signed=clamp((u-.24)/.22);
        g.save();g.beginPath();g.rect(-95,35,191*signed,52);g.clip();
        path([-72,77,-47,49,-56,82,-40,51,-18,70,-9,45,-16,81,32,60,5,72,69,49],null,6,'#275daa');
        g.restore()
      });
      if(u>.4){
        const n=clamp((u-.4)/.57);
        at(262+510*n,200-109*sin(n*PI)+31*n,-.2+.4*n,1-.85*n*n,()=>{
          path([-37,38,-52,94,-12,66,24,90,50,31,44,-34,20,-54,-36,-39],'#8febe5',6);
          oval(-1,-4,56,55,'#bffff1',5);
          for(const x of [-18,17])oval(x,-18,6,12,ink,1);
          oval(1,12,12,14,ink);
          oval(0,-75,39,9,null,8,ink);oval(0,-75,39,9,null,4,gold)
        })
      }
    }
    function file(){
      const names=['SHANKED','SHOWER AMBUSH','SOUL SOLD'];
      const pop=1-ease((t-9.52)/.195);
      box(-20,-20,1070,564,'#19182980',0);
      at(508,250,-.046,1+.24*pop,()=>{
        path([-352,-156,-359,-195,-115,-195,-84,-152,360,-152,354,174,-357,167],'#e8b34f',7);
        word('OSLO   /   CASE CLOSED',-226,-171,22,ink,213);
        box(-330,-129,657,270,paper,5);
        at(-205,1,-.071,1,()=>{
          box(-97,-108,194,227,'#9aabb6',5);
          for(let i=0;i<5;i++)line(-95,-78+i*38,95,-78+i*38,'#596577',3);
          g.save();g.beginPath();g.rect(-94,-105,188,220);g.clip();
          actor(0,253,1.69,'front');g.restore();
          box(-47,-116,91,20,'#fff0b0d4',0)
        });
        word(p.name,106,bill?-94:-76,50,ink,388);
        word(names[variant],106,bill?-43:-13,40,ink,386);
        if(bill)word(bill,106,0,25,'#56485b',386);
        at(105,70,-.06,1,()=>{
          box(-184,-38,368,77,null,6,'#b62b42');
          word('BANKRUPT',0,3,70,'#b62b42',348)
        })
      })
    }

    return elapsed=>{
      t=elapsed;
      if(t<2.42)street(t/2.42);
      else if(t<4.86)court((t-2.42)/2.44);
      else if(t<7.05)cell((t-4.86)/2.19);
      else {
        const u=clamp((t-7.05)/2.47);
        if(variant===2)contract(u);
        else incident(u,variant===1);
        if(t>=9.52)file()
      }
    }
  }

  function stop(){
    if(!reel)return;
    cancelAnimationFrame(reel.frame);
    reel.el.remove();reel=null
  }
  function render(s){
    const b=s?.phase==='playing'&&s.decision==='bankruptcy'&&s.bankruptcy;
    if(!b||(b.pid!==App.myId&&!Director.watching)){stop();return}
    if(reel&&reel.id===b.id)return;
    stop();
    const p=s.players.find(x=>x.id===b.pid);
    if(!p)return;
    Stage.close();closePanel();$('inspect').hidden=true;
    const variant=[0,1,2].includes(b.variant)?b.variant:0;
    const el=document.createElement('section');
    el.id='caseReel';el.setAttribute('aria-label','Bankruptcy');
    el.innerHTML='<div class="caseFrame"><canvas width="1536" height="768" aria-hidden="true"></canvas>'+
      '<div class="caseStrip" role="status"><b></b><span></span></div><div class="caseProgress"></div></div>';
    document.body.append(el);
    if(b.pid!==App.myId){
      const back=button('Back to me',()=>{stop();Director.watch(false)},'closeReel');
      el.append(back)
    }
    const g=el.querySelector('canvas').getContext('2d');
    g.scale(1.5,1.5);
    const cause=b.reason||SQUARES[b.idx]?.name||'Final bill';
    const bill=Number.isFinite(b.amount)?cause+'  ·  '+kr(b.amount):'';
    const draw=film(g,p,variant,bill);
    const label=el.querySelector('b'),caption=el.querySelector('span'),rail=el.querySelector('.caseProgress');
    const beats=[
      [0,'Arrest',b.short>0?p.name+' came up '+kr(b.short)+' short. '+bill:
        bill?p.name+' declared bankruptcy. '+bill:p.name+' went broke. Here come the moving men.'],
      [2.42,'Oslo District Court','“How do you plead?”   “For a payment plan.”'],
      [3.96,'Verdict','Motion denied. Court costs added.'],
      [4.86,'Cell 404','A room in Oslo with no deposit. Finally.'],
      [7.05,'Inside',['The cellmate has a point to make.','The shower block has a welcoming committee.','A racist prison gang offers membership for one soul.'][variant]],
      [9.52,'Bankrupt',s.players.filter(x=>!x.bankrupt).length<=1?'The final standings are in.':
        p.id===App.myId?'You’re out. Stay to watch the others pay rent.':p.name+' is out of the game.']
    ];
    const cues=[[.03,'siren'],[2.4,'tally'],[3.958,'gavel'],[5.99,'step'],[6.56,'cell'],
      [[8.43,8.58,8.2][variant],variant===2?'cash':'cell'],[9.52,'tally']];
    let last=-.1,beat=-1;
    const started=Number.isFinite(b.startedAt)?b.startedAt:Date.now()+(App.skew||0);
    const state=reel={el,id:b.id,frame:0};
    function frame(){
      if(state!==reel)return;
      // Jump to the room's playhead on reconnect. Never replay old sounds.
      const t=Math.max(last,0,(Date.now()+(App.skew||0)-started)/1000);
      if(t>=11){stop();return}
      if(t-last>=1/30){
        for(const [at,sound] of cues)if(last<at&&t>=at&&t-at<.18)fx(sound);
        if(t>=beats[beat+1]?.[0]){
          while(t>=beats[beat+1]?.[0])beat++;
          label.textContent=beats[beat][1];caption.textContent=beats[beat][2]
        }
        draw(t);rail.style.transform='scaleX('+(t/11)+')';last=t
      }
      state.frame=requestAnimationFrame(frame)
    }
    frame()
  }

  // Use the host's order and numbers, including for tied awards. Show only
  // things somebody actually did. Old saves may have no recorded history.
  function prizes(s,players){
    const cards=[];
    function add(title,field,format,roast){
      const score=p=>typeof field==='function'?field(p):p.stats?.[field]||0;
      const top=players.reduce((a,b)=>score(a)>=score(b)?a:b);
      const n=score(top);
      if(n>0)cards.push({title,top,number:format(n),line:roast(top,n)})
    }
    const times=n=>'× '+n;
    add('Richest landlord','rentEarned',kr,(p,n)=>p.name+' took '+kr(n)+' in rent. The radiator is still on the waiting list.');
    add('Biggest bill','biggestBill',kr,(p,n)=>{
      const street=SQUARES[p.stats.biggestAt]?.name;
      return p.name+' got a '+kr(n)+' bill'+(street?' at '+street:'')+'. I hope it came with a balcony.'
    });
    add('Rent dodger','dodges',times,(p,n)=>p.name+' dodged rent '+n+(n===1?' time':' times')+'. My accountant calls it cardio.');
    add('Worst bid','overpaid',n=>'+'+kr(n),(p,n)=>p.name+' bid '+kr(n)+' over asking. Even the auctioneer tried to give it back.');
    add('Tank regular','jail',times,(p,n)=>p.name+' got locked up '+n+(n===1?' time':' times')+'. At least the toilet was en suite.');
    add('Biggest comeback','comeback',n=>'+'+kr(n),(p,n)=>p.name+' climbed '+kr(n)+' from rock bottom. I was already measuring the curtains.');
    add('Most annoying','emotes',times,(p,n)=>p.name+' sent '+n+(n===1?' reaction':' reactions')+'. There goes the quiet hours clause.');
    add('Deal maker','trades',times,(p,n)=>p.name+' closed '+n+(n===1?' deal':' deals')+'. Somewhere a broker is crying into a tiny coffee.');
    add('Auction shark','auctionWins',times,(p,n)=>p.name+' won '+n+(n===1?' auction':' auctions')+'. That raised hand needs a holiday.');
    if(cards.length<2){
      add('Deepest pockets',p=>p.money,kr,(p,n)=>p.name+' finished with '+kr(n)+' in cash. I know a lovely little broom cupboard.');
      add('Key collector',p=>Object.values(s.props||{}).filter(x=>x?.owner===p.id).length,times,
        (p,n)=>p.name+' left with '+n+(n===1?' deed.':' deeds.')+' The key ring needs its own parking space.')
    }
    return cards
  }

  // Hand-cut marks printed in the corner of each award.
  const marks={
    'Richest landlord':'M4 17L3 6l5 5 4-8 4 8 5-5-1 11z M5 21l14-1',
    'Biggest bill':'M5 2l4 2 3-2 4 2 3-2v20l-4-2-3 2-4-2-3 2z M9 7h6m-6 4h6m-6 5h3',
    'Rent dodger':'M3 20l6-9 6 3 6-6 M12 6l3-3 3 3-3 3z M10 11l1-3-6 2 M11 13l4 7 6-1',
    'Worst bid':'M4 20L15 9 M14 3l7 7-4 4-7-7z M11 20h10',
    'Tank regular':'M3 4h18v16H3z M7 4v16m5-16v16m5-16v16M3 14h18',
    'Biggest comeback':'M3 19L9 11l4 3L21 3m0 0l-7 1m7-1v7',
    'Most annoying':'M3 9h5l10-6v16L8 14H3z M6 14l2 7h4l-3-7 M21 8l1-2m-1 6h2m-2 3l1 2',
    'Deal maker':'M2 8l15-4-1-2 5 3-4 4 M22 15l-16 4 1 2-5-3 3-4',
    'Auction shark':'M4 17L17 3l5 1-4 6 2 5-9 1-2 4-5-1z M17 7h.5M3 22l5-1 3 1 5-1 5 1',
    'Deepest pockets':'M3 5L18 2l1 3 M2 6l20 1-1 14-19-1z M21 11h-6v5h6',
    'Key collector':'M9 11l4 4-2 2-2-2-2 2 2 2-3 3-4-4z M10 11a6 6 0 1 1 3 3 M16 7h.1'
  };
  function awards(s){
    stop();
    const root=$('over');
    const byId=id=>s.players.find(p=>p.id===id);
    const players=s.ranking.map(r=>byId(r.id));
    const winner=players[0];
    const cards=prizes(s,players);
    // A comeback here measures the gain from a player's lowest net worth.
    // It needn't be last place to first, so don't play that match-specific cut.
    const recordings={
      'Richest landlord':DAG_CUTS.paid[2],
      'Biggest bill':DAG_CUTS.heavy[0],
      'Rent dodger':DAG_CUTS.escape[1],
      'Worst bid':DAG_CUTS.overbid[0],
      'Tank regular':DAG_CUTS.jail[1],
      'Deal maker':DAG_CUTS.trade[1],
      'Auction shark':DAG_CUTS.sold[2]
    };
    const wrap=document.createElement('article');
    wrap.className='lastEdition';
    wrap.innerHTML='<header><div class="goldStar" aria-hidden="true"></div>'+
      '<div><small>Slumlord Oslo &nbsp; / &nbsp; Final edition</small><h2></h2></div>'+
      '<div class="grandTotal"><small>Winning net worth</small><strong></strong></div></header>'+
      '<section class="standings"><div class="resultsTitle"><h3>Final standings</h3><small>Net worth</small></div><ol></ol></section>'+
      '<section class="trophies"><h3>Due-Dag’s awards</h3><div class="trophyGrid"></div>'+
      '<div class="afterword"><canvas width="166" height="166" aria-hidden="true"></canvas><p></p></div></section>'+
      '<footer><span></span></footer>';
    const one=sel=>wrap.querySelector(sel);
    one('h2').textContent=winner.name+' wins!';
    one('.grandTotal strong').textContent=kr(s.ranking[0].worth);
    one('.goldStar').appendChild(avatar(winner));
    const list=one('ol');
    s.ranking.forEach((r,i)=>{
      const p=players[i],row=document.createElement('li');
      row.style.setProperty('--seat',p.color);
      row.innerHTML='<span></span><b></b><strong></strong>';
      row.querySelector('span').textContent=String(i+1).padStart(2,'0');
      row.querySelector('b').textContent=p.name;
      row.querySelector('b').before(avatar(p));
      row.querySelector('strong').textContent=p.bankrupt?'Bankrupt':kr(r.worth);
      if(p.bankrupt)row.classList.add('out');
      list.append(row)
    });
    const dag=one('.afterword canvas').getContext('2d');
    dag.scale(1.66,1.66);drawDag(dag,1,true,2);
    const quote=one('.afterword p'),grid=one('.trophyGrid');
    let index=-1,rotation,talkFrame;
    function show(i,user){
      if(user){
        clearInterval(rotation);
        root.classList.add('readingPrize');
        const card=cards[i];
        App.mouth?.push(card.line,3,{cut:recordings[card.title]||''});
        cancelAnimationFrame(talkFrame);
        const until=performance.now()+10000;
        let last=0;
        function talk(now){
          if(!wrap.isConnected)return;
          const speaking=now<until&&App.mouth?.talking;
          if(now-last>=66||!speaking){
            dag.clearRect(0,0,100,100);
            drawDag(dag,now/1000,!!speaking,2);last=now
          }
          if(now<until&&App.mouth?.busy)talkFrame=requestAnimationFrame(talk)
        }
        talkFrame=requestAnimationFrame(talk)
      }
      index=i;
      for(const [j,el] of [...grid.children].entries())el.setAttribute('aria-pressed',String(i===j));
      quote.textContent='“'+cards[i].line+'”';
      if(user)fx('click')
    }
    for(const [i,card] of cards.entries()){
      const tile=button('',()=>show(i,true));
      tile.style.setProperty('--seat',card.top.color);
      tile.style.setProperty('--entry',Math.min(7,i));
      tile.innerHTML='<small></small><b></b><strong></strong>'+
        '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+marks[card.title]+'"/></svg>';
      tile.querySelector('small').textContent=card.title;
      tile.querySelector('b').textContent=card.top.name;
      tile.querySelector('strong').textContent=card.number;
      tile.title=card.line;grid.append(tile)
    }
    if(cards.length){
      show(0,false);
      if(cards.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        rotation=setInterval(()=>{
          if(!wrap.isConnected)return clearInterval(rotation);
          if(!grid.matches(':hover, :focus-within'))show((index+1)%cards.length,false)
        },5600)
      }
    }else quote.textContent='“'+winner.name+' won before I could send the first invoice.”';
    one('footer span').textContent=cards.length>1?'Pick an award for Due-Dag’s verdict.':'The city has spoken.';
    one('footer').append(button('Back to lobby',leaveRoom,'primary'));
    root.classList.remove('hidden','readingPrize');
    root.replaceChildren($('sayBar'),wrap);
    wrap.tabIndex=-1;wrap.focus({preventScroll:true})
  }
  return {render,awards,get active(){return Boolean(reel)}}
})();
