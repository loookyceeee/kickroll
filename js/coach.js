/* ---------- neon coach: keyframed arm choreography + drawing ----------
   Arm pose = [upper-arm angle, forearm angle], absolute screen angles, 0 = pointing down, PI = pointing up, + = outward.
   The coach faces you like a mirror: screen-left arm = your LEFT arm. */
const PI=Math.PI;
const POSES={
  guard:[0.5,3.45],   // fists up by the chest, ready
  ready:[0.55,3.1],   // fists at chest/chin height, elbows bent: the start of a kick punch
  up:[2.2,3.3],       // both arms thrown UP (steady kick, "up" beat)
  down:[0.5,0.05],   // KICK: both forearms punched DOWN together (air-drum strike)
  over:[2.95,3.15],   // arms straight overhead (before the overhead slam)
  rHit:[0.32,0.55],    // kickroll hit: small fast fist drop
  rReady:[0.32,2.55]    // kickroll ready: fist back up
};
const makeCoach=()=>({kf:{L:[],R:[]},beat:0.375,t0:0,tw:0,pony:0,ponyV:0,lastT:0,hands:{L:[0,0],R:[0,0]},trail:{L:[],R:[]}});
const Coach=makeCoach();
function coachBuild(notes,beat,t0,C){C=C||Coach;
  C.beat=beat||0.375;C.t0=t0||0;
  const K={L:[],R:[]},sorted=notes.slice().sort((x,y)=>x.t-y.t);
  for(let i=0;i<sorted.length;i++){
    const n=sorted[i],p=sorted[i-1],gap=p?n.t-p.t:9;
    if(n.kind==='roll')K[n.lane===2?'R':'L'].push({t:n.t,p:POSES.rHit,n:'rHit'});
    else{ // STEADY KICK: both arms get the very same keyframes (guard just before, punch-down on the kick) so they are always in perfect sync
      const lead=Math.min(0.24,gap*0.5),pre=lead>=0.07;
      for(const a of['L','R']){K[a].push({t:n.t,p:POSES.down,n:'down'});if(pre)K[a].push({t:n.t-lead,p:POSES.ready,n:'ready',pre:true})}
    }
  }
  for(const a of['L','R']){
    const k=K[a].sort((x,y)=>x.t-y.t||(x.pre?-1:1));
    const out=[{t:-99,p:POSES.guard,n:'guard'},{t:0,p:POSES.guard,n:'guard'}];
    for(let i=0;i<k.length;i++){
      const c=k[i],nx=k[i+1];out.push(c);
      if(!nx){out.push({t:c.t+0.45,p:POSES.guard,n:'guard'});break}
      const g=nx.t-c.t;
      if(g>=0.85){out.push({t:c.t+0.32,p:POSES.guard,n:'guard'});if(nx.n==='rHit')out.push({t:nx.t-0.26,p:POSES.rReady,n:'rReady'})}
      else if(g>=0.3&&!nx.pre&&nx.n==='rHit'&&(c.n==='rHit'||c.n==='down'))out.push({t:c.t+g*0.5,p:POSES.rReady,n:'rReady'});
      else if(g>=0.5&&!nx.pre&&nx.n==='down'&&c.n!=='down')out.push({t:nx.t-Math.min(0.26,g*0.5),p:POSES.ready,n:'ready'});
    }
    out.sort((x,y)=>x.t-y.t);C.kf[a]=out;
  }
}
function coachPose(t,C){C=C||Coach;
  const r={};
  for(const a of['L','R']){
    const k=C.kf[a];let lo=0,hi=k.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(k[m].t<=t)lo=m;else hi=m}
    const A=k[lo],B=k[hi];
    if(t<=A.t||!(B.t>A.t)){r[a]=A.p;continue}
    if(t>=B.t){r[a]=B.p;continue}
    let u=(t-A.t)/(B.t-A.t);u=u<0.5?2*u*u:1-2*(1-u)*(1-u);
    r[a]=[A.p[0]+(B.p[0]-A.p[0])*u,A.p[1]+(B.p[1]-A.p[1])*u];
  }
  return r;
}
/* ---------- bold poster-style coach (v7) ----------
   Front view like a mirror (screen-left arm = your LEFT). Forearms are lane-coloured (L cyan / R pink) and gloves are big and lettered, so the
   forearm swing is the thing you read: GUARD (fists up at the chest) -> PUNCH DOWN (forearms drop straight down, hand grows = coming forward). */
