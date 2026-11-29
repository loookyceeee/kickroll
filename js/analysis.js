/* ---------- audio / analysis ---------- */
let actx=null;
function ensureAudio(){if(!actx)actx=new(window.AudioContext||window.webkitAudioContext)();if(actx.state!=='running')actx.resume();return actx}
const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;

async function lowpassed(buf){ // mono, 22.05kHz, 2x 150Hz low-pass
  const sr=22050,oc=new OAC(1,Math.max(1,Math.ceil(buf.duration*sr)),sr);
  const s=oc.createBufferSource();s.buffer=buf;
  const f1=oc.createBiquadFilter(),f2=oc.createBiquadFilter();
  f1.type=f2.type='lowpass';f1.frequency.value=f2.frequency.value=150;f1.Q.value=f2.Q.value=0.7;
  s.connect(f1);f1.connect(f2);f2.connect(oc.destination);s.start();
  const out=await oc.startRendering();return{y:out.getChannelData(0),sr};
}
const HOP=256,WIN=512;
function fluxOf(y){
  const n=Math.max(0,Math.floor((y.length-WIN)/HOP)),c=new Float32Array(n),fl=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;const o=i*HOP;for(let j=0;j<WIN;j++){const v=y[o+j];s+=v*v}c[i]=Math.sqrt(Math.sqrt(s/WIN))}
  for(let i=3;i<n;i++){const p=(c[i-1]+c[i-2]+c[i-3])/3;fl[i]=Math.max(0,c[i]-p)}
  return fl;
}
function pickOnsets(fl,sr){
  const n=fl.length,hs=HOP/sr,B=Math.round(1/hs),nb=Math.ceil(n/B)+1,bm=new Float32Array(nb);
  for(let i=0;i<n;i++){const b=(i/B)|0;if(fl[i]>bm[b])bm[b]=fl[i]}
  const sorted=Float32Array.from(fl).sort(),gmax=sorted[Math.floor(n*0.99)]||1e-9;
  const out=[],R=3;
  for(let i=R;i<n-R;i++){
    const v=fl[i];if(v<0.06*gmax)continue;
    let ok=true;for(let j=-R;j<=R&&ok;j++){if(j<0&&fl[i+j]>v)ok=false;if(j>0&&fl[i+j]>=v)ok=false}
    if(!ok)continue;
    const b=(i/B)|0,loc=Math.max(bm[b-1]||0,bm[b],bm[b+1]||0);
    if(v<0.3*loc)continue;
    const o={t:Math.max(0,(i*HOP+WIN/2)/sr-0.045),s:Math.min(1,v/gmax)}; // -45ms: window centre + envelope rise lag
    const l=out[out.length-1];
    if(l&&o.t-l.t<0.06){if(o.s>l.s)out[out.length-1]=o}else out.push(o);
  }
  return out;
}
function estimateGrid(on){
  if(on.length<8)return null;
  let best=null;
  for(let P=0.2727;P<=0.4286;P+=0.00006){
    let re=0,im=0,ws=0;
    for(const o of on){const a=6.283185307*o.t/P;re+=o.s*Math.cos(a);im+=o.s*Math.sin(a);ws+=o.s}
    const sc=Math.hypot(re,im)/ws;
    if(!best||sc>best.sc)best={sc,P,t0:(((Math.atan2(im,re)/6.283185307)*P)%P+P)%P};
  }
  let {P,t0}=best;
  for(const win of [0.05,0.04,0.035,0.035]){ // refine by weighted regression
    let sw=0,sn=0,st=0,snn=0,snt=0;
    for(const o of on){const n=Math.round((o.t-t0)/P),e=o.t-(t0+n*P);if(Math.abs(e)>win)continue;
      const w=o.s;sw+=w;sn+=w*n;st+=w*o.t;snn+=w*n*n;snt+=w*n*o.t}
    const d=sw*snn-sn*sn;if(sw<4||Math.abs(d)<1e-9)break;
    P=(sw*snt-sn*st)/d;t0=(st-P*sn)/sw;
  }
  return{P,t0,bpm:60/P,score:best.sc};
}
async function analyse(buf){
  const{y,sr}=await lowpassed(buf),on=pickOnsets(fluxOf(y),sr),grid=estimateGrid(on);
  return{onsets:on,grid,dur:buf.duration};
}
/* sections (visual choreography arc) derived from kick gaps: break = >=1.6 s without kicks, drop = dense, mid = calmer */
function autoSections(kicks,dur){
  const ks=kicks.filter(k=>k[1]>=0.25).map(k=>k[0]),out=[];if(!ks.length)return[[0,dur,'intro']];
  let a=ks[0],last=ks[0];const seg=[];
  for(let i=1;i<ks.length;i++){if(ks[i]-last>=1.6){seg.push([a,last+0.2]);a=ks[i]}last=ks[i]}seg.push([a,last+0.2]);
  if(seg[0][0]>1)out.push([0,seg[0][0],'intro']);
  seg.forEach((s,i)=>{
    const n=ks.filter(t=>t>=s[0]&&t<s[1]).length,dens=n/Math.max(1,s[1]-s[0]);
    out.push([s[0],s[1],dens>=2.4?'drop':'mid']);
    if(i+1<seg.length)out.push([s[1],seg[i+1][0],'break']);
  });
  if(seg[seg.length-1][1]<dur)out.push([seg[seg.length-1][1],dur,'outro']);
  return out;
}
/* THE MOVE RULES (from T Money's footage): steady kicks = BOTH arms together, up / down alternating each kick;
   kickroll runs = fast hand-to-hand L,R,L,R hitting every kick; first kick after a break (and drops) = overhead + slam (gold). */
