import glob,random,numpy as np,cv2
from fontTools.ttLib import TTFont
from PIL import Image,ImageDraw,ImageFont,ImageFilter
def font(pk,file,size):
    out=f'f/{file}.ttf'; t=TTFont(f'f/node_modules/@fontsource/{pk}/files/{file}.woff2'); t.flavor=None; t.save(out); return ImageFont.truetype(out,size)
R=random.Random(4); W,H=2480,3508
R4=lambda s:font('tinos','tinos-latin-400-normal',s); B=lambda s:font('tinos','tinos-latin-700-normal',s)
pen=font('homemade-apple','homemade-apple-latin-400-normal',58); sig1=font('mrs-saint-delafield','mrs-saint-delafield-latin-400-normal',190); sig2=font('reenie-beanie','reenie-beanie-latin-400-normal',150)
ink=Image.new('L',(W,H),0); d=ImageDraw.Draw(ink); blue=Image.new('L',(W,H),0); p=ImageDraw.Draw(blue)
f=R4(50); b=B(50)
d.text((W/2,330),'RENT AGREEMENT',font=B(104),fill=235,anchor='mm'); d.line((820,400,1660,400),fill=220,width=5)
y=520; L=300; RR=W-260
def para(parts,indent=0,num=None):
    """parts: strings printed; ('hand',text,width) is a blank filled in with a pen"""
    global y
    x=L+indent
    if num: d.text((L+indent-90,y),num,font=f,fill=225)
    for q in parts:
        if isinstance(q,tuple):
            w=q[1]
            if x+w>RR: x=L+indent; y+=86
            d.line((x,y+58,x+w,y+58),fill=200,width=3); p.text((x+24,y-34),q[0],font=pen,fill=230); x+=w+16; continue
        for wd in q.split():
            fo=b if wd.startswith('*') else f; wd=wd.strip('*'); w=d.textlength(wd,font=fo)
            if x+w>RR: x=L+indent; y+=86
            d.text((x,y+R.random()),wd,font=fo,fill=222+R.randint(-14,14)); x+=w+14
    y+=128
para(['This agreement is made at',('New Delhi',430),'on',('1st March',400),'between the *Owner* and the *Tenant* named below, for the flat described in this agreement.'])
para(['The Owner gives the flat on rent to the Tenant for *eleven* *months* from the date above.'],110,'1.')
para(['The monthly rent is',('Rs 25,000',420),'to be paid on or before the 5th day of each month.'],110,'2.')
para(['The Tenant has paid a *security* *deposit* of',('Rs 50,000',430),'which the Owner will return when the Tenant moves out, after deducting the cost of any damage.'],110,'3.')
para(['The Tenant will keep the flat in good condition. Normal wear from daily use is not damage.'],110,'4.')
para(['The Tenant will pay the electricity and water bills for the period of stay.'],110,'5.')
para(['The Tenant will not make any change to the walls, doors or fittings without asking the Owner in writing.'],110,'6.')
para(['Either side may end this agreement by giving *one* *month* of notice in writing.'],110,'7.')
para(['The Owner may visit the flat after telling the Tenant one day before.'],110,'8.')
y=3000
for x,t in ((300,'Owner'),(1500,'Tenant')): d.line((x,y+80,x+660,y+80),fill=210,width=4); d.text((x,y+100),t,font=f,fill=215)
p.text((380,y-110),'R. Mehra',font=sig1,fill=235); p.text((1580,y-60),'Asha V.',font=sig2,fill=235)
# printer ink is never perfectly even
rng=np.random.default_rng(3)
def cloud(s,o=4):
    a=np.zeros((H,W),np.float32)
    for i in range(o): k=max(2,int(s/2**i)); a+=cv2.resize(rng.random((H//k+2,W//k+2),dtype=np.float32),(W,H),interpolation=cv2.INTER_CUBIC)/2**i
    return (a-a.min())/(a.max()-a.min())
I=np.asarray(ink.filter(ImageFilter.GaussianBlur(1.1)),np.float32)/255*(.72+.28*cloud(60)); P=np.asarray(blue.filter(ImageFilter.GaussianBlur(1.3)),np.float32)/255*(.65+.35*cloud(120))
base=np.ones((H,W,3),np.float32)*np.array([.885,.862,.80],np.float32); age=cloud(900,5)[...,None]
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); e=np.minimum(np.minimum(xx,W-xx),np.minimum(yy,H-yy)); eg=np.exp(-e/130)[...,None]*(.5+cloud(300)[...,None])
base*=1-.07*(age-.35)-.0*eg; base=base*(1-.10*eg)+np.array([.62,.50,.33],np.float32)*.10*eg
base*=1-.05*(rng.random((H,W,1),dtype=np.float32)-.5)-.035*(cloud(14,3)[...,None]-.5)
# tea ring
cx,cy,r=1960,640,330; rr=np.hypot(xx-cx,yy-cy)+14*(cloud(200)-.5); ang=np.arctan2(yy-cy,xx-cx)
t=(np.exp(-((rr-r)/9)**2)*.85+np.exp(-((rr-r+24)/22)**2)*.28)*(.45+.55*np.clip(np.sin(ang+.6)+.6,0,1))*(.5+.8*cloud(80)); t=np.clip(t,0,1)[...,None]
base=base*(1-t*.62)+np.array([.36,.19,.07],np.float32)*t*.62
for m,c in ((I,(.07,.06,.07)),(P,(.05,.09,.30))): base=base*(1-m[...,None]*.93)+np.array(c,np.float32)*m[...,None]*.93
cv2.imwrite('paper.png',(np.clip(base,0,1)[...,::-1]*255).astype(np.uint8))
