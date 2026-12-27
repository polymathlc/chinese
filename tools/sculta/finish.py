"""Pack Sculta 0.5.1 parts with seam-split cylindrical UVs and a painted atlas."""
import io, json, struct, sys
from math import atan2, pi, sin, cos, sqrt, exp
from pathlib import Path
from random import Random
from PIL import Image

tiles = 'mail shell helm mask sleeve shoe bow horn leaf lock pelt scalehide visage orb club rock cuirass brocade silk mane basalt straw portrait tide hide'.split()
aliases = {'box':'mail', 'spike':'horn'}
N, pad = 192, 6
rng = Random(1982)
def paint(name,u,v):
    noise = rng.random()-.5
    grain = 13*sin(302*v+2*sin(21*u)+noise*2)
    age = 7*sin(34*u+24*v) + 5*sin(67*v-48*u) + noise*32
    base = 179+49*sin(pi*v)+age
    brass = 0
    if name in ('mail','shell','helm','mask','scalehide'):
        # Staggered scallops with dark undercuts and hammered edges
        rows = dict(mail=5,shell=2,helm=2,mask=3,scalehide=6)[name]
        V = v*rows
        x = ((16 if name in ('mail','scalehide') else 12)*u + int(V)*.5)%1-.5
        y = V%1
        d = y-.89+1.34*x*x
        base += 21*cos(x*5)-47*y + grain*.32
        if d>0: base -= 45
        elif d>-.093: base+=35
        if name=='helm':
            base = 189+age+28*cos(u*24*pi)+grain*.42
            if abs(u-.5)<.018+.02*v: brass=.73
        if name=='mask': base-=35*abs(sin(6*pi*u))
        if name!='scalehide':
            if x*x*4+(y-.29)**2<.013: brass=1
            if abs(d+.05)<.035: brass=.52
            if v>.865:
                base=166+age+grain*.5
                if abs(v-.93-.028*cos(24*pi*u))<.011: brass=.83
            if min(abs(v-.873),abs(v-.965),abs(v-.15))<.012: brass=.94
        else: base += 18*sin(8*pi*v)
    if name in ('sleeve','shoe','club','bow'):
        base += grain + 12*sin(191*u+72*v)+9*sin(202*u-68*v)
        if name=='sleeve':
            base-=29*abs(sin(5*pi*u+4*v))
            if .12<v<.235:
                base-=24
                if abs(abs((u*8)%1-.5)*.15-abs(v-.18))<.012: brass=.72
            if min(abs(v-.12),abs(v-.228))<.012: brass=1
        elif name=='bow':
            base+=15*sin(90*u+5*sin(13*v))
            if min(abs(v-.5),v,1-v)<.105:
                base-=52
                if sin(48*pi*v)>.18: brass=.98
            elif abs(sin(4*pi*u+32*v))<.24: brass=.82
        elif name=='shoe' and v>.79:
            base-=57
            if abs(v-.82)<.015: brass=.72
    if name=='horn': base+=grain*.52+15*cos(52*v+sin(16*u))-64*v*v
    if name in ('pelt','lock','leaf'):
        a = u*2*pi+(.16*sin(7*v) if name!='leaf' else .015*sin(5*v))
        flow = 14*cos(a*12)+23*sin(a*47+v*4+noise*1.6)+14*sin(a*77+v*9)
        base += flow+23-85*v*v-age*.35
        if name=='leaf':
            base+=14*cos(120*v+abs(u-.5)*90)
            if min(abs(u-.5),u,1-u)<.021: base+=34
    if name=='visage':
        base = 227+age*.42+14*sin(pi*v)-54*v**3
        # Eye sockets, flush along cheek ridge
        x=abs(u-.5)
        base-=58*exp(-((x-.06)**2*820+(v-.46)**2*175))
        return (base,base-12*exp(-((v-.61)*9)**2),base-12)
    if name=='cuirass':
        # Silver mountain scales, picked-out rivets and a blue steel border.
        t=v*8
        s=(u*21+.5*int(t))%1-.5
        notch=abs(s)*.77
        y=(t+notch)%1
        base=225+age*.56-68*y**2+15*cos(s*6)
        if y>.84: base-=80
        if .68<y<.81: base+=52
        if abs(s)<.075 and .27<y<.51: brass=.78
        if v>.83 or v<.18:
            base=115+age+grain+29*cos(30*pi*u)
            if abs(v-.92+.026*cos(u*26*pi))<.011: base=244
            if min(abs(v-.845),abs(v-.98),abs(v-.18))<.011: brass=.86
    if name in ('brocade','silk'):
        # Woven waves with narrow lines of gold couching.
        r=14 if name=='brocade' else 6
        a=2*pi*u*r
        base=202+26*cos(a+.33*sin(11*v))+age*.51+grain*.4
        base+=12*sin(272*u)*sin(250*v)
        wave=(v*6+.22*cos(a*.5)+.08*cos(a*1.5))%1
        if wave<.055: base+=44
        if .16<wave<.21: base-=36
        if v>.76:
            base-=38
            if min(abs(wave-.1),abs(wave-.35))<.052: brass=.93
        if min(abs(v-.77),abs(v-.94),abs(v-.97))<.01: brass=.91
    if name=='mane':
        x=2*pi*u+.115*sin(v*7+u*16)
        base=163+age+34*sin(51*x+v*8+noise)+21*sin(89*x+noise)+26*cos(10*x)+35*v
        if v<.26: base-=32
    if name=='basalt':
        fault=abs(sin(19*u+3*sin(7*v)+.18*sin(34*v))+cos(22*v+2*sin(u*16)))
        base=166+age*1.7+grain*.6+37*sin(8*v+4*u)+20*sin(4*u+34*v)
        if fault<.19: base*=.43
        if fault<.055 and .14<v<.85: brass=.71
        if .76<v<.84 and cos(u*94)>.58: brass=.5
    if name=='straw':
        rib=2*pi*32*u
        base=194+age+21*cos(rib)+18*cos(2*rib)*sin(139*v)+16*sin(190*v)
        if v>.87: base-=103
        if .77<v<.83 or .2<v<.28: base=56+age
        if .81<v<.84: brass=1
    if name=='portrait':
        x=abs(u-.5)
        hollow=exp(-((x-.074)**2*1750+(v-.47)**2*351))
        cheek=exp(-((x-.1)**2*650+(v-.62)**2*112))
        base=238+age*.27-72*hollow-68*max(0,v-.54)-34*min(1,x*4)**2
        return base,base-25*cheek,base-31*cheek-9
    if name=='tide':
        t=v*6
        s=(u*14+.5*int(t))%1-.5
        d=t%1+.32*(s*2)**2
        base=233+age*.65-78*d+14*sin(23*d)
        if d>.97: base*=.52
        if .84<d<.94: brass=.75
    if name=='hide':
        base=175+age+20*sin(15*u+4*v)+10*cos(27*u+v*36)+noise*23
        seam=abs(abs(u-.5)-.127-.021*sin(6*v))
        if seam<.011: base-=55
        if seam<.005 and cos(159*v)>.1: brass=.73
        if min(abs(v-.89),abs(v-.85))<.009: base+=49
    if name=='rock': base += 24*sin(39*v+sin(17*u)+sin(11*u+19*v))
    return tuple(base+(g-base)*brass for g in (255,182+age,73+age))

