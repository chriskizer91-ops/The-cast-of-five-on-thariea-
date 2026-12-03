import os; HERE=os.path.dirname(os.path.abspath(__file__)); ART=os.path.join(HERE,'../../../../assets/2d/'); os.chdir(HERE); os.makedirs('out',exist_ok=True)
import numpy as np, cv2
# A clean vine-and-star stamp, lifted from the portrait (the sharpest place the motif is painted) and laid flat.
im=cv2.imread(ART+'portraits/Kore-Portrait.png')
lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32); b=lab[...,2]-128; a=lab[...,1]-128; L=lab[...,0]
score=np.clip((b-20)/12,0,1)*np.clip((L-125)/30,0,1)*np.clip((b-a*0.6)/8,0,1)
cx,cy,ang,w,h=452,1058,-14.5,410,120      # the strip: centre, slope and size, found by eye
M=cv2.getRotationMatrix2D((cx,cy),ang,1.0); M[0,2]+=w/2-cx; M[1,2]+=h/2-cy
st=cv2.warpAffine(score,M,(w,h),flags=cv2.INTER_CUBIC); col=cv2.warpAffine(im,M,(w,h),flags=cv2.INTER_CUBIC)
st=cv2.GaussianBlur(st,(0,0),0.7); st=np.clip((st-0.35)/0.3,0,1)
yy,xx=np.mgrid[0:h,0:w]; st[yy>h*0.83-0.02*(xx-w/2)]=0; st[yy<4]=0   # the trim band (the model draws its own)
# keep only strokes that belong to the motif: drop the trim band at the bottom and anything touching the strip's edge
n,labm,stats,_=cv2.connectedComponentsWithStats((st>0.5).astype(np.uint8))
for i in range(1,n):
    x,y,ww,hh,ar=stats[i]
    if ar<60: st[labm==i]=0
st=st*(cv2.dilate((st>0.5).astype(np.uint8),np.ones((3,3),np.uint8))>0)
fade=np.clip(np.minimum(np.arange(w),w-1-np.arange(w))/8,0,1); st*=fade[None,:]
cv2.imwrite('vine_stamp.png',(st*255).astype(np.uint8))
cv2.imwrite('out/vine_stamp_check.png',np.vstack([col,cv2.cvtColor((st*255).astype(np.uint8),cv2.COLOR_GRAY2BGR)]))
