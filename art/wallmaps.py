# Colour and height of the wall, worked out point by point so any part can be made at any sharpness.
# wall: x -90..90, y -50..50 cm. Marks: nail hole (-55,4), faded place of a picture (0,3), broken plaster (53,-2).
import numpy as np,cv2,sys
A='/home/claude/evendoor-art/'
def grad(ix,iy,s):
    h=(ix.astype(np.int64)*374761393+iy.astype(np.int64)*668265263+s*1274126177)&0xffffffff; h=((h^(h>>13))*1274126177)&0xffffffff; h=(h^(h>>16))&0xffff
    a=h.astype(np.float32)*(2*np.pi/65536); return np.cos(a),np.sin(a)
def perlin(x,y,s=0):
    ix,iy=np.floor(x),np.floor(y); fx,fy=(x-ix).astype(np.float32),(y-iy).astype(np.float32); ix=ix.astype(np.int64); iy=iy.astype(np.int64)
    u=fx*fx*fx*(fx*(fx*6-15)+10); v=fy*fy*fy*(fy*(fy*6-15)+10); r=0
    for a in(0,1):
        for b in(0,1):
            gx,gy=grad(ix+a,iy+b,s); r=r+(gx*(fx-a)+gy*(fy-b))*(u if a else 1-u)*(v if b else 1-v)
    return r*1.4
