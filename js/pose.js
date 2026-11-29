/* ---------- camera + pose ---------- */
let camOn=false,stream=null,landmarker=null,loadingPose=false,lm=null,lastVT=-1,lastTs=0,delegate='GPU',vr={dx:0,dy:0,dw:1,dh:1};
const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/';
const MODEL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
async function startCam(){
  if(stream)stream.getTracks().forEach(t=>t.stop());
  camOn=false;lm=null;
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:S.cam},width:{ideal:640},height:{ideal:480}},audio:false});
    vid.srcObject=stream;await vid.play();camOn=true;loadPose();return true;
  }catch(e){setStatus('Camera unavailable: '+(e.message||e.name)+' (tap mode still works)');return false}
}
async function loadPose(){
  if(landmarker||loadingPose)return;loadingPose=true;setStatus('Loading pose model…');
  try{
    const mod=await import(CDN+'vision_bundle.mjs'),fs=await mod.FilesetResolver.forVisionTasks(CDN+'wasm');
    window._mp=mod;window._fs=fs;
    landmarker=await makeLm(delegate);setStatus('');
  }catch(e){try{delegate='CPU';landmarker=await makeLm('CPU');setStatus('')}catch(e2){setStatus('Pose model failed to load: '+(e2.message||e2)+' — tap mode still works')}}
  loadingPose=false;
}
const makeLm=d=>window._mp.PoseLandmarker.createFromOptions(window._fs,{baseOptions:{modelAssetPath:MODEL,delegate:d},runningMode:'VIDEO',numPoses:1});
function detect(now){
  if(!camOn||!landmarker||vid.readyState<2||vid.currentTime===lastVT)return;
  lastVT=vid.currentTime;let ts=now;if(ts<=lastTs)ts=lastTs+1;lastTs=ts;
  try{const r=landmarker.detectForVideo(vid,ts);lm=r.landmarks&&r.landmarks[0]||null;if(lm)processPose(lm,now)}
  catch(e){if(delegate==='GPU'){delegate='CPU';landmarker=null;loadingPose=false;loadPose()}else setStatus('Pose error: '+e.message)}
}

