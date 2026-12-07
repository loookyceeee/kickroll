/* ---------- audio / analysis ---------- */
let actx=null;
function ensureAudio(){if(!actx)actx=new(window.AudioContext||window.webkitAudioContext)();if(actx.state!=='running')actx.resume();return actx}
const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;

/* ---- v7 kick detector (mirrors tests/kickdetect.py) ----
   40-120 Hz zero-phase band-pass -> |x| -> 8 ms mean -> 1 kHz envelope; a kick is an envelope hump; onset = 30 % leading-edge crossing
   (linear interpolation = sub-millisecond), shifted back by LEAD to the audible attack (the pitch sweep enters the band ~35 ms late). */
const KSR=24000,LEAD=0.035;
async function monoSR(buf){
  const oc=new OAC(1,Math.max(1,Math.ceil(buf.duration*KSR)),KSR),s=oc.createBufferSource();s.buffer=buf;s.connect(oc.destination);s.start();
  return (await oc.startRendering()).getChannelData(0);
}
function biquad(type,f,fs,Q){
  const w=2*Math.PI*f/fs,c=Math.cos(w),al=Math.sin(w)/(2*Q),a0=1+al;
  const b=type==='low'?[(1-c)/2,1-c,(1-c)/2]:[(1+c)/2,-(1+c),(1+c)/2];
  return{b0:b[0]/a0,b1:b[1]/a0,b2:b[2]/a0,a1:-2*c/a0,a2:(1-al)/a0};
}
function runBq(x,q){let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=x[i],o=q.b0*v+q.b1*x1+q.b2*x2-q.a1*y1-q.a2*y2;x2=x1;x1=v;y2=y1;y1=o;x[i]=o}}
function filtfilt(x,q){runBq(x,q);x.reverse();runBq(x,q);x.reverse()}
function kickEnvelope(y){
  const x=Float32Array.from(y);filtfilt(x,biquad('high',40,KSR,0.7071));filtfilt(x,biquad('low',120,KSR,0.7071));
  const ms=KSR/1000,n=Math.floor(x.length/ms),blk=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;for(let j=0;j<ms;j++)s+=Math.abs(x[i*ms+j]);blk[i]=s/ms}
  const e=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;for(let k=-4;k<4;k++){const j=i+k;if(j>=0&&j<n)s+=blk[j]}e[i]=s/8}
  return e;
}
function kickHumps(e,dist=55,wlen=400,minprom=0.12){
  const n=e.length,sorted=Float32Array.from(e).sort(),G=sorted[Math.floor(n*0.99)]||1e-9;
  const loc=[];for(let i=1;i<n-1;i++)if(e[i]>e[i-1]&&e[i]>=e[i+1])loc.push(i);
  loc.sort((a,b)=>e[b]-e[a]);
  const taken=new Uint8Array(n),acc=[];
  for(const i of loc){let ok=true;for(let j=Math.max(0,i-dist+1);j<Math.min(n,i+dist)&&ok;j++)if(taken[j])ok=false;if(!ok)continue;taken[i]=1;acc.push(i)}
  acc.sort((a,b)=>a-b);const out=[];
  for(const i of acc){
    let l=i,lm=e[i];while(l>0&&i-l<wlen&&e[l-1]<e[i]){l--;lm=Math.min(lm,e[l])}
    let r=i,rm=e[i];while(r<n-1&&r-i<wlen&&e[r+1]<e[i]){r++;rm=Math.min(rm,e[r])}
    const prom=(e[i]-Math.max(lm,rm))/G;if(prom<minprom)continue;
    let lo=i;while(lo>0&&e[lo-1]<e[lo]&&i-lo<80)lo--;
    const thr=e[lo]+0.3*(e[i]-e[lo]);let j=lo;while(j<i&&e[j]<thr)j++;
    const t=j>lo?(j-1+(thr-e[j-1])/Math.max(1e-12,e[j]-e[j-1])):lo;
    out.push({t:t/1000-LEAD,s:prom,e:e[i]/G});
  }
  return out;
}
/* beat grid from the isolated main kicks (prominence >= 0.8, no neighbour within 280 ms): periodogram over 140-220 BPM, then weighted regression on the nearby kicks */
function estimateGrid(on){
  if(on.length<8)return null;
  // tempo seed: intervals between neighbouring kicks, folded by x1/x2/x4 into 140-220 BPM, strongest cluster (6 ms kernel)
  const cand=[];for(let i=1;i<on.length;i++){const d=on[i].t-on[i-1].t;for(const m of[1,2,4]){const v=d*m;if(v>=0.2727&&v<=0.4286)cand.push(v)}}
  let seed=0.375,bs=-1;for(let P=0.2727;P<=0.4286;P+=0.0005){let s=0;for(const v of cand){const z=(v-P)/0.006;s+=Math.exp(-0.5*z*z)}if(s>bs){bs=s;seed=P}}
  let best=null;
  for(let P=seed*0.97;P<=seed*1.03;P+=0.00006){
    let re=0,im=0,ws=0;
    for(const o of on){const a=6.283185307*o.t/P;re+=o.p*Math.cos(a);im+=o.p*Math.sin(a);ws+=o.p}
    const sc=Math.hypot(re,im)/ws;
    if(!best||sc>best.sc)best={sc,P,t0:(((Math.atan2(im,re)/6.283185307)*P)%P+P)%P};
  }
  let{P,t0}=best;
  for(const win of[0.05,0.04,0.035,0.035]){
    let sw=0,sn=0,st=0,snn=0,snt=0;
    for(const o of on){const n=Math.round((o.t-t0)/P),e=o.t-(t0+n*P);if(Math.abs(e)>win)continue;
      const w=o.p;sw+=w;sn+=w*n;st+=w*o.t;snn+=w*n*n;snt+=w*n*o.t}
    const d=sw*snn-sn*sn;if(sw<4||Math.abs(d)<1e-9)break;
    P=(sw*snt-sn*st)/d;t0=(st-P*sn)/sw;
  }
  return{P,t0,bpm:60/P,score:best.sc};
}
async function analyse(buf){
  const y=await monoSR(buf),e=kickEnvelope(y),onsets=kickHumps(e).map(o=>({t:o.t,p:o.s,e:o.e})),st=onsets.filter(o=>o.p>=STRONG);
  const iso=st.filter((o,i)=>o.p>=0.5&&(i===0||o.t-st[i-1].t>0.28)&&(i+1===st.length||st[i+1].t-o.t>0.28));
  return{onsets,grid:estimateGrid(iso),dur:buf.duration};
}
const STRONG=0.40;
/* a kick is "live" when >= 5 strong kicks fall within a 1.5 s window around it (a groove, not a stray tick / bass note);
   kick-free stretches >= 1 bar between live kicks are rests */
