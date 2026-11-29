/* ---------- neon coach: keyframed arm choreography + drawing ----------
   Arm pose = [upper-arm angle, forearm angle], absolute screen angles, 0 = pointing down, PI = pointing up, + = outward.
   The coach faces you like a mirror: screen-left arm = your LEFT arm. */
const PI=Math.PI;
const POSES={
  guard:[0.5,3.45],   // fists up by the chest, ready
  ready:[0.62,3.0],
  up:[2.2,3.3],       // both arms thrown UP (steady kick, "up" beat)
  down:[0.35,0.1],    // both arms driven DOWN (steady kick, "down" beat)
  over:[2.95,3.15],   // arms straight overhead (before the overhead slam)
  rHit:[0.32,0.55],    // kickroll hit: small fast fist drop
  rReady:[0.32,2.55]    // kickroll ready: fist back up
};
const Coach={kf:{L:[],R:[]},beat:0.375,t0:0,tw:0,pony:0,ponyV:0,lastT:0,hands:{L:[0,0],R:[0,0]},trail:{L:[],R:[]}};
function coachBuild(notes,beat,t0){
  Coach.beat=beat||0.375;Coach.t0=t0||0;
  const K={L:[],R:[]},add=(a,t,n,pre)=>K[a].push({t,p:POSES[n],n,pre:!!pre});
  for(const n of notes){
    if(n.kind==='roll')add(n.lane===2?'R':'L',n.t,'rHit');
    else if(n.kind==='over'){for(const a of['L','R']){add(a,n.t,'down');add(a,n.t-0.3,'over',true)}}
    else{const p=n.dir==='up'?'up':'down';add('L',n.t,p);add('R',n.t,p)}
  }
  const antic=n=>n==='up'?'guard':n==='rHit'?'rReady':n==='over'?'over':'ready';
  for(const a of['L','R']){
    let k=K[a].sort((x,y)=>x.t-y.t||(x.pre?-1:1));
    k=k.filter((c,i)=>!(c.pre&&i>0&&c.t<k[i-1].t+0.06)); // drop anticipation that collides with the previous move
    const out=[{t:-99,p:POSES.guard,n:'guard'},{t:0,p:POSES.guard,n:'guard'}];
    for(let i=0;i<k.length;i++){
      const c=k[i],nx=k[i+1];out.push(c);
      if(!nx){out.push({t:c.t+0.45,p:POSES.guard,n:'guard'});break}
      const g=nx.t-c.t;
      if(g>=0.85){out.push({t:c.t+0.32,p:POSES.guard,n:'guard'});out.push({t:nx.t-0.26,p:POSES[antic(nx.n)],n:antic(nx.n)})}
      else if(g>=0.3&&c.n==='rHit'&&nx.n==='rHit')out.push({t:c.t+g/2,p:POSES.rReady,n:'rReady'});
      else if(g>=0.5&&!nx.pre&&c.n!==nx.n)out.push({t:nx.t-Math.min(0.26,g*0.5),p:POSES[antic(nx.n)],n:antic(nx.n)});
    }
    out.sort((x,y)=>x.t-y.t);Coach.kf[a]=out;
  }
}
function coachPose(t){
  const r={};
  for(const a of['L','R']){
    const k=Coach.kf[a];let lo=0,hi=k.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(k[m].t<=t)lo=m;else hi=m}
    const A=k[lo],B=k[hi];
    if(t<=A.t||!(B.t>A.t)){r[a]=A.p;continue}
    if(t>=B.t){r[a]=B.p;continue}
    let u=(t-A.t)/(B.t-A.t);u=u<0.5?2*u*u:1-2*(1-u)*(1-u);
    r[a]=[A.p[0]+(B.p[0]-A.p[0])*u,A.p[1]+(B.p[1]-A.p[1])*u];
  }
  return r;
}
const NEON={pink:'#ff2a6d',hot:'#ff5a9a',red:'#ff1f3d',cyan:'#19f0ff',gold:'#ffd23f',dark:'#14041c',dark2:'#240a30'};
function limb(g,pts,w,col,glow){
  g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);
  if(glow){g.globalCompositeOperation='lighter';g.strokeStyle=col;g.globalAlpha=0.16;g.lineWidth=w+glow;g.stroke();g.globalAlpha=0.26;g.lineWidth=w+glow*0.45;g.stroke();g.globalAlpha=1;g.globalCompositeOperation='source-over'}
  g.strokeStyle=col;g.lineWidth=w;g.stroke();
  g.strokeStyle=NEON.dark;g.lineWidth=Math.max(1,w-Math.max(4,w*0.28));g.stroke();
}
/* draws the coach with its shoulder line at (cx,cy); u = unit size (px). st = song/anim time. opts: gold 0..1, pulse 0..1 (kick), energy 0..1 */
function drawCoach(g,cx,cy,u,st,opts){
  opts=opts||{};const pulse=opts.pulse||0,en=opts.energy==null?1:opts.energy;
  const dt=Math.min(0.05,Math.max(0.001,st-Coach.lastT));Coach.lastT=st;
  const P=coachPose(st),beat=Coach.beat,ph=(st-Coach.t0)/beat,bph=ph-Math.floor(ph);
  const dip=u*0.12*Math.pow(1-bph,2.2)*en+u*0.03*Math.sin(ph*PI*2),sway=Math.sin(ph*PI)*u*0.07*en;
  const tgt=(P.L[1]-P.R[1])*0.035+(P.L[0]-P.R[0])*0.02;Coach.tw+=(tgt-Coach.tw)*Math.min(1,dt*14);
  const tw=Coach.tw,cs=Math.cos(tw*2.2);
  const X=cx+sway,Y=cy+dip;
  const pt=(tw*-6+Math.sin(ph*PI)*0.6);Coach.ponyV+=(pt-Coach.pony)*90*dt;Coach.ponyV*=Math.pow(0.02,dt);Coach.pony+=Coach.ponyV*dt;
  const sw=0.66*u*cs,hipY=Y+2.0*u,col=opts.gold>0.05?NEON.gold:NEON.pink;
  g.save();
  // legs (stance, knees flex with the beat)
  const kn=u*0.18*(1-bph)*(1-bph)+u*0.05;
  for(const s of[-1,1]){
    const hx=X+s*0.34*u,kx=hx+s*0.2*u,ky=hipY+1.05*u+kn*0.4,fx=kx+s*0.18*u,fy=hipY+2.1*u;
    limb(g,[[hx,hipY],[kx,ky],[fx,fy]],0.52*u,NEON.hot,u*0.5);
    g.fillStyle=NEON.cyan;g.beginPath();g.ellipse(fx+s*0.1*u,fy+0.04*u,0.34*u,0.16*u,0,0,7);g.fill();
  }
  // torso (hoodie)
  const tl=X-sw,tr=X+sw,hl=X-0.58*u*cs,hr=X+0.58*u*cs;
  g.beginPath();g.moveTo(tl,Y+0.05*u);g.quadraticCurveTo(X,Y-0.2*u,tr,Y+0.05*u);g.lineTo(hr+0.06*u,hipY+0.1*u);g.quadraticCurveTo(X,hipY+0.28*u,hl-0.06*u,hipY+0.1*u);g.closePath();
  g.globalCompositeOperation='lighter';g.strokeStyle=col;g.globalAlpha=0.16;g.lineWidth=0.5*u;g.lineJoin='round';g.stroke();g.globalAlpha=0.3;g.lineWidth=0.22*u;g.stroke();g.globalAlpha=1;g.globalCompositeOperation='source-over';
  const gr=g.createLinearGradient(0,Y,0,hipY);gr.addColorStop(0,'#2a0b38');gr.addColorStop(1,'#12031a');g.fillStyle=gr;g.fill();
  g.strokeStyle=col;g.lineWidth=Math.max(2,0.07*u);g.stroke();
  g.strokeStyle=NEON.cyan;g.lineWidth=Math.max(1.5,0.035*u);g.globalAlpha=0.9;g.beginPath();g.moveTo(X,Y-0.1*u);g.lineTo(X+tw*u*0.1,hipY+0.2*u);g.stroke();
  g.strokeStyle=col;g.globalAlpha=0.7;g.beginPath();g.moveTo(X-0.38*u*cs,hipY-0.55*u);g.lineTo(X-0.12*u*cs,hipY-0.25*u);g.moveTo(X+0.38*u*cs,hipY-0.55*u);g.lineTo(X+0.12*u*cs,hipY-0.25*u);g.stroke();g.globalAlpha=1;
  g.fillStyle=col;g.globalAlpha=0.35+0.65*pulse;g.beginPath();g.arc(X+0.3*u*cs,Y+0.55*u,0.1*u,0,7);g.fill();g.globalAlpha=1;
  // head
  const nod=pulse*0.1*u+Math.sin(ph*PI*2)*0.03*u,hx=X+tw*u*0.5,hy=Y-0.92*u+nod,hr_=0.5*u,pa=Coach.pony*0.25;
  g.strokeStyle=NEON.red;g.lineCap='round';
  g.globalCompositeOperation='lighter';g.globalAlpha=0.3;g.lineWidth=0.45*u;g.beginPath();g.moveTo(hx,hy-0.2*u);g.quadraticCurveTo(hx+Math.sin(pa+0.8)*0.9*u,hy-0.55*u,hx+Math.sin(pa+0.4)*1.0*u,hy+0.5*u);g.stroke();g.globalAlpha=1;g.globalCompositeOperation='source-over';
  g.lineWidth=0.2*u;g.beginPath();g.moveTo(hx,hy-0.2*u);g.quadraticCurveTo(hx+Math.sin(pa+0.8)*0.9*u,hy-0.55*u,hx+Math.sin(pa+0.4)*1.0*u,hy+0.5*u);g.stroke();
  g.strokeStyle=NEON.dark;g.lineWidth=0.09*u;g.stroke();
  g.fillStyle=NEON.dark2;g.fillRect(X-0.14*u,Y-0.5*u,0.28*u,0.5*u);
  g.beginPath();g.arc(hx,hy,hr_*1.1,0,7);g.fillStyle=NEON.dark;g.fill();g.strokeStyle=col;g.lineWidth=Math.max(2,0.07*u);g.stroke();
  g.beginPath();g.arc(hx+tw*u*0.3,hy+0.04*u,hr_*0.82,0,7);g.fillStyle='#2b1030';g.fill();
  const vw=hr_*0.78,vy=hy,vx=hx+tw*u*0.5;
  g.globalCompositeOperation='lighter';g.fillStyle=NEON.cyan;g.globalAlpha=0.25+0.4*pulse;g.beginPath();g.ellipse(vx,vy,vw*1.25,hr_*0.38,0,0,7);g.fill();g.globalAlpha=1;g.globalCompositeOperation='source-over';
  g.beginPath();if(g.roundRect)g.roundRect(vx-vw,vy-0.13*u,vw*2,0.26*u,0.13*u);else g.rect(vx-vw,vy-0.13*u,vw*2,0.26*u);g.fillStyle=NEON.cyan;g.fill();
  g.fillStyle='rgba(255,255,255,.55)';g.fillRect(vx-vw*0.8,vy-0.09*u,vw*0.7,0.04*u);
  g.fillStyle=NEON.hot;g.beginPath();g.ellipse(vx,hy+0.3*u,0.1*u,0.04*u*(1+pulse*2),0,0,7);g.fill();
  // arms
  const hands={};
  for(const a of['L','R']){
    const s=a==='L'?-1:1,p=P[a],sx=X+s*sw,sy=Y+0.04*u,u1=0.95*u,u2=0.92*u;
    const ex=sx+u1*s*Math.sin(p[0]),ey=sy+u1*Math.cos(p[0]),wx=ex+u2*s*Math.sin(p[1]),wy=ey+u2*Math.cos(p[1]);
    limb(g,[[sx,sy],[ex,ey],[wx,wy]],0.4*u,col,u*0.55);
    g.beginPath();g.arc(sx,sy,0.27*u,0,7);g.fillStyle=NEON.dark;g.fill();g.strokeStyle=col;g.lineWidth=Math.max(2,0.06*u);g.stroke();
    g.beginPath();g.arc(wx,wy,0.3*u,0,7);g.fillStyle=NEON.dark;g.fill();g.strokeStyle=col;g.lineWidth=Math.max(2,0.06*u);g.stroke();
    g.globalCompositeOperation='lighter';const gg=g.createRadialGradient(wx,wy,0,wx,wy,0.5*u);gg.addColorStop(0,'rgba(25,240,255,.7)');gg.addColorStop(1,'rgba(25,240,255,0)');g.fillStyle=gg;g.beginPath();g.arc(wx,wy,0.5*u,0,7);g.fill();g.globalCompositeOperation='source-over';
    g.beginPath();g.arc(wx,wy,0.24*u,0,7);g.fillStyle=NEON.cyan;g.fill();g.strokeStyle='#fff';g.lineWidth=Math.max(1.5,0.04*u);g.stroke();
    hands[a]=[wx,wy];
    const tr=Coach.trail[a];tr.push([wx,wy,st]);while(tr.length>7||(tr.length&&st-tr[0][2]>0.18))tr.shift();
    if(tr.length>1){g.globalCompositeOperation='lighter';g.lineCap='round';
      for(let i=1;i<tr.length;i++){const f=i/tr.length,dx=tr[i][0]-tr[i-1][0],dy=tr[i][1]-tr[i-1][1];if(dx*dx+dy*dy<4)continue;g.strokeStyle=opts.gold>0.05?NEON.gold:NEON.cyan;g.globalAlpha=f*0.55;g.lineWidth=0.34*u*f;g.beginPath();g.moveTo(tr[i-1][0],tr[i-1][1]);g.lineTo(tr[i][0],tr[i][1]);g.stroke()}
      g.globalAlpha=1;g.globalCompositeOperation='source-over'}
  }
  Coach.hands=hands;Coach.head=[hx,hy];Coach.sh=[X,Y];
  g.restore();
}