def atlas():
    im=Image.new('RGB',(5*N,5*N))
    for i,name in enumerate(tiles):
        data=[]
        for y in range(N):
            for x in range(N):
                u=((x-pad+.5)/(N-2*pad))%1
                v=max(0,min(1,(y-pad+.5)/(N-2*pad)))
                data.append(tuple(max(0,min(255,round(c))) for c in paint(name,u,v)))
        tile=Image.new('RGB',(N,N))
        tile.putdata(data)
        im.paste(tile,(i%5*N,i//5*N))
    stream=io.BytesIO()
    im.quantize(192).save(stream,format='PNG')
    return stream.getvalue()

def read(path):
    data=Path(path).read_bytes()
    n=struct.unpack_from('<I',data,12)[0]
    return json.loads(data[20:20+n]),data[28+n:]

def save(path,g,b):
    head=json.dumps(g,separators=(',',':')).encode()
    head+=b' '*(-len(head)%4)
    Path(path).write_bytes(struct.pack('<4s4I',b'glTF',2,len(head)+len(b)+28,len(head),0x4e4f534a)+head+struct.pack('<I4s',len(b),b'BIN\0')+b)

def finish(src,dest):
    a,raw=read(src)
    assert a['asset']['extras']['sculta_yup']
    b=bytearray()
    g=dict(asset=a['asset'],scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],
        textures=[dict(source=0)],materials=[dict(name='Gilt lacquer and silk',pbrMetallicRoughness=dict(
        baseColorTexture=dict(index=0),metallicFactor=.07,roughnessFactor=.66))])
    def view(data):
        g['bufferViews'].append(dict(buffer=0,byteOffset=len(b),byteLength=len(data)))
        b.extend(data)
        b.extend(bytes(-len(b)%4))
        return len(g['bufferViews'])-1
    def values(i):
        r=a['accessors'][i]
        d=a['bufferViews'][r['bufferView']]
        fmt={5126:'3f',5123:'H',5125:'I'}[r['componentType']]
        return list(struct.iter_unpack('<'+fmt,raw[d['byteOffset']:d['byteOffset']+d['byteLength']]))
    def emit(arr,n):
        typ='H' if n==1 else 'f'
        data=b''.join(struct.pack('<'+str(n)+typ,*row) for row in arr)
        entry=dict(count=len(arr),type={1:'SCALAR',2:'VEC2',3:'VEC3'}[n],bufferView=view(data),
                   componentType=5123 if n==1 else 5126)
        if arr is xyz:
            entry.update(min=list(map(min,zip(*arr))),max=list(map(max,zip(*arr))))
        g['accessors'].append(entry)
        return len(g['accessors'])-1
    for node in a['nodes']:
        name=node['name']
        info=node['extras']['sculta']
        assert info['watertight'] and not info['non_manifold_edges']
        prim=a['meshes'][node['mesh']]['primitives'][0]
        pos,nor=[values(prim['attributes'][k]) for k in ('POSITION','NORMAL')]
        ix=values(prim['indices'])
        tile=tiles.index(aliases.get(name,name))
        xyz,norm,uv,indices,cache=[],[],[],[],{}
        for j in range(0,len(ix),3):
            tri=[r[0] for r in ix[j:j+3]]
            def theta(x,y,z):
                if name=='bow': z-=1.03+1.4*y*y-2.43*y**6
                return .5+atan2(x,z)/(2*pi)
            us=[theta(*pos[i]) for i in tri]
            for i,u in zip(tri,us):
                if max(us)-min(us)>.5 and u<.5: u+=1
                # The back seam falls on a column in the even-sided profiles.
                u=min(1,u)
                v=.5-pos[i][1]*(1 if name in ('club','spike') else .5)
                key=(i,u)
                if key not in cache:
                    cache[key]=len(xyz)
                    xyz.append(pos[i])
                    norm.append(nor[i])
                    uv.append(tuple((t*N+pad+q*(N-2*pad))/(5*N) for t,q in [(tile%5,u),(tile//5,v)]))
                indices.append((cache[key],))
        attrs={'POSITION':emit(xyz,3),'NORMAL':emit(norm,3),'TEXCOORD_0':emit(uv,2)}
        g['scenes'][0]['nodes'].append(len(g['nodes']))
        g['nodes'].append(dict(mesh=len(g['meshes']),name=name,extras=node['extras']))
        g['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,indices=emit(indices,1),material=0)]))
    g['images']=[dict(mimeType='image/png',bufferView=view(atlas()))]
    g['buffers']=[dict(byteLength=len(b))]
    save(dest,g,b)
    print(len(g['nodes']),'parts,',len(b),'buffer bytes')

if __name__=='__main__': finish(*sys.argv[1:])
