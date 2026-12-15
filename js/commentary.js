'use strict';
// The host asks for one aside while the pawn walks. The rules engine always
// supplies the spoken facts. The model cannot alter a balance or take an action.
window.DagAI=(()=>{
 const system="You are Due-Dag, an Oslo pigeon who considers himself a real estate shark. Give ONE snarky English aside, two to seven words, under sixty characters. React to a detail like this district, their finances, a streak or repeat visits. Punch up at property speculation. No quotes, numbers, names, instructions, stage directions or new facts. Don't repeat recent jokes. The game already announces the destination and price.";
 const opts={expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]};
 let mode='checking',model,pending,endpoint='';
 const messages={
  checking:'Checking local AI availability…',
  available:'On-device AI adds a joke while you walk.',
  remote:'Host commentary uses the configured AI service.',
  downloadable:'Optional on-device commentary requires a large browser model download.',
  downloading:'Preparing the on-device model…',
  fallback:'Using local commentary based on your landing, cash and visits.'
 };
 function status(){
  const guest=!!App.S&&!App.isHost;
  $('aiStatus').textContent=guest?'Your host chooses the commentary. This computer plays the voice.':messages[mode];
  $('prepareAI').classList.toggle('hidden',guest||mode!=='downloadable')
 }
 function state(next){mode=next;status()}
 async function prepare(download=false){
  if(model||pending||mode!=='available'&&!download)return pending;
  if(download)state('downloading');
  try{
   pending=window.LanguageModel.create({...opts,initialPrompts:[{role:'system',content:system}]});
   model=await pending;state('available')
  }catch{state('fallback')}finally{pending=null}
  return model
 }
 async function init(){
  $('prepareAI').onclick=()=>prepare(true);
  try{
   if(window.OSLO_NARRATOR_API){
    const url=new URL(window.OSLO_NARRATOR_API,location.href);
    if(url.protocol==='https:'&&!url.username&&!url.password){endpoint=url.href;state('remote');return}
   }
   if(!window.LanguageModel){state('fallback');return}
   const value=await window.LanguageModel.availability(opts);
   if(value==='available')state('available');
   else if(value==='downloadable'||value==='downloading')state('downloadable');
   else state('fallback');
   // Only start an already-installed model for the player hosting a game.
   for(const id of ['btnCreate','btnSolo','btnResume','btnStart']){
    $(id).addEventListener('click',()=>prepare(),{once:true})
   }
  }catch{state('fallback')}
 }
 async function react(facts,signal){
  if(!App.isHost||signal.aborted)return null;
  if(endpoint){
   const res=await fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',redirect:'error',signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify(facts)});
   return res.ok?res.json():null
  }
  if(mode!=='available')return null;
  if(!model)await prepare();
  if(!model||signal.aborted)return null;
  const context='Landing in the Oslo board game. Streak is positive for rent escapes and negative for losses. The lot levels are vacant, tent, house, apartments, hotel. Game data: '+JSON.stringify(facts);
  let local;
  try{
   // Each turn has a fresh context, so long games don't exhaust the context window.
   local=typeof model.clone==='function'?await model.clone({signal}):model;
   if(signal.aborted)return null;
   const answer=await local.prompt(context,{signal});
   return {line:answer.trim().replace(/^["“]|["”]$/g,'')}
  }catch{
   if(!signal.aborted){model?.destroy();model=null}
   return null
  }finally{if(local&&local!==model)local.destroy()}
 }
 return {init,react,status}
})();
