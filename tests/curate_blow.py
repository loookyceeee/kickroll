# Regenerates charts/blow.js: ONLY kicks and kickrolls, breakdowns get no notes.
# usage: python3 curate_blow.py /path/to/sample1.mp3   (needs librosa+scipy; onsets come from data/js_onsets.json = the game's own kick detector)
import json,sys,numpy as np,collections,librosa,scipy.signal as ss
mp3=sys.argv[1] if len(sys.argv)>1 else '/workspace/kickroll-ref/tracks/sample1.mp3'
d=json.load(open('data/js_onsets.json'));on=[tuple(x) for x in d['onsets']];dur=d['dur']
g=json.load(open('data/grid.json'));t0=g['t0'];P8=g['P8'];bar=8*P8;beat=2*P8
bt=lambda k:t0+k*bar
# kick-band (40-160 Hz) onset energy: a real kick punches this band; sub-bass notes / risers / snare rolls do not
y,sr=librosa.load(mp3,sr=22050,mono=True)
b,a=ss.butter(4,[40/(sr/2),160/(sr/2)],'band');yl=ss.filtfilt(b,a,y);hop=128
env=librosa.feature.rms(y=yl,frame_length=512,hop_length=hop)[0];fl=np.maximum(0,np.diff(env,prepend=env[0]));G=np.percentile(fl,99)
ratio=lambda t:fl[max(0,int((t-0.05)*sr/hop)):int((t+0.03)*sr/hop)].max()/G
# structure (read off the spectrogram: kick striations vs sub drone / risers): sections for visuals, RESTS = breakdowns with no kick drum
SECT=[('intro',0,12.2),('rest',12.2,13.6),('build',13.6,18.1),('rest',18.1,19.6),('drop',19.6,30.1),('rest',30.1,31.6),('build',31.6,36.0),('drop',36.0,48.1),('mid',48.1,72.5),
 ('rest',72.5,82.0),('build',82.0,82.7),('drop',82.7,91.8),('rest',91.8,93.9),('build',93.9,94.6),('drop',94.6,105.3),('rest',105.3,dur)]
def sect(t):
    for ty,a_,b_ in SECT:
        if a_<=t<b_:return ty
    return 'rest'
THS={'intro':0.30,'build':0.30,'drop':0.3,'mid':0.4}   # onset strength thresholds per section
THK={'intro':0.2,'build':0.2,'drop':0.12,'mid':0.25}   # kick-band punch thresholds
cand=[(t,s,sect(t)) for t,s in on if sect(t)!='rest' and s>=THS[sect(t)] and ratio(t)>=THK[sect(t)]]
kept=[]
for c in sorted(cand,key=lambda c:-c[1]):
    gap=0.11 if c[2]=='drop' else 0.13
    if all(abs(k[0]-c[0])>=gap for k in kept):kept.append(c)
kept.sort()
# stray single hits with no neighbour within 1 s (and not very punchy) are not kicks of a pattern
kept=[c for i,c in enumerate(kept) if ratio(c[0])>=0.5 or (i>0 and c[0]-kept[i-1][0]<1.0) or (i+1<len(kept) and kept[i+1][0]-c[0]<1.0)]
RUN=0.75*beat;notes=[];arm=0;prev=-9;prevRoll=False
for i,c in enumerate(kept):
    pv=kept[i-1][0] if i else -9;nx=kept[i+1][0] if i+1<len(kept) else 99
    roll=(c[0]-pv<RUN) or (nx-c[0]<RUN)
    if roll:
        if not(prevRoll and c[0]-prev<RUN):arm=0
        notes.append({'t':round(c[0],3),'lane':2 if arm else 0,'kind':'roll','dir':'down','gold':False});arm^=1;prevRoll=True
    else:
        prevRoll=False;notes.append({'t':round(c[0],3),'lane':1,'kind':'both','dir':'down','gold':False})
    prev=c[0]
print(len(notes),collections.Counter(n['kind'] for n in notes))
for ty,a_,b_ in SECT:
    nn=[n for n in notes if a_<=n['t']<b_];print(f"{ty:6s} {a_:6.1f}-{b_:6.1f} notes={len(nn):3d}",dict(collections.Counter(n['kind'] for n in nn)))
secs=[[round(a_,2),round(b_,2),'break' if ty=='rest' else ty] for ty,a_,b_ in SECT]
kicks=[[round(t,3),round(s,2)] for t,s in on if s>=0.25 and sect(t)!='rest']
out={'id':'blow','bpm':round(60/beat,2),'dur':round(dur,2),'t0':round(t0,3),'beat':round(beat,4),'sections':secs,'notes':notes,'kicks':kicks}
json.dump(out,open('data/blow.json','w'),separators=(',',':'));open('../charts/blow.js','w').write('window.CHARTS=window.CHARTS||{};CHARTS.blow='+json.dumps(out,separators=(',',':'))+';')
