/* ---------- state, settings, judging, effects ---------- */
const $=id=>document.getElementById(id);
const ls=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}};
const lss=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const S={off:+ls('kr_off',100),sens:+ls('kr_sens',6),either:ls('kr_either','1')==='1',pro:ls('kr_pro','0')==='1',diff:ls('kr_diff','easy'),cam:ls('kr_cam','user'),cpv:ls('kr_cpv','1')==='1',fx:ls('kr_fx','full')};
let phase='title',song=null,chart=null,src=null,startCtx=0,pend=false,phT=0,chartEnd=0,curSong=null;
const WP=0.07,WY=0.12,WG=0.18,SOLO=0.15,TIER={perfect:100,yeah:70,good:40};
const G={score:0,pts:0,maxPts:1,combo:0,max:0,perfect:0,yeah:0,good:0,miss:0,hype:0.5,pw:0,pwOn:0,pwUsed:0,mult:1};
const songTime=()=>actx?actx.currentTime-startCtx:0;
const lastStrike=[null,null];
/* effects */
const FX={parts:[],hits:[],fb:null,banner:null,shake:0,flash:0,strobe:0,lastStrobe:-9,scoreShown:0,laneFlash:[0,0,0],pwFlash:0};
function burst(x,y,col,n,spd,life,grav){if(S.fx==='reduced')n=Math.ceil(n/2);for(let i=0;i<n&&FX.parts.length<320;i++){const a=Math.random()*6.283,v=spd*(0.35+Math.random()*0.8);FX.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-spd*0.15,l:life*(0.6+Math.random()*0.6),m:life,c:col,r:1.5+Math.random()*3,g:grav==null?500:grav})}}
function feedback(txt,col,size){FX.fb={txt,col,t:performance.now(),size:size||1}}
function banner(txt,col){FX.banner={txt,col,t:performance.now()}}
function resetFX(){FX.parts.length=0;FX.hits.length=0;FX.fb=null;FX.banner=null;FX.shake=0;FX.flash=0;FX.scoreShown=0;FX.laneFlash=[0,0,0]}
/* game */
const multOf=c=>Math.min(4,1+Math.floor(c/10));
function resetGame(){
  Object.assign(G,{score:0,pts:0,combo:0,max:0,perfect:0,yeah:0,good:0,miss:0,hype:0.5,pw:0,pwOn:0,pwUsed:0,mult:1});
  lastStrike[0]=lastStrike[1]=null;resetFX();
  chart.notes.forEach(n=>{n.done=false;n.res=null;n.hits=null});
  G.maxPts=chart.notes.length*100||1;
}
const starFrac=()=>G.pts/G.maxPts,STAR_T=[0.1,0.3,0.5,0.7,0.88];
const starsOf=f=>STAR_T.filter(t=>f>=t).length;
function award(n,d,solo){
  n.done=true;let tier=d<=WP?'perfect':d<=WY?'yeah':'good';if(solo)tier='good';
  n.res=tier;G[tier]++;
  G.mult=multOf(G.combo);const pm=G.pwOn>0?2:1;
  G.pts+=TIER[tier];G.score+=TIER[tier]*G.mult*pm;
  G.combo++;G.max=Math.max(G.max,G.combo);G.comboT=performance.now();
  const nm=multOf(G.combo);if(nm>G.mult&&nm>1){banner(nm+'X MULTIPLIER','#ffe600')}
  G.hype=Math.min(1,G.hype+(tier==='perfect'?0.035:tier==='yeah'?0.028:0.018));
  if(G.pwOn<=0){G.pw=Math.min(1,G.pw+(tier==='perfect'?0.03:tier==='yeah'?0.02:0.01));if(G.pw>=1){G.pwOn=10;G.pwUsed++;G.pw=1;FX.flash=0.5;FX.shake=1;banner('STAR POWER!','#ffffff')}}
  const col=tier==='perfect'?'#ffe600':tier==='yeah'?'#19f0ff':'#ffffff',big=n.kind!=='roll';
  feedback(tier==='perfect'?'PERFECT':tier==='yeah'?'YEAH':'GOOD',col,big?1:0.72);
  FX.hits.push({lanes:big?[0,2]:[n.lane],big,tier});
  for(const l of(big?[0,2]:[n.lane]))FX.laneFlash[l]=1;
  if(big)FX.shake=Math.max(FX.shake,tier==='perfect'?0.22:0.1);
  if(G.combo>0&&G.combo%25===0){banner(G.combo+' NOTE STREAK','#ff2a6d');FX.flash=Math.max(FX.flash,0.2)}
  if(window.KR&&KR.onAward)KR.onAward(n,tier);
}
// a stroke: a = 0 left / 1 right arm; big = full-size stroke (small ones only count for ROLL notes); dy = vertical travel (neg = up, null for taps)
function onStrike(a,big=true,over=false,dy=null){
  if(window.KR&&KR.hook)KR.hook(a,big,over,performance.now());
  const lane=a?2:0,now=performance.now();
  if(phase!=='play'){FX.laneFlash[lane]=Math.max(FX.laneFlash[lane],0.6);return}
  const tk=songTime()-S.off/1000,pro=S.pro,either=S.either&&!pro,arm=a?'R':'L';
  lastStrike[a]={t:tk,big,dy};
  const notes=chart.notes;let best=null,bd=9;
  for(const n of notes){
    if(n.done)continue;if(n.t>tk+WG+0.04)break;if(n.t<tk-WG)continue;
    let d=Math.abs(n.t-tk);
    if(n.kind==='roll'){ // kickroll: alternating hands, a small quick pump per kick (either arm accepted unless Pro)
      if(n.lane!==lane&&!either)continue;if(n.lane!==lane)d+=0.03;
    }else{ // steady kick: BOTH arms punch down together; a big stroke, and not the upward recovery
      if(!big)continue;if(n.hits&&n.hits[arm]!=null)continue;
      if(dy!=null&&dy<-0.1)continue;
    }
    if(d<bd){bd=d;best=n}
  }
  if(!best){FX.laneFlash[lane]=Math.max(FX.laneFlash[lane],0.6);return}
  if(best.kind==='roll'){FX.laneFlash[lane]=Math.max(FX.laneFlash[lane],0.6);award(best,Math.abs(best.t-tk));return}
  // STEADY KICK = ONE event: the two arms are collected on the same note and scored once at the shared (mean) time;
  // no per-arm flash/feedback here, so both lanes light up together when the pair completes
  best.hits=best.hits||{};best.hits[arm]=tk;
  const o=best.hits[arm==='L'?'R':'L'];
  if(o!=null&&Math.abs(o-tk)<=SOLO){best.skew=Math.abs(o-tk);award(best,Math.abs((o+tk)/2-best.t),false)}
}
// per-frame: miss detection + single-arm timeouts + power drain
function judgeTick(st,dt){
  if(G.pwOn>0){G.pwOn=Math.max(0,G.pwOn-dt);G.pw=G.pwOn/10;if(G.pwOn<=0)G.pw=0}
  if(st<0)return;const tk=st-S.off/1000;
  for(const n of chart.notes){
    if(n.done)continue;
    if(n.hits){ // waiting for the second arm
      const f=Math.min(...Object.values(n.hits));
      if(tk-f>SOLO){if(S.pro)missNote(n);else award(n,Math.abs(f-n.t),true)}
      continue;
    }
    if(n.t<tk-WG)missNote(n);else if(n.t>tk)break;
  }
}
function missNote(n){n.done=true;n.res='miss';G.miss++;G.combo=0;G.mult=1;G.hype=Math.max(0,G.hype-0.06);if(G.pwOn<=0)G.pw=Math.max(0,G.pw-0.05);feedback('MISS','#ff3b5c',0.8);FX.shake=Math.max(FX.shake,0.06)}
