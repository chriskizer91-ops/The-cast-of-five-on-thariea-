import os; HERE=os.path.dirname(os.path.abspath(__file__)); ART=os.path.join(HERE,'../../../../assets/2d/'); os.chdir(HERE); os.makedirs('out',exist_ok=True)
import numpy as np, cv2, sys
im=cv2.imread(ART+'turnarounds/Kore-Turnaround.png'); mask=cv2.imread('out/mask.png',0)>0
def art(view,x0,x1,y0,y1,k=2):
    cx={'front':363,'side':860,'back':1391.5}[view]
    c0,c1=cx+x0,cx+x1   # every view: column = centre column + camera x
    r0,r1=856-y1,856-y0
    c0=int(round(c0)); c1=int(round(c1))
    a=im[r0:r1,c0:c1]; m=mask[r0:r1,c0:c1]
    return cv2.resize(a,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC), m
def pair(name,view,x0,x1,y0,y1,rows=None):
    a,m=art(view,x0,x1,y0,y1); r=cv2.imread(f'out/{name}.png'); r=cv2.resize(r,(a.shape[1],a.shape[0]))
    mm=cv2.imread(f'out/{name}_m.png',0)
    iou=None
    if mm is not None:
        mm=cv2.resize(mm,(m.shape[1],m.shape[0]))>127
        if rows: 
            sel=np.zeros_like(m); sel[rows[0]:rows[1]]=True
        else: sel=np.ones_like(m)
        iou=(mm&m&sel).sum()/max(1,((mm|m)&sel).sum())
        ov=np.zeros((*m.shape,3),np.uint8)+214; ov[m&~mm]=(60,60,230); ov[mm&~m]=(230,140,40); ov[m&mm]=(110,110,110)
        ov[~sel]=ov[~sel]//2+100
        ov=cv2.resize(ov,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_NEAREST)
        out=np.hstack([r,a,ov])
    else: out=np.hstack([r,a])
    cv2.imwrite(f'out/cmp_{name}.png',out); print(name,'IoU',iou)
pair('front_hood','front',-213,237,526,856,rows=(0,215))
pair('side_hood','side',-160,190,526,856,rows=(0,215))
pair('back_all','back',-211.5,218.5,96,856,rows=(0,330-96+0))
