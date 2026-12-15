// Exercise the actual map ticket renderer as the same lot changes hands.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
let now=0;
const scope=vm.createContext({window:{},matchMedia:()=>({matches:true}),performance:{now:()=>now}});
for(const file of ['data','signs'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'),scope);
const {SQUARES,PLAYER_COLORS}=vm.runInContext('({SQUARES,PLAYER_COLORS})',scope);
const s={phase:'playing',players:[]};
function render(info,z){
 const boxes=[],labels=[];
 const env={
  W:1920,H:1080,camAmount:1,cam:{yaw:0,f:100*z,x:0,z:0},
  clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),road:()=>({a:0,s:0,c:1}),
  quay:(i,r,h=0,x=0)=>[x,r,h,i],screen:([x,r,h])=>[900+x*z,500+(r-22-h)*z,100],
  add(p,draw){
   if(p[3]!==info.q.idx)return; // Skip the doorman standing off to one side of Karl Johan.
   const [x,y,d]=this.screen(p);draw(x,y,z,d)
  },
  roundBox(x,y,w,h,r,color){boxes.push(color)},
  label(text,x,y,size,color,outline,stroke){labels.push({text,color,outline,stroke})}
 };
 scope.window.OsloSigns.place(env,s,info);
 assert.equal(boxes.length,1,'one ticket per lot, with no extra owner marker');
 assert.equal(labels.length,1);
 return {fill:boxes[0],...labels[0]}
}
for(const q of SQUARES.filter(q=>q.type==='street')){
 const info={q,rent:q.baseRent};
 const sale=render(info,9);
 assert.equal(sale.text,'"'+q.price+'"');
 assert.equal(sale.fill,'#ffffff');
 assert.equal(sale.color,'#ffffff');
 assert(sale.outline && sale.outline!==sale.color && sale.stroke>0);
 s.auction={idx:q.idx,bid:255,min:100};
 assert.equal(render(info,9).text,'255');
 s.auction=null;
 for(const [id,color] of PLAYER_COLORS.entries()){
  info.owner={id,color};
  info.rent+=35;
  render(info,9);
  now+=2000;
  const owned=render(info,24);
  assert.equal(owned.fill,color);
  assert.equal(owned.text,String(info.rent));
 }
 info.pr={mortgaged:true};
 assert.equal(render(info,9).text,'BANK');
 assert.equal(render({q,rent:q.baseRent},9).fill,sale.fill)
}
console.log('Map tickets passed for sales, auctions, current rent, mortgages and all eight owner colours.');
