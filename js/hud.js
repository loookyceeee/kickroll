/* ---------- HUD, banners, hit effects, demos, main loop ---------- */
const RINGS=[];
function spawnHits(dt){
  const sc=HW.nh/180;
  for(const h of FX.hits){
    for(const l of h.lanes){
      const x=laneXof(HW,l,1),y=HW.hitY,n=(h.big?15:8)*(S.fx==='reduced'?0.5:1)*(G.pwOn>0?1.4:1);
      const cols=['#ff7a00','#ffd23f','#ff2a2a','#fff3a0'];
      for(let i=0;i<n&&FX.parts.length<320;i++)FX.parts.push({x:x+(Math.random()-0.5)*HW.nh*0.3,y:y-4,vx:(Math.random()-0.5)*70*sc,vy:-(200+Math.random()*420)*sc*(h.big?1.15:0.8),l:0.3+Math.random()*0.35,m:0.65,c:cols[(Math.random()*4)|0],r:(h.big?30:18)*sc*(0.6+Math.random()*0.8),g:500,f:1});
      burst(x,y,l===0?CYAN:l===2?PINK:YEL,h.big?10:5,300*sc,0.5,600);
      RINGS.push({x,y,c:h.tier==='perfect'?YEL:l===0?CYAN:PINK,l:0.38,m:0.38,r:HW.nh*0.46});
    }
  }
  FX.hits.length=0;
}
function drawFXLayer(dt){
  g.globalCompositeOperation='lighter';
  for(let i=RINGS.length-1;i>=0;i--){const r=RINGS[i];r.l-=dt;if(r.l<=0){RINGS.splice(i,1);continue}const k=1-r.l/r.m;g.strokeStyle=r.c;g.globalAlpha=(1-k)*0.9;g.lineWidth=2+7*(1-k);g.beginPath();g.ellipse(r.x,r.y,r.r*(1+0.8*k),r.r*0.31*(1+0.8*k),0,0,7);g.stroke()}
  for(let i=FX.parts.length-1;i>=0;i--){
    const p=FX.parts[i];p.l-=dt;if(p.l<=0){FX.parts.splice(i,1);continue}
    p.vy+=(p.g==null?500:p.g)*dt;p.vx*=0.99;p.x+=p.vx*dt;p.y+=p.vy*dt;const k=p.l/p.m;
    if(p.f){glow(p.x,p.y,p.r*(0.5+k),p.c,Math.min(1,k*1.6))}
    else{g.globalAlpha=Math.min(1,k*1.4);g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,p.r*(0.5+k),0,7);g.fill()}
  }
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
}
/* hazard stripe pattern */
let hazard=null;
function hazardPat(){if(hazard)return hazard;const c=document.createElement('canvas');c.width=c.height=36;const x=c.getContext('2d');x.fillStyle=YEL;x.fillRect(0,0,36,36);x.fillStyle='#111';x.beginPath();x.moveTo(0,18);x.lineTo(18,0);x.lineTo(36,0);x.lineTo(0,36);x.closePath();x.fill();x.beginPath();x.moveTo(18,36);x.lineTo(36,18);x.lineTo(36,36);x.closePath();x.fill();return hazard=g.createPattern(c,'repeat')}
function plate(cx,cy,w,h,rot,fill,border){g.save();g.translate(cx,cy);g.rotate(rot);g.fillStyle=border||'#000';g.fillRect(-w/2-4,-h/2-4,w+8,h+8);g.fillStyle=fill;g.fillRect(-w/2,-h/2,w,h);return}
/* --- cues + rest banner --- */
function drawCues(st){
  const ch=chart,top=HW.horY+(HW.hitY-HW.horY)*0.22,now=performance.now();
  const r=V.rest;
  if(r){
    const h=Math.min(78,H*0.092),w=W+20,y=top+h*0.3;
    g.save();g.translate(W/2,y);g.rotate(-0.05);
    g.fillStyle='#000';g.fillRect(-w/2,-h/2-8,w,h+16);g.fillStyle=hazardPat();g.fillRect(-w/2,-h/2-8,w,9);g.fillRect(-w/2,h/2-1,w,9);
    g.fillStyle='#000';g.fillRect(-w/2,-h/2,w,h);
    const lab=r[2]==='INTRO'?'GET READY':r[2]==='OUTRO'?'OUTRO':'BREAKDOWN – REST';
    chunk(lab,0,-h*0.08,Math.min(h*0.74,W*0.115),YEL,'center');
    g.restore();
    const left=r[3]?r[3]-st:99;
    txt(r[2]==='OUTRO'?'THANKS FOR RAVING':'NO KICKS  ·  ARMS DOWN  ·  HEADBANG',W/2,y+h*0.62+10,Math.min(14,W*0.036),'#fff',0,'center',900);
    if(left<4.2&&left>0)txt('KICKS BACK IN '+Math.max(1,Math.ceil(left-0.2)),W/2,y+h*0.62+34,Math.min(18,W*0.046),CYAN,10,'center',900);
    return;
  }
  for(const c of ch.cues||[]){
    const a=st-(c.t-2.8);if(a<0||st>c.t+0.15)continue;
    const k=Math.min(1,a/0.25),sz=Math.min(64,W*0.17),pop=1+0.15*Math.max(0,1-a/0.3);
    const fl=(Math.floor(now/110)%2)===0;
    g.save();g.translate(W/2,top+sz*0.2);g.rotate(-0.045);g.scale(pop,pop);g.globalAlpha=k*(st>c.t-0.1?Math.max(0,1-(st-(c.t-0.1))/0.25):1);
    const bw=Math.min(W*0.94,Math.max(W*0.6,c.text.length*sz*0.5+60)),bh=sz*1.55;
    g.fillStyle='#000';g.fillRect(-bw/2-5,-bh/2-5,bw+10,bh+10);g.fillStyle=c.kind==='roll'?PINK:YEL;g.fillRect(-bw/2,-bh/2,bw,bh);
    g.fillStyle='#000';g.fillRect(-bw/2,bh/2-bh*0.33,bw,bh*0.33);
    chunk(c.text,0,-bh*0.12,sz,'#fff','center','#000',0.14);
    txt(c.sub,0,bh/2-bh*0.165,Math.min(13,W*0.034),c.kind==='roll'?(fl?CYAN:PINK):YEL,0,'center',900);
    g.restore();
  }
}
/* --- HUD --- */
function star(x,y,r,ir){g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?ir:r;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.closePath()}
function drawGauge(cx,cy,r){
  g.save();g.lineCap='butt';
  g.fillStyle='#000';g.beginPath();g.arc(cx,cy,r+8,Math.PI,0);g.lineTo(cx+r+8,cy+10);g.lineTo(cx-r-8,cy+10);g.closePath();g.fill();
  const seg=[[0,0.34,RED],[0.34,0.68,YEL],[0.68,1,'#25e04a']];
  for(const s of seg){g.strokeStyle=s[2];g.lineWidth=r*0.34;g.beginPath();g.arc(cx,cy,r*0.78,Math.PI+s[0]*Math.PI+0.01,Math.PI+s[1]*Math.PI-0.01);g.stroke()}
  const ang=Math.PI+Math.PI*G.hype+Math.sin(performance.now()/90)*0.025*(0.4+V.pulse);
  g.strokeStyle='#fff';g.lineWidth=4;g.lineCap='round';g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(ang)*r*0.98,cy+Math.sin(ang)*r*0.98);g.stroke();
  g.fillStyle='#fff';g.beginPath();g.arc(cx,cy,6,0,7);g.fill();g.restore();
  chunk('HYPE',cx,cy+22,15,'#fff','center',RED,0.18);
}
function drawHUD(st){
  const now=performance.now(),top=Math.max(6,0),port=H>=W;
  // progress
  const prog=Math.max(0,Math.min(1,st/(chart.dur||chartEnd||1)));g.fillStyle='rgba(255,255,255,.14)';g.fillRect(0,0,W,5);g.fillStyle=RED;g.fillRect(0,0,W*prog,5);
  // rock meter
  const gr=Math.min(50,W*0.13);drawGauge(gr+14,gr+22,gr);
  // score
  FX.scoreShown+=(G.score-FX.scoreShown)*0.2;
  const ssz=Math.min(50,W*0.13);chunk(Math.round(FX.scoreShown).toLocaleString(),W/2+gr*0.55,top+ssz*0.62,ssz,YEL,'center',RED);
  // stars
  const f=starFrac(),n=starsOf(f),sr=Math.min(11,W*0.03),sy=top+ssz*1.28,gap=sr*2.6,sx=W/2+gr*0.55;
  for(let i=0;i<5;i++){const x=sx+(i-2)*gap;star(x,sy,sr,sr*0.45);g.fillStyle=i<n?YEL:'#222';g.fill();g.strokeStyle='#000';g.lineWidth=2.5;g.stroke()}
  // quit
  chunk('X',W-24,top+24,26,'#fff','center',RED,0.16);
  // multiplier badge
  const mr=Math.min(36,W*0.095),mx=mr+12,my=H-mr-12,mult=Math.min(4,1+Math.floor(G.combo/10));
  g.fillStyle='#000';g.beginPath();g.arc(mx,my,mr+5,0,7);g.fill();
  g.lineWidth=mr*0.2;g.strokeStyle='#2a2a2a';g.beginPath();g.arc(mx,my,mr*0.82,0,7);g.stroke();
  const seg=mult>=4?10:G.combo%10;g.strokeStyle=G.pwOn>0?WHT:YEL;for(let i=0;i<seg;i++){const a0=-Math.PI/2+i*0.628+0.05;g.beginPath();g.arc(mx,my,mr*0.82,a0,a0+0.5);g.stroke()}
  chunk((G.pwOn>0?mult*2:mult)+'X',mx,my+1,mr*0.9,G.pwOn>0?WHT:'#fff','center',G.pwOn>0?CYAN:RED,0.16);
  // streak
  if(G.combo>=2){const pop=1+0.25*Math.max(0,1-(now-(G.comboT||0))/180);g.save();g.translate(W-14,H-mr-12);g.scale(pop,pop);chunk(String(G.combo),0,0,Math.min(44,W*0.115),G.combo>=50?YEL:'#fff','right',RED);g.restore();txt('NOTE STREAK',W-14,H-mr-12+Math.min(28,W*0.07),10,'#ff9ac0',0,'right',900)}
  // star power bar
  const bw=Math.min(W*0.3,150),bx=W/2-bw/2+(port?6:0),by=H-26;
  g.fillStyle='#000';g.fillRect(bx-4,by-8,bw+8,18);g.fillStyle='#222';g.fillRect(bx,by-4,bw,10);
  g.fillStyle=G.pwOn>0?(Math.floor(now/90)%2?WHT:YEL):CYAN;g.fillRect(bx,by-4,bw*G.pw,10);
  txt(G.pwOn>0?'STAR POWER! 2X':'STAR POWER',W/2+(port?6:0),by-17,10,G.pwOn>0?YEL:'#9ff',0,'center',900);
}
function drawFeedback(){
  const now=performance.now(),yy=HW.hitY+(H-HW.hitY)*0.5;
  if(FX.fb){const a=(now-FX.fb.t)/1000,L=0.5;if(a<L){const pop=a<0.08?0.6+0.4*(a/0.08)*1.6:1+0.1*Math.max(0,1-(a-0.08)/0.15);const sz=Math.min(50,W*0.13)*FX.fb.size;
    g.save();g.translate(W/2,yy);const sp=Math.min(1.25,pop);g.scale(sp,sp);if(FX.fb.txt==='MISS')g.rotate(Math.sin(a*60)*0.06*(1-a/L));g.globalAlpha=Math.min(1,(L-a)/0.18);chunk(FX.fb.txt,0,0,sz,FX.fb.col,'center','#000',0.16);g.restore()}}
  if(FX.banner){const a=(now-FX.banner.t)/1000,L=1.0;if(a<L){const k=a<0.12?a/0.12:1,sz=Math.min(54,W*0.145);g.save();g.translate(W/2,HW.horY+(HW.hitY-HW.horY)*0.44);g.rotate(-0.04);g.scale(0.7+0.3*k,0.7+0.3*k);g.globalAlpha=Math.min(1,(L-a)/0.3);chunk(FX.banner.txt,0,0,sz,FX.banner.col,'center',RED,0.18);g.restore()}}
}
function drawCountdown(st){
  if(st>=0.6)return;
  if(st<0){const n=Math.ceil(-st),f=(-st)%1,k=1-f,sc=1+0.6*(1-k)*(1-k);g.save();g.translate(W/2,HW.horY+(HW.hitY-HW.horY)*0.3);g.scale(sc,sc);g.globalAlpha=Math.min(1,k*3);chunk(String(n),0,0,Math.min(170,W*0.45),'#fff','center',RED);g.restore();chunk('GET READY',W/2,HW.horY-H*0.02,Math.min(34,W*0.09),CYAN,'center',RED)}
  else{const k=st/0.6;g.save();g.translate(W/2,HW.horY+(HW.hitY-HW.horY)*0.3);g.scale(1+k*0.8,1+k*0.8);g.globalAlpha=1-k;chunk('GO!',0,0,Math.min(140,W*0.38),YEL,'center',RED);g.restore()}
}
function drawOverlays(dt){
  if(FX.flash>0.01){g.fillStyle=`rgba(255,255,255,${FX.flash*0.5})`;g.fillRect(0,0,W,H);FX.flash*=Math.pow(0.0008,dt)}
  if(FX.strobe>0.005&&S.fx!=='reduced'){g.fillStyle=`rgba(255,240,230,${FX.strobe})`;g.fillRect(0,0,W,H);FX.strobe*=Math.pow(0.00001,dt)}
  if(G.pwOn>0&&phase==='play'){g.globalCompositeOperation='lighter';g.strokeStyle=`rgba(255,255,255,${0.25+0.15*Math.sin(performance.now()/80)})`;g.lineWidth=10;g.strokeRect(5,5,W-10,H-10);g.globalCompositeOperation='source-over'}
  const vg=g.createRadialGradient(W/2,H*0.5,Math.min(W,H)*0.5,W/2,H*0.5,Math.max(W,H)*0.85);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.6)');g.fillStyle=vg;g.fillRect(0,0,W,H);
  if(!grain)makeGrain();g.save();g.translate((Math.random()*160)|0,(Math.random()*160)|0);g.fillStyle=grain;g.fillRect(-160,-160,W+320,H+320);g.restore();
}
/* --- attract-mode choreography behind the menus --- */
const MENU={notes:null,loop:24,beat:0.375,last:0};
function menuNotes(){
  const b=MENU.beat,n=[];
  for(let bar=0;bar<8;bar++){
    const t0=1+bar*4*b;
    if(bar%4===2){for(let i=0;i<8;i++)n.push({t:t0+i*b/2,lane:i%2?2:0,kind:'roll',dir:'down',gold:false})}
    else if(bar%4===3){for(let i=0;i<2;i++)n.push({t:t0+i*b,lane:1,kind:'both',dir:'down',gold:false})}
    else for(let i=0;i<4;i++)n.push({t:t0+i*b,lane:1,kind:'both',dir:'down',gold:false});
  }
  MENU.loop=1+8*4*b+1.2;MENU.notes=n;MENU.kicks=n.map(x=>[x.t,0.9]);return n;
}
/* --- main loop --- */
let lastF=performance.now();
function frame(){requestAnimationFrame(frame);const keep=chart;try{frameBody()}catch(e){console.error('frame',e.message,e.stack&&e.stack.split('\n')[1]);if(chart!==keep)chart=keep}}
function frameBody(){
  const now=performance.now(),dt=Math.min(0.05,(now-lastF)/1000);lastF=now;
  g.setTransform(DPR,0,0,DPR,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  detect(now);layout();
  const playing=phase==='play';
  if(!MENU.notes)menuNotes();
  const st=playing?songTime():(now/1000)%MENU.loop;
  const ch=playing?chart:MENU.chart||(MENU.chart=prepareChart({kicks:MENU.kicks,sections:[[0,999,'drop']],beat:MENU.beat,t0:1,mode:'grid',notes:MENU.notes,dur:999}));
  const keep=chart;chart=ch;
  try{
    updateVisual(ch,st,playing);
    for(let i=0;i<3;i++)FX.laneFlash[i]*=Math.pow(0.004,dt);
    g.save();
    if(FX.shake>0.01&&S.fx!=='reduced'){const m=FX.shake*FX.shake*12;g.translate((Math.random()-0.5)*m,(Math.random()-0.5)*m);FX.shake*=Math.pow(0.02,dt)}
    if(phase==='prep'||phase==='calib'){drawVideo(0.95);drawSkel(mapPt,4,5);drawCalib(now);g.restore();drawOverlays(dt);return}
    drawStage(st,dt);
    const opts={pulse:V.pulse,energy:V.energy,gold:G.pwOn>0&&playing?1:0};
    drawCoach(g,W/2,LAY.y,LAY.u,st,opts);
    if(!playing){ // attract mode: virtual hits so flames/lights fire
      if(st<MENU.last)MENU.last=0;
      for(const n of ch.notes)if(n.t>MENU.last&&n.t<=st)FX.hits.push({lanes:n.kind==='both'?[0,2]:[n.lane],big:n.kind==='both',tier:'perfect'}),(n.kind==='both'?[0,2]:[n.lane]).forEach(l=>FX.laneFlash[l]=1);
      MENU.last=st;
    }
    drawHighway(HW,st,ch.notes,{pulse:V.pulse,laneFlash:FX.laneFlash,beat:ch.mode!=='raw'&&ch.beat?ch.beat:0,t0:ch.t0||0,power:playing&&G.pwOn>0,keepDone:!playing});
    spawnHits(dt);
    if(playing&&G.pwOn>0||(playing&&G.mult>=3)){if(Math.random()<dt*14)for(const l of[0,2]){const sc=HW.nh/180;FX.parts.push({x:laneXof(HW,l,1)+(Math.random()-0.5)*HW.nh*0.3,y:HW.hitY,vx:(Math.random()-0.5)*40*sc,vy:-(120+Math.random()*200)*sc,l:0.35,m:0.35,c:G.pwOn>0?'#ffffff':'#ff7a00',r:12*sc,g:300,f:1})}}
    drawFXLayer(dt);
    if(playing){
      judgeTick(st,dt);if(!V.rest&&LAY.port)drawGuide(g,W-Math.min(104,W*0.26)-4,H*0.1,Math.min(104,W*0.26),st);drawCues(st);drawFeedback();drawHUD(st);drawCountdown(st);drawPreview();
      if(st>chartEnd){chart=keep;endGame();chart=ch}
    }
    g.restore();drawOverlays(dt);
  }finally{chart=keep}
}
function drawCalib(now){
  const el=(now-phT)/1000,vis=arm.L.vis&&arm.R.vis;
  g.fillStyle='rgba(5,0,8,.5)';g.fillRect(0,0,W,H);
  if(phase==='prep'){
    const left=5-el;chunk('STAND BACK · WAIST UP',W/2,H*0.13,Math.min(34,W*0.085),YEL,'center',RED);txt('Both arms in frame · room above your head · arms down',W/2,H*0.13+36,Math.min(14,W*0.037),'#fff');
    chunk(String(Math.max(1,Math.ceil(left))),W/2,H*0.42,150,'#fff','center',RED);
    if(left<=0){phase='calib';phT=now;calAcc={n:0,len:0}}
  }else{
    chunk('HOLD STILL…',W/2,H*0.13,Math.min(40,W*0.1),YEL,'center',RED);
    g.strokeStyle=RED;g.lineWidth=10;g.lineCap='round';g.beginPath();g.arc(W/2,H*0.42,56,-1.57,-1.57+6.283*Math.min(1,el/2));g.stroke();
    if(!vis)chunk('CAN’T SEE BOTH ARMS!',W/2,H*0.58,Math.min(26,W*0.068),ORG,'center','#000');
    if(el>=2){
      if(finishCalib()){if(pend){pend=false;startPlay()}else{enterMenu();toast('Calibrated ✓ — punch down to test')}}
      else{phT=now;calAcc={n:0,len:0}}
    }
  }
}
/* --- animated tutorial demos (own mini coach + mini highway per canvas) --- */
const DEMO_DEFS={
  kick:{loop:4.5,beat:0.55,notes:[1,1.55,2.1,2.65].map(t=>({t,lane:1,kind:'both',dir:'down',gold:false})),label:'BOTH ARMS · PUNCH DOWN'},
  roll:{loop:4.2,beat:0.5,notes:Array.from({length:10},(_,i)=>({t:0.9+i*0.2,lane:i%2?2:0,kind:'roll',dir:'down',gold:false})),label:'L R L R · FAST'},
  rest:{loop:4,beat:0.5,notes:[],label:'BREAKDOWN · REST'}
};
const demos={};
function demoDraw(name,canvas,now){
  const D=DEMO_DEFS[name];let d=demos[name];
  const w=canvas.clientWidth||300,h=canvas.clientHeight||260,dpr=Math.min(devicePixelRatio||1,2);
  if(!d||d.c!==canvas){const C=makeCoach();coachBuild(D.notes,D.beat,0,C);d=demos[name]={c:canvas,C,ctx:canvas.getContext('2d')};D.notes.forEach(n=>{n.done=false})}
  if(canvas.width!==Math.round(w*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  const sg=g,sch=chart;g=d.ctx;g.setTransform(dpr,0,0,dpr,0,0);
  const st=(now/1000)%D.loop;
  try{
    g.fillStyle='#0c0306';g.fillRect(0,0,w,h);
    const pulse=D.notes.reduce((m,n)=>{const a=st-n.t;return a>=0&&a<0.4?Math.max(m,Math.exp(-a/0.1)):m},0);
    // mini LED wall + floor
    g.fillStyle='#1b0a10';g.fillRect(w*0.1,6,w*0.8,h*0.36);
    g.globalCompositeOperation='lighter';glow(w/2,h*0.2,w*0.5,name==='rest'?'#3a6bff':RED,0.15+0.4*pulse);g.globalCompositeOperation='source-over';
    const hw=mkHW(0,0,w,h,true);hw.horY=h*0.47;hw.hitY=h*0.9;hw.nh=Math.min(w*0.4,150);hw.T=1.6;hw.K=2.6;
    const lf=[0,0,0];for(const n of D.notes){const a=Math.abs(n.t-st);if(a<0.18){const f=1-a/0.18;if(n.kind==='both'){lf[0]=Math.max(lf[0],f);lf[2]=Math.max(lf[2],f)}else lf[n.lane]=Math.max(lf[n.lane],f)}}
    drawCoach(g,w/2,h*0.1,Math.min(w/9,h*0.062),st,{pulse,energy:name==='rest'?0.3:1},d.C);
    drawHighway(hw,st,D.notes,{pulse,laneFlash:lf,keepDone:true,dim:name==='rest'?0.6:0});
    if(name==='rest'){g.save();g.translate(w/2,h*0.62);g.rotate(-0.05);g.fillStyle='#000';g.fillRect(-w*0.46,-24,w*0.92,48);g.fillStyle=hazardPat();g.fillRect(-w*0.46,-24,w*0.92,6);g.fillRect(-w*0.46,18,w*0.92,6);chunk('BREAKDOWN – REST',0,0,26,YEL,'center');g.restore()}
    if(name==='kick')drawGuide(g,w-Math.min(110,w*0.3)-6,6,Math.min(110,w*0.3),st,d.C);
    // label under coach
    if(name==='roll'){const on=Math.floor(st/0.2);for(const l of[0,2]){const act=(l===0)===(on%2===0)&&st>0.8&&st<2.8;g.fillStyle=act?(l===0?CYAN:PINK):'#222';g.fillRect(l===0?8:w-58,h*0.3,50,6)}}
  }finally{g=sg;chart=sch}
}
