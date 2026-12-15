// A draft belongs only to the dressing room. Save publishes the same numeric
// appearance the lobby, walking actors and cutscenes consume.
window.Studio=(()=>{
 'use strict';
 const paths={
  head:'M5 13V9a7 7 0 0 1 14 0v4M9 12V9m6 3V9M4 13h16v5H4zM7 18q5 7 10 0',
  face:'M3 11a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9 9v1m6-1v1m-6 4q3 3 6 0',
  outfit:'M8 3 2 6 4 12 7 11V21H17V11L20 12 22 6 16 3Q12 10 8 3Z',
  close:'M5 5 19 19M5 19 19 5',left:'M15 5 8 12 15 19',right:'M9 5 16 12 9 19',
  shuffle:'M3 4H7Q10 4 13 12T18 20H21M18 17 21 20 18 23M3 20H7Q9 20 11 15M14 8Q16 4 18 4H21M18 1 21 4 18 7',
  reset:'M3 4v6h6M4 9a8.5 8.5 0 1 1 1 9',
  walk:'M16 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM5 13l2-4 5-2 3 4 5 1m-8-5-2 7 5 3 1 5m-6-8-2 5-4 3',
  still:'M8 6V18M16 6V18',download:'M12 2v13m-5-5 5 5 5-5M4 16V21H20V16',check:'M4 12 10 18 21 6'
 };
 const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
 const views=['front','right3','right','back','left','left3'];
 const pages={head:['head','hair','accent'],face:['eyes','facial','skin'],outfit:['outfit','dye','accent']};
 let dialog,choices,preview,frame,previous,drag,draft,seat,team,walking,angle,page,feedback;
 const node=name=>dialog.querySelector('#studio'+name);
 const rotate=by=>{angle=(angle+by+views.length)%views.length;preview.setAttribute('aria-label','Character preview, '+['front','three-quarter right','right','back','left','three-quarter left'][angle])};
 const me=()=>App.S?.players.find(p=>p.id===App.myId);
 const selection=()=>OsloLooks.clean(draft);
 const active=()=>draft||OsloLooks.preset(seat);

 // Paper subway tiles, ripped flyers, a painted street grate and old posters
 // are scenery only. The live character above them uses the game renderer.
 function backdrop(){
  return `<svg class="stBackdrop" viewBox="0 0 480 660" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="stBrick" width="137" height="81" patternUnits="userSpaceOnUse" patternTransform="rotate(-3)">
        <path d="M-2 1H140M-2 41H140M1 0V40M70 41V81" stroke="#276778" stroke-width="3"/>
        <path d="M4 4h125M-2 44H65M73 44H140" stroke="#8bd2c9" stroke-width="3"/>
        <path d="m4 36 19-9 5 6 13-3-2 8H4Z" fill="#38879a"/>
      </pattern>
      <pattern id="stGrate" width="19" height="19" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
        <path fill="#141626" d="M0 0H9V20H0Z"/>
      </pattern>
      <pattern id="stDots" width="10" height="10" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="4" r="2.2" fill="#71c7b6"/>
      </pattern>
    </defs>
    <path fill="#49a3ac" d="M0 0H480V660H0Z"/>
    <path fill="url(#stBrick)" d="M0 0H480V490H0Z"/>
    <path fill="#235178" d="M0 69 480 51V96L0 123Z" stroke="#1c2946" stroke-width="4"/>
    <path d="M-5 0Q210 193 484 8M-4 21Q352 141 487 17M391 59V123L396 135" stroke="#191829" fill="none" stroke-width="4"/>
    <path fill="#51abaa" stroke="#33828e" stroke-width="4" d="M61 240Q87 152 147 163L233 99L299 134L346 124L362 177Q423 163 419 294L378 470L139 490Z"/>
    <path fill="url(#stDots)" d="M68 246Q110 93 300 123L401 222L370 465L91 480Z"/>
    <path fill="#bbefe0" d="M110 225 75 202 139 209ZM122 184 98 142 157 195ZM347 211 377 164 368 206ZM301 145 320 108 315 144Z"/>
    <g transform="translate(-20,177) rotate(-9)" stroke="#191829" stroke-width="4">
      <path fill="#267388" stroke="none" d="M9 10H103L104 163 6 195Z"/>
      <path fill="#fff7df" d="M0 0H97L92 40 99 54 95 88 96 111 85 109 88 128 71 118 64 129 2 137Z"/>
      <path fill="#ff7561" d="M8 9H86V100H10Z" stroke="none"/>
      <path fill="#54527c" d="M9 87Q31 77 42 40Q70 17 76 47L69 81L80 99H26Z"/>
      <path fill="#ffcc32" d="M69 46 87 60 68 61Z"/>
      <circle cx="62" cy="43" r="9" fill="#fff7df"/><circle cx="66" cy="43" r="3" fill="#191829" stroke="none"/>
      <path d="M26 72 54 65 46 80M21 111 61 109"/>
      <path d="M35-5 70-2 71 9 33 6Z" fill="#e6cd95" stroke="none"/>
    </g>
    <g transform="translate(428,153) rotate(13)" stroke="#191829" stroke-width="4">
      <path fill="#f9ba45" d="M0 0H80V94H38L29 88 22 95H0Z"/>
      <path fill="#191829" d="M15 33 46 14 30 48 49 35 13 84 26 49 10 57Z"/>
    </g>
    <path d="M375 333 421 281 403 337 471 280 452 316 484 300M386 361Q409 317 438 338L458 353M417 346L414 387M428 343V373" stroke="#225664" stroke-width="13" fill="none"/>
    <path d="M375 333 421 281 403 337 471 280 452 316 484 300M386 361Q409 317 438 338L458 353M417 346L414 387M428 343V373" stroke="#f67590" stroke-width="7" fill="none"/>
    <path d="M0 367 37 341 19 393 67 350 39 414M3 423Q63 392 96 407" stroke="#237389" stroke-width="8" fill="none"/>
    <path d="M0 469 480 446V660H0Z" fill="#817b90" stroke="#191829" stroke-width="5"/>
    <path d="M0 479 480 455V476L0 504Z" fill="#484559"/>
    <path d="M12 487 40 487M85 488 41 554 66 553 9 619M423 474 481 524M-4 566 480 544" fill="none" stroke="#514e62" stroke-width="3"/>
    <g stroke="#191829" stroke-width="4">
      <path fill="#564858" d="M439 382 449 384 447 402 464 428 459 478 424 476 426 427 439 401Z"/>
      <path fill="#b3bf69" d="M426 430 464 435 463 462 426 457Z"/>
      <path fill="#fff4d5" d="M27 445 63 439 65 484 37 488Z"/>
      <path fill="#ec504b" d="M27 457 63 452 64 469 33 473Z"/>
      <path stroke-width="3" d="M16 527 66 512 46 532 81 535 53 550Z" fill="#ffecbf"/>
    </g>
    <ellipse cx="247" cy="536" rx="190" ry="46" fill="#36304388"/>
    <path d="M65 516H415V533C415 586 65 589 65 533Z" stroke="#191829" stroke-width="5" fill="#ffcb31"/>
    <path d="M65 516H415V533C415 586 65 589 65 533Z" fill="url(#stGrate)"/>
    <ellipse cx="240" cy="516" rx="175" ry="43" fill="#f9c435" stroke="#191829" stroke-width="5"/>
    <ellipse cx="240" cy="516" rx="149" ry="32" fill="#ffeb96" stroke="#191829" stroke-width="3"/>
    <ellipse cx="241" cy="516" rx="92" ry="22" fill="#523d3c45"/>
    <path d="M0 601 480 584V666H0Z" fill="#484559" stroke="#191829" stroke-width="4"/>
    </svg>`;
 }

 function init(){
  if(dialog)return;
  dialog=document.createElement('dialog');
  dialog.id='studio';dialog.setAttribute('aria-labelledby','studioTitle');
  dialog.innerHTML=`<div class="stWindow">
   <div class="stScene">
    ${backdrop()}
    <h2 id="studioTitle">My <em>Character</em></h2>
    <canvas id="studioPreview" width="960" height="1320" role="img"></canvas>
    <button id="studioLeft" class="stTurn" aria-label="Rotate left" title="Rotate left">${svg('left')}</button>
    <button id="studioRight" class="stTurn" aria-label="Rotate right" title="Rotate right">${svg('right')}</button>
    <div class="stStageTools">
     <button id="studioWalk" aria-pressed="false"></button>
     <button id="studioDownload" title="Download a transparent character PNG">${svg('download')}Save PNG</button>
    </div>
   </div>
   <div class="stControls">
    <div class="stTop">
     <div class="stTabs" role="group" aria-label="Character options">
      ${Object.keys(pages).map(t=>'<button data-tab="'+t+'">'+svg(t)+t+'</button>').join('')}
     </div>
     <button id="studioCancel" title="Cancel changes (Esc)" aria-label="Cancel changes">${svg('close')}</button>
    </div>
    <div id="studioChoices"></div>
    <div class="stFooter">
     <button id="studioReset" title="Restore original appearance">${svg('reset')}Reset</button>
     <button id="studioShuffle" class="turq">${svg('shuffle')}Shuffle</button>
     <button id="studioSave" class="primary">${svg('check')}Save character</button>
    </div>
   </div>
  </div>`;
  document.body.appendChild(dialog);
  choices=node('Choices');preview=node('Preview');
  node('Left').onclick=()=>rotate(-1);
  node('Right').onclick=()=>rotate(1);
  node('Walk').onclick=()=>walk(!walking);
  node('Download').onclick=()=>exportCharacterPNG(selection(),views[angle]);
  node('Shuffle').onclick=()=>{draft=OsloLooks.random();celebrate();refresh()};
  node('Reset').onclick=()=>{draft=null;angle=1;rotate(0);walk(false);refresh()};
  node('Cancel').onclick=close;
  node('Save').onclick=()=>{
   if(App.S&&App.S.phase!=='lobby')return close();
   saveMyLook(selection());window.dispatchEvent(new CustomEvent('lookchange'));close()
  };
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  dialog.onkeydown=e=>{
   if(e.key==='Escape'){e.preventDefault();close()}
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();rotate(e.key==='ArrowRight'?1:-1)
   }
   e.stopPropagation()
  };
  preview.onpointerdown=e=>{preview.setPointerCapture(e.pointerId);drag={x:e.clientX,i:e.pointerId}};
  preview.onpointermove=e=>{
   if(!drag||drag.i!==e.pointerId)return;
   const steps=Math.trunc((e.clientX-drag.x)/38);
   if(steps){rotate(steps%views.length);drag.x+=steps*38}
  };
  preview.onlostpointercapture=()=>drag=null;
  dialog.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>setPage(b.dataset.tab));
  choices.onclick=e=>{
   const b=e.target.closest('[data-field]');if(!b)return;
   draft={...active(),[b.dataset.field]:Number(b.dataset.index)};
   if(angle===3)rotate(-2);
   refresh()
  }
 }
 function walk(on){
  walking=on;
  node('Walk').setAttribute('aria-pressed',String(on));
  node('Walk').innerHTML=on?svg('still')+'Stop':svg('walk')+'Walk'
 }
 function celebrate(){feedback=performance.now()+690}
 function setPage(tab){
  page=tab;
  dialog.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(page===b.dataset.tab)));
  choices.dataset.page=page;
  choices.replaceChildren();
  for(const key of pages[page]){
   const data=OsloLooks.options[key],section=document.createElement('section');
   section.className='stGroup st-'+key+(data.colors?' stColor':' stShapes');
   section.setAttribute('aria-label',data.title);
   section.dataset.group=key;
   const heading=document.createElement('h3');
   heading.textContent=data.title;
   heading.appendChild(document.createElement('span'));
   const row=document.createElement('div');row.className='stRow';
   row.style.setProperty('--columns',data.colors?data.colors.length:key==='outfit'?3:6);
   for(const [i,name] of data.labels.entries()){
    const b=document.createElement('button');b.type='button';
    b.title=name;b.setAttribute('aria-label',data.title+' · '+name);
    b.dataset.field=key;b.dataset.index=i;
    if(data.colors){
     b.style.setProperty('--tone',data.colors[i]);b.innerHTML=svg('check')
    }else{
     const cv=document.createElement('canvas');cv.width=cv.height=200;
     cv.setAttribute('aria-hidden','true');b.appendChild(cv);
     if(key==='outfit')b.append(name)
    }
    row.appendChild(b)
   }
   section.append(heading,row);choices.appendChild(section)
  }
  refresh()
 }
 function refresh(){
  const current=active();
  for(const item of choices.children){
   const key=item.dataset.group,data=OsloLooks.options[key];
   item.querySelector('h3 span').textContent=data.labels[current[key]];
   for(const b of item.querySelectorAll('[data-index]')){
    const idx=Number(b.dataset.index);
    b.setAttribute('aria-pressed',String(idx===current[key]));
    if(data.colors)continue;
    const cv=b.querySelector('canvas'),g=cv.getContext('2d');
    g.resetTransform();g.clearRect(0,0,200,200);
    const scale={head:1.79,eyes:2.32,facial:2.28,outfit:2.25}[key];
    g.translate(100,100+({head:151,eyes:135,facial:131,outfit:74}[key])*scale);
    g.scale(scale,scale);
    drawActor(g,seat,{look:{...current,[key]:idx},time:1,view:key==='outfit'?'right3':'front',color:team})
   }
  }
 }
 function paint(ms){
  if(!dialog.open)return;
  const g=preview.getContext('2d'),t=ms/1000;
  g.resetTransform();g.clearRect(0,0,960,1320);
  g.translate(480,1040);g.scale(3.9,3.9);
  drawActor(g,seat,{time:t,phase:t*8.2,walk:walking?1:0,view:views[angle],mood:ms<feedback?'happy':'idle',color:team,look:draft});
  frame=requestAnimationFrame(paint)
 }
 function open(){
  init();if(dialog.open||App.S&&App.S.phase!=='lobby')return;
  previous=document.activeElement;
  team=me()?.color||PLAYER_COLORS[0];seat=Math.max(0,PLAYER_COLORS.indexOf(team));
  draft=OsloLooks.clean(me()?me().look:getMyLook());feedback=0;
  angle=1;rotate(0);walk(false);setPage('head');
  dialog.showModal();dialog.querySelector('[data-tab=head]').focus({preventScroll:true});
  paint(performance.now())
 }
 function close(){
  if(!dialog?.open)return;
  cancelAnimationFrame(frame);dialog.close();drag=null;
  if(previous?.isConnected)previous.focus({preventScroll:true})
 }
 return {init,open,close,get isOpen(){return !!dialog?.open},get look(){return selection()},get view(){return views[angle]}}
})();
