()=>{
  const pp=KR._pp;let t=1000;const ev=[];KR.hook=(a,big,over)=>ev.push({a,big,over});const LOG=[];let lastO={};
  const mk=(o)=>{const a=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}));
    a[11]={x:.6,y:.3,z:0,visibility:1};a[12]={x:.4,y:.3,z:0,visibility:1};a[23]={x:.57,y:.6,z:0,visibility:1};a[24]={x:.43,y:.6,z:0,visibility:1};
    const L=o.L||{},R=o.R||{};
    a[13]={x:.66+(L.ex||0),y:.45+(L.ey||0),z:0,visibility:1};a[15]={x:.62+(L.x||0),y:.55+(L.y||0),z:L.z||0,visibility:1};
    a[14]={x:.34+(R.ex||0),y:.45+(R.ey||0),z:0,visibility:1};a[16]={x:.38+(R.x||0),y:.55+(R.y||0),z:R.z||0,visibility:1};return a};
  const step=(o)=>{lastO=o;pp.processPose(mk(o),t);t+=33;const q=pp.arm.L;LOG.push([+q.sp.toFixed(2),q.st,q.dbg&&q.dbg.join('/')])};
  pp.beginAcc();for(let i=0;i<40;i++)step({});const ok=pp.finishCalib();
  const rest=()=>{for(let i=1;i<=5;i++){const o={};for(const k of['L','R']){if(!lastO[k])continue;o[k]={};for(const f in lastO[k])o[k][f]=lastO[k][f]*(1-i/5)}step(o)}lastO={};for(let i=0;i<5;i++)step({})};
  const run=(arr)=>{for(const o of arr)step(o);rest()};
  const res={ok};const mark=()=>{const n=ev.length;return()=>ev.slice(n)};
  let m=mark();run([{L:{z:-.05,y:.01}},{L:{z:-.15,y:.03,ey:-.01}},{L:{z:-.28,y:.05,ey:-.02}},{L:{z:-.3,y:.05,ey:-.02}},{L:{z:-.3,y:.05,ey:-.02}}]);res.forwardZ=m();
  LOG.length=0;for(let i=0;i<3;i++)step({});m=mark();for(let i=0;i<6;i++){const k=i%2?'R':'L';for(const y of[.02,.045,.05,.03,.01,0,0,0,0,0,0])step({[k]:{y}})}rest();res.roll=m();res.rollLog=LOG.slice(0,12);res.evAll=ev.slice();
  m=mark();run([{L:{y:-.5},R:{y:-.5}},{L:{y:-.5},R:{y:-.5}},{L:{y:-.5},R:{y:-.5}},{L:{y:-.38},R:{y:-.38}},{L:{y:-.12},R:{y:-.12}},{L:{y:.05},R:{y:.05}},{L:{y:.08},R:{y:.08}}]);res.overhead=m();
  LOG.length=0;
  m=mark();run([{L:{x:.04}},{L:{x:-.02}},{L:{x:-.12}},{L:{x:-.24}},{L:{x:-.28}},{L:{x:-.28}}]);res.sweep=m();res.sweepLog=LOG.slice(0,14);
  m=mark();run([{R:{x:-.04,ex:-.02}},{R:{x:-.12,ex:-.04}},{R:{x:-.22,ex:-.05}},{R:{x:-.22,ex:-.05}}]);res.side=m();
  m=mark();for(let i=0;i<60;i++)step({L:{y:.06*Math.sin(i/12),x:.03*Math.sin(i/10)}});res.lazy=m().length;
  rest();m=mark();for(let i=0;i<90;i++)step({L:{x:(Math.random()-.5)*.004,y:(Math.random()-.5)*.004,z:(Math.random()-.5)*.01},R:{y:(Math.random()-.5)*.004}});res.jitter=m().length;
  KR.hook=null;return res}
