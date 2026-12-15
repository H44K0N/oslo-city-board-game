// Host, listener and the exact clips the listener would request in a saved game.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['data','dag-stories','dag-lines','dag-memory','dag-voice','narrator','engine']
  .map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n');
let now=15000;
const ctx=vm.createContext({window:{addEventListener(){}},clearTimeout,setTimeout,Date:{now:()=>now}});
const {SQUARES,DagTape,DAG_CUTS,DAG_STORIES,NarratorBrain,NarratorMouth}=vm.runInContext(src+
  '\n({SQUARES,DagTape,DAG_CUTS,DAG_STORIES,NarratorBrain,NarratorMouth})',ctx);
const table=[], audio=[];
const mouth=new NarratorMouth(()=>{});
mouth.backend.speak=(line,volume,started)=>{audio.push(line);started()};
const brain=new NarratorBrain((text,prio,cue)=>{
  assert.doesNotMatch(text,/undefined|NaN|\{[psaon]\}/);
  if (cue.speech) assert.ok(DagTape.clips.has(cue.speech)||DagTape.clips.has(cue.cut), text);
  table.push({text,cue});
  mouth.stop();
  mouth.push(text,prio,cue);
});
const players=['Nima','Haakon'].map((name,i)=>({name,id:'seat'+i,money:9200,pos:0,stats:{}}));
const s={players,phase:'playing',props:{},turn:0,rollSeq:0,dice:[2,5],lastLand:{}};
const game={s,cur:players[0],P:id=>players.find(p=>p.id===id),rentFor:()=>200};
function move(q) {
  now+=10000;
  players[0].pos=q.idx;
  s.travel={seq:++s.rollSeq,id:players[0].id,legs:[{to:q.idx}],startedAt:now-4000,duration:3000};
  const n=table.length;
  brain.landing(game);brain.landing(game);
  assert.equal(table.length,n+1);
  return audio.at(-1);
}
assert.equal(new Set(DagTape.clips.values()).size,DagTape.clips.size);
assert.equal(DagTape.clips.size,160);
for(const q of SQUARES.filter(q=>q.type==='street')){
  const story=DAG_STORIES.streets[q.slug];
  assert.ok(story?.length===3);
  if(['majorstuen','barcode'].includes(q.slug))move(q);
  if(q.slug==='brugata')brain.specials.add(0);
  assert.equal(move(q),story[0]);
  assert.equal(move(q),story[1]);
  assert.equal(move(q),q.name+'.');
}
const tips=SQUARES.filter(q=>q.type==='tip');
tips.forEach((q,i)=>assert.equal(move(q),DAG_CUTS.tip[i]));
assert.equal(move(tips[0]),'Anonymous Tip.');
const sq=SQUARES[1];
const vars={p:'Nima',o:'Haakon',payerId:'seat0',ownerId:'seat1',s:sq.name,a:150,cash:7200};
function event(key,data,group){
  now+=10000;s.rollSeq++;
  const before=audio.length;
  brain.line(key,data);
  assert.equal(audio.length,before+1,key);
  assert.ok(DAG_CUTS[group].includes(audio.at(-1)),group+' got '+audio.at(-1));
  assert.ok(table.at(-1).cue.highlight);
}
s.travel=null;
s.props[sq.idx]={owner:'seat0'};
brain.landing(game);s.props[sq.idx].owner='seat1';brain.landing(game);
event('rentPaid',vars,'soldThenHit');
event('rentPaid',vars,'repeatRent');
event('rentPaid',{...vars,p:vars.o,o:vars.p,payerId:'seat1',ownerId:'seat0',s:SQUARES[3].name},'revenge');
brain.line('mgWin',vars);
event('mgWinStreak',{...vars,n:2},'serialEscape');
event('auctionWon',{...vars,a:sq.price+250,passed:true},'changedMind');
event('buyCheap',{...vars,cash:7},'lowCash');
event('trade',vars,'trade');
event('bankrupt',vars,'bankrupt');
event('win',vars,'win');
assert.doesNotMatch(brain.recent.join(' '),/Nima|Haakon|seat0|seat1/);
mouth.stop();brain.cancel();
console.log('All 16 street stories, tip sequence, recorded reactions and seat callbacks passed.');
