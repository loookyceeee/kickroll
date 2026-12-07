/* ---------- rendering core: stage, 3D note highway ---------- */
const cv=$("c"),vid=$("v");let g=cv.getContext("2d");
let W=0,H=0,DPR=1,gemCache={};
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);g.setTransform(DPR,0,0,DPR,0,0);gemCache={}}
addEventListener('resize',resize);resize();
const RED='#ff1e3c',YEL='#ffe600',CYAN='#00e5ff',PINK='#ff2a8a',ORG='#ff7a00',WHT='#ffffff';
const FONTH='Anton,Impact,"Haettenschweiler","Arial Narrow Bold","Arial Black",sans-serif';
const FONTB='"Arial Black","Helvetica Neue",Arial,sans-serif';
/* glow sprites */
const sprites={};
function sprite(col){if(sprites[col])return sprites[col];const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),gr=x.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,col);gr.addColorStop(0.3,col+'aa');gr.addColorStop(1,col+'00');x.fillStyle=gr;x.fillRect(0,0,128,128);return sprites[col]=c}
function glow(x,y,r,col,a){g.globalAlpha=a;g.drawImage(sprite(col),x-r,y-r,r*2,r*2);g.globalAlpha=1}
/* chunky poster text: hard black outline + offset colour shadow */
function chunk(t,x,y,size,col,align,shadow,lw){
  g.font=`900 ${size}px ${FONTH}`;g.textAlign=align||'center';g.textBaseline='middle';g.lineJoin='round';
  if(shadow){g.fillStyle=shadow;g.strokeStyle=shadow;g.lineWidth=size*(lw||0.2);g.strokeText(t,x+size*0.06,y+size*0.07);g.fillText(t,x+size*0.06,y+size*0.07)}
  g.strokeStyle='#000';g.lineWidth=size*(lw||0.2);g.strokeText(t,x,y);g.fillStyle=col;g.fillText(t,x,y);
}
function txt(t,x,y,size,col,sh,align,w=800){g.font=`${w} ${size}px ${FONTB}`;g.textAlign=align||'center';g.textBaseline='middle';if(sh){g.shadowColor=col;g.shadowBlur=sh}g.fillStyle=col;g.fillText(t,x,y);g.shadowBlur=0}
/* camera drawing (full-screen calibration view + corner preview) */

