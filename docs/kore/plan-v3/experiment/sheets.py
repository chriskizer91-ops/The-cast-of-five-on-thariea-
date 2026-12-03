import os; HERE=os.path.dirname(os.path.abspath(__file__)); ART=os.path.join(HERE,'../../../../assets/2d/'); os.chdir(HERE); os.makedirs('out',exist_ok=True)
import cv2, numpy as np, json
from PIL import Image, ImageDraw, ImageFont
def font(s):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf']:
        try: return ImageFont.truetype(p,s)
        except Exception: pass
    return ImageFont.load_default()
F=font(22); BG=(214,213,216)
def im(p): return Image.open(p).convert('RGB')
def fit(i,h): return i.resize((int(i.width*h/i.height),h),Image.LANCZOS)
def row(items,h,pad=10):
    ims=[fit(i,h) for _,i in items]; W=sum(i.width for i in ims)+pad*(len(ims)+1); out=Image.new('RGB',(W,h+44),(255,255,255)); d=ImageDraw.Draw(out); x=pad
    for (lab,_),i in zip(items,ims): out.paste(i,(x,40)); d.text((x+2,8),lab,fill=(30,20,30),font=F); x+=i.width+pad
    return out
def stack(rows,pad=8):
    W=max(r.width for r in rows); H=sum(r.height for r in rows)+pad*(len(rows)-1); out=Image.new('RGB',(W,H),(255,255,255)); y=0
    for r in rows: out.paste(r,(0,y)); y+=r.height+pad
    return out
def split3(p):
    i=im(p); w=i.width//3; return [i.crop((k*w,0,(k+1)*w,i.height)) for k in range(3)]
f=split3('out/cmp_front_hood.png'); s=split3('out/cmp_side_hood.png'); b=split3('out/cmp_back_all.png')
cut=lambda i,fr: i.crop((0,0,i.width,int(i.height*fr)))
stack([row([('New method (front)',cut(f[0],.66)),('The art',cut(f[1],.66)),('Outline: grey = both agree, 89%',cut(f[2],.66))],420),
       row([('New method (side)',cut(s[0],.66)),('The art',cut(s[1],.66)),('Outline: 90%',cut(s[2],.66))],420)]).save('../01-hood.jpg',quality=88)
row([('New method (back). Dark block = stand-in body',b[0]),('The art',b[1]),('Outline: hood 89%, cape 91%',b[2])],1000).save('../02-cape-back.jpg',quality=88)
row([('Turned: front-left',im('out/q_front_all.png')),('Turned: back-right',im('out/q_back_all.png')),('Hood, turned the other way',im('out/q_hood2.png').resize((900,632)))],900).save('../03-turned.jpg',quality=88)
T=json.load(open('out/tonecheck.json'))
lab=lambda k: 'dark %d%%, hot %d%%, light-to-dark range %d'%(round(T[k]['dark']*100),round(T[k]['hot']*100),T[k]['q'][4]-T[k]['q'][0])
c=lambda p: im(p).crop((0,int(im(p).height*.30),im(p).width,int(im(p).height*.93)))
row([('Before the grade: '+lab('flat'),c('out/back_flat.png')),('After the grade: '+lab('graded'),c('out/back_all.png')),('The art: '+lab('art'),b[1].crop((0,int(b[1].height*.30),b[1].width,int(b[1].height*.93))))],760).save('../04-grade.jpg',quality=88)
h=[im(f'out/bake_{w}_{v}.png') for w in ('hi','lo') for v in ('back','q')]
at=im('out/bake_atlas.png').transpose(Image.FLIP_TOP_BOTTOM)
stack([row([('Detailed tier: 8,640 triangles',h[0]),('The same, turned',h[1])],430),row([('Game tier: 288 triangles wearing the baked picture',h[2]),('The same, turned',h[3])],430),row([('The baked picture (its texture)',at)],330)]).save('../05-bake.jpg',quality=88)
r=im('out/ramps.png'); v=im('out/vine_stamp_check.png'); g=im('out/gold_check.png')
stack([row([('Colour strips read from the art, dark to light, one per material',r)],300),row([('Vine and star, lifted from the portrait (top: art, bottom: stamp)',v.resize((v.width*2,v.height*2)))],440),row([('Leaf sprays lifted from the back view: art, gold found, cleaned stencil',g)],420)]).save('../06-from-the-art.jpg',quality=88)
import os
if os.path.exists('out/mf_jester.jpg'): m=im('out/mf_jester.jpg'); row([('Moon Faire jester as built (710,000 triangles; last one is the 30,000 "lightest")',m)],520).save('../07-moon-faire-jester.jpg',quality=85)
