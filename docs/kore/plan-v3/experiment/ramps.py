import os; HERE=os.path.dirname(os.path.abspath(__file__)); ART=os.path.join(HERE,'../../../../assets/2d/'); os.chdir(HERE); os.makedirs('out',exist_ok=True)
# Ramps read from the art: for each material, its own pixels sorted dark to light. Stop k is the colour at that rank.
# In each rank band we keep the more saturated half, so averaging never greys the paint.
import numpy as np, cv2, json
im=cv2.imread(ART+'turnarounds/Kore-Turnaround.png'); m=cv2.imread('out/mask.png',0)>0
rgb=im[...,::-1].astype(float); hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV).astype(int)
H,S,V=hsv[...,0],hsv[...,1],hsv[...,2]
L=0.299*rgb[...,0]+0.587*rgb[...,1]+0.114*rgb[...,2]
def box(x0,y0,x1,y1):
    r=np.zeros_like(m); r[y0:y1,x0:x1]=True; return r&m
def ramp(sel,n=17,name=''):
    c=rgb[sel]; l=L[sel]; s=S[sel]; o=np.argsort(l); N=len(o); out=[]
    for p in np.linspace(1,99,n):
        a=int(max(0,(p-3)/100*N)); b=int(min(N,(p+3)/100*N)); idx=o[a:b]; ss=s[idx]; keep=idx[ss>=np.median(ss)]; out.append(c[keep].mean(0))
    out=np.array(out); print(name,N,' '.join('#%02x%02x%02x'%tuple(x.astype(int)) for x in out[::2])); return out.round().astype(int).tolist()
skin=(H>=5)&(H<=20)&(V>170)&(S<140)&(S>40)
cloth=box(1180,95,1610,720)|box(160,95,570,700)|box(735,95,1000,720)
cloth&=~(box(196,140,252,200)|box(480,140,540,200)|box(935,140,1000,200)|box(1210,140,1270,200)|box(1520,140,1580,200))   # bells
horn=box(198,18,330,150)|box(395,18,527,150)|box(1224,18,1350,150)|box(1430,18,1560,150)|box(850,16,1000,140)
horn&=~(box(196,140,252,200)|box(480,140,540,200)|box(935,135,1000,200)|box(1210,140,1270,200)|box(1520,140,1580,200))
cloth&=~horn&~skin&~box(292,235,436,720)&~box(735,235,800,720)   # not the tunic and skirt down the open front: they get their own ramp
gold=(H>=11)&(H<=28)&(V>185)&(S>90)
R={}
R['clothCool']=ramp(cloth&~gold&(H>=140),17,'cool'); R['clothWarm']=ramp(cloth&~gold&(H<11),17,'warm')
R['goldTrim']=ramp(cloth&gold,9,'gold')
R['horn']=ramp(horn&((H>=140)|(H<12)),17,'horn')
bell=box(196,146,250,196)|box(483,146,537,196)|box(1215,146,1265,196)|box(1525,146,1575,196)
R['bell']=ramp(bell,13,'bell')
R['skin']=ramp((box(160,455,215,520)|box(515,455,570,520)|box(330,185,400,230))&(V>120)&(H>3)&(H<22),9,'skin')
R['band']=ramp(box(1310,118,1475,160)&(S<170)&(V<160),9,'band')
R['boot']=ramp(box(250,740,480,856),13,'boot')
c=cloth&~gold; R['_warmShare']=float((c&(H<11)).sum()/c.sum()); R['_goldShare']=float((cloth&gold).sum()/cloth.sum()); print(R['_warmShare'],R['_goldShare'])
# luma percentiles of the art per region: the target for the tone check
def pct(sel): return np.percentile(L[sel],[5,25,50,75,95]).round(1).tolist()
R['_pct']={'cloth':pct(cloth),'horn':pct(horn)}; print(R['_pct'])
json.dump(R,open('ramps.json','w'))
keys=[k for k in R if not k.startswith('_')]; sw=40; img=np.zeros((len(keys)*sw,17*sw,3),np.uint8)+40
for i,k in enumerate(keys):
    v=R[k]
    for j,cc in enumerate(v): img[i*sw:(i+1)*sw-3,j*sw:(j+1)*sw]=cc[::-1]
    cv2.putText(img,k,(4,i*sw+12),cv2.FONT_HERSHEY_SIMPLEX,0.4,(255,255,255),1)
cv2.imwrite('out/ramps.png',img)
