"""Write an editable Sculta-Pipe rest pose per actor from live joint matrices."""
import json, re, sys
from pathlib import Path
from finish import read

def number(x):
    return ('%.7f'%x).rstrip('0').rstrip('.') or '0'

def vec(p):
    return '('+','.join(map(number,p))+')'

def point(m,x,y,z):
    # Transform glTF positions, then convert from +Y up to Sculta +Z up.
    a,b,c=(m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i] for i in range(3))
    return a,-c,b

def generate(pack,records,folder):
    folder=Path(folder)
    folder.mkdir(parents=True,exist_ok=True)
    source=Path(__file__).with_name('cast.sculta').read_text()
    source=re.sub(r'^(\w+) = ',r'_\1 = ',source,flags=re.M)
    doc,_=read(pack)
    bounds={}
    for mesh in doc['meshes']:
        pos=doc['accessors'][mesh['primitives'][0]['attributes']['POSITION']]
        bounds[mesh['name']]=list(zip(pos['min'],pos['max']))
    for key,parts in json.loads(Path(records).read_text()).items():
        assert re.fullmatch('[a-z0-9_]+',key)
        recipe=[source,'_hoop = pipe(1,.89,.02,segs=36) | rot(90,0,0)']
        for i,part in enumerate(parts):
            kind=part['name']
            name='orb' if kind=='lamp' else kind
            x,y,z=bounds.get(name,[(-1,1),(-1,1),(-.01,.01)])
            # The lattice is affine here. Supplying all eight corners also
            # preserves shear from differently scaled parent and child joints.
            corners=[point(part['matrix'],x[j&1],y[j>>2],z[1-((j>>1)&1)]) for j in range(8)]
            color=vec(min(1,c) for c in part['rgb'])
            cage=','.join(vec(c) for c in corners)
            recipe.append(f'{kind}_{i} = _{name} | deform("lattice",subdivs=0,corners=[{cage}]) | mat("paint{i}",color={color},roughness=.66)')
        (folder/(key+'.sculta')).write_text('\n'.join(recipe)+'\n')

if __name__=='__main__': generate(*sys.argv[1:])
