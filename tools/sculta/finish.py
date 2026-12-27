"""Pack Sculta 0.5.1 parts with seam-split cylindrical UVs and a painted atlas."""
import io, json, struct, sys
from math import atan2, pi, sin, cos, sqrt, exp
from pathlib import Path
from random import Random
from PIL import Image

tiles = 'mail shell helm mask sleeve shoe bow horn leaf lock pelt scalehide visage orb club rock'.split()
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
    if name=='rock': base += 24*sin(39*v+sin(17*u)+sin(11*u+19*v))
    return tuple(base+(g-base)*brass for g in (255,182+age,73+age))

def atlas():
    im=Image.new('RGB',(4*N,4*N))
    for i,name in enumerate(tiles):
        data=[]
        for y in range(N):
            for x in range(N):
                u=((x-pad+.5)/(N-2*pad))%1
                v=max(0,min(1,(y-pad+.5)/(N-2*pad)))
                data.append(tuple(max(0,min(255,round(c))) for c in paint(name,u,v)))
        tile=Image.new('RGB',(N,N))
        tile.putdata(data)
        im.paste(tile,(i%4*N,i//4*N))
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
                    uv.append(tuple((t*N+pad+q*(N-2*pad))/(4*N) for t,q in [(tile%4,u),(tile//4,v)]))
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