const NEON={pink:'#ff2a8a',cyan:'#00e5ff',yel:'#ffe600',red:'#ff1e3c',ink:'#0a0204',sleeve:'#c8102e',navy:'#20213a'};
function bold(g,pts,w,col,ink){
  g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);
  g.strokeStyle=ink||NEON.ink;g.lineWidth=w+Math.max(4,w*0.26);g.stroke();g.strokeStyle=col;g.lineWidth=w;g.stroke();
}
function armJoints(sx,sy,u,s,p){
  const u1=0.95*u,u2=0.92*u,ex=sx+u1*s*Math.sin(p[0]),ey=sy+u1*Math.cos(p[0]);
  return{sx,sy,ex,ey,wx:ex+u2*s*Math.sin(p[1]),wy:ey+u2*Math.cos(p[1])};
}
function drawArm(g,J,u,col,letter,ext,alpha,glove){
  g.save();g.globalAlpha=alpha;
  bold(g,[[J.sx,J.sy],[J.ex,J.ey]],0.46*u,NEON.sleeve);                       // upper arm = hoodie sleeve
  bold(g,[[J.ex,J.ey],[J.wx,J.wy]],0.42*u*(1+0.12*ext),col);                  // forearm = lane colour
  g.fillStyle=NEON.sleeve;g.strokeStyle=NEON.ink;g.lineWidth=Math.max(2.5,0.08*u);g.beginPath();g.arc(J.ex,J.ey,0.25*u,0,7);g.fill();g.stroke();   // elbow
  if(glove){
    const r=0.36*u*(1+0.3*ext);g.fillStyle='#fff';g.strokeStyle=NEON.ink;g.lineWidth=Math.max(3,0.1*u);g.beginPath();g.arc(J.wx,J.wy,r,0,7);g.fill();g.stroke();
    g.strokeStyle=col;g.lineWidth=Math.max(2,0.07*u);g.beginPath();g.arc(J.wx,J.wy,r*0.72,0,7);g.stroke();
    g.fillStyle=NEON.ink;g.font=`900 ${r*1.15}px Anton,Impact,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(letter,J.wx,J.wy+r*0.07);
  }
  g.restore();
}
function drawCoach(g,cx,cy,u,st,opts,C){C=C||Coach;
  opts=opts||{};const pulse=opts.pulse||0,en=opts.energy==null?1:opts.energy;
  const dt=Math.min(0.05,Math.max(0.001,st-C.lastT));C.lastT=st;
  const P=coachPose(st,C),beat=C.beat,ph=(st-C.t0)/beat,bph=ph-Math.floor(ph);
  const dip=u*0.1*Math.pow(1-bph,2.2)*en+u*0.025*Math.sin(ph*PI*2),sway=Math.sin(ph*PI)*u*0.05*en;
  const tgt=(P.L[1]-P.R[1])*0.025+(P.L[0]-P.R[0])*0.015;C.tw+=(tgt-C.tw)*Math.min(1,dt*14);
  const tw=C.tw,X=cx+sway,Y=cy+dip,sw=0.72*u,hipY=Y+2.0*u,gold=opts.gold>0.05;
  const lane={L:gold?'#fff':NEON.cyan,R:gold?'#fff':NEON.pink};
  g.save();
  // shadow
  g.fillStyle='rgba(0,0,0,.45)';g.beginPath();g.ellipse(cx,hipY+2.15*u,1.5*u,0.26*u,0,0,7);g.fill();
  // legs + shoes
  const kn=u*0.16*(1-bph)*(1-bph)+u*0.05;
  for(const sg of[-1,1]){
    const hx=X+sg*0.36*u,kx=hx+sg*0.2*u,ky=hipY+1.05*u+kn*0.4,fx=kx+sg*0.14*u,fy=hipY+2.05*u;
    bold(g,[[hx,hipY],[kx,ky],[fx,fy]],0.6*u,NEON.navy);
    g.fillStyle='#fff';g.strokeStyle=NEON.ink;g.lineWidth=Math.max(2.5,0.09*u);g.beginPath();g.ellipse(fx+sg*0.12*u,fy+0.08*u,0.42*u,0.2*u,0,0,7);g.fill();g.stroke();
    g.fillStyle=NEON.yel;g.fillRect(fx+sg*0.12*u-0.3*u,fy+0.17*u,0.6*u,0.07*u);
  }
  // torso (hoodie): solid red, thick ink outline, zip + cord
  const hl=X-0.6*u,hr=X+0.6*u;
  g.beginPath();g.moveTo(X-sw,Y+0.1*u);g.quadraticCurveTo(X,Y-0.28*u,X+sw,Y+0.1*u);g.lineTo(hr+0.08*u,hipY+0.12*u);g.quadraticCurveTo(X,hipY+0.32*u,hl-0.08*u,hipY+0.12*u);g.closePath();
  g.fillStyle=NEON.red;g.fill();g.strokeStyle=NEON.ink;g.lineWidth=Math.max(4,0.13*u);g.lineJoin='round';g.stroke();
  g.fillStyle='rgba(0,0,0,.22)';g.beginPath();g.moveTo(X+0.1*u,Y);g.lineTo(X+sw,Y+0.1*u);g.lineTo(hr+0.08*u,hipY+0.12*u);g.lineTo(X+0.15*u,hipY+0.2*u);g.closePath();g.fill();
  g.strokeStyle=NEON.ink;g.lineWidth=Math.max(2.5,0.07*u);g.beginPath();g.moveTo(X,Y-0.05*u);g.lineTo(X+tw*u,hipY+0.25*u);g.stroke();
  g.strokeStyle='#fff';g.lineWidth=Math.max(2,0.05*u);g.beginPath();g.moveTo(X-0.2*u,Y+0.05*u);g.lineTo(X-0.22*u,Y+0.65*u);g.moveTo(X+0.2*u,Y+0.05*u);g.lineTo(X+0.22*u,Y+0.65*u);g.stroke();
  g.fillStyle=NEON.yel;g.font=`900 ${0.62*u}px Anton,Impact,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=0.08*u;g.strokeStyle=NEON.ink;g.strokeText('RR',X,Y+1.25*u);g.fillText('RR',X,Y+1.25*u);
  // head: cap + shades
  const nod=pulse*0.1*u+Math.sin(ph*PI*2)*0.03*u,hx=X+tw*u*0.5,hy=Y-0.95*u+nod,hr_=0.52*u;
  g.fillStyle='#e9a77a';g.fillRect(X-0.15*u,Y-0.55*u,0.3*u,0.5*u);
  g.beginPath();g.arc(hx,hy,hr_,0,7);g.fillStyle='#f4bd92';g.fill();g.strokeStyle=NEON.ink;g.lineWidth=Math.max(3,0.1*u);g.stroke();
  g.beginPath();g.arc(hx,hy,hr_,PI*1.02,PI*1.98);g.closePath();g.fillStyle=NEON.yel;g.fill();g.stroke();                       // cap
  g.fillStyle=NEON.yel;g.beginPath();g.ellipse(hx+0.3*u,hy-0.1*u,0.5*u,0.12*u,0,0,7);g.fill();g.stroke();                       // brim
  const vy=hy+0.12*u;g.fillStyle=NEON.ink;g.beginPath();if(g.roundRect)g.roundRect(hx-0.4*u,vy-0.1*u,0.8*u,0.22*u,0.1*u);else g.rect(hx-0.4*u,vy-0.1*u,0.8*u,0.22*u);g.fill();
  g.fillStyle=NEON.cyan;g.globalAlpha=0.5+0.5*pulse;g.fillRect(hx-0.32*u,vy-0.06*u,0.26*u,0.05*u);g.globalAlpha=1;
  g.strokeStyle=NEON.ink;g.lineWidth=Math.max(2,0.05*u);g.beginPath();g.arc(hx,hy+0.3*u,0.14*u,0.2,PI-0.2);g.stroke();
  // arms + ghosts + trails
  const hands={},H=C.hist||(C.hist={L:[],R:[]});
  const draws=[];
  for(const a of['L','R']){
    const sgn=a==='L'?-1:1,J=armJoints(X+sgn*sw,Y+0.1*u,u,sgn,P[a]),ext=Math.max(0,Math.min(1,(J.wy-J.sy)/(1.85*u)));
    hands[a]=[J.wx,J.wy];
    const hs=H[a];hs.push({t:st,J});while(hs.length>14||(hs.length&&st-hs[0].t>0.3))hs.shift();
    const tr=C.trail[a];tr.push([J.wx,J.wy,st]);while(tr.length>16||(tr.length&&st-tr[0][2]>0.26))tr.shift();
    draws.push([a,J,ext,sgn]);
  }
  // afterimages (ghost forearms): where the arm was 50/100/150 ms ago
  g.globalCompositeOperation='source-over';
  for(const[a,J,ext,sgn]of draws)for(const lagT of[0.15,0.1,0.05]){
    const hs=H[a];let q=null;for(let i=hs.length-1;i>=0;i--)if(st-hs[i].t>=lagT){q=hs[i];break}
    if(q){const d=Math.hypot(q.J.wx-J.wx,q.J.wy-J.wy);if(d>0.25*u)drawArm(g,q.J,u,lane[a],a,ext,0.2*(0.2/(lagT+0.05)),false)}
  }
  for(const[a,J,ext]of draws)drawArm(g,J,u,lane[a],a,ext,1,true);
  // motion trails
  g.globalCompositeOperation='lighter';g.lineCap='round';
  for(const a of['L','R']){const tr=C.trail[a];if(tr.length<2)continue;
    for(let i=1;i<tr.length;i++){const f=i/tr.length,dx=tr[i][0]-tr[i-1][0],dy=tr[i][1]-tr[i-1][1];if(dx*dx+dy*dy<2)continue;
      g.strokeStyle=lane[a];g.globalAlpha=f*0.55;g.lineWidth=0.36*u*f;g.beginPath();g.moveTo(tr[i-1][0],tr[i-1][1]);g.lineTo(tr[i][0],tr[i][1]);g.stroke()}
  }
  // impact burst at the wrist on the strike keyframe
  for(const a of['L','R']){
    const k=C.kf[a];let best=null;for(const c of k)if((c.n==='down'||c.n==='rHit')&&Math.abs(c.t-st)<0.09)best=c;
    if(best){const f=1-Math.abs(best.t-st)/0.09,[wx,wy]=hands[a];g.strokeStyle=NEON.yel;g.globalAlpha=f*0.9;g.lineWidth=0.09*u;
      g.beginPath();g.ellipse(wx,wy+0.3*u,0.5*u*(1.4-f*0.4),0.2*u*(1.4-f*0.4),0,0,7);g.stroke();
      for(let i=0;i<5;i++){const an=PI*0.15+i*PI*0.175;g.beginPath();g.moveTo(wx+Math.cos(an)*0.55*u,wy+0.3*u+Math.sin(an)*0.35*u);g.lineTo(wx+Math.cos(an)*0.85*u*(0.7+f*0.4),wy+0.3*u+Math.sin(an)*0.55*u*(0.7+f*0.4));g.stroke()}}
  }
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  C.hands=hands;C.head=[hx,hy];C.sh=[X,Y];
  g.restore();
}
/* small icon: shoulders + two bold arms in a named pose (for the GUARD -> PUNCH DOWN inset) */
function drawPoseIcon(g,cx,cy,s,pose,on){
  g.save();g.globalAlpha=on?1:0.45;
  const sw=0.62*s;
  g.fillStyle=NEON.red;g.strokeStyle=NEON.ink;g.lineWidth=3;g.beginPath();g.moveTo(cx-sw,cy);g.quadraticCurveTo(cx,cy-0.3*s,cx+sw,cy);g.lineTo(cx+0.5*s,cy+1.1*s);g.lineTo(cx-0.5*s,cy+1.1*s);g.closePath();g.fill();g.stroke();
  g.beginPath();g.arc(cx,cy-0.62*s,0.42*s,0,7);g.fillStyle='#f4bd92';g.fill();g.stroke();
  g.fillStyle=NEON.yel;g.beginPath();g.arc(cx,cy-0.62*s,0.42*s,PI*1.02,PI*1.98);g.closePath();g.fill();g.stroke();
  for(const a of['L','R']){const sg=a==='L'?-1:1,J=armJoints(cx+sg*sw,cy+0.05*s,s,sg,POSES[pose]);drawArm(g,J,s,a==='L'?NEON.cyan:NEON.pink,a,pose==='down'?1:0,1,true)}
  g.restore();
}
/* inset: 1 GUARD -> 2 PUNCH DOWN, lit up in step with the coach */
function drawGuide(g,x,y,w,st,C){
  C=C||Coach;const h=w*0.8;
  g.save();g.fillStyle='rgba(0,0,0,.72)';g.fillRect(x-3,y-3,w+6,h+6);g.fillStyle='#14080c';g.fillRect(x,y,w,h);g.strokeStyle=NEON.yel;g.lineWidth=2;g.strokeRect(x,y,w,h);
  let stage=-1;const k=C.kf.L;
  for(const c of k){if(c.n==='down'){const d=c.t-st;if(d>0&&d<0.5){stage=0;break}if(d<=0&&d>-0.28){stage=1;break}}}
  const s=w*0.15;
  drawPoseIcon(g,x+w*0.24,y+h*0.42,s,'ready',stage===0||stage<0);
  drawPoseIcon(g,x+w*0.76,y+h*0.42,s,'down',stage===1||stage<0);
  g.fillStyle=NEON.yel;g.font=`900 ${w*0.18}px Anton,Impact,sans-serif`;g.textAlign='center';g.textBaseline='middle';
  g.beginPath();g.moveTo(x+w*0.43,y+h*0.42);g.lineTo(x+w*0.55,y+h*0.42);g.lineTo(x+w*0.55,y+h*0.34);g.lineTo(x+w*0.6,y+h*0.42);g.lineTo(x+w*0.55,y+h*0.5);g.lineTo(x+w*0.55,y+h*0.42);g.closePath();
  g.fillStyle=stage===1?NEON.yel:'#665';g.fill();
  g.fillStyle=stage===0?NEON.yel:'#fff';g.font=`900 ${w*0.12}px Anton,Impact,sans-serif`;g.fillText('CHEST',x+w*0.24,y+h*0.9);
  g.fillStyle=stage===1?NEON.yel:'#fff';g.fillText('DOWN',x+w*0.76,y+h*0.9);
  g.restore();
}
