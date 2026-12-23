"""Rhythm and melody of speech clips: pauses, speed, pitch movement, how the endings fall."""
import sys, json, os, re
import librosa, numpy as np, parselmouth
def measure(path, text=None):
    y,sr=librosa.load(path,sr=16000,mono=True)
    f=librosa.feature.rms(y=y,frame_length=640,hop_length=160)[0]; db=20*np.log10(f+1e-7); ref=np.percentile(db,95)
    loud=db>ref-27   # speech frames, 10 ms each
    # close gaps < 90 ms (stop consonants)
    runs=[];s=0
    for i in range(1,len(loud)+1):
        if i==len(loud) or loud[i]!=loud[s]: runs.append([loud[s],s,i]); s=i
    sp=[r for r in runs if r[0] and r[2]-r[1]>=4]
    ph=[]
    for _,a,b in sp:
        if ph and a-ph[-1][1]<15: ph[-1][1]=b
        else: ph.append([a,b])
    snd=parselmouth.Sound(y,sr); p=snd.to_pitch_ac(0.01,60,very_accurate=False,pitch_ceiling=450); q=p.selected_array['frequency']; q=q[q>0]
    if len(q)>20: p=snd.to_pitch_ac(0.01,max(55,.7*np.percentile(q,25)),very_accurate=True,pitch_ceiling=2*np.percentile(q,75)) # a second look inside this voice's own range, so a pitch heard an octave off does not count as melody
    hz=p.selected_array['frequency']; t=p.xs()
    v=hz>0; med=np.median(hz[v]); st=np.where(v,12*np.log2(np.maximum(hz,1)/med),np.nan)
    out=[]
    for a,b in ph:
        m=(t>=a*.01)&(t<=b*.01); s=st[m]; tt=t[m]; g=~np.isnan(s)
        if g.sum()<8: continue
        s=s[g]; tt=tt[g]; last=tt>tt[-1]-.25
        out.append(dict(at=round(a*.01,2),len=round((b-a)*.01,2),mid=round(float(np.median(s)),1),range=round(float(np.percentile(s,95)-np.percentile(s,5)),1),end=round(float(np.median(s[last][-8:])-np.median(s)),1)))
    pauses=[round((ph[i+1][0]-ph[i][1])*.01,2) for i in range(len(ph)-1)]
    allst=st[~np.isnan(st)]; talk=sum(b-a for a,b in ph)*.01
    r=dict(file=os.path.basename(path),secs=round(len(y)/sr,1),talk=round(talk,1),hz=round(float(med)),pitch_sd=round(float(np.std(np.clip(allst,-12,12))),2),phrases=len(ph),pauses=pauses,pause_mean=round(float(np.mean(pauses)),2) if pauses else 0,pause_cv=round(float(np.std(pauses)/np.mean(pauses)),2) if pauses else 0,
      phrase_mid_sd=round(float(np.std([o['mid'] for o in out])),2),ends=[o['end'] for o in out],loud_sd=round(float(np.std(db[loud])),1))
    if text: r['syl_s']=round(syl(text)/talk,2)
    return r,out
# What people do when they read to children (LibriVox, middle and usual spread on each side); a take is judged by how far outside it falls
PEOPLE={'pitch_sd':(4.0,1.3),'phrase_mid_sd':(2.0,1.2),'pause_mean':(.48,.14),'pause_cv':(.42,.2)}
def unlike(r):
    """0 when a clip moves like a person reading to a child, more the further it is from that."""
    return round(sum(max(0,abs(r[k]-m)/w-1) for k,(m,w) in PEOPLE.items())+(1 if r['ends'] and max(r['ends'])<-1 else 0),2)
def syl(t):
    return sum(max(1,len(re.findall(r'[aeiouy]+',re.sub(r'e$','',w)))) for w in re.findall(r"[a-z']+",t.lower()))
if __name__=='__main__':
    for p in sys.argv[1:]:
        tx=os.path.splitext(p)[0]+'.txt'; r,o=measure(p,open(tx).read() if os.path.exists(tx) else None); print(json.dumps(r)); [print('   ',x) for x in o]