/* ---------- arm stroke detection ---------- */
// Front camera sees a forward strike mostly as: short sharp wrist displacement + wrist depth (z) change + elbow opening.
// We fuse those into one speed, then fire when a stroke's speed peak has passed (the abrupt stop = the hit).
const ARM={L:{sh:11,el:13,wr:15},R:{sh:12,el:14,wr:16}};
const mkArm=()=>({vis:false,p:null,pp:null,pt:0,v:[0,0,0],ang:0,pa:0,dang:0,sp:0,st:'idle',pk:0,t0:0,p0:null,a0:0,tc:0,last:0});
let arm={L:mkArm(),R:mkArm()};
let calib=null,calAcc=null;
const thr=()=>{const f=(S.sens-1)/9,v=3.2-2.3*f,d=0.22-0.17*f;return{v,d,lo:Math.max(0.7,0.4*v),dlo:0.2*d}};
const vis_=(p,t)=>(p.visibility??1)>t;
function torsoLen(l,vw,vh){
  const ls=l[11],rs=l[12],lh=l[23],rh=l[24];
  if(vis_(lh,0.5)&&vis_(rh,0.5)){return Math.hypot(((ls.x+rs.x)-(lh.x+rh.x))/2*vw,((ls.y+rs.y)-(lh.y+rh.y))/2*vh)}
  return Math.hypot((ls.x-rs.x)*vw,(ls.y-rs.y)*vh)*1.35; // waist-up framing: use shoulder width
}
function elbowAngle(l,d,vw,vh){
  const s=l[d.sh],e=l[d.el],w=l[d.wr];
  const a=[(s.x-e.x)*vw,(s.y-e.y)*vh,(s.z-e.z)*vw],b=[(w.x-e.x)*vw,(w.y-e.y)*vh,(w.z-e.z)*vw];
  const na=Math.hypot(...a),nb=Math.hypot(...b);if(na<1||nb<1)return 0;
  return Math.acos(Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/(na*nb))));
}
function processPose(l,now){
  const vw=vid.videoWidth,vh=vid.videoHeight,T=thr();
  for(const k of['L','R']){const d=ARM[k];arm[k].vis=vis_(l[d.sh],0.5)&&vis_(l[d.wr],0.25)&&vis_(l[d.el],0.25)}
  if(calAcc&&arm.L.vis&&arm.R.vis){calAcc.n++;calAcc.len+=torsoLen(l,vw,vh)}
  if(!calib)return;
  for(const k of['L','R']){
    const q=arm[k],d=ARM[k];
    if(!q.vis){q.st='idle';q.pt=0;q.p=null;continue}
    const sh=l[d.sh],wr=l[d.wr],ln=calib.len;
    const raw=[(wr.x-sh.x)*vw/ln,(wr.y-sh.y)*vh/ln,0.5*(wr.z-sh.z)*vw/ln]; // wrist vs shoulder in torso lengths (y down, z toward camera = negative)
    const ang=elbowAngle(l,d,vw,vh);
    if(!q.p){q.p=raw;q.pa=ang;q.pt=now;q.v=[0,0,0];q.dang=0;q.sp=0;q.pp=raw;continue}
    const dt=Math.max(0.012,(now-q.pt)/1000),prevP=q.p,prevA=q.pa;
    const np=raw.map((v,i)=>0.6*v+0.4*q.p[i]),na=0.6*ang+0.4*q.pa;
    const nv=np.map((v,i)=>(v-q.p[i])/dt);
    q.v=nv.map((v,i)=>0.5*v+0.5*q.v[i]);q.dang=0.5*(na-q.pa)/dt+0.5*q.dang;
    q.p=np;q.pa=na;q.pt=now;
    q.sp=Math.hypot(q.v[0],q.v[1],q.v[2])+0.15*Math.abs(q.dang); // up and down strokes count the same (steady kicks = both arms up / down)
    if(q.st==='idle'){
      if(q.sp>T.lo&&now-q.last>80){q.st='act';q.t0=now;q.p0=prevP;q.a0=prevA;q.pk=q.sp;q.n=1}
    }else if(q.st==='act'){
      q.pk=Math.max(q.pk,q.sp);if(q.sp>T.lo*0.6)q.n++;
      const dir=[np[0]-q.p0[0],np[1]-q.p0[1],np[2]-q.p0[2]],rev=q.v[0]*dir[0]+q.v[1]*dir[1]+q.v[2]*dir[2]<0&&q.sp>T.lo*0.3; // direction reversal = the stroke has stopped
      if(q.sp<q.pk*0.4||rev||now-q.t0>350){
        const amp=Math.hypot(np[0]-q.p0[0],np[1]-q.p0[1],np[2]-q.p0[2])+0.1*Math.abs(na-q.a0);
        q.st='cool';q.tc=now;q.dbg=[+q.pk.toFixed(2),+amp.toFixed(3),q.n,+T.lo.toFixed(2),+T.dlo.toFixed(3)];
        const bigS=q.pk>=T.v&&amp>=T.d,dyS=np[1]-q.p0[1];
        if(q.pk>=T.lo&&amp>=T.dlo&&(q.n>=2||q.pk>=T.lo*1.4)&&!(dyS<0&&!bigS)){q.last=now;onStrike(k==='L'?0:1,bigS,q.p0[1]<-0.5,dyS)}
      }
    }else if(q.sp<T.lo*0.25||now-q.tc>120)q.st='idle';
  }
}
function finishCalib(){
  const n=calAcc.n;if(n<10)return false;
  const len=calAcc.len/n;if(!(len>20))return false;
  calib={len};arm={L:mkArm(),R:mkArm()};return true;
}

