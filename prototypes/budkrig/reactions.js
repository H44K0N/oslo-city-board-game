'use strict';
// The six painted backgrounds act as locked-off cutaway cameras. The puppets are separate.
const sceneFiles=['Brugata','Vaterland','Grønland','Tøyen','Storgata','Barcode'];
const scenePaths=sceneFiles.map(name=>'../../assets/backgrounds/'+name.toLowerCase().replace(/ø/g,'o')+'.png');
const plates={};
sceneFiles.forEach((name,i)=>{let img=new Image();img.src=scenePaths[i];plates[name]=img});
function closeup(){
 const base=plates[names[space()]],paid=st.phase==='pay';
 if(!base||!base.complete||!base.naturalWidth||mode!==0||camAmount>.12||(!paid&&st.phase!=='purchase'))return;
 let t=st.elapsed;if(t<.27||t>1.86)return;
 let a=clamp((t-.27)/.1)*clamp((1.86-t)/.17);
 ctx.save();ctx.globalAlpha=a;
 let w=Math.max(W,H*16/9),h=w*9/16;
 ctx.drawImage(base,(W-w)/2,(H-h)/2,w,h);
 const j=st.turn,k=clamp((t-.27)/1.6),unit=Math.min(H/435,W/350);
 function figure(id,x,s,mood,view){
  ctx.save();
  ctx.translate(x,H*.77);ctx.scale(s,s);
  ellipse(0,0,74,15,'#19182948');
  if(mood==='happy')ctx.translate(0,-12*Math.abs(sin((t-.26)*6)));
  drawActor(ctx,id,{time:tm,view,mood,phase:0,walk:0});
  ctx.restore()
 }
 if(paid){
  let sep=Math.min(W*.204,H*.235);
  figure(1-j,W/2+sep,unit*.94,'happy','left3');
  figure(j,W/2-sep,unit,'sad','right3');
  for(let i=0;i<6;i++){
   let p=clamp((t-.35-i*.1)*1.65);
   if(p>0&&p<1)ellipse(W*.5+mix(-sep,sep,p),H*.6-H*.24*sin(p*Math.PI),unit*(3+4*Math.abs(cos(p*9))),unit*9,yellow,ink,unit*1.5)
  }
 }else figure(j,W*.5,unit*(1+.135*ease(k)),'happy','front');
 ctx.fillStyle=ink;ctx.fillRect(0,0,W,H*.038);ctx.fillRect(0,H*.962,W,H*.038);
 ctx.restore()
 return true
}
