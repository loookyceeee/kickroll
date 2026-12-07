# v7: re-run the blow.mp3 chart from scratch (kicks + kickrolls only; breakdowns empty).
# usage: python3 rechart.py [mp3]    writes data/blow.json, ../charts/blow.js, data/kicks_ref.json (all detected kick onsets, used by test_chart.py)
import json,sys,numpy as np,collections
import kickdetect as kd
mp3=sys.argv[1] if len(sys.argv)>1 else '/workspace/kickroll-ref/tracks/sample1.mp3'
y=kd.load(mp3);dur=len(y)/kd.SR
e=kd.envelope(y);H=kd.humps(e)
json.dump([[round(t,4),round(p,3)] for t,p,s in H],open('data/kicks_ref.json','w'))
STRONG=0.40                      # prominence (fraction of the 99th-percentile low-band level) for a real kick hump
strong=[(t,p) for t,p,s in H if p>=STRONG]
auto,live=kd.auto_rests([t for t,p in strong],dur)
# MANUAL REVIEW (spectrogram zooms + hump map, kickroll-ref/v7): kick-free sections. These WIDEN the automatic windows:
#   11.5-19.55  melodic build, no kick body (auto found it)      30.4-37.3  swirl riser + weak ticks (auto kept it: stray humps)
#   50.2-83.3   melodic breakdown + snare-roll build up to the gap before the drop     92.3-94.95 / 105.8-end  kick-free
MANUAL=[[0.0,1.5],[11.5,19.55],[30.4,37.3],[50.2,83.3],[92.3,94.95],[105.8,dur]]
def merge(R):
    R=sorted(R);o=[list(R[0])]
    for a,b in R[1:]:
        if a<=o[-1][1]:o[-1][1]=max(o[-1][1],b)
        else:o.append([a,b])
    return o
RESTS=merge(auto+MANUAL)
in_rest=lambda t:any(a<=t<b for a,b in RESTS)
# --- kick selection: strong humps outside rests, greedy by strength, min gap 90 ms (roll speed limit)
GAP=0.09
cand=sorted([(t,p) for t,p in strong if not in_rest(t) and t>0.5],key=lambda x:-x[1]);kept=[]
for t,p in cand:
    if all(abs(t-k[0])>=GAP for k in kept):kept.append((t,p))
kept.sort()
# --- beat grid from the isolated steady kicks, snap only when within SNAP of a beat slot (real offsets are kept otherwise)
beat0=60/159.85
iso=[t for i,(t,p) in enumerate(kept) if p>=0.8 and (i==0 or t-kept[i-1][0]>0.28) and (i+1==len(kept) or kept[i+1][0]-t>0.28)]
SNAP=0.012
def fitgrid(ts,beat,t0):
    ts=np.array(ts)
    for it in range(8):
        k=np.round((ts-t0)/beat);r=ts-(t0+k*beat);m=np.abs(r)<0.05
        (beat,t0),*_=np.linalg.lstsq(np.vstack([k[m],np.ones(m.sum())]).T,ts[m],rcond=None)
    return beat,t0,float(np.abs(ts-(t0+np.round((ts-t0)/beat)*beat))[np.abs(ts-(t0+np.round((ts-t0)/beat)*beat))<0.05].std())
beat,t0,gstd=fitgrid([t for t,p in kept if p>=0.8],beat0,0.15)
print('grid beat %.5f (%.2f BPM) t0 %.4f resid std %.1f ms'%(beat,60/beat,t0,gstd*1000))
snapped=0;kt=[]
for t,p in kept:
    for sub in (1,2):                       # beat and 8th slots
        q=beat/sub;s=t0+round((t-t0)/q)*q
        if abs(t-s)<=SNAP:kt.append((s,p));snapped+=1;break
    else:kt.append((t,p))
kt.sort()
# --- steady kick vs roll.
#  roll run = >=4 consecutive kicks, each interval <= 0.21 s and neighbouring intervals within x0.7..x1.43 (an even rolling pattern)
#  steady kick = strong hump that is the local maximum within +-0.17 s (the on-beat kick; bass pick-ups / ghost humps next to it are not charted)
RUNMAX=0.21
def find_runs(ts):
    runs=[];i=0
    while i<len(ts)-1:
        j=i
        while j+1<len(ts) and ts[j+1]-ts[j]<=RUNMAX and (j==i or 0.7<=(ts[j+1]-ts[j])/(ts[j]-ts[j-1])<=1.43):j+=1
        if j-i+1>=4:runs.append((i,j));i=j+1
        else:i+=1
    return runs
kt=[(t,p) for t,p in kt]
ts=[t for t,p in kt];runs=find_runs(ts);inrun=np.zeros(len(kt),bool)
for i,j in runs:inrun[i:j+1]=True
final=[]
for idx,(t,p) in enumerate(kt):
    if inrun[idx]:final.append((t,p,'roll'));continue
    nb=[q for u,q in kt if u!=t and abs(u-t)<=0.17]
    if p>=0.45 and all(p>q for q in nb):final.append((t,p,'both'))
# two steady 'both' kicks closer than 0.3 s can't both be played with both arms: keep the stronger
i=0
while i<len(final)-1:
    a,b=final[i],final[i+1]
    if a[2]=='both' and b[2]=='both' and b[0]-a[0]<0.3:
        final.pop(i if a[1]<b[1] else i+1)
    else:i+=1
notes=[];arm=0;prev=-9;prevRoll=False
for t,p,k in final:
    if k=='roll':
        if not(prevRoll and t-prev<=RUNMAX*1.2):arm=0
        notes.append({'t':round(t,3),'lane':2 if arm else 0,'kind':'roll','dir':'down','gold':False});arm^=1;prevRoll=True
    else:prevRoll=False;notes.append({'t':round(t,3),'lane':1,'kind':'both','dir':'down','gold':False})
    prev=t
print('roll runs',[(round(ts[i],1),round(ts[j],1),j-i+1) for i,j in runs])
print('notes',len(notes),dict(collections.Counter(n['kind'] for n in notes)),'snapped to grid',snapped)
print('auto rests  ',[[round(a,1),round(b,1)] for a,b in auto])
print('final rests ',[[round(a,2),round(b,2)] for a,b in RESTS])
for a,b in RESTS:print('  rest %6.2f-%6.2f notes inside: %d'%(a,b,sum(a<=n['t']<b for n in notes)))
# sections for the visuals
secs=[];prev=0.0
for a,b in RESTS:
    if a>prev:secs.append([round(prev,2),round(a,2),'drop' if (a-prev)>0 else 'mid'])
    secs.append([round(a,2),round(b,2),'break']);prev=b
if prev<dur:secs.append([round(prev,2),round(dur,2),'mid'])
def dens(a,b):return sum(a<=n['t']<b for n in notes)/max(0.1,b-a)
secs=[[a,b,(('intro' if a<2 else 'drop' if dens(a,b)>=2.2 else 'mid') if ty!='break' else 'break')] for a,b,ty in secs]
kicks=[[round(t,3),round(min(1,p),2)] for t,p,s in H if p>=0.25 and not in_rest(t)]
out={'id':'blow','bpm':round(60/beat,2),'dur':round(dur,2),'t0':round(t0%beat,3),'beat':round(beat,4),'sections':secs,'notes':notes,'kicks':kicks,'rests':[[round(a,2),round(b,2)] for a,b in RESTS]}
json.dump(out,open('data/blow.json','w'),separators=(',',':'));open('../charts/blow.js','w').write('window.CHARTS=window.CHARTS||{};CHARTS.blow='+json.dumps(out,separators=(',',':'))+';')