const mapPt=p=>[S.cam==='user'?vr.dx+(1-p.x)*vr.dw:vr.dx+p.x*vr.dw,vr.dy+p.y*vr.dh];
function drawVideo(alpha){
  if(!camOn||vid.readyState<2||!vid.videoWidth)return;
  const vw=vid.videoWidth,vh=vid.videoHeight,sc=Math.min(W/vw,H/vh),dw=vw*sc,dh=vh*sc,dx=(W-dw)/2,dy=(H-dh)/2;
  vr={dx,dy,dw,dh};g.save();g.globalAlpha=alpha;
  if(S.cam==='user'){g.translate(dx+dw,dy);g.scale(-1,1)}else g.translate(dx,dy);
  g.drawImage(vid,0,0,dw,dh);g.restore();
}
const BONES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24]];
function drawSkel(map,lw,r){
  if(!lm)return;g.save();g.lineWidth=lw||3;g.strokeStyle='rgba(25,240,255,.9)';g.fillStyle='#fff';g.lineCap='round';
  for(const[a,b]of BONES){const A_=lm[a],B_=lm[b];if((A_.visibility??1)<0.3||(B_.visibility??1)<0.3)continue;const p=map(A_),q=map(B_);g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke()}
  for(const i of[11,12,13,14,15,16]){if((lm[i].visibility??1)<0.3)continue;const p=map(lm[i]);g.beginPath();g.arc(p[0],p[1],r||4,0,7);g.fill()}
  g.restore();
}
const PV={x:10,y:0,w:78,h:104};
function drawPreview(){
  if(!camOn||!vid.videoWidth)return;
  PV.w=Math.min(92,W*0.24);PV.h=PV.w*1.32;PV.y=Math.max(112,H*0.16);PV.x=10;
  if(!S.cpv){g.fillStyle='rgba(10,0,20,.7)';g.strokeStyle=CYAN;g.lineWidth=2;g.beginPath();g.arc(PV.x+18,PV.y+18,16,0,7);g.fill();g.stroke();txt('📷',PV.x+18,PV.y+19,15,'#fff');return}
  const vw=vid.videoWidth,vh=vid.videoHeight,sc=Math.max(PV.w/vw,PV.h/vh),dw=vw*sc,dh=vh*sc,ox=PV.x+(PV.w-dw)/2,oy=PV.y+(PV.h-dh)/2;
  g.save();g.beginPath();g.roundRect?g.roundRect(PV.x,PV.y,PV.w,PV.h,12):g.rect(PV.x,PV.y,PV.w,PV.h);g.clip();
  g.fillStyle='#000';g.fillRect(PV.x,PV.y,PV.w,PV.h);g.globalAlpha=0.85;
  if(S.cam==='user'){g.translate(ox+dw,oy);g.scale(-1,1)}else g.translate(ox,oy);
  g.drawImage(vid,0,0,dw,dh);g.restore();g.save();g.beginPath();g.roundRect?g.roundRect(PV.x,PV.y,PV.w,PV.h,12):g.rect(PV.x,PV.y,PV.w,PV.h);g.clip();
  drawSkel(p=>[ox+(S.cam==='user'?1-p.x:p.x)*dw,oy+p.y*dh],2.5,3);g.restore();
  g.strokeStyle=CYAN;g.globalAlpha=0.8;g.lineWidth=2;g.beginPath();g.roundRect?g.roundRect(PV.x,PV.y,PV.w,PV.h,12):g.rect(PV.x,PV.y,PV.w,PV.h);g.stroke();g.globalAlpha=1;
}
/* ---------- chart helpers: cues + rests ---------- */
function prepareChart(ch){
  const ns=ch.notes,cues=[],rests=[];let lastCue=-99;
  const nextAfter=t=>{for(const n of ns)if(n.t>=t-0.01)return n.t;return null};
  if(ch.rests&&ch.rests.length){ // kick-free windows from the chart (auto-detected + manually reviewed)
    for(const r of ch.rests){
      const nt=nextAfter(r[1]),label=r[0]<0.5?'INTRO':(ch.dur&&r[1]>=ch.dur-0.2)||nt===null?'OUTRO':'REST';
      const shownEnd=nt===null?r[1]:Math.max(r[0]+1.2,Math.min(r[1],nt-2.9));
      if(shownEnd-r[0]>=0.9)rests.push([r[0],shownEnd,label,nt===null?r[1]:nt]);
    }
  }else{
    for(let i=0;i<ns.length;i++){const n=ns[i],p=ns[i-1],gap=p?n.t-p.t:99;
      if(!p&&n.t>3.5)rests.push([0.8,n.t-2.9,'INTRO',n.t]);
      if(p&&gap>=3.4)rests.push([p.t+0.9,n.t-2.9,'REST',n.t])}
    const last=ns[ns.length-1];if(last&&ch.dur&&ch.dur-last.t>4)rests.push([last.t+1.2,ch.dur,'OUTRO',ch.dur]);
  }
  for(let i=0;i<ns.length;i++){
    const n=ns[i],p=ns[i-1],gap=p?n.t-p.t:99;
    let run=0;if(n.kind==='roll'&&(!p||p.kind!=='roll'||gap>=0.3)){let j=i;while(ns[j+1]&&ns[j+1].kind==='roll'&&ns[j+1].t-ns[j].t<0.3)j++;run=j-i+1}
    if(n.kind==='roll'&&run>=4&&gap>=0.6&&n.t-lastCue>3.5){cues.push({t:n.t,text:'KICKROLL!',sub:'FAST HAND TO HAND  L R L R',kind:'roll'});lastCue=n.t}
    else if(n.kind==='both'&&gap>=2.2&&n.t-lastCue>3.5){cues.push({t:n.t,text:'KICKS',sub:'BOTH ARMS PUNCH DOWN TOGETHER',kind:'kick'});lastCue=n.t}
  }
  ch.cues=cues;ch.rests=rests;return ch;
}
const restAt=(ch,st)=>{if(!ch||!ch.rests)return null;for(const r of ch.rests)if(st>=r[0]&&st<r[1])return r;return null};
/* ---------- visual state ---------- */
const V={pulse:0,sect:'drop',energy:1,rest:null,lastSect:'',lastRest:null};
function kickPulse(ch,st){
  const k=ch&&ch.kicks;if(!k||!k.length||st<k[0][0])return 0;
  let lo=0,hi=k.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(k[m][0]<=st)lo=m;else hi=m-1}
  return Math.exp(-(st-k[lo][0])/0.1)*(0.55+0.45*k[lo][1]);
}
function sectAt(ch,st){const s=ch&&ch.sections;if(!s)return'drop';for(const x of s){if(st>=x[0]&&st<x[1])return x[2]}return'mid'}
function updateVisual(ch,st,playing){
  const sec=sectAt(ch,st);V.rest=restAt(ch,st);
  if(sec!==V.lastSect){if(sec==='drop'&&playing&&st>0){FX.shake=Math.max(FX.shake,0.9);FX.flash=0.4;banner('THE DROP','#ffe600')}V.lastSect=sec}
  V.sect=V.rest?'break':sec;V.energy=V.rest?0.25:(sec==='break'?0.3:sec==='intro'?0.65:sec==='build'?0.85:1);
  V.pulse=V.rest?kickPulse(ch,st)*0.3:kickPulse(ch,st);
  if(S.fx!=='reduced'&&V.pulse>0.8&&sec==='drop'&&st-FX.lastStrobe>0.34){FX.lastStrobe=st;FX.strobe=0.14}
}
/* ---------- layout + perspective ---------- */
function mkHW(x,y,w,h,port){ // geometry of a highway inside rect
  return{cx:x+w/2,horY:y+h*(port?0.36:0.3),hitY:y+h*0.82,nh:Math.min(w*0.46,h*0.8),K:1.5,T:2.3,x,y,w,h};
}
let HW=mkHW(0,0,390,844,true);
const LAY={u:40,y:0,port:true,cs:0};
function layout(){
  const port=H>=W;LAY.port=port;
  HW=mkHW(0,0,W,H,port);
  if(port){LAY.u=Math.min(W/8.8,H*0.047);LAY.y=H*0.15}else{LAY.u=H*0.06;LAY.y=H*0.12}
}
const zOf=(h,tt)=>1+tt*h.K,yOf=(h,z)=>h.horY+(h.hitY-h.horY)/z,hwOf=(h,z)=>h.nh/z;
const laneXof=(h,l,z)=>h.cx+(l-1)*h.nh*0.5/z;
/* ---------- gems ---------- */
function gemSprite(kind){ // 'L' cyan, 'R' pink, 'K' yellow kick
  if(gemCache[kind])return gemCache[kind];
  const w=kind==='K'?300:210,h=Math.round(w*0.62),c=document.createElement('canvas'),pad=14;c.width=w+pad*2;c.height=h+pad*2;
  const x=c.getContext('2d'),cx=c.width/2,cy=c.height/2;
  const base=kind==='L'?['#a8fbff','#00c8e0','#005a73']:kind==='R'?['#ffc0dc','#ff2a8a','#7a0840']:['#fff9a8','#ffd400','#a86a00'];
  x.shadowColor=base[1];x.shadowBlur=pad;
  x.fillStyle='#000';x.beginPath();x.ellipse(cx,cy,w/2,h/2,0,0,7);x.fill();x.shadowBlur=0;
  const ew=w/2-w*0.035,eh=h/2-h*0.05;
  const gr=x.createRadialGradient(cx,cy-eh*0.35,eh*0.1,cx,cy,ew);gr.addColorStop(0,base[0]);gr.addColorStop(0.55,base[1]);gr.addColorStop(1,base[2]);
  x.fillStyle=gr;x.beginPath();x.ellipse(cx,cy,ew,eh,0,0,7);x.fill();
  x.strokeStyle='rgba(0,0,0,.55)';x.lineWidth=w*0.02;x.beginPath();x.ellipse(cx,cy,ew*0.78,eh*0.74,0,0,7);x.stroke();
  x.fillStyle='rgba(255,255,255,.75)';x.beginPath();x.ellipse(cx-ew*0.28,cy-eh*0.45,ew*0.38,eh*0.16,-0.15,0,7);x.fill();
  if(kind==='K'){ // punch-down arrow: BOTH arms drop on the kick
    x.fillStyle='#120400';x.beginPath();x.moveTo(cx,cy+eh*0.62);x.lineTo(cx-ew*0.34,cy-eh*0.02);x.lineTo(cx-ew*0.13,cy-eh*0.02);x.lineTo(cx-ew*0.13,cy-eh*0.55);x.lineTo(cx+ew*0.13,cy-eh*0.55);x.lineTo(cx+ew*0.13,cy-eh*0.02);x.lineTo(cx+ew*0.34,cy-eh*0.02);x.closePath();x.fill();
  }else{
    x.font=`900 ${h*0.62}px ${FONTH}`;x.textAlign='center';x.textBaseline='middle';x.lineWidth=h*0.1;x.strokeStyle='#000';x.lineJoin='round';
    x.strokeText(kind,cx,cy+h*0.04);x.fillStyle='#fff';x.fillText(kind,cx,cy+h*0.04);
  }
  gemCache[kind]=c;return c;
}
function drawGem(kind,x,y,wpx,alpha){const s=gemSprite(kind),r=wpx/(s.width-28);const dw=s.width*r,dh=s.height*r;g.globalAlpha=alpha;g.drawImage(s,x-dw/2,y-dh/2,dw,dh);g.globalAlpha=1}
/* ---------- stage ---------- */
let grain=null;
function makeGrain(){const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d'),d=x.createImageData(160,160);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255|0;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=Math.random()<0.5?26:0}x.putImageData(d,0,0);
  x.strokeStyle='rgba(255,255,255,.07)';for(let i=0;i<6;i++){x.beginPath();const sx=Math.random()*160,sy=Math.random()*160;x.moveTo(sx,sy);x.lineTo(sx+Math.random()*40-20,sy+Math.random()*40-20);x.stroke()}
  grain=g.createPattern(c,'repeat')}
