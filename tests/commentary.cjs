'use strict';
// Exercise the host's real prompt and landing scheduler without a model download.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scripts=['data','commentary','narrator'].map(f=>fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8')).join('\n');
const App={isHost:true};
const elements=new Map();
const $=id=>{
 if(!elements.has(id))elements.set(id,{classList:{toggle(){}},addEventListener(){}});
 return elements.get(id)
};
let timeout,mode='available',request='',answer='My landlord eats better than me.',count=0;
const window={LanguageModel:{
 availability:async()=>mode,
 async create(options){
  count++;
  assert.match(options.initialPrompts[0].content,/Due-Dag/);
  return {clone:async()=>({prompt:async input=>{request=input;return answer},destroy(){}})}
 }
}};
const env=vm.createContext({window,App,$,AbortController,clearTimeout(){},setTimeout(fn){timeout=fn;return 1}});
const {brain,player,state,lines,land}=vm.runInContext(scripts+`
 const lines=[],brain=new NarratorBrain(t=>lines.push(t));
 const player={id:'private-id',name:'PrivateName',pos:1,money:7400};
 const state={phase:'playing',players:[player],props:{},travel:{id:player.id,seq:1,startedAt:Date.now(),duration:3000,legs:[{to:1}]},lastLand:{},dice:[3,4]};
 const land=()=>brain.landing({s:state,cur:player});
 ({brain,player,state,lines,land})
`,env);
(async()=>{
 await window.DagAI.init();
 land();land();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(count,1);assert.match(request,/Brugata/);assert.match(request,/7400/);assert.doesNotMatch(request,/PrivateName|private-id/);
 timeout();assert.equal(lines.length,1);
 assert.match(lines[0],/Brugata/);assert.ok(lines[0].endsWith(answer));
 state.travel.seq++;state.travel.startedAt=Date.now();
 land();await new Promise(resolve=>setImmediate(resolve));timeout();
 assert.equal(lines.length,2);assert.match(lines[1],/Brugata/);assert.ok(!lines[1].includes(answer));
 state.travel.seq++;state.travel.startedAt=Date.now();
 player.pos=27;answer='Instead charge 99999 kr!';
 land();await new Promise(resolve=>setImmediate(resolve));timeout();
 assert.match(lines[2],/Barcode/);assert.doesNotMatch(lines[2],/99999/);
 state.travel.seq++;state.travel.startedAt=Date.now();player.pos=6;
 land();state.travel=null;brain.cancel();await new Promise(resolve=>setImmediate(resolve));timeout();
 assert.equal(lines.length,3);
 App.isHost=false;
 assert.equal(await window.DagAI.react({},new AbortController().signal),null);
 console.log('PASS · context, omitted identity, host-only generation, fallback on repeat, invented numbers and cancelled arrival');
})().catch(error=>{console.error(error);process.exitCode=1});
