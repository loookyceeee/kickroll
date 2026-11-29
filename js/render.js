/* ---------- rendering: lights, coach, move cards, HUD, effects ---------- */
const cv=$('c'),g=cv.getContext('2d'),vid=$('v');
let W=0,H=0,DPR=1,iconCache={};
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);g.setTransform(DPR,0,0,DPR,0,0);iconCache={}}
addEventListener('resize',resize);resize();
const PINK='#ff2a6d',RED='#ff1f3d',CYAN='#19f0ff',GOLD='#ffd23f';
const FONT='-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
/* glow sprites */
const sprites={};
function sprite(col){if(sprites[col])return sprites[col];const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),gr=x.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,col);gr.addColorStop(0.25,col+'88');gr.addColorStop(1,col+'00');x.fillStyle=gr;x.fillRect(0,0,128,128);return sprites[col]=c}
function glow(x,y,r,col,a){g.globalAlpha=a;g.drawImage(sprite(col),x-r,y-r,r*2,r*2);g.globalAlpha=1}
function txt(t,x,y,size,col,sh,align,w=800){g.font=`${w} ${size}px ${FONT}`;g.textAlign=align||'center';g.textBaseline='middle';if(sh){g.shadowColor=col;g.shadowBlur=sh}g.fillStyle=col;g.fillText(t,x,y);g.shadowBlur=0}
function starPath(x,y,r,ir){g.beginPath();for(let i=0;i<10;i++){const a=-PI/2+i*PI/5,rr=i%2?ir:r;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.closePath()}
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
  PV.w=Math.min(92,W*0.24);PV.h=PV.w*1.32;PV.y=Math.max(70,H*0.115);PV.x=10;
  if(!S.cpv){g.fillStyle='rgba(10,0,20,.7)';g.strokeStyle=CYAN;g.lineWidth=2;g.beginPath();g.arc(PV.x+18,PV.y+18,16,0,7);g.fill();g.stroke();txt('📷',PV.x+18,PV.y+19,15,'#fff');return}
  const vw=vid.videoWidth,vh=vid.videoHeight,sc=Math.max(PV.w/vw,PV.h/vh),dw=vw*sc,dh=vh*sc,ox=PV.x+(PV.w-dw)/2,oy=PV.y+(PV.h-dh)/2;
  g.save();g.beginPath();g.roundRect?g.roundRect(PV.x,PV.y,PV.w,PV.h,12):g.rect(PV.x,PV.y,PV.w,PV.h);g.clip();
  g.fillStyle='#000';g.fillRect(PV.x,PV.y,PV.w,PV.h);g.globalAlpha=0.85;
  if(S.cam==='user'){g.translate(ox+dw,oy);g.scale(-1,1)}else g.translate(ox,oy);
  g.drawImage(vid,0,0,dw,dh);g.restore();g.save();g.beginPath();g.roundRect?g.roundRect(PV.x,PV.y,PV.w,PV.h,12):g.rect(PV.x,PV.y,PV.w,PV.h);g.clip();
  drawSkel(p=>[ox+(S.cam==='user'?1-p.x:p.x)*dw,oy+p.y*dh],2.5,3);g.restore();
  g.strokeStyle=CYAN;g.globalAlpha=0.8;g.lineWidth=2;g.beginPath();g.roundRect?g.roundRect(PV.x,PV.y,PV.w,PV.h,12):g.rect(PV.x,PV.y,PV.w,PV.h);g.stroke();g.globalAlpha=1;
}
/* visual state derived from the song */
const V={pulse:0,sect:'intro',energy:1,kickIdx:0,dropT:-9,lastSect:''};
function kickPulse(st){
  const k=chart&&chart.kicks;if(!k||!k.length)return 0;
  let lo=0,hi=k.length-1;if(st<k[0][0])return 0;
  while(lo<hi){const m=(lo+hi+1)>>1;if(k[m][0]<=st)lo=m;else hi=m-1}
  const d=st-k[lo][0];return Math.exp(-d/0.1)*(0.55+0.45*k[lo][1]);
}
function sectAt(st){const s=chart&&chart.sections;if(!s)return'drop';for(const x of s){if(st>=x[0]&&st<x[1])return x[2]}return st<0?'intro':'mid'}
function updateVisual(st){
  const sec=sectAt(st);
  if(sec!==V.lastSect){if(sec==='drop'&&phase==='play'&&st>0){FX.shake=Math.max(FX.shake,1);FX.flash=0.5;banner('DROP','#ffffff')}V.lastSect=sec}
  V.sect=sec;V.energy=sec==='break'||sec==='rest'?0.35:sec==='intro'||sec==='outro'?0.65:sec==='build'?0.85:1;
  V.pulse=kickPulse(st);
  if(S.fx!=='reduced'&&V.pulse>0.8&&sec==='drop'&&st-FX.lastStrobe>0.34){FX.lastStrobe=st;FX.strobe=0.16}
}
const SECTCOL={rest:['#040a1c','#0a1a3a'],intro:['#14051f','#2b0a3a'],build:['#1a0620','#3a0a30'],drop:['#1c0309','#45051c'],mid:['#13051f','#32093a'],break:['#040a1c','#0a1a3a'],outro:['#14051f','#2b0a3a']};
function drawBG(st,dt){
  const c=SECTCOL[V.sect]||SECTCOL.drop,gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#05010a');gr.addColorStop(0.45,c[0]);gr.addColorStop(1,c[1]);g.fillStyle=gr;g.fillRect(0,0,W,H);
  const p=V.pulse,cx=W/2,hz=H*0.52;
  // back glow behind coach
  const gcol=V.sect==='break'?'#19a0ff':V.sect==='drop'?'#ff1f3d':'#ff2a6d';
  g.globalCompositeOperation='lighter';glow(cx,H*0.32,Math.max(W,H)*(0.55+0.15*p),gcol,0.28+0.4*p*V.energy);
  // lasers
  const nl=V.sect==='drop'?7:V.sect==='break'?2:V.sect==='mid'?4:V.sect==='build'?5:3,tt=st*(V.sect==='drop'?1.1:0.6);
  g.lineCap='round';
  for(let i=0;i<nl;i++){
    const fromTop=i%2===0,ox=W*(0.08+0.84*(i/(Math.max(1,nl-1)))),oy=-10,ang=Math.sin(tt*1.3+i*1.7)*0.55+(i/(nl-1||1)-0.5)*0.9;
    const L=Math.max(W,H)*1.3,ex=ox+Math.sin(ang)*L*0.9,ey=oy+Math.cos(ang)*L,col=i%3===0?CYAN:i%3===1?PINK:RED;
    g.strokeStyle=col;g.globalAlpha=(0.1+0.32*p)*(V.energy);g.lineWidth=9;g.beginPath();g.moveTo(ox,oy);g.lineTo(ex,ey);g.stroke();
    g.globalAlpha=(0.25+0.5*p)*V.energy;g.lineWidth=2;g.stroke();void fromTop;
  }
  g.globalAlpha=1;
  // floor: perspective grid scrolling with the beat
  const bt=chart&&chart.beat?chart.beat:0.375,ph=(st/bt)%1;
  g.strokeStyle=gcol;g.lineWidth=1.5;
  for(let i=0;i<9;i++){const f=((i+ph)/9),y=hz+(H-hz)*f*f;g.globalAlpha=(0.05+0.35*f)*(0.5+0.7*p);g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  for(let i=-8;i<=8;i++){g.globalAlpha=0.22;g.beginPath();g.moveTo(cx+i*W*0.02,hz);g.lineTo(cx+i*W*0.2,H);g.stroke()}
  g.globalAlpha=1;
  // neon tubes at the edges, pumping with the kick
  for(const x of[5,W-5]){const h=H*(0.25+0.6*p*V.energy);g.fillStyle=PINK;g.globalAlpha=0.35+0.5*p;g.fillRect(x-2,H*0.5-h/2,4,h);glow(x,H*0.5,h*0.55,PINK,0.35*p+0.1)}
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  // floor ring under the coach
  g.globalCompositeOperation='lighter';g.strokeStyle=gcol;g.lineWidth=3;g.globalAlpha=0.3+0.5*p;g.beginPath();g.ellipse(cx,LAY.feet,W*(0.2+0.04*p),H*0.022,0,0,7);g.stroke();g.globalAlpha=1;g.globalCompositeOperation='source-over';
}
/* layout */
const LAY={u:50,y:0,feet:0,ly:0,cs:56,hitX:0,win:1.8,port:true};
function layout(){
  const play=phase==='play'||phase==='end'||phase==='prep'||phase==='calib';
  const port=H>=W;LAY.port=port;
  if(play){LAY.u=port?Math.min(W/6.6,H*0.065):H*0.1;LAY.y=H*(port?0.31:0.27)}
  else{LAY.u=port?Math.min(W/5.6,H*0.058):H*0.075;LAY.y=H*(port?0.22:0.24)}
  LAY.feet=LAY.y+4.1*LAY.u+LAY.u*0.3;LAY.cs=Math.min(60,Math.max(40,W*0.14),H*0.13);LAY.ly=H*(port?0.865:0.84);LAY.hitX=W*(port?0.2:0.14);
}
/* pictogram cards */
function figure(c,x,y,s,type,col,lw){ // stick-figure pictogram on context c, s = half size
  const k=s*0.9;c.strokeStyle=col;c.fillStyle=col;c.lineWidth=lw;c.lineCap='round';c.lineJoin='round';
  const shY=y-0.12*k,hipY=y+0.34*k;
  c.beginPath();c.arc(x,y-0.42*k,0.15*k,0,7);c.fill();
  c.beginPath();c.moveTo(x,y-0.24*k);c.lineTo(x,hipY);c.moveTo(x,hipY);c.lineTo(x-0.16*k,y+0.78*k);c.moveTo(x,hipY);c.lineTo(x+0.16*k,y+0.78*k);c.stroke();
  const arm=(sd,ex,ey,hx,hy)=>{c.beginPath();c.moveTo(x,shY);c.lineTo(x+sd*ex*k,y+ey*k);c.lineTo(x+sd*hx*k,y+hy*k);c.stroke();c.beginPath();c.arc(x+sd*hx*k,y+hy*k,0.085*k,0,7);c.fill()};
  if(type==='up'){arm(-1,0.38,-0.3,0.3,-0.68);arm(1,0.38,-0.3,0.3,-0.68)}
  else if(type==='down'){arm(-1,0.25,0.18,0.3,0.55);arm(1,0.25,0.18,0.3,0.55)}
  else if(type==='over'){arm(-1,0.12,-0.45,0.1,-0.85);arm(1,0.12,-0.45,0.1,-0.85)}
  else if(type==='L'){arm(-1,0.36,0.1,0.42,0.52);arm(1,0.3,-0.05,0.14,-0.32)}
  else if(type==='R'){arm(1,0.36,0.1,0.42,0.52);arm(-1,0.3,-0.05,0.14,-0.32)}
}
function cardSprite(type,gold,s){
  const key=type+gold+s;if(iconCache[key])return iconCache[key];
  const c=document.createElement('canvas'),d=DPR,pad=s*0.2;c.width=c.height=Math.ceil((s+2*pad)*d);
  const x=c.getContext('2d');x.scale(d,d);x.translate(pad,pad);
  const base=gold?['#ffe27a','#c88a00']:type==='over'?['#ff5a2a','#c0102e']:['#ff4d8d','#a8104e'];
  const gr=x.createLinearGradient(0,0,0,s);gr.addColorStop(0,base[0]);gr.addColorStop(1,base[1]);
  x.shadowColor=gold?GOLD:PINK;x.shadowBlur=s*0.25;x.fillStyle=gr;x.beginPath();if(x.roundRect)x.roundRect(0,0,s,s,s*0.2);else x.rect(0,0,s,s);x.fill();x.shadowBlur=0;
  x.strokeStyle='rgba(255,255,255,.92)';x.lineWidth=2;x.stroke();
  figure(x,s/2,s*0.5,s*0.5,type,'#fff',Math.max(2,s*0.065));
  if(type==='up'||type==='down'||type==='over'){const ax=s*0.86,ay=s*0.2,dir=type==='down'?1:-1;x.fillStyle='#fff';x.beginPath();x.moveTo(ax,ay+dir*s*0.09);x.lineTo(ax-s*0.08,ay-dir*s*0.06);x.lineTo(ax+s*0.08,ay-dir*s*0.06);x.fill()}
  if(gold){x.fillStyle='#fff';x.font=`900 ${s*0.22}px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText('★',s*0.17,s*0.2)}
  c._pad=pad;return iconCache[key]=c;
}
function drawCard(type,gold,x,y,s,scale){const c=cardSprite(type,gold,Math.round(s)),pad=c._pad,w=(s+2*pad)*scale;g.drawImage(c,x-w/2,y-w/2,w,w)}
/* move-card lane along the bottom */
function drawLane(st){
  const{cs,ly,hitX}=LAY,spd=(W-hitX)/LAY.win,p=V.pulse,bx=6,bw=W-12,bh=cs*1.7;
  g.fillStyle='rgba(8,0,18,.62)';g.beginPath();if(g.roundRect)g.roundRect(bx,ly-bh/2,bw,bh,16);else g.rect(bx,ly-bh/2,bw,bh);g.fill();
  g.strokeStyle='rgba(255,42,109,.55)';g.lineWidth=2;g.stroke();
  g.save();g.beginPath();if(g.roundRect)g.roundRect(bx,ly-bh/2,bw,bh,16);else g.rect(bx,ly-bh/2,bw,bh);g.clip();
  // beat ticks
  if(chart.mode!=='raw'&&chart.beat){const b=chart.beat,k0=Math.ceil((st-0.4-chart.t0)/b);
    for(let k=k0;;k++){const t=chart.t0+k*b,x=hitX+(t-st)*spd;if(x>W)break;g.strokeStyle=k%4===0?'rgba(255,255,255,.28)':'rgba(255,255,255,.1)';g.lineWidth=k%4===0?2:1;g.beginPath();g.moveTo(x,ly-bh/2);g.lineTo(x,ly+bh/2);g.stroke()}}
  // hit zone
  g.globalCompositeOperation='lighter';const hz=g.createLinearGradient(hitX-cs*0.7,0,hitX+cs*0.7,0);hz.addColorStop(0,'rgba(25,240,255,0)');hz.addColorStop(0.5,`rgba(25,240,255,${0.18+0.3*p})`);hz.addColorStop(1,'rgba(25,240,255,0)');g.fillStyle=hz;g.fillRect(hitX-cs*0.7,ly-bh/2,cs*1.4,bh);g.globalCompositeOperation='source-over';
  g.strokeStyle=CYAN;g.lineWidth=3;g.globalAlpha=0.9;g.beginPath();if(g.roundRect)g.roundRect(hitX-cs*0.62,ly-cs*0.62,cs*1.24,cs*1.24,cs*0.24);else g.rect(hitX-cs*0.62,ly-cs*0.62,cs*1.24,cs*1.24);g.stroke();g.globalAlpha=1;
  // notes (draw far->near so the nearest sits on top)
  const ns=chart.notes;let i0=0,lo=0,hi=ns.length;const tmin=st-0.35;while(lo<hi){const m=(lo+hi)>>1;if(ns[m].t<tmin)lo=m+1;else hi=m}i0=lo;
  let last=i0;while(last<ns.length&&ns[last].t<st+LAY.win+0.15)last++;
  const rr=cs*0.22;let prevRoll=null;
  for(let i=last-1;i>=i0;i--){
    const n=ns[i];if(n.done&&n.res!=='miss')continue;
    const x=hitX+(n.t-st)*spd,fade=Math.min(1,(W+20-x)/60),miss=n.res==='miss';
    g.globalAlpha=Math.max(0,fade)*(miss?0.28:1);
    const near=Math.max(0,1-Math.abs(x-hitX)/(cs*1.2)),sc=1+0.18*near;
    if(n.kind==='roll'){
      const y=ly+(n.lane===0?-1:1)*cs*0.28,col=n.lane===0?CYAN:'#ff5a9a';
      g.fillStyle=n.gold?GOLD:col;g.beginPath();g.arc(x,y,rr*sc*(n.gold?1.25:1),0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();
      if(rr>10){g.fillStyle='#1a0420';g.font=`900 ${rr*1.1}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(n.lane===0?'L':'R',x,y+1)}
    }else drawCard(n.kind==='over'?'over':n.dir,n.gold||n.kind==='over',x,ly,cs,sc);
    g.globalAlpha=1;
  }
  void prevRoll;
  g.restore();
  // label for the next move, above the hit box
  let nx=null;for(let i=i0;i<ns.length;i++){if(!ns[i].done&&ns[i].t>st-0.2){nx=ns[i];break}}
  if(nx&&nx.t-st<1.5){const lab=nx.kind==='over'?'OVERHEAD · SLAM':nx.kind==='both'?(nx.dir==='up'?'BOTH ARMS ▲ UP':'BOTH ARMS ▼ DOWN'):nx.lane===0?'ROLL · LEFT':'ROLL · RIGHT';
    txt(lab,hitX-cs*0.62,ly-bh/2-11,Math.min(13,W*0.034),nx.gold||nx.kind==='over'?GOLD:CYAN,6,'left',900)}
}
/* HUD */
function drawHUD(st){
  const now=performance.now(),top=Math.max(8,0);
  // progress
  const prog=Math.max(0,Math.min(1,st/(chart.dur||chartEnd||1)));g.fillStyle='rgba(255,255,255,.12)';g.fillRect(0,0,W,4);const pg=g.createLinearGradient(0,0,W,0);pg.addColorStop(0,CYAN);pg.addColorStop(1,PINK);g.fillStyle=pg;g.fillRect(0,0,W*prog,4);
  // score (count-up)
  FX.scoreShown+=(G.score-FX.scoreShown)*0.18;txt(Math.round(FX.scoreShown).toLocaleString(),14,top+26,Math.min(34,W*0.085),'#fff',10,'left',900);
  txt('SCORE',14,top+8,10,'#ff9ac0',0,'left',700);
  // stars + meter
  const f=starFrac(),n=starsOf(f),sx=W/2,sy=top+30,sr=Math.min(14,W*0.037),gap=sr*2.5;
  const mw=gap*4+sr*2,mx=sx-mw/2;
  g.fillStyle='rgba(255,255,255,.14)';g.beginPath();if(g.roundRect)g.roundRect(mx,sy+sr+6,mw,7,3.5);else g.rect(mx,sy+sr+6,mw,7);g.fill();
  const fill=Math.min(1,f/0.9);const mg=g.createLinearGradient(mx,0,mx+mw,0);mg.addColorStop(0,CYAN);mg.addColorStop(0.7,PINK);mg.addColorStop(1,GOLD);g.fillStyle=mg;g.beginPath();if(g.roundRect)g.roundRect(mx,sy+sr+6,Math.max(7,mw*fill),7,3.5);else g.rect(mx,sy+sr+6,mw*fill,7);g.fill();
  for(let i=0;i<5;i++){const x=sx+(i-2)*gap,lit=i<n;starPath(x,sy,sr,sr*0.45);g.fillStyle=lit?GOLD:'rgba(255,255,255,.12)';g.fill();g.strokeStyle=lit?'#fff':'rgba(255,255,255,.3)';g.lineWidth=1.5;g.stroke();if(lit&&i===n-1){glow(x,sy,sr*2.4,GOLD,0.35+0.25*V.pulse)}}
  // combo
  if(G.combo>=2){const pop=1+0.25*Math.max(0,1-(now-(G.comboT||0))/180);g.save();g.translate(W-14,top+66);g.scale(pop,pop);txt('×'+G.combo,0,0,Math.min(30,W*0.075),G.combo>=50?GOLD:G.combo>=25?'#ff9ac0':'#fff',12,'right',900);g.restore();txt('COMBO',W-14,top+46,10,'#ff9ac0',0,'right',700)}
  // quit
  txt('✕',W-24,top+16,20,'rgba(255,255,255,.7)',0,'center',700);
}
function drawFeedback(){
  const now=performance.now();
  if(FX.fb){const a=(now-FX.fb.t)/1000,L=0.55;if(a<L){const pop=a<0.09?0.6+0.4*(a/0.09)*1.6:1+0.12*Math.max(0,1-(a-0.09)/0.15);const sz=Math.min(64,W*0.16)*FX.fb.size;
    g.save();g.translate(LAY.port?W/2:W*0.8,LAY.port?H*(FX.fb.size<1?0.595:0.585):H*0.45);g.scale(Math.min(1.3,pop),Math.min(1.3,pop));if(FX.fb.txt==='X')g.rotate(Math.sin(a*60)*0.06*(1-a/L));g.globalAlpha=Math.min(1,(L-a)/0.2);
    g.lineWidth=sz*0.12;g.strokeStyle='rgba(20,0,30,.8)';g.lineJoin='round';g.font=`900 ${sz}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.strokeText(FX.fb.txt,0,0);
    txt(FX.fb.txt,0,0,sz,FX.fb.col,22,'center',900);g.restore()}}
  if(FX.banner){const a=(now-FX.banner.t)/1000,L=1.1;if(a<L){const k=a<0.15?a/0.15:1,sz=Math.min(54,W*0.14);g.save();g.translate(LAY.port?W/2:W*0.2,LAY.port?H*0.43:H*0.4);g.scale(0.7+0.3*k,0.7+0.3*k);g.globalAlpha=Math.min(1,(L-a)/0.35);
    g.lineWidth=sz*0.14;g.strokeStyle='rgba(20,0,30,.85)';g.font=`900 ${sz}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.strokeText(FX.banner.txt,0,0);txt(FX.banner.txt,0,0,sz,FX.banner.col,30,'center',900);g.restore()}}
}
function drawFXLayer(dt){
  g.globalCompositeOperation='lighter';
  for(let i=FX.rings.length-1;i>=0;i--){const r=FX.rings[i];r.l-=dt;if(r.l<=0){FX.rings.splice(i,1);continue}const k=1-r.l/r.m;g.strokeStyle=r.c;g.globalAlpha=(1-k)*0.9;g.lineWidth=3+6*(1-k);g.beginPath();g.arc(r.x,r.y,r.r0+(r.r1-r.r0)*Math.sqrt(k),0,7);g.stroke()}
  for(let i=FX.parts.length-1;i>=0;i--){const p=FX.parts[i];p.l-=dt;if(p.l<=0){FX.parts.splice(i,1);continue}p.vy+=500*dt;p.vx*=0.985;p.x+=p.vx*dt;p.y+=p.vy*dt;g.globalAlpha=Math.min(1,p.l/p.m*1.4);g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,p.r*(0.5+p.l/p.m),0,7);g.fill()}
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
}
function drawCountdown(st){
  if(st>=0.6)return;const n=Math.ceil(-st);const f=(-st)%1;
  if(st<0){const k=1-f,sc=1+0.6*(1-k)*(1-k);g.save();g.translate(W/2,H*0.44);g.scale(sc,sc);g.globalAlpha=Math.min(1,k*3);txt(String(n),0,0,Math.min(150,W*0.4),'#fff',40,'center',900);g.restore();txt('GET READY',W/2,H*0.26,Math.min(28,W*0.07),CYAN,12,'center',900)}
  else{const k=st/0.6;g.save();g.translate(W/2,H*0.44);g.scale(1+k*0.8,1+k*0.8);g.globalAlpha=1-k;txt('GO!',0,0,Math.min(120,W*0.32),GOLD,40,'center',900);g.restore()}
}
function drawOverlays(dt){
  if(FX.flash>0.01){g.fillStyle=`rgba(255,255,255,${FX.flash*0.55})`;g.fillRect(0,0,W,H);FX.flash*=Math.pow(0.0008,dt)}
  if(FX.strobe>0.005&&S.fx!=='reduced'){g.fillStyle=`rgba(255,240,250,${FX.strobe})`;g.fillRect(0,0,W,H);FX.strobe*=Math.pow(0.00001,dt)}
  const vg=g.createRadialGradient(W/2,H*0.45,Math.min(W,H)*0.45,W/2,H*0.5,Math.max(W,H)*0.8);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.55)');g.fillStyle=vg;g.fillRect(0,0,W,H);
}
/* demo choreography used behind the menus */
const MENU={notes:null,loop:24,beat:0.375};
function menuNotes(){
  const b=MENU.beat,n=[];let t=1;
  const both=(t,d)=>n.push({t,lane:1,kind:'both',dir:d,gold:false});
  for(let bar=0;bar<8;bar++){
    const t0=1+bar*4*b;
    if(bar%4===2){for(let i=0;i<8;i++)n.push({t:t0+i*b/2,lane:i%2?2:0,kind:'roll',dir:'down',gold:false});for(let i=4;i<8;i++){}}
    else if(bar%4===3){n.push({t:t0,lane:1,kind:'over',dir:'down',gold:true});both(t0+b*1.5,'up');both(t0+b*2,'down');both(t0+b*3,'up')}
    else for(let i=0;i<4;i++)both(t0+i*b,i%2?'up':'down');
  }
  void t;MENU.loop=1+8*4*b+0.6;MENU.notes=n;MENU.kicks=n.map(x=>[x.t,0.9]);return n;
}
/* main frame */
let lastF=performance.now();
function frame(){requestAnimationFrame(frame);let keep=chart;try{frameBody()}catch(e){console.error('frame',e.message,e.stack&&e.stack.split('\n')[1]);if(chart!==keep&&keep!==undefined)chart=keep}}
function frameBody(){
  const now=performance.now(),dt=Math.min(0.05,(now-lastF)/1000);lastF=now;
  g.setTransform(DPR,0,0,DPR,0,0);g.globalAlpha=1;g.globalCompositeOperation="source-over";detect(now);layout();
  const playing=phase==='play';
  let st;
  if(playing)st=songTime();
  else{if(!MENU.notes){menuNotes()}st=(now/1000)%MENU.loop;if(phase!=='menu'&&phase!=='title'&&phase!=='end'&&phase!=='prep'&&phase!=='calib'){}}
  const showMenuCoach=!playing;
  const ch=playing?chart:{kicks:MENU.kicks,sections:[[0,999,'drop']],beat:MENU.beat,t0:1,mode:'grid',notes:MENU.notes,dur:999};
  const keep=chart;chart=ch;try{
  updateVisual(st);
  g.save();
  if(FX.shake>0.01&&S.fx!=='reduced'){const m=FX.shake*FX.shake*12;g.translate((Math.random()-0.5)*m,(Math.random()-0.5)*m);FX.shake*=Math.pow(0.02,dt)}
  drawBG(st,dt);
  if(playing||phase==='menu'||phase==='title'){
    let gold=FX.goldGlow;FX.goldGlow*=Math.pow(0.03,dt);
    if(playing){for(const n of chart.notes){if(n.done)continue;if(n.t>st+0.4)break;if(n.gold&&n.t>st-0.05){gold=Math.max(gold,0.6);break}}}
    drawCoach(g,W/2,LAY.y,LAY.u,st,{gold,pulse:V.pulse,energy:V.energy});
  }
  if(playing){
    judgeTick(st);
    drawLane(st);drawFXLayer(dt);drawFeedback();drawHUD(st);drawCountdown(st);drawPreview();
    if(st>chartEnd){chart=keep;endGame();chart=ch}
  }else if(phase==='prep'||phase==='calib'){
    drawVideo(0.95);drawSkel(mapPt,4,5);drawCalib(now);
  }else if(phase==='menu'||phase==='title'||phase==='end'){if(phase==='end'&&Math.random()<dt*2.5){const x=W*(0.1+0.8*Math.random()),y=H*(0.1+0.3*Math.random());burst(x,y,['#ffd23f','#ff2a6d','#19f0ff'][(Math.random()*3)|0],26,320,1.1);ring(x,y,'#ffd23f',6,60,0.5)}drawFXLayer(dt)}
  drawOverlays(dt);
  g.restore();
  }finally{chart=keep}
}
function drawCalib(now){
  const el=(now-phT)/1000,vis=arm.L.vis&&arm.R.vis;
  g.fillStyle='rgba(5,0,12,.45)';g.fillRect(0,0,W,H);
  if(phase==='prep'){
    const left=5-el;txt('STAND BACK · WAIST UP',W/2,H*0.14,Math.min(26,W*0.065),'#fff',14);txt('Both arms in frame · room above your head · arms down',W/2,H*0.14+34,Math.min(14,W*0.037),'#ff9ac0');
    txt(Math.max(1,Math.ceil(left))+'',W/2,H*0.42,130,PINK,30,'center',900);
    if(left<=0){phase='calib';phT=now;calAcc={n:0,len:0}}
  }else{
    txt('HOLD STILL…',W/2,H*0.14,Math.min(30,W*0.075),'#fff',14);
    g.strokeStyle=PINK;g.lineWidth=9;g.lineCap='round';g.beginPath();g.arc(W/2,H*0.42,54,-1.57,-1.57+6.283*Math.min(1,el/2));g.stroke();
    if(!vis)txt('Can’t see both arms!',W/2,H*0.58,22,'#ffb347',8);
    if(el>=2){
      if(finishCalib()){if(pend){pend=false;startPlay()}else{enterMenu();toast('Calibrated ✓ — strike to test')}}
      else{phT=now;calAcc={n:0,len:0}}
    }
  }
}