def fbm(x,y,f,o,s,g=.5,ppc=1e9):
    r=0;a=1;t=0
    for i in range(o):
        if f*2**i*2.2>ppc: break
        r=r+a*perlin(x*f*2**i+i*17.3,y*f*2**i-i*9.1,s+i); t+=a; a*=g
    return r/max(t,1e-6)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def maps(x0,x1,y0,y1,ppc):
    W,H=round((x1-x0)*ppc),round((y1-y0)*ppc); X,Y=np.meshgrid(x0+(np.arange(W)+.5)/ppc,y1-(np.arange(H)+.5)/ppc); X=X.astype(np.float32);Y=Y.astype(np.float32)
    n=lambda f,o,s,g=.5:fbm(X,Y,f,o,s,g,ppc)
    big=n(.02,4,1); mid=n(.11,5,7); fin=n(1.1,6,20,.62); grit=n(4.5,4,40,.7)
    wx=X+1.6*n(.12,3,60); wy=Y+1.6*n(.12,3,70)
    trowel=fbm(wx*.5+wy*.22,wy*.9-wx*.2,.16,4,80,.5,ppc); brush=fbm(X*.35+Y*.1,Y*3.2,.9,4,90,.55,ppc)
    h=.35*big+.20*mid+.10*trowel+.030*fin+.014*grit+.012*brush
    mixc=lambda c,k,d:c*(1-k[...,None])+np.array(d,np.float32)*k[...,None]
    c=np.ones((H,W,3),np.float32)*np.array([.60,.475,.295],np.float32)                 # sun-aged ochre distemper
    c*=(1+.30*big+.20*mid+.10*trowel+.07*brush+.05*fin)[...,None]
    grime=st(n(.05,5,110),.05,.45)*st(-Y,-15,45); c=mixc(c,grime*.35,(.30,.225,.14))
    # where a picture hung: the paint under it never saw the sun
    px,py=np.abs(X-0+.018*(Y-3))-15.5,np.abs(Y-3-.018*X)-11.5; d=np.maximum(px,py)+.22*n(.6,3,130); ins=st(-d,-.5,.5)*(.72+.5*n(.12,4,131))
    c=c*(1-ins[...,None])+ins[...,None]*(c*np.array([1.0,.80,.52],np.float32)*1.10+np.array([.02,.0,.0],np.float32))
    line=np.exp(-(d/.55)**2)*st(n(.3,4,140),-.35,.4); c=mixc(c,line*.5,(.21,.15,.09)); dust=np.exp(-((d-.5)/1.6)**2)*st(py-px,-2,2)*st(Y,6,12)*.35; c=mixc(c,np.clip(dust,0,1),(.24,.18,.12))
    # hairline cracks
    def crack(pts,w,s,k):
        nonlocal c,h
        best=np.full_like(X,99.)
        jx=X+.5*n(.45,4,s)+.12*n(2.2,3,s+5); jy=Y+.5*n(.45,4,s+9)+.12*n(2.2,3,s+15)
        for (ax,ay),(bx,by) in zip(pts,pts[1:]):
            t=np.clip(((jx-ax)*(bx-ax)+(jy-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2),0,1); best=np.minimum(best,np.hypot(jx-ax-t*(bx-ax),jy-ay-t*(by-ay)))
        m=st(-best,-w,-w*.25); c=mixc(c,m*k,(.06,.045,.03)); h=h-m*.22; h=h+.05*np.exp(-(best/.7)**2)
    # nail hole, plaster crumbled round it, with an old rust drip
    r=np.hypot((X+55),(Y-4)*.92); an=np.arctan2(Y-4,X+55); rr=r+1.05*n(.42,3,150)+.34*n(1.5,4,155)+.14*n(4,4,160); r2=r+.95*n(.5,3,151)+.40*n(1.7,4,156)+.16*n(4,4,161)+.12
    rim=st(-rr,-1.95,-1.5); wh=st(-np.maximum(rr+.10,r2),-1.55,-1.38); mud=st(-(r2*1.0+.3*n(1.1,4,165)),-.86,-.70); core=st(-(r+.05*n(5,2,170)),-.30,-.22)
    c=mixc(c,rim,(.36,.43,.31)); c=mixc(c,wh,(.68,.63,.54)); c=mixc(c,mud,(.40,.31,.21)); c*=(1+.22*fin*wh)[...,None]
    h=h-.10*rim-.30*wh*(1-.45*st(r,.35,1.5))+wh*.10*fin+wh*.05*grit; h=h-.30*mud+mud*.12*fin; h=h-1.8*core; c=mixc(c,core,(.012,.009,.007))
    drip=np.exp(-((X+55+.10*n(.5,3,180))/(.16+.02*np.clip(4-Y,0,9)))**2)*st(4-Y,.2,1.2)*(1-st(4-Y,4.5,9)); c=mixc(c,np.clip(drip,0,1)*.42,(.26,.11,.04))
    crack([(-54.2,4.8),(-51.5,7.6),(-50.8,10.4),(-47.6,13)],.055,200,.85); crack([(-55.8,3.3),(-58.2,.8),(-58.9,-1.8)],.045,230,.8)
    # two little marks where the picture's own nail was
    q=np.hypot(X-.3,Y-12.2); k=st(-q,-.24,-.15); h-=k*.8; c=mixc(c,k,(.02,.015,.01))
    # broken plaster: paint, older green coat, white lime, brown plaster, brick
    e0=np.hypot((X-53)/1.30,(Y+2)/.88)+7.5*n(.075,3,253)+3.6*n(.21,4,260); j=lambda k:.75*n(.55,4,k)+.34*n(2.2,4,k+7)
    e=[e0+j(261),e0+j(271)+1.2*n(.13,2,275),e0+j(281)+1.6*n(.15,2,285),(np.hypot((X-51)/1.3,(Y+3.2)/.95)+5.5*n(.11,3,296)+2.2*n(.35,4,297)+j(291))]
    L=[st(-e[0],-9.0,-8.8)]; L.append(L[0]*st(-e[1],-8.75,-8.6)); L.append(L[1]*st(-e[2],-8.0,-7.8)); L.append(L[2]*st(-e[3],-5.6,-5.2))
    # loose flakes round the break and a few across the wall, showing the old green coat
    fl=st(n(.16,5,400,.6)+.10*n(1.4,4,410)+.30*np.exp(-np.maximum(e0-9,0)/3.5)*1.0,.385,.395); fl2=fl*st(n(.5,4,420),.12,.16); c=mixc(c,fl*(1-L[0]),(.36,.42,.30)); c=mixc(c,fl2*(1-L[0]),(.66,.61,.52)); h=h-.09*fl-.08*fl2
    c=mixc(c,L[0],(.34,.42,.30)); c=mixc(c,L[1],(.74,.70,.62)); c=mixc(c,L[2],(.37,.285,.195)); 
    sand=1+.45*n(.4,5,299)+.25*fin; c=c*(1-L[2][...,None])+c*L[2][...,None]*sand[...,None]
    by=np.floor((Y+41.6)/7.6); bx=X+5+(by%2)*11; mor=np.minimum(np.abs((Y+41.6)%7.6-3.8)-3.8+.0,0); dy=3.8-np.abs((Y+41.6)%7.6-3.8); dx=11-np.abs(bx%22-11); mort=st(np.minimum(dx,dy)+.25*n(.9,3,280),.35,.75)
    bc=np.array([.265,.118,.072],np.float32)*(1+.9*n(.35,4,298)+.7*fin)[...,None]; bc=bc*mort[...,None]+np.array([.33,.285,.22],np.float32)*(1-mort[...,None])*(1+.3*fin)[...,None]
    c=c*(1-L[3][...,None])+bc*L[3][...,None]
    h=h-.10*L[0]-.10*L[1]-.42*L[2]*(1-.12*n(.5,4,290))-.55*L[3]+L[2]*(.30*n(.45,5,301)+.07*fin)+.22*L[3]*mort
    crack([(61.5,4.5),(66,8.2),(68.5,13),(74,16.5),(76,22)],.07,300,.9); crack([(43.5,-6),(39,-9.5),(36.5,-15)],.06,320,.85); crack([(55,6.6),(56.5,11),(55.2,15)],.05,340,.85)
    # knocks and scuffs
    sc=st(np.abs(fbm(X*.25+Y*.9,Y*.12-X*.02,1.0,2,360,.5,ppc)),0,.012); sm=(1-sc)*st(n(.07,3,370),.22,.4); c=mixc(c,sm*.35,(.30,.23,.16)); h-=sm*.02
    return np.clip(c,.003,1),h.astype(np.float32)
def save(name,b,ppc):
    c,h=maps(*b,ppc); s=np.where(c<=.0031308,c*12.92,1.055*np.power(c,1/2.4)-.055); cv2.imwrite(A+f'w_{name}_c.png',(s[...,::-1]*255+.5).astype(np.uint8)); np.save(A+f'w_{name}_h.npy',h); return s
BOX={'all':((-93,93,-53,53),22),'nail':((-68,-42,-5,13),88),'paint':((-22,22,-13,19),44),'hole':((33,75,-17,14),56)}
if __name__=='__main__':
    if sys.argv[1]=='test':
        for k,(b,p) in BOX.items():
            s=save(k,b,p*.25); cv2.imwrite(A+f't_{k}.jpg',(s[...,::-1]*255).astype(np.uint8))
    else:
        for k,(b,p) in BOX.items(): save(k,b,p); print(k,flush=True)