function assignMoves(kept,P){
  const notes=[];let arm=0,prev=-9,prevRoll=false,flip=0,sinceOver=0;
  for(const c of kept){
    const after=c.t-prev>1.5;let n;
    if(c.roll){
      if(!(prevRoll&&c.t-prev<0.75*P))arm=0; // each roll run starts on the left hand
      n={t:c.t,lane:arm?2:0,kind:'roll',dir:'down',gold:false};arm^=1;prevRoll=true;
    }else{
      prevRoll=false;
      if(after||sinceOver>=16){n={t:c.t,lane:1,kind:'over',dir:'down',gold:true};sinceOver=0;flip=1}
      else{n={t:c.t,lane:1,kind:'both',dir:flip?'up':'down',gold:false};flip^=1;sinceOver++}
    }
    n.done=false;n.res=null;notes.push(n);prev=c.t;
  }
  // roll finishers: last note of a run of >=6 is gold
  for(let i=0;i<notes.length;){
    if(notes[i].kind!=='roll'){i++;continue}
    let j=i;while(j+1<notes.length&&notes[j+1].kind==='roll'&&notes[j+1].t-notes[j].t<0.75*P)j++;
    if(j-i+1>=6)notes[j].gold=true;i=j+1;
  }
  return notes;
}
function buildChart(an,diff){
  const{onsets,grid,dur}=an;let mode='raw',conf=0,cand=[];
  const ons=onsets.filter(o=>o.t>=0.5&&o.t<=dur-0.3);
  const P=grid&&grid.P?grid.P:0.4;
  if(grid&&grid.P){
    const t0=grid.t0,q=P/4,tol=Math.min(0.035,0.35*q),tolB=Math.min(0.06,0.22*P);
    for(const o of ons){
      const x=(o.t-t0)/q,n=Math.round(x),d=Math.abs(x-n)*q,m=((n%4)+4)%4;
      if(d<=tol){
        const need=m===0?0.12:m===2?0.18:0.28; // beat / 8th / 16th positions: looser than before so runs and off-beat kicks survive
        if(o.s>=need)cand.push({t:o.t,s:o.s,kind:m===0?'beat':'sub',n:Math.round(n/4),pos:m});
      }else if(o.s>=0.55)cand.push({t:o.t,s:o.s,kind:'sub',n:-1,pos:-1}); // strong off-grid kick = roll kick
      void tolB;
    }
    const beats=cand.filter(c=>c.kind==='beat');
    cand=cand.filter(c=>c.s>=0.85||beats.some(k=>k!==c&&Math.abs(k.t-c.t)<=1.6*P)||cand.filter(k=>k!==c&&Math.abs(k.t-c.t)<=0.8*P).length>=2);
    const nb=beats.filter(c=>cand.includes(c));
    if(nb.length>=8){const span=nb[nb.length-1].n-nb[0].n+1;conf=nb.length/span}
    if(conf>=0.6)mode='grid';
    // kicks sitting on the 8th grid in a roll-heavy track mean beats are often empty: also accept grid if 8th-grid kicks dominate
    if(mode!=='grid'){const g8=cand.filter(c=>c.pos===0||c.pos===2).length;if(cand.length>=16&&g8/cand.length>=0.8&&conf>=0.3)mode='grid'}
  }
  if(mode==='raw'){
    cand=ons.filter(o=>o.s>=0.2).map(o=>({t:o.t,s:o.s,kind:'raw',n:Math.round(o.t/P),pos:-1}));
    cand=cand.filter(c=>c.s>=0.85||cand.some(k=>k!==c&&Math.abs(k.t-c.t)<=1.6*P));
  }
  cand.sort((a,b)=>a.t-b.t);
  const gap=diff==='easy'?0.16:0.085;
  const pr=c=>(c.pos===0?3:c.pos===2?2:1)+c.s;
  const pool=[...cand].sort((a,b)=>pr(b)-pr(a)),kept=[];
  for(const c of pool){if(!kept.some(k=>Math.abs(k.t-c.t)<gap))kept.push(c)}
  kept.sort((a,b)=>a.t-b.t);
  // roll = kick sitting in a dense run (a neighbour closer than 0.75 beat); steady kicks have clear space around them
  kept.forEach((c,i)=>{const a=kept[i-1],b=kept[i+1];c.roll=!!((a&&c.t-a.t<0.75*P)||(b&&b.t-c.t<0.75*P))});
  const notes=assignMoves(kept,P);
  const kicks=ons.filter(o=>o.s>=0.25).map(o=>[+o.t.toFixed(3),+o.s.toFixed(2)]);
  return{notes,mode,conf,bpm:grid?grid.bpm:0,beat:P,t0:grid?grid.t0:0,kicks,sections:autoSections(kicks,dur),dur};
}
async function makeDemo(){ // synthesised 165 BPM rawstyle: steady kicks, roll bars, 16th roll, kickless breakdown
  const sr=44100,bpm=165,bt=60/bpm,bars=28,dur=bars*4*bt+1.2;
  const oc=new OAC(1,Math.ceil(sr*dur),sr);
  const master=oc.createGain();master.gain.value=0.8;master.connect(oc.destination);
  const curve=new Float32Array(2048);for(let i=0;i<2048;i++){const x=i/1024-1;curve[i]=Math.tanh(7*x)}
  const ws=oc.createWaveShaper();ws.curve=curve;ws.connect(master);
  const nb=oc.createBuffer(1,sr*0.1,sr),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  const truth=[];
  const noise=(tt,len,f,g0,g1)=>{const s=oc.createBufferSource();s.buffer=nb;s.loop=true;const fl=oc.createBiquadFilter();fl.type='highpass';fl.frequency.value=f;const gg=oc.createGain();gg.gain.setValueAtTime(g0,tt);gg.gain.linearRampToValueAtTime(g1,tt+len);s.connect(fl);fl.connect(gg);gg.connect(master);s.start(tt);s.stop(tt+len)};
  const kick=(t)=>{const o=oc.createOscillator(),gg=oc.createGain();
    o.frequency.setValueAtTime(380,t);o.frequency.exponentialRampToValueAtTime(60,t+0.06);
    gg.gain.setValueAtTime(1,t);gg.gain.exponentialRampToValueAtTime(0.001,t+0.2);
    o.connect(gg);gg.connect(ws);o.start(t);o.stop(t+0.22)};
  const bass=(t,gn)=>{const b=oc.createOscillator(),bg=oc.createGain();b.type='sawtooth';b.frequency.value=55;
    bg.gain.setValueAtTime(0.0001,t);bg.gain.linearRampToValueAtTime(gn,t+0.015);bg.gain.exponentialRampToValueAtTime(0.001,t+0.12);
    b.connect(bg);bg.connect(master);b.start(t);b.stop(t+0.15)};
  for(let bar=0;bar<bars;bar++){
    const t0=bar*4*bt,brk=bar>=12&&bar<16,active=bar>=1&&!brk,roll=active&&bar%4===3,x16=active&&bar%8===7;
    for(let n=0;n<4;n++)noise(t0+(n+0.5)*bt,0.04,7000,0.12,0.001);
    if(bar===12){ // breakdown: sub swell + riser (no kicks)
      const o=oc.createOscillator(),gg=oc.createGain();o.frequency.value=55;gg.gain.setValueAtTime(0.0001,t0);gg.gain.linearRampToValueAtTime(0.35,t0+16*bt);o.connect(gg);gg.connect(master);o.start(t0);o.stop(t0+16*bt);
      noise(t0,16*bt,2000,0.0,0.25);
    }
    if(brk)for(let n=0;n<4;n++)bass(t0+n*bt,0.12); // soft on-beat sub pulses, not kicks
    if(!active)continue;
    // positions in beats; rolls = 8th subdivisions, x16 = 16ths on the last beat
    let pos=[0,1,2,3];
    if(roll)pos=[0,1,2,2.5,3,3.5];
    if(x16)pos=[0,1,2,3,3.25,3.5,3.75];
    for(const p of pos){const t=t0+p*bt;kick(t);truth.push({t,roll:p%1!==0||(roll&&p>=2)||(x16&&p>=3)})}
    if(!roll&&!x16)for(let n=0;n<4;n++)bass(t0+(n+0.5)*bt,0.22);
  }
  const buf=await oc.startRendering();buf._truth=truth;buf._breakdown=[12*4*bt,16*4*bt];return buf;
}

