"""Make a glTF scene per captured pose. The game itself streams only cast.glb."""
from finish import read, save
import json, sys, math, struct
import numpy as np
from pathlib import Path

def transforms(values):
    # A scaled ribcage followed by a rotating shoulder can produce shear in
    # a world matrix. glTF requires each *local* node to decompose into TRS.
    matrix=np.array(values).reshape((4,4)).T
    linear=matrix[:3,:3]
    lengths=np.linalg.norm(linear,axis=0)
    assert np.all(lengths>0)
    unit=linear/lengths
    if np.allclose(unit.T@unit,np.eye(3),atol=1.e-6):
        return [values]
    u,s,v=np.linalg.svd(linear)
    for rot,axis in [(u,1),(v,0)]:
        if np.linalg.det(rot)<0:
            if axis: rot[:,2]*=-1
            else: rot[2,:]*=-1
            s[2]*=-1
    parent=matrix.copy()
    parent[:3,:3]=u*s
    child=np.eye(4)
    child[:3,:3]=v
    assert np.allclose(parent@child,matrix)
    return [parent.T.flatten().tolist(),child.T.flatten().tolist()]

def export(pack,poses,path):
    doc,data=read(pack)
    binary=bytearray(data)
    shapes={node['name']:doc['meshes'][node['mesh']]['primitives'][0] for node in doc['nodes']}
    shapes['lamp']=shapes['orb']
    # The non-solid magic circles are part of the effects pass in Three.
    def attribute(rows,n):
        fmt='H' if n==1 else 'f'
        raw=b''.join(struct.pack('<'+str(n)+fmt,*row) for row in rows)
        attr=dict(bufferView=len(doc['bufferViews']),componentType=5123 if n==1 else 5126,
                  count=len(rows),type='SCALAR' if n==1 else 'VEC3')
        if n==3: attr.update(min=list(map(min,zip(*rows))),max=list(map(max,zip(*rows))))
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(raw)))
        binary.extend(raw)
        binary.extend(bytes(-len(binary)%4))
        doc['accessors'].append(attr)
        return len(doc['accessors'])-1
    angles=[k*math.pi/18 for k in range(36)]
    pos=[(r*math.cos(a),r*math.sin(a),0) for a in angles for r in (.89,1)]
    ids=[((k+i)%72,) for k in range(0,72,2) for i in (0,1,2,1,3,2)]
    shapes['hoop']=dict(attributes={'POSITION':attribute(pos,3)},indices=attribute(ids,1))
    doc.update(nodes=[],meshes=[],scenes=[],materials=[],extensionsUsed=['KHR_materials_unlit'])
    # Approximate the stage's Phong finishes for static glTF viewers. Tint
    # alone cannot distinguish surfaces such as brass and dyed fabric.
    finishes={k:(0,.9) for k in 'mane pelt lock straw silk brocade portrait basalt'.split()}
    finishes.update(cuirass=(.64,.31),tide=(.1,.38),scalehide=(.1,.38))
    materials,meshes={},{}
    for name,parts in poses.items():
        root=dict(name=name,children=[],scale=[.015]*3)
        doc['scenes'].append(dict(name=name,nodes=[len(doc['nodes'])]))
        doc['nodes'].append(root)
        for part in parts:
            kind=part['name']
            lamp=kind in ('hoop','lamp')
            rgb=tuple(round(min(1,max(0,n)),5) for n in part['rgb'])
            metal,rough=finishes.get(kind,(.07,.66))
            surface=(lamp,rgb,metal,rough)
            if surface not in materials:
                pbr=dict(baseColorFactor=[*rgb,1],metallicFactor=metal,roughnessFactor=rough)
                material=dict(pbrMetallicRoughness=pbr)
                if lamp: material.update(doubleSided=True,extensions={'KHR_materials_unlit':{}})
                else: pbr['baseColorTexture']=dict(index=0)
                materials[surface]=len(doc['materials'])
                doc['materials'].append(material)
            key=(kind,rgb)
            if key not in meshes:
                meshes[key]=len(doc['meshes'])
                doc['meshes'].append(dict(name=kind,primitives=[dict(shapes[kind],material=materials[surface])]))
            root['children'].append(len(doc['nodes']))
            chain=transforms(part['matrix'])
            if len(chain)>1:
                doc['nodes'].append(dict(name='joint',matrix=chain[0],children=[len(doc['nodes'])+1]))
            doc['nodes'].append(dict(name=kind,mesh=meshes[key],matrix=chain[-1]))
    doc['buffers'][0]['byteLength']=len(binary)
    save(path,doc,binary)
    result,_=read(path)
    assert len(result['scenes'])==len(poses)
    print(path,len(result['scenes']),len(result['nodes']))

if __name__=='__main__':
    pack,snap,path,*keys=sys.argv[1:]
    poses=json.loads(Path(snap).read_text())
    export(pack,{k:poses[k] for k in keys} if keys else poses,path)
