'use strict';
// Little screen-printed vignettes. All art is local, including the fallback for a new lot.
const PaperArt=(()=>{
 const black='#191829',cream='#fff2cd',gold='#ffcc35',pink='#f65a63',aqua='#58ccbf',blue='#68bced',rust='#c75937';
 const paths={
  cash:'<path fill="#399c78" d="M26 40l113-24 12 53L36 88z"/><path fill="#87efad" d="M21 30l113-24 12 52L30 78z"/><path fill="none" d="M31 36l97-21 8 37-100 18z"/><circle cx="83" cy="42" r="21" fill="'+cream+'"/><path d="M73 34l5 21m0-6 6-16m-5 10 14 8m-2-17 8-1" fill="none"/><path d="M42 47l6-1m71-12 6-1" stroke-width="6"/>',
  phone:'<g transform="rotate(-12 80 50)"><rect x="60" y="4" width="51" height="88" fill="'+black+'" rx="9"/><rect x="64" y="8" width="43" height="75" rx="5" fill="'+pink+'"/><path stroke="'+cream+'" d="M72 43q14 26 26 0M92 32v1" stroke-width="5" fill="none"/><path d="M79 12h12"/></g><path d="M35 32l9 7m-16 5 12 3m85-23 7-10m-6 18 14-4" fill="none"/>',
  sofa:'<path d="M37 72v17h10l3-18m75 0v17h-11l-2-18" fill="'+black+'"/><rect x="31" y="17" width="107" height="52" rx="12" fill="#cf724b"/><path d="M84 22v36"/><path fill="#ed9c6f" d="M23 54L18 40q11-13 22 1l3 13 78 1 3-15q21-14 24 4l-8 33-114 1z"/><path d="M46 61h73m-38-4v10" fill="none"/><path d="M56 27l16 7-8 12-17-6z" fill="'+aqua+'"/><path d="M92 31l10 6-4 8 15-3 2-15" fill="#914634" stroke="none"/>',
  ticket:'<g transform="rotate(10 80 50)"><path fill="'+cream+'" d="M47 10l10 4 7-6 8 6 9-7 8 7 9-5 7 5 10-6v80l-10-6-8 6-9-6-9 5-8-4-8 6-8-6-7 5z"/><path d="M58 23h44M58 32h36M58 69h44M58 75h31"/><circle cx="82" cy="51" r="15" fill="'+pink+'"/><path d="M83 42v9m-1 7v.1" stroke-width="5"/></g>',
  cabin:'<path fill="'+rust+'" d="M37 45h93v38H37z"/><path fill="'+cream+'" d="M31 45l34-33 47 2 26 32-55 3-18-24-20 26z"/><path d="M65 28l21 20v35H43V48z" fill="#fd845b"/><path fill="'+black+'" d="M56 59h13v22H56z"/><path fill="'+gold+'" d="M97 55h21v15H97z"/><path d="M108 55v15m-10-7h20"/><path fill="'+black+'" d="M107 17V6h9v16"/>',
  bottle:'<g transform="rotate(17 89 48)"><path fill="#2d8a5c" d="M75 7h19v23l12 13 1 45H63V44l12-14z"/><path d="M73 8h23v9H73z" fill="'+gold+'"/><path d="M64 46h42v27H64z" fill="'+cream+'"/><path d="M77 60q8-17 18 0l-9 7z" fill="'+pink+'"/></g><path d="M128 54h21l-11 13-2 18m-7 0h16" fill="'+cream+'"/><path d="M125 49l9-13m1 14 12-6"/>',
  siren:'<path d="M42 74l9-47q5-14 20-15h25q15 0 20 16l9 46z" fill="'+pink+'"/><path d="M83 12h14q14 0 20 17l8 45H84z" fill="'+blue+'"/><path stroke="'+cream+'" stroke-width="6" d="M61 44l3-16m6 27-1 3"/><path d="M36 71h95v15H36z" fill="#615f74"/><path d="M20 12l13 17M13 37l19 8m97-15 14-20m-10 32 17-6"/>',
  kebab:'<g transform="rotate(16 81 47)"><path d="M51 28q12-27 37-14 22-11 29 19l-16 38H61z" fill="#fab85d"/><path fill="#91bc48" d="M55 35q-17-19 4-16Q66 3 78 20 91 4 99 20q19-4 11 18z"/><circle cx="71" cy="28" r="8" fill="'+pink+'"/><path d="M77 35q17-21 28 0" fill="'+rust+'"/><path d="M52 32l61 6-14 52H69z" fill="'+cream+'"/><path d="M55 42l49 18-4 15-40-15z" fill="'+pink+'"/></g>',
  rat:'<path d="M57 68C-16 88 42 13 26 51" fill="none" stroke="#df7b81" stroke-width="6"/><path d="M43 74C23 27 98 18 109 34l34 33-33 10z" fill="#9592a3"/><circle cx="85" cy="29" r="17" fill="#ae9eb0"/><circle cx="85" cy="29" r="9" fill="#f3a9a0"/><circle cx="110" cy="47" r="10" fill="white"/><circle cx="114" cy="48" r="3"/><path d="M104 76l-4 7h17m-55-8-8 9h17m59-25 17-8m-15 21 16 5" fill="none"/><circle cx="141" cy="65" r="5" fill="'+pink+'"/>',
  tram:'<path fill="none" d="M61 29L84 8l11 17M34 7h87"/><path d="M25 24l98-3 20 10v44l-121 4z" fill="'+blue+'"/><path d="M22 39l91-2v19l-90 1zm101 0 14 2v14h-14z" fill="#eceeee"/><path d="M39 40v15m15-15v15m18-15v15m19-15v15m26-29v48"/><path stroke="'+cream+'" stroke-width="6" d="M27 67l79-2"/><circle cx="42" cy="79" r="7"/><circle cx="105" cy="78" r="7"/><circle cx="132" cy="66" r="5" fill="'+gold+'"/>',
  ship:'<path fill="'+pink+'" d="M58 42V14h21v27m14 0V17h21v23"/><path fill="'+cream+'" d="M32 59V39h19V29h71v12h12v16z"/><path d="M17 55l132-3-20 28H34z" fill="#346ba6"/><path d="M44 47h74" stroke-dasharray="5 10" stroke-width="6"/><path d="M17 81q9-9 19 0t18 0t18 0t18 0t18 0t18 0t18 0" stroke="'+aqua+'" stroke-width="8" fill="none"/>',
  sun:'<circle fill="'+gold+'" cx="83" cy="47" r="31"/><path d="M54 40l27 1q0 25-21 14zm57 0-25 1q0 25 21 14z" fill="'+black+'"/><path d="M72 61q12 9 22 0M82 2v8m1 74v7M35 48h9m78-1h10M49 15l6 7m57 52 8 7M47 81l8-8m57-50 7-7" fill="none" stroke-width="4"/>'
 };
 function scene(i){
  const q=SQUARES[i],port=[23,25].includes(i),sky=i===27,band=GROUPS[q.group-1].color;
  let city='<circle cx="'+(i%2?35:132)+'" cy="22" r="16" fill="'+gold+'" stroke-width="2"/>';
  for(let j=0;j<(sky?7:5);j++){
   const w=sky?26:36,x=j*(w-2)-5,y=(sky?4:20)+(i*7+j*21)%28;
   const face=sky?['#eff6ec','#474760','#aacbd2'][j%3]:[cream,'#fcb884','#eda788','#c1bd93',band][(i+j)%5];
   city+='<g transform="translate('+x+' '+y+')" stroke-width="2.1"><path fill="'+face+'" d="M0 2L'+w+' 0v90H0z"/>';
   if(!sky)city+='<path d="M-2 3L5 -7h22l11 9z" fill="'+(i>17?'#5b5975':rust)+'"/>';
   for(let r=0;r<3;r++)for(let k=0;k<2;k++)city+='<rect x="'+(4+k*(w/2))+'" y="'+(7+15*r)+'" width="'+(sky?5:9)+'" height="10" fill="'+((r+k+j+i)%4===0?gold:'#88aebb')+'"/>';
   city+='</g>'
  }
  city+='<path d="M0 74l166-4v25H0z" fill="'+(port?aqua:'#bcab9a')+'"/>';
  if(port)city+='<g transform="translate(46 30) scale(.7)">'+paths.ship+'</g>';
  else if([1,8,11,18].includes(i))city+='<g transform="translate(4 40) scale(.55)">'+paths.tram+'</g>';
  else if(!sky)city+='<path d="M103 83V45m-9 38h17" fill="none"/><path d="M103 47q-15-29 4-32 16 2-4 32" fill="'+gold+'"/><path fill="'+band+'" d="M12 79V50h51v30z"/><path d="M9 59l5-13h49l6 13z" fill="'+cream+'"/><path stroke="'+pink+'" stroke-dasharray="4 7" stroke-width="10" d="M17 52h42"/>';
  return city
 }
 function print(inner,sky){
  return '<svg viewBox="0 0 166 94" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class="paperArt" style="background:'+sky+'"><g stroke="'+black+'" stroke-width="3.8" stroke-linejoin="round" stroke-linecap="round" fill="'+black+'">'+inner+'</g></svg>'
 }
 const block=i=>print(scene(i),i===27?'#ed9fc6':'#93d8ed');
 function event(art){
  const rays=Array.from({length:13},(_,i)=>'<path d="M83 47l-12-120h29z" fill="#fff7d6" opacity=".4" stroke="none" transform="rotate('+i*27.69+' 83 47)"/>').join('');
  return print(rays+'<ellipse cx="85" cy="84" rx="60" ry="7" opacity=".18" stroke="none"/><g class="paperProp">'+(paths[art]||paths.ticket)+'</g>',art==='bottle'||art==='cabin'||art==='cash'?'#faba51':'#85dacc')
 }
 return {block,event}
})();