function autoRests(strongT,dur,P){
  const gap=1.5,need=5,t=strongT,live=[];
  const cnt=(a,b)=>{let n=0;for(const u of t)if(u>=a&&u<=b)n++;return n};
  for(const x of t)if(Math.max(cnt(x-1.5,x+0.001),cnt(x-0.75,x+0.75),cnt(x-0.001,x+1.5))>=need)live.push(x);
  if(!live.length)return[[0,dur]];
  const rests=[];let prev=0,first=true;
  for(const x of live){if(x-prev>=gap)rests.push([first?prev:prev+0.3,x-0.4]);prev=x;first=false}
  if(dur-prev>=gap)rests.push([prev+0.3,dur]);
  return rests;
}
/* THE MOVE RULES (T Money footage + kickroll write-ups): only KICKS are charted.
   steady kick = BOTH arms punch down together (lane 1 = both lanes at once); kickroll run = fast hand-to-hand L,R,L,R on every roll kick. */
function assignMoves(kept,P){
  const notes=[];let arm=0,prev=-9,prevRoll=false;
  for(const c of kept){
    let n;
    if(c.roll){
      if(!(prevRoll&&c.t-prev<=P))arm=0; // each roll run starts on the left hand
      n={t:c.t,lane:arm?2:0,kind:'roll',dir:'down',gold:false};arm^=1;prevRoll=true;
    }else{prevRoll=false;n={t:c.t,lane:1,kind:'both',dir:'down',gold:false}}
    n.done=false;n.res=null;notes.push(n);prev=c.t;
  }
  return notes;
}
/* sections for the visuals, derived from the rests */
function sectionsFrom(rests,notes,dur){
  const out=[];let prev=0;
  const dens=(a,b)=>notes.filter(n=>n.t>=a&&n.t<b).length/Math.max(0.1,b-a);
  const live=(a,b)=>out.push([+a.toFixed(2),+b.toFixed(2),a<2?'intro':dens(a,b)>=2.2?'drop':'mid']);
  for(const r of rests){if(r[0]>prev+0.05)live(prev,r[0]);out.push([+r[0].toFixed(2),+r[1].toFixed(2),'break']);prev=r[1]}
  if(prev<dur-0.05)live(prev,dur);
  return out;
}
/* v7 chart: strong kick humps outside rests -> min spacing -> light beat-grid snap (real offsets kept) -> roll runs (even rolling pattern) vs steady kicks (local maximum) */
function buildChart(an,diff){
  const{onsets,grid,dur}=an,P=grid&&grid.P?grid.P:0.375,t0=grid?grid.t0:0;
  const strong=onsets.filter(o=>o.p>=STRONG&&o.t>0.5&&o.t<=dur-0.3);
  const rests=autoRests(strong.map(o=>o.t),dur,P);
  const inRest=t=>rests.some(r=>t>=r[0]&&t<r[1]);
  const GAP=diff==='easy'?0.16:0.09;
  const kept=[];
  for(const o of strong.filter(o=>!inRest(o.t)).sort((a,b)=>b.p-a.p))if(!kept.some(k=>Math.abs(k.t-o.t)<GAP))kept.push({t:o.t,p:o.p});
  kept.sort((a,b)=>a.t-b.t);
  let mode='raw',conf=0;
  if(grid){ // snap only when within 12 ms of a beat / 8th slot
    let n=0;for(const k of kept){for(const sub of[1,2]){const q=P/sub,sl=t0+Math.round((k.t-t0)/q)*q;if(Math.abs(k.t-sl)<=0.012){k.t=sl;n++;break}}}
    conf=kept.length?n/kept.length:0;mode='grid';
  }
  kept.sort((a,b)=>a.t-b.t);
  const RUNMAX=0.21*(diff==='easy'?1.6:1),inrun=new Array(kept.length).fill(false);
  for(let i=0;i<kept.length-1;){
    let j=i;
    while(j+1<kept.length&&kept[j+1].t-kept[j].t<=RUNMAX&&(j===i||(()=>{const r=(kept[j+1].t-kept[j].t)/(kept[j].t-kept[j-1].t);return r>=0.7&&r<=1.43})()))j++;
    if(j-i+1>=4){for(let k=i;k<=j;k++)inrun[k]=true;i=j+1}else i++;
  }
  let fin=[];
  kept.forEach((k,i)=>{
    if(inrun[i]){fin.push({t:k.t,p:k.p,roll:true});return}
    const nb=kept.filter((u,j)=>j!==i&&Math.abs(u.t-k.t)<=0.17);
    if(k.p>=0.45&&nb.every(u=>k.p>u.p))fin.push({t:k.t,p:k.p,roll:false});
  });
  for(let i=0;i<fin.length-1;){const a=fin[i],b=fin[i+1];if(!a.roll&&!b.roll&&b.t-a.t<0.3)fin.splice(a.p<b.p?i:i+1,1);else i++}
  const notes=assignMoves(fin,RUNMAX*1.2);
  const kicks=onsets.filter(o=>o.p>=0.25&&!inRest(o.t)).map(o=>[+o.t.toFixed(3),+Math.min(1,o.p).toFixed(2)]);
  return{notes,mode,conf,bpm:grid?grid.bpm:0,beat:P,t0:grid?((t0%P)+P)%P:0,kicks,sections:sectionsFrom(rests,notes,dur),rests:rests.map(r=>[+r[0].toFixed(2),+r[1].toFixed(2)]),dur};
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

