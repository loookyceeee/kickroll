/* ---------- state, settings, judging, effects ---------- */
const $=id=>document.getElementById(id);
const ls=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}};
const lss=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const S={off:+ls('kr_off',100),sens:+ls('kr_sens',6),either:ls('kr_either','1')==='1',pro:ls('kr_pro','0')==='1',diff:ls('kr_diff','easy'),cam:ls('kr_cam','user'),cpv:ls('kr_cpv','1')==='1',fx:ls('kr_fx','full')};
let phase='title',song=null,chart=null,src=null,startCtx=0,pend=false,phT=0,chartEnd=0,curSong=null;
const WP=0.07,WY=0.12,WG=0.18,SOLO=0.15,TIER={perfect:100,yeah:70,good:40};
const G={score:0,pts:0,maxPts:1,combo:0,max:0,perfect:0,yeah:0,good:0,miss:0,goldHit:0,goldAll:0};
const songTime=()=>actx?actx.currentTime-startCtx:0;
const lastStrike=[null,null];
/* effects */
const FX={parts:[],rings:[],fb:null,banner:null,shake:0,flash:0,goldGlow:0,strobe:0,lastStrobe:-9,scoreShown:0};
function burst(x,y,col,n,spd,life){if(S.fx==='reduced')n=Math.ceil(n/2);for(let i=0;i<n&&FX.parts.length<260;i++){const a=Math.random()*6.283,v=spd*(0.35+Math.random()*0.8);FX.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-spd*0.15,l:life*(0.6+Math.random()*0.6),m:life,c:col,r:1.5+Math.random()*3})}}
function ring(x,y,col,r0,r1,life){FX.rings.push({x,y,c:col,r0,r1,l:life,m:life})}
function feedback(txt,col,size){FX.fb={txt,col,t:performance.now(),size:size||1}}
function banner(txt,col){FX.banner={txt,col,t:performance.now()}}
function resetFX(){FX.parts.length=0;FX.rings.length=0;FX.fb=null;FX.banner=null;FX.shake=0;FX.flash=0;FX.goldGlow=0;FX.scoreShown=0}
/* game */
function resetGame(){
  Object.assign(G,{score:0,pts:0,combo:0,max:0,perfect:0,yeah:0,good:0,miss:0,goldHit:0,goldAll:0});
  lastStrike[0]=lastStrike[1]=null;resetFX();
  chart.notes.forEach(n=>{n.done=false;n.res=null;n.hits=null});
  G.maxPts=chart.notes.reduce((a,n)=>a+100*(n.gold?2:1),0)||1;G.goldAll=chart.notes.filter(n=>n.gold).length;
}
const starFrac=()=>G.pts/G.maxPts,STAR_T=[0.1,0.3,0.5,0.7,0.88];
const starsOf=f=>STAR_T.filter(t=>f>=t).length;
function award(n,d,solo){
  n.done=true;let tier=d<=WP?'perfect':d<=WY?'yeah':'good';if(solo)tier='good';
  n.res=tier;G[tier]++;
  const pts=TIER[tier]*(n.gold?2:1);G.pts+=pts;G.score+=Math.round(pts*(1+Math.min(G.combo,40)/20));
  G.combo++;G.max=Math.max(G.max,G.combo);
  const col=tier==='perfect'?'#ffd23f':tier==='yeah'?'#19f0ff':'#ff9ac0',big=n.kind!=='roll';
  feedback(tier==='perfect'?'PERFECT':tier==='yeah'?'YEAH':'GOOD',col,big?1:0.72);
  const h=Coach.hands,pts_=n.kind==='roll'?[n.lane===2?h.R:h.L]:[h.L,h.R];
  for(const p of pts_){if(!p)continue;burst(p[0],p[1],n.gold?'#ffd23f':col,big?16:7,big?260:160,0.5);ring(p[0],p[1],n.gold?'#ffd23f':col,10,big?70:40,0.35)}
  if(n.gold){G.goldHit++;FX.goldGlow=1;FX.shake=Math.max(FX.shake,0.7);FX.flash=0.35;banner('GOLD MOVE!','#ffd23f');if(h.L){burst(h.L[0],h.L[1],'#ffd23f',22,380,0.8);burst(h.R[0],h.R[1],'#ffd23f',22,380,0.8)}}
  else if(big&&tier==='perfect')FX.shake=Math.max(FX.shake,0.18);
  if(G.combo>0&&G.combo%25===0){banner(G.combo+' COMBO','#ff2a6d');FX.flash=Math.max(FX.flash,0.25)}
  if(window.KR&&KR.onAward)KR.onAward(n,tier);
}
// a stroke: a = 0 left / 1 right arm; big = full-size stroke (small ones only count for ROLL notes); over = started above the head; dy = vertical travel (neg = up, null for taps)
function onStrike(a,big=true,over=false,dy=null){
  if(window.KR&&KR.hook)KR.hook(a,big,over,performance.now());
  const lane=a?2:0,now=performance.now();
  
  if(phase!=='play')return;
  const tk=songTime()-S.off/1000,pro=S.pro,either=S.either&&!pro,arm=a?'R':'L';
  lastStrike[a]={t:tk,big,over,dy};
  const notes=chart.notes;let best=null,bd=9;
  for(const n of notes){
    if(n.done)continue;if(n.t>tk+WG+0.04)break;if(n.t<tk-WG)continue;
    let d=Math.abs(n.t-tk);
    if(n.kind==='roll'){ // alternating hands: the right hand for each note (either arm accepted unless Pro)
      if(n.lane!==lane&&!either)continue;if(n.lane!==lane)d+=0.03;
    }else{ // steady kicks / overheads: BOTH arms together, big strokes
      if(!big)continue;if(n.hits&&n.hits[arm]!=null)continue;
      if(pro){if(n.kind==='over'&&!over&&dy!=null)continue;if(n.kind==='both'&&dy!=null){const up=dy<-0.12;if((n.dir==='up')!==up)continue}}
    }
    if(d<bd){bd=d;best=n}
  }
  if(!best)return;
  if(best.kind==='roll'){award(best,Math.abs(best.t-tk));return}
  best.hits=best.hits||{};best.hits[arm]=tk;
  const o=best.hits[arm==='L'?'R':'L'];
  if(o!=null&&Math.abs(o-tk)<=SOLO)award(best,Math.abs((o+tk)/2-best.t),false);
}
// per-frame: miss detection + single-arm timeouts
function judgeTick(st){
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
function missNote(n){n.done=true;n.res='miss';G.miss++;G.combo=0;feedback('X','#ff3b5c',0.9);FX.shake=Math.max(FX.shake,0.06)}
