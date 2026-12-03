import os; HERE=os.path.dirname(os.path.abspath(__file__)); ART=os.path.join(HERE,'../../../../assets/2d/'); os.chdir(HERE); os.makedirs('out',exist_ok=True)
# The figure cut from the grey sheet: out/mask.png (white = Kore). Everything else measures against this.
import numpy as np, cv2
im=cv2.imread(ART+'turnarounds/Kore-Turnaround.png')
bg=np.median(im[:20,:20].reshape(-1,3),0); d=np.abs(im.astype(int)-bg).sum(2); hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV)
m=((d>40)|(hsv[...,1]>50)).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
cv2.imwrite('out/mask.png',m*255)
for x0,x1,nm in [(100,650,'front'),(680,1080,'side'),(1150,1680,'back')]:
    ys,xs=np.nonzero(m[:,x0:x1]); print(nm,'columns',xs.min()+x0,xs.max()+x0,'rows',ys.min(),ys.max(),'centre column',(xs.min()+xs.max())/2+x0)