const PALS={drop:[RED,ORG,YEL],mid:[PINK,CYAN,YEL],build:[ORG,PINK,YEL],intro:[CYAN,PINK,RED],break:[CYAN,'#3a6bff',PINK]};
function drawStage(st,dt){
  const h=HW,p=V.pulse,pal=PALS[V.sect]||PALS.drop,pw=G.pwOn>0&&phase==='play';
  const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#050205');gr.addColorStop(0.45,V.sect==='break'?'#050a18':'#14040a');gr.addColorStop(1,'#050205');g.fillStyle=gr;g.fillRect(0,0,W,H);
  // LED wall behind the coach
  const wx=W*0.17,ww=W*0.66,wy=H*0.03,wh=h.horY-H*0.05;
  g.fillStyle='#0b0306';g.fillRect(wx,wy,ww,wh);g.strokeStyle='#2a2a2a';g.lineWidth=4;g.strokeRect(wx,wy,ww,wh);
  g.globalCompositeOperation='lighter';
  const nb=22,bw=ww/nb;
  for(let i=0;i<nb;i++){const e=(0.25+0.75*Math.abs(Math.sin(st*(2.2+i*0.37)+i*1.3)))*(0.25+0.75*(p*0.8+V.energy*0.3)),bh=wh*0.7*e;g.fillStyle=pal[i%3];g.globalAlpha=0.55;g.fillRect(wx+i*bw+2,wy+wh-bh,bw-4,bh)}
  g.globalAlpha=1;glow(W/2,wy+wh*0.45,ww*0.55,pal[0],0.12+0.4*p*V.energy);
  g.globalCompositeOperation='source-over';
  g.fillStyle='rgba(0,0,0,.22)';for(let y=wy;y<wy+wh;y+=4)g.fillRect(wx,y,ww,1.5); // scanlines
  // truss + par cans
  g.strokeStyle='#444';g.lineWidth=3;g.beginPath();g.moveTo(0,H*0.028);g.lineTo(W,H*0.028);g.moveTo(0,H*0.012);g.lineTo(W,H*0.012);g.stroke();
  g.lineWidth=1.5;g.beginPath();for(let x=0;x<W;x+=18){g.moveTo(x,H*0.012);g.lineTo(x+9,H*0.028);g.lineTo(x+18,H*0.012)}g.stroke();
  g.globalCompositeOperation='lighter';
  for(let i=0;i<7;i++){const x=W*(0.07+i*0.143),col=pw?WHT:pal[i%3],on=0.35+0.65*(((i+Math.floor(st*(V.sect==='drop'?4:1.5)))%2)?p:0.4);
    glow(x,H*0.04,26,col,on*0.9);
    // light cone sweeping
    const ang=Math.sin(st*(0.7+i*0.13)+i*2)*0.35+(i-3)*0.1,L=H*0.62;
    const ex=x+Math.sin(ang)*L,ey=H*0.04+Math.cos(ang)*L,half=W*0.06;
    g.fillStyle=col;g.globalAlpha=(0.05+0.13*p)*V.energy*(0.6+0.4*G.hype);
    g.beginPath();g.moveTo(x-3,H*0.04);g.lineTo(x+3,H*0.04);g.lineTo(ex+half,ey);g.lineTo(ex-half,ey);g.closePath();g.fill();g.globalAlpha=1}
  g.globalCompositeOperation='source-over';
  // speaker stacks
  for(const sx of[0,W*0.865]){const sw=W*0.135,sy=H*0.115,sh=h.horY-sy+H*0.03;g.fillStyle='#0a0a0a';g.fillRect(sx,sy,sw,sh);g.strokeStyle='#333';g.lineWidth=2;g.strokeRect(sx,sy,sw,sh);
    for(let k=0;k<3;k++){const cy=sy+sh*(0.2+0.3*k),r=sw*(0.3+0.05*p*(k===2?0.5:1)*1.4);g.fillStyle='#1a1a1a';g.beginPath();g.arc(sx+sw/2,cy,r,0,7);g.fill();g.strokeStyle=k===1?pal[0]:'#444';g.lineWidth=2.5;g.stroke();g.fillStyle='#050505';g.beginPath();g.arc(sx+sw/2,cy,r*0.35,0,7);g.fill()}}
  // stage floor
  const fg=g.createLinearGradient(0,h.horY,0,H);fg.addColorStop(0,'#1a0a0c');fg.addColorStop(1,'#050204');g.fillStyle=fg;g.fillRect(0,h.horY,W,H-h.horY);
  g.fillStyle='#000';g.fillRect(0,h.horY-3,W,4);
  g.globalCompositeOperation='lighter';glow(W/2,h.horY,W*0.5,pal[0],0.12+0.3*p*V.energy);g.globalCompositeOperation='source-over';
}
/* ---------- the highway ---------- */
function quad(a,b,c,d){g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);g.lineTo(d[0],d[1]);g.closePath()}
function drawHighway(h,st,notes,opts){
  opts=opts||{};const p=opts.pulse||0,pw=opts.power,dim=opts.dim||0;
  const zF=zOf(h,h.T)*3.2,zB=zOf(h,-0.3),yF=yOf(h,zF),yB=yOf(h,zB),wF=hwOf(h,zF),wB=hwOf(h,zB);
  // road
  const rg=g.createLinearGradient(0,yF,0,yB);rg.addColorStop(0,'#150608');rg.addColorStop(1,pw?'#3a3320':'#2a0d12');g.fillStyle=rg;
  quad([h.cx-wF,yF],[h.cx+wF,yF],[h.cx+wB,yB],[h.cx-wB,yB]);g.fill();
  // lane flash
  for(const l of[0,2]){const f=(opts.laneFlash||[0,0,0])[l];if(f<0.02)continue;const x0=l===0?-1:0;
    g.globalCompositeOperation='lighter';g.fillStyle=l===0?CYAN:PINK;g.globalAlpha=f*0.22;
    quad([h.cx+x0*wF,yF],[h.cx+(x0+1)*wF,yF],[h.cx+(x0+1)*wB,yB],[h.cx+x0*wB,yB]);g.fill();g.globalAlpha=1;g.globalCompositeOperation='source-over'}
  // beat lines
  if(opts.beat){const b=opts.beat,k0=Math.ceil((st-0.5-opts.t0)/b);
    for(let k=k0;;k++){const t=opts.t0+k*b,tt=t-st;if(tt>h.T*1.6)break;const z=zOf(h,tt),y=yOf(h,z),w=hwOf(h,z);g.strokeStyle=k%4===0?'rgba(255,255,255,.34)':'rgba(255,255,255,.12)';g.lineWidth=(k%4===0?2.4:1.2)/z*1.4;g.beginPath();g.moveTo(h.cx-w,y);g.lineTo(h.cx+w,y);g.stroke()}}
  // lane dividers + hazard rails
  g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=2;g.beginPath();g.moveTo(h.cx,yF);g.lineTo(h.cx,yB);g.stroke();
  const step=0.22,k0=Math.floor((st-0.6)/step);
  for(let k=k0;;k++){const t0_=k*step,t1_=t0_+step;let a=t0_-st,b=t1_-st;if(a>h.T*2.2)break;a=Math.max(a,-0.3);b=Math.min(b,h.T*2.2);if(b<=a)continue;
    const za=zOf(h,a),zb=zOf(h,b),ya=yOf(h,za),yb=yOf(h,zb),wa=hwOf(h,za),wb=hwOf(h,zb),rw=0.07;
    g.fillStyle=(k&1)?(pw?WHT:YEL):'#111';
    for(const s of[-1,1]){quad([h.cx+s*wa,ya],[h.cx+s*wa*(1+rw),ya],[h.cx+s*wb*(1+rw),yb],[h.cx+s*wb,yb]);g.fill()}}
  g.strokeStyle=pw?WHT:RED;g.lineWidth=3;g.globalAlpha=0.85;g.beginPath();for(const s of[-1,1]){g.moveTo(h.cx+s*wF,yF);g.lineTo(h.cx+s*wB,yB)}g.stroke();g.globalAlpha=1;
  // hit row
  const yH=h.hitY,wH=h.nh;
  g.fillStyle='rgba(255,255,255,.08)';quad([h.cx-wH,yH-6],[h.cx+wH,yH-6],[h.cx+wH,yH+6],[h.cx-wH,yH+6]);g.fill();
  for(const l of[0,2]){
    const x=laneXof(h,l,1),f=(opts.laneFlash||[0,0,0])[l],col=l===0?CYAN:PINK,rw=h.nh*0.46,rh=rw*0.31;
    g.globalCompositeOperation='lighter';glow(x,yH,rw*1.5,col,0.25+0.5*f+0.15*p);g.globalCompositeOperation='source-over';
    g.fillStyle='#000';g.beginPath();g.ellipse(x,yH,rw*1.06,rh*1.12,0,0,7);g.fill();
    g.lineWidth=rw*0.13;g.strokeStyle=col;g.beginPath();g.ellipse(x,yH,rw,rh,0,0,7);g.stroke();
    g.fillStyle=f>0.1?'#fff':'rgba(255,255,255,.07)';g.globalAlpha=f>0.1?f:1;g.beginPath();g.ellipse(x,yH,rw*0.82,rh*0.8,0,0,7);g.fill();g.globalAlpha=1;
    g.fillStyle='#fff';g.font=`900 ${rh*1.2}px ${FONTH}`;g.textAlign='center';g.textBaseline='middle';g.globalAlpha=0.28+0.5*f;g.fillText(l===0?'L':'R',x,yH+rh*0.06);g.globalAlpha=1;
  }
  // notes, far -> near
  const ns=notes;let lo=0,hi=ns.length;const tmin=st-0.5;while(lo<hi){const m=(lo+hi)>>1;if(ns[m].t<tmin)lo=m+1;else hi=m}
  let last=lo;while(last<ns.length&&ns[last].t<st+h.T)last++;
  let prevRoll=null;
  for(let i=last-1;i>=lo;i--){
    const n=ns[i],tt=n.t-st;if(n.done&&n.res!=='miss'&&!opts.keepDone)continue;
    const z=zOf(h,tt),y=yOf(h,z),miss=n.res==='miss';
    const fade=Math.min(1,(h.T-tt)/0.35)*(tt<-0.2?Math.max(0,1+(tt+0.2)/0.3):1)*(miss?0.3:1)*(1-dim);
    if(fade<=0.01)continue;
    if(n.kind==='both'){
      const xl=laneXof(h,0,z),xr=laneXof(h,2,z),gw=h.nh*0.86/z;
      g.globalAlpha=fade;g.fillStyle='#000';quad([xl,y-gw*0.17],[xr,y-gw*0.17],[xr,y+gw*0.17],[xl,y+gw*0.17]);g.fill();
      g.fillStyle=miss?'#555':YEL;quad([xl,y-gw*0.12],[xr,y-gw*0.12],[xr,y+gw*0.12],[xl,y+gw*0.12]);g.fill();g.fillStyle='rgba(255,255,255,.55)';quad([xl,y-gw*0.1],[xr,y-gw*0.1],[xr,y-gw*0.04],[xl,y-gw*0.04]);g.fill();g.globalAlpha=1;
      drawGem('K',xl,y,gw,fade);drawGem('K',xr,y,gw,fade);
    }else{
      const x=laneXof(h,n.lane,z),gw=h.nh*0.58/z;
      drawGem(n.lane===0?'L':'R',x,y,gw,fade);
    }
  }
}
