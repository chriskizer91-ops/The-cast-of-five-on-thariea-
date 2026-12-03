import os; HERE=os.path.dirname(os.path.abspath(__file__)); ART=os.path.join(HERE,'../../../../assets/2d/'); os.chdir(HERE); os.makedirs('out',exist_ok=True)
# Beyond the outline: do the model and the art have the same share of dark, middle and hot colour? (back view, hood and cape)
import numpy as np, cv2, json
art=cv2.imread(ART+'turnarounds/Kore-Turnaround.png'); am=cv2.imread('out/mask.png',0)>0
x0,x1,y0,y1=1180,1610,0,760; A=art[y0:y1,x0:x1]; AM=am[y0:y1,x0:x1].copy()
def load(n):
    r=cv2.imread(f'out/{n}.png'); r=cv2.resize(r,(A.shape[1],A.shape[0]),interpolation=cv2.INTER_AREA); return r
mm=cv2.resize(cv2.imread('out/back_cape_m.png',0),(A.shape[1],A.shape[0]))>127
both=AM&mm; both[720:]=False   # only where both have cloth; the stand-in body below the cape is left out
both[:, :40]=False; both[:, -40:]=False
def stats(img,name):
    p=img[both].astype(float); L=0.299*p[:,2]+0.587*p[:,1]+0.114*p[:,0]
    hsv=cv2.cvtColor(img,cv2.COLOR_BGR2HSV)[both].astype(float)
    hot=((hsv[:,0]>=4)&(hsv[:,0]<=28)&(hsv[:,2]>170)).mean()
    dark=(L<45).mean()
    q=np.percentile(L,[5,25,50,75,95]).round(0)
    print(f'{name:10s} luma 5/25/50/75/95% = {q}  dark share {dark*100:.0f}%  hot (orange-gold) share {hot*100:.0f}%  mean saturation {hsv[:,1].mean()/255*100:.0f}%')
    return dict(q=q.tolist(),dark=float(dark),hot=float(hot),sat=float(hsv[:,1].mean()/255))
R={'art':stats(A,'art'),'graded':stats(load('back_all'),'graded'),'flat':stats(load('back_flat'),'ungraded')}
# squint test: shrink both to 48 px wide and compare colour in Lab
def small(img): return cv2.cvtColor(cv2.resize(img,(48,int(48*img.shape[0]/img.shape[1])),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2LAB).astype(float)
sm=cv2.resize(both.astype(np.uint8),(48,small(A).shape[0]),interpolation=cv2.INTER_AREA)>0
for n in ['back_all','back_flat']:
    d=np.linalg.norm((small(A)-small(load(n)))*[100/255,1,1],axis=2)[sm].mean(); print('squint colour distance',n,round(d,1)); R['squint_'+n]=float(d)
json.dump(R,open('out/tonecheck.json','w'))
