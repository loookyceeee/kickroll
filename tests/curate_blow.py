import json,numpy as np
d=json.load(open('data/js_onsets.json'));on=[tuple(x) for x in d['onsets']];dur=d['dur']
g=json.load(open('data/grid.json'));t0=g['t0'];P8=g['P8'];bar=8*P8
def bt(k):return t0+k*bar
SECT=[('intro',0,bt(8)),('build',bt(10),bt(12)),('rest',bt(12),bt(13)-0.01),('drop',bt(13)-0.01,bt(20)),
 ('break',bt(20),bt(21)),('build',bt(21),bt(24)),('drop',bt(24)-0.2,bt(32)),('mid',bt(32),bt(48)),
 ('build',bt(49),bt(52)),('break',bt(52),bt(55)),('drop',bt(55)-0.01,bt(61)),('break',bt(61),bt(63)-0.01),('drop',bt(63)-0.01,bt(70)),('outro',bt(70),dur)]
# sections for visuals: type list
def sect_of(t):
    for ty,a,b in SECT:
        if a<=t<b:return ty
    if t<bt(10):return 'intro' if t<bt(8) else 'build'
    return 'break' if t<bt(49) else 'break'
THR={'intro':0.35,'build':0.08,'rest':9,'drop':0.3,'break':0.5,'mid':0.4,'outro':0.4}
cand=[]
for t,s in on:
    ty=sect_of(t)
    if s>=THR[ty]:cand.append((t,s,ty))
# min gap
kept=[]
for c in sorted(cand,key=lambda c:-c[1]):
    gap=0.13 if c[2]!='drop' else 0.11
    if all(abs(k[0]-c[0])>=gap for k in kept):kept.append(c)
kept.sort()
beat=2*P8;RUNGAP=0.75*beat
for i,c in enumerate(kept):
    pv=kept[i-1][0] if i>0 else -9;nx=kept[i+1][0] if i+1<len(kept) else 99
    roll=(c[0]-pv<RUNGAP) or (nx-c[0]<RUNGAP)
    kept[i]=(c[0],c[1],c[2],roll)
notes=[];arm=0;prev=-9;prevRoll=False;flip=0;sinceOver=0;dropFirst=set()
for ty,a_,b_ in SECT:
    if ty=='drop':
        f=[c for c in kept if a_<=c[0]<b_]
        if f:dropFirst.add(f[0][0])
import collections
for c in kept:
    t,s_,ty,roll=c;after=t-prev>1.5
    if roll:
        if not(prevRoll and t-prev<RUNGAP):arm=0
        notes.append([round(t,3),2 if arm else 0,'roll','down',False]);arm^=1;prevRoll=True
    else:
        prevRoll=False
        if after or t in dropFirst or sinceOver>=16:
            notes.append([round(t,3),1,'over','down',True]);sinceOver=0;flip=1
        else:
            notes.append([round(t,3),1,'both','up' if flip else 'down',False]);flip^=1;sinceOver+=1
    prev=t
# a drop's first note is an overhead even if it was part of a roll run start
for ty,a_,b_ in SECT:
    if ty=='drop':
        f=[n for n in notes if a_<=n[0]<b_]
        if f and f[0][2]!='over':f[0][1]=1;f[0][2]='over';f[0][3]=True
# roll finishers (run>=6) gold; bar-start steady 'both' in drops on odd bars gold
i=0
while i<len(notes):
    if notes[i][2]!='roll':i+=1;continue
    j=i
    while j+1<len(notes) and notes[j+1][2]=='roll' and notes[j+1][0]-notes[j][0]<RUNGAP:j+=1
    if j-i+1>=6:notes[j][4]=True
    i=j+1
for n in notes:
    k=(n[0]-t0)/bar
    if n[2]=='both' and sect_of(n[0])=='drop' and abs(k-round(k))*bar<0.08 and round(k)%2==1:n[4]=True
for k in range(0,80):
    if k%4==1:
        a_=bt(k);fn=[n for n in notes if a_<=n[0]<a_+0.45]
        if fn and sect_of(fn[0][0])=='drop' and fn[0][2]=='roll':fn[0][4]=True
print(len(notes),collections.Counter(n[2] for n in notes),'gold',sum(n[4] for n in notes))
for ty,a,b in SECT:
    nn=[n for n in notes if a<=n[0]<b];print(f"{ty:6s} {a:6.1f}-{b:6.1f} notes={len(nn):3d}",collections.Counter(n[2] for n in nn))
notes=[{'t':n[0],'lane':n[1],'kind':n[2],'dir':n[3],'gold':n[4]} for n in notes]
secs=[];cur=0
for ty,a,b in sorted(SECT,key=lambda x:x[1]):
    if a>cur+0.05:secs.append([round(cur,2),round(a,2),'build'])
    secs.append([round(a,2),round(b,2),ty]);cur=b
if cur<dur:secs.append([round(cur,2),round(dur,2),'outro'])
kicks=[[round(t,3),round(s,2)] for t,s in on if s>=0.25]
out={'id':'blow','bpm':round(60/(2*P8),2),'dur':round(dur,2),'t0':round(t0,3),'beat':round(2*P8,4),'sections':secs,'notes':notes,'kicks':kicks}
json.dump(out,open('data/blow.json','w'),separators=(',',':'));open('../charts/blow.js','w').write('window.CHARTS=window.CHARTS||{};CHARTS.blow='+json.dumps(out,separators=(',',':'))+';')
print(len(json.dumps(out,separators=(',',':'))),'bytes')
