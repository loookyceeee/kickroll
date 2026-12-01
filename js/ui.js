/* ---------- flow + UI wiring ---------- */
'use strict';
function setStatus(t){if(t)toast(t,4000)}
let toastT=0;function toast(t,ms){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),ms||2200)}
function setInfo(t){$('info').textContent=t}
const SONGS=[
  {id:'blow',title:'Blow Your Head Off',artist:'Infliction · featured',ic:'1',cls:'',meta:'160 BPM · kicks + kickrolls · hand-checked',src:'assets/blow.mp3',chart:'blow'},
  {id:'demo',title:'Demo Kickroll',artist:'built-in practice track',ic:'2',cls:'demo',meta:'165 BPM · kicks + kickrolls · warm-up'},
  {id:'own',title:'Load your own track',artist:'mp3 / wav / m4a from your phone',ic:'+',cls:'own',meta:'rawstyle works best (140–220 BPM) · auto-chart'}
];
let selSong=SONGS[0],an=null,songName='',blowBuf=null,loading=false;
function renderSongs(){
  const el=$('songs');el.innerHTML='';
  for(const s of SONGS){
    const b=document.createElement('button');b.className='song '+s.cls+(s===selSong?' sel':'');
    b.innerHTML=`<div class="ic">${s.ic}</div><div class="tx"><div class="t">${s.title}</div><div class="a">${s.artist}</div><div class="meta">${s.meta}</div></div>`;
    b.onclick=()=>pickSong(s);el.appendChild(b);
  }
  $('diffRow').classList.toggle('hidden',selSong.chart?true:false);
  document.querySelectorAll('#diffRow button').forEach(b=>b.classList.toggle('on',b.dataset.d===S.diff));
}
function enterMenu(){
  stopAudio();phase='menu';$('title').classList.add('hidden');$('end').classList.add('hidden');$('menu').classList.remove('hidden');
  MENU.notes||menuNotes();coachBuild(MENU.notes,MENU.beat,1);renderSongs();calAcc=null;
  if(!chart&&!loading)pickSong(selSong,true);
}
async function pickSong(s,quiet){
  selSong=s;renderSongs();
  if(s.id==='own'){$('file').click();return}
  if(loading)return;loading=true;setInfo('Loading '+s.title+'…');
  try{
    ensureAudio();
    if(s.id==='blow'){
      if(!blowBuf){const r=await fetch(s.src);if(!r.ok)throw new Error('mp3 '+r.status);const ab=await r.arrayBuffer();blowBuf=await new Promise((res,rej)=>actx.decodeAudioData(ab,res,rej))}
      const c=JSON.parse(JSON.stringify(CHARTS.blow));
      song=blowBuf;songName=s.title;an=null;chart=Object.assign(c,{mode:'grid',beat:c.beat,t0:c.t0});
      chart.notes.forEach(n=>{n.done=false;n.res=null});prepareChart(chart);curSong=s;
      setInfo(`${s.title} · ${chart.bpm} BPM · ${chart.notes.length} hits · breakdowns = rest`);
    }else if(s.id==='demo'){
      await loadSong(await makeDemo(),'Demo Kickroll');curSong=s;
    }
  }catch(e){setInfo('Could not load: '+e.message);if(!quiet)toast('Load failed: '+e.message)}
  loading=false;
}
function rebuild(){
  chart=prepareChart(buildChart(an,S.diff));
  setInfo(`${songName}: ${chart.mode==='grid'?chart.bpm.toFixed(1)+' BPM':'no steady tempo — using raw kicks'} · ${chart.notes.length} hits (${S.diff})`);
}
async function loadSong(buf,name){
  song=buf;songName=name;setInfo('Analysing kicks…');await new Promise(r=>setTimeout(r,30));
  try{an=await analyse(buf);rebuild();if(!chart.notes.length)setInfo(name+': found no kicks. Try another track.')}catch(e){setInfo('Analysis failed: '+e.message)}
}
function stopAudio(){try{if(src){src.onended=null;src.stop()}}catch(e){}src=null}
function beginCalib(){phase='prep';phT=performance.now();calAcc=null;$('menu').classList.add('hidden');$('mSet').classList.add('hidden')}
function beginPlayFlow(){
  if(!chart||!song){setInfo('Pick a track first.');return}
  $('menu').classList.add('hidden');$('end').classList.add('hidden');
  if(camOn&&landmarker&&!calib){pend=true;beginCalib()}else startPlay();
}
function startPlay(){
  ensureAudio();resetGame();coachBuild(chart.notes,chart.beat||0.375,chart.t0||0);
  src=actx.createBufferSource();src.buffer=song;src.connect(actx.destination);
  startCtx=actx.currentTime+3.2;src.start(startCtx);
  chartEnd=Math.max((chart.notes.length?chart.notes[chart.notes.length-1].t:0)+1.8,(song.duration||0)-0.4); // always play the whole clip
  V.lastSect='';phase='play';$('menu').classList.add('hidden');
  keepAwake();
}
function endGame(){
  stopAudio();phase='end';
  const f=starFrac(),n=Math.max(1,starsOf(f)),tot=chart.notes.length||1,acc=(G.perfect+0.7*G.yeah+0.4*G.good)/tot*100;
  const gr=f>=0.93?'S':f>=0.8?'A':f>=0.62?'B':f>=0.4?'C':'D';
  $('eTitle').textContent=songName||'';
  $('eStars').innerHTML=[0,1,2,3,4].map(i=>`<span class="star ${i<starsOf(f)?'':'off'}" data-i="${i}">★</span>`).join('');
  $('eGrade').textContent=gr;
  const key='kr_best_'+(curSong?curSong.id:'x');const best=+ls(key,0);let note='';
  if(G.score>best){lss(key,G.score);note=best?'NEW BEST!':'First clear!'}else note='Best: '+best.toLocaleString();
  if(G.pwUsed)note+=` · Star power ×${G.pwUsed}`;
  $('eNote').textContent=note+(f>=0.93?' · SUPERSTAR':'');
  $('eGrid').innerHTML=[['Perfect',G.perfect],['Yeah',G.yeah],['Good',G.good],['X',G.miss],['Combo',G.max],['Acc',acc.toFixed(0)+'%'],['Notes',tot],['Stars',starsOf(f)+'/5']].map(x=>`<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join('');
  let k=0;const sc=document.getElementById('eScore'),target=G.score,t0=performance.now();
  const tick=()=>{const p=Math.min(1,(performance.now()-t0)/1200);sc.textContent=Math.round(target*(1-Math.pow(1-p,3))).toLocaleString();if(p<1&&phase==='end')requestAnimationFrame(tick)};tick();
  $('end').classList.remove('hidden');void n;
  document.querySelectorAll('#eStars .star:not(.off)').forEach((el,i)=>setTimeout(()=>el.classList.add('on'),300+i*260));
  FX.flash=0.4;burst(W/2,H*0.3,'#ffd23f',40,420,1.2);void k;
  MENU.notes||menuNotes();coachBuild(MENU.notes,MENU.beat,1);
}
/* keep the screen awake: phones auto-lock after ~30 s without touches, which stops the song (camera play has no touches) */
let wl=null,nsVid=null;
function keepAwake(){
  try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(l=>{wl=l;l.addEventListener('release',()=>{wl=null})}).catch(()=>{})}catch(e){}
  try{if(!nsVid){const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');
    if(c.captureStream){const st=c.captureStream(5);setInterval(()=>{x.fillStyle=Math.random()<.5?'#000':'#020202';x.fillRect(0,0,16,16)},200);
      const v=document.createElement('video');v.setAttribute('playsinline','');v.muted=true;v.loop=true;v.srcObject=st;v.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none';document.body.appendChild(v);nsVid=v}}
    if(nsVid)nsVid.play().catch(()=>{})}catch(e){}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&phase==='play'){keepAwake();if(actx&&actx.state!=='running')actx.resume()}});
let quitArm=0;
/* input */
cv.addEventListener('pointerdown',e=>{
  if(phase==='play'){
    if(e.clientX>W-52&&e.clientY<52){ // quit needs a double tap so a stray tap in the corner can't end the song
      if(performance.now()-quitArm<1800){stopAudio();enterMenu();return}quitArm=performance.now();toast('Tap ✕ again to quit',1600);return}
    if(camOn&&e.clientX>=PV.x&&e.clientX<=PV.x+(S.cpv?PV.w:40)&&e.clientY>=PV.y&&e.clientY<=PV.y+(S.cpv?PV.h:40)){S.cpv=!S.cpv;lss('kr_cpv',S.cpv?'1':'0');$('cCpv').checked=S.cpv;return}
    const z=e.clientX<W/3?0:e.clientX>W*2/3?2:1;
    if(z===1){onStrike(0,true,true);onStrike(1,true,true)}else onStrike(z?1:0,true,true);
  }else if(phase==='prep'||phase==='calib'){pend=false;enterMenu()}
});
$('bStart').onclick=()=>{ensureAudio();keepAwake();enterMenu();if(ls('kr_seen','0')!=='1'){lss('kr_seen','1');openTut()}};
$('bPlay').onclick=beginPlayFlow;
$('bCam').onclick=async()=>{
  ensureAudio();
  if(camOn){camOn=false;if(stream)stream.getTracks().forEach(t=>t.stop());$('bCam').textContent='📷 Camera off';$('bCam').classList.remove('on');toast('Camera off — tap mode');return}
  const ok=await startCam();$('bCam').textContent=ok?'📷 Camera on':'📷 Camera off';$('bCam').classList.toggle('on',ok);if(ok)toast('Camera on — loading pose model…');
};
$('bSet').onclick=()=>$('mSet').classList.remove('hidden');
$('bSetClose').onclick=()=>$('mSet').classList.add('hidden');
/* how-to-play: 4 pages, 3 with an animated demo */
const TUT=[
 {h:'<em>1</em> Setup',setup:true,t:''},
 {h:'<em>2</em> Kick = both arms <em>punch down</em>',demo:'kick',t:'A <b>yellow bar</b> is a steady kick. When it reaches the glowing line, <b>punch BOTH forearms down together</b> from chest height, like hitting two drums. Bring them back up to chest between kicks.'},
 {h:'<em>3</em> Kickroll = <em class="p" style="color:#ff2a8a">L R L R</em>',demo:'roll',t:'<span class="c">Blue</span> and <span class="p">pink</span> gems are a <b>kick roll</b>: fast hand to hand, one small punch per kick. Left, right, left, right. A big <b>KICKROLL!</b> sign warns you two seconds before.'},
 {h:'<em>4</em> Breakdown = rest',demo:'rest',t:'No gems and a <b>hazard banner</b> = breakdown. <b>Nothing to hit.</b> Arms down, headbang, wait for the drop. Hit streaks build a <b>4× multiplier</b> and fill <b>star power</b>; keep the HYPE meter out of the red.'}
];
const tut={open:false,i:0};
function tutPage(i){
  tut.i=Math.max(0,Math.min(TUT.length-1,i));const p=TUT[tut.i];
  $('tutHead').innerHTML=p.h;$('tutTxt').innerHTML=p.t;
  $('tutCan').style.display=p.demo?'block':'none';$('tutSetup').style.display=p.setup?'block':'none';
  $('tutDots').innerHTML=TUT.map((_,k)=>`<i class="${k===tut.i?'on':''}"></i>`).join('');
  $('tutPrev').style.visibility=tut.i?'visible':'hidden';$('tutNext').textContent=tut.i===TUT.length-1?'Got it ✔':'Next ▶';
}
function openTut(){tut.open=true;$('mHelp').classList.remove('hidden');tutPage(0)}
function closeTut(){tut.open=false;$('mHelp').classList.add('hidden')}
$('bHelp').onclick=openTut;
$('tutPrev').onclick=()=>tutPage(tut.i-1);
$('tutNext').onclick=()=>{if(tut.i>=TUT.length-1)closeTut();else tutPage(tut.i+1)};
(function tutLoop(){requestAnimationFrame(tutLoop);if(tut.open){const p=TUT[tut.i];if(p.demo)try{demoDraw(p.demo,$('tutCan'),performance.now())}catch(e){console.error('demo',e.message)}}})();
if(document.fonts&&document.fonts.load)document.fonts.load('40px Anton').catch(()=>{});
$('bCal').onclick=()=>{if(!camOn){toast('Turn the camera on first');return}pend=false;beginCalib()};
$('selCam').onchange=e=>{S.cam=e.target.value;lss('kr_cam',S.cam);calib=null;if(camOn)startCam()};
$('rSens').oninput=e=>{S.sens=+e.target.value;lss('kr_sens',S.sens);$('vSens').textContent=S.sens};
$('rOff').oninput=e=>{S.off=+e.target.value;lss('kr_off',S.off);$('vOff').textContent=S.off+' ms'};
$('cPro').onchange=e=>{S.pro=e.target.checked;lss('kr_pro',S.pro?'1':'0')};
$('cEither').onchange=e=>{S.either=e.target.checked;lss('kr_either',S.either?'1':'0')};
$('cCpv').onchange=e=>{S.cpv=e.target.checked;lss('kr_cpv',S.cpv?'1':'0')};
$('cFx').onchange=e=>{S.fx=e.target.checked?'reduced':'full';lss('kr_fx',S.fx)};
document.querySelectorAll('#diffRow button').forEach(b=>b.onclick=()=>{S.diff=b.dataset.d;lss('kr_diff',S.diff);renderSongs();if(an)rebuild()});
$('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;ensureAudio();setInfo('Decoding '+f.name+'…');
  try{const ab=await f.arrayBuffer();const buf=await new Promise((res,rej)=>actx.decodeAudioData(ab,res,rej));selSong=SONGS[2];curSong=SONGS[2];renderSongs();$('diffRow').classList.remove('hidden');await loadSong(buf,f.name.replace(/\.[^.]+$/,''))}
  catch(err){setInfo('Could not decode that file (try mp3/wav).')}
};
$('bAgain').onclick=()=>{$('end').classList.add('hidden');beginPlayFlow()};
$('bMenu').onclick=enterMenu;
$('rSens').value=S.sens;$('vSens').textContent=S.sens;$('rOff').value=S.off;$('vOff').textContent=S.off+' ms';
$('cEither').checked=S.either;$('cPro').checked=S.pro;$('selCam').value=S.cam;$('cCpv').checked=S.cpv;$('cFx').checked=S.fx==='reduced';
// start fetching the featured mp3 straight away so it's ready when you tap play
fetch('assets/blow.mp3').then(r=>r.ok?r.arrayBuffer():null).then(ab=>{window._blowAB=ab}).catch(()=>{});
menuNotes();coachBuild(MENU.notes,MENU.beat,1);
requestAnimationFrame(frame);
window.KR={get _actx(){return actx},seek:t=>{startCtx=actx.currentTime-t},an:()=>an,_pp:{processPose,finishCalib,beginAcc:()=>{calAcc={n:0,len:0}},setCalib:len=>{calib={len};arm={L:mkArm(),R:mkArm()}},torsoLen,get arm(){return arm},get lm(){return landmarker},vid},analyse,buildChart,makeDemo,onStrike,songTime,S,G,get chart(){return chart},get phase(){return phase},loadSong,startPlay,pickSong,prepareChart,V,HW,MENU,tut,openTut,tutPage,demoDraw,enterMenu,beginPlayFlow,SONGS,FX,Coach,get camOn(){return camOn},get landmarker(){return !!landmarker}};
