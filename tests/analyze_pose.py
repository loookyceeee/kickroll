import json,sys,numpy as np
d=json.load(open(sys.argv[1]));F=d['frames'];on=json.load(open('/workspace/kickroll-ref/scan/ref_onsets.json'))
ons=np.array([o[0] if isinstance(o,list) else o['t'] for o in (on['onsets'] if isinstance(on,dict) else on)])
fps=15.;n=len(F)
def col(i):return np.array([f[i] if len(f)>1 else np.nan for f in F])
sy=(col(2)+col(6))/2  # shoulder y mean? idx: t, then per landmark 4 values: 11:[1..4] 12:[5..8] 13:[9..12] 14:[13..16] 15:[17..20] 16:[21..24]
ls_y=col(2);rs_y=col(6);lw_y=col(18);rw_y=col(22);lw_v=col(20);rw_v=col(24)
sh=(np.abs(col(1)-col(5)))  # shoulder width
sh=np.where(sh>0.02,sh,np.nan)
lw=(lw_y-ls_y)/sh;rw=(rw_y-rs_y)/sh
W=int(1.6*fps)
rows=[]
for s in range(0,n-W,W//2):
    a=lw[s:s+W];b=rw[s:s+W]
    ok=~np.isnan(a)&~np.isnan(b)&(col(20)[s:s+W]>0.4)&(col(24)[s:s+W]>0.4)
    if ok.sum()<W*0.7:continue
    va=np.diff(a[ok]);vb=np.diff(b[ok])
    if va.std()<0.05 or vb.std()<0.05:continue
    c=np.corrcoef(va,vb)[0,1]
    t0=s/fps;t1=(s+W)/fps
    k=ons[(ons>=t0)&(ons<t1)]
    gap=np.median(np.diff(k)) if len(k)>2 else np.nan
    # dominant wrist motion frequency (Hz)
    def freq(x):
        x=x-np.mean(x);f=np.abs(np.fft.rfft(x*np.hanning(len(x))));fr=np.fft.rfftfreq(len(x),1/fps);return fr[1:][np.argmax(f[1:])]
    rows.append((t0,c,len(k)/(t1-t0),gap,freq(a[ok]),freq(b[ok]),np.ptp(a[ok]),np.ptp(b[ok])))
print('t0  corr(L,R vel)  kicks/s  medgap  fL  fR  rangeL rangeR')
for r in rows:print('%5.1f %+.2f  %4.1f  %.3f  %.1f %.1f  %.2f %.2f'%r)
c=np.array([r[1] for r in rows]);print('windows',len(rows),'together(c>0.3)',(c>0.3).sum(),'alternating(c<-0.3)',(c<-0.3).sum())
