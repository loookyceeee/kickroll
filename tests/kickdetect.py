# Kick detector shared by rechart.py (curated chart) and mirrored 1:1 in js/analysis.js (auto-charter).
# 40-120 Hz zero-phase band-pass -> |x| -> 8 ms mean -> 1 kHz envelope; kick = envelope hump. Onset = 30 % leading-edge crossing of the hump (linear interpolation, sub-millisecond).
import numpy as np,scipy.signal as ss,librosa
SR=24000
LEAD=0.035   # the 40-120 Hz hump only starts ~35 ms after the audible kick attack (the pitch sweep enters the band late: head 150-400 Hz leads it by a median 35 ms) -> report the attack time
def load(mp3):
    y,_=librosa.load(mp3,sr=SR,mono=True);return y
def envelope(y):
    x=ss.sosfiltfilt(ss.butter(2,40,'high',fs=SR,output='sos'),y);x=ss.sosfiltfilt(ss.butter(2,120,'low',fs=SR,output='sos'),x)
    a=np.abs(x);ms=SR//1000;n=len(a)//ms;blk=a[:n*ms].reshape(n,ms).mean(1)          # 1 ms blocks
    e=np.convolve(blk,np.ones(8)/8,'same');return e                                       # 8 ms mean, 1 kHz
def humps(e,dist=55,wlen=400,minprom=0.12):
    G=np.percentile(e,99);n=len(e)
    loc=[i for i in range(1,n-1) if e[i]>e[i-1] and e[i]>=e[i+1]]
    loc.sort(key=lambda i:-e[i]);acc=[];taken=np.zeros(n,bool)
    for i in loc:
        if taken[max(0,i-dist+1):i+dist].any():continue
        acc.append(i);taken[i]=True
    acc.sort();out=[]
    for i in acc:
        l=i;lm=e[i]
        while l>0 and i-l<wlen and e[l-1]<e[i]:l-=1;lm=min(lm,e[l])
        r=i;rm=e[i]
        while r<n-1 and r-i<wlen and e[r+1]<e[i]:r+=1;rm=min(rm,e[r])
        prom=(e[i]-max(lm,rm))/G
        if prom<minprom:continue
        # leading edge: walk back down the rising flank to the trough, cross 30 % of the rise
        lo=i
        while lo>0 and e[lo-1]<e[lo] and i-lo<80:lo-=1
        thr=e[lo]+0.3*(e[i]-e[lo]);j=lo
        while j<i and e[j]<thr:j+=1
        t=(j-1+(thr-e[j-1])/max(1e-12,e[j]-e[j-1])) if j>lo else float(lo)
        out.append((t/1000.0-LEAD,prom,e[i]/G))
    return out
def auto_rests(strong_t,dur,gap=1.5,need=5):
    """a kick is 'live' when >= `need` strong kicks fall in a 1.5 s window around it (a groove, not a stray tick / bass note);
    kick-free stretches >= `gap` (1 bar) between live kicks are rests"""
    t=np.array(strong_t);live=[]
    for x in t:
        c=[((t>=x-1.5)&(t<=x+0.001)).sum(),((t>=x-0.75)&(t<=x+0.75)).sum(),((t>=x-0.001)&(t<=x+1.5)).sum()]
        if max(c)>=need:live.append(x)
    rests=[];prev=0.0;first=True
    for x in live:
        if x-prev>=gap:rests.append([prev if first else prev+0.3,x-0.4])
        prev=x;first=False
    if not live:return [[0.0,dur]],live
    if dur-prev>=gap:rests.append([prev+0.3,dur])
    return rests,live
