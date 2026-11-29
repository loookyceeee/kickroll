()=>{
  const pp=KR._pp;let t=1000;const ev=[];KR.hook=(a,big,over)=>ev.push({a,big,over,t});
  // capture dy via wrapping onStrike is not possible (global fn); use the hook for a/big/over and compute dir from our own script
  const mk=(o)=>{const a=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}));
    a[11]={x:.6,y:.3,z:0,visibility:1};a[12]={x:.4,y:.3,z:0,visibility:1};a[23]={x:.57,y:.6,z:0,visibility:1};a[24]={x:.43,y:.6,z:0,visibility:1};
    const L=o.L||{},R=o.R||{};
    a[13]={x:.66,y:.45+(L.ey||0),z:0,visibility:1};a[15]={x:.62,y:.55+(L.y||0),z:0,visibility:1};
    a[14]={x:.34,y:.45+(R.ey||0),z:0,visibility:1};a[16]={x:.38,y:.55+(R.y||0),z:0,visibility:1};return a};
  const step=(o)=>{pp.processPose(mk(o),t);t+=33};
  pp.beginAcc();for(let i=0;i<40;i++)step({});const ok=pp.finishCalib();
  const res={ok};
  // 1) steady kicks: both arms together, alternating DOWN / UP big strokes every 375 ms (about 11 frames at 33 ms)
  let y=0;const seq=[];
  for(let k=0;k<8;k++){const target=k%2===0?0.32:-0.05; // down to +0.32 then back up to -0.05 (relative to rest)
    const from=y;for(let i=1;i<=5;i++){y=from+(target-from)*i/5;seq.push(y)}for(let i=0;i<6;i++)seq.push(y)}
  const n0=ev.length;for(const v of seq)step({L:{y:v,ey:v*0.6},R:{y:v,ey:v*0.6}});for(let i=0;i<8;i++)step({L:{y},R:{y}});
  const e1=ev.slice(n0);res.steady={events:e1.length,L:e1.filter(e=>e.a===0).length,R:e1.filter(e=>e.a===1).length,big:e1.filter(e=>e.big).length};
  // pairing: for each L event is there an R event within 100 ms?
  res.steady.paired=e1.filter(e=>e.a===0).filter(e=>e1.some(f=>f.a===1&&Math.abs(f.t-e.t)<=100)).length;
  // 2) kickroll: alternating hands, one small pump every 190 ms
  for(let i=0;i<20;i++)step({});
  const n1=ev.length;let tt=0;
  const pump=[0.012,0.04,0.05,0.03,0.008,0,0]; // small drop and recovery for the active arm, ~230 ms
  const frames=[];for(let h=0;h<12;h++){for(let f=0;f<6;f++){frames.push([h%2?'R':'L',f<pump.length?pump[f]:0])}}
  // overlap: next hand starts every 6 frames (198 ms)
  const arms={L:new Array(frames.length+8).fill(0),R:new Array(frames.length+8).fill(0)};
  for(let h=0;h<12;h++){const k=h%2?'R':'L';for(let f=0;f<pump.length;f++)arms[k][h*6+f]=Math.max(arms[k][h*6+f],pump[f])}
  for(let i=0;i<arms.L.length;i++)step({L:{y:arms.L[i]},R:{y:arms.R[i]}});
  for(let i=0;i<8;i++)step({});
  const e2=ev.slice(n1);res.roll={events:e2.length,L:e2.filter(e=>e.a===0).length,R:e2.filter(e=>e.a===1).length,small:e2.filter(e=>!e.big).length,hits:12};
  KR.hook=null;return res}
