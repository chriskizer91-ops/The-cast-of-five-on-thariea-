import os; HERE=os.path.dirname(os.path.abspath(__file__)); ART=os.path.join(HERE,'../../../../assets/2d/'); os.chdir(HERE); os.makedirs('out',exist_ok=True)
import numpy as np, cv2
im=cv2.imread(ART+'turnarounds/Kore-Turnaround.png'); m=cv2.imread('out/mask.png',0)>0
hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV).astype(np.float32); H,S,V=hsv[...,0],hsv[...,1],hsv[...,2]
lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32)
# gold = yellow-orange and bright. A soft score rather than a hard cut, so the upscaled stencil has clean edges.
b=lab[...,2]-128; a=lab[...,1]-128; L=lab[...,0]
score=np.clip((b-22)/14,0,1)*np.clip((L-135)/30,0,1)*np.clip((b-a*0.55)/10,0,1)
score[~m]=0
# keep thin strokes (motif lines), drop broad lit areas: subtract a blurred copy (top-hat)
big=cv2.GaussianBlur(score,(0,0),9)
thin=np.clip(score-0.9*big,0,1); thin=np.clip(thin*2.2,0,1)
cv2.imwrite('out/gold_score.png',(score*255).astype(np.uint8)); cv2.imwrite('out/gold_thin.png',(thin*255).astype(np.uint8))
# 4x stencil with crisp edges
up=cv2.resize(thin,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC); up=cv2.GaussianBlur(up,(0,0),1.2); st=np.clip((up-0.33)/0.12,0,1)
cv2.imwrite('gold_stencil4x.png',(st*255).astype(np.uint8))
x0,x1,y0,y1=1180,1610,230,760
crop=np.hstack([im[y0:y1,x0:x1],cv2.cvtColor((score[y0:y1,x0:x1]*255).astype(np.uint8),cv2.COLOR_GRAY2BGR),cv2.cvtColor((cv2.resize(st,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA)[y0:y1,x0:x1]*255).astype(np.uint8),cv2.COLOR_GRAY2BGR)])
cv2.imwrite('out/gold_check.png',cv2.resize(crop,None,fx=1.4,fy=1.4,interpolation=cv2.INTER_CUBIC))
