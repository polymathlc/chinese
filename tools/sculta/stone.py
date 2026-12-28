"""Bake the three individual stone.sculta exports in crag, shale, wedge order.
python3 tools/sculta/stone.py crag.glb shale.glb wedge.glb journey/sage/stone.glb
Uses the existing cast GLB convention. Original procedural mineral texture.
"""
import io
import sys

import numpy as np
from PIL import Image

from finish import read, save


def strata():
    rng = np.random.default_rng(795)
    size = 384
    y, x = np.mgrid[0:size, 0:size] / size

    def grain(w, h):
        field = rng.normal(size=(h, w)).astype('f')
        return np.asarray(Image.fromarray(field).resize((size, size), Image.Resampling.BICUBIC))

    # Iron stains and slanted layers of weathered slate with chipped quartz seams.
    grainy = grain(size, size)
    bed = y + .28*x + grain(6, 6)*.024 + grain(21, 27)*.006 + grain(110, 110)*.002
    seam = np.abs((bed*5.2) % 1 - .5)
    rust = np.clip(grain(6, 8) + .35*grain(19, 22), 0, 1)
    base = 118 + 17*grain(8, 12) + 13*grain(29, 39) + 12*grain(80, 109) + 19*grainy
    base += 10*np.sin(bed*205) + 7*np.sin(bed*70) - 51*np.exp(-seam*22)
    base += 80*np.exp(-abs(seam-.06)*95) + 44*np.exp(-abs(x-y*.47-.31+.025*grain(7, 7))*255)
    rgb = np.stack((base+28*rust, base+3-6*rust, base+8-31*rust), axis=-1)
    stream = io.BytesIO()
    Image.fromarray(np.clip(rgb, 0, 255).astype('uint8')).quantize(128).save(stream, 'PNG')
    return stream.getvalue()


def pack(files, out):
    data = bytearray()
    doc = dict(scene=0, scenes=[dict(nodes=[0, 1, 2])], nodes=[], meshes=[], accessors=[],
               bufferViews=[], textures=[dict(source=0)], materials=[dict(name='Iron slate',
               pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=.91))])

    def view(raw):
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(raw)))
        data.extend(raw)
        data.extend(bytes(-len(data) % 4))
        return len(doc['bufferViews'])-1

    def emit(a, kind):
        entry = dict(bufferView=view(a.tobytes()), count=len(a), type=kind,
                     componentType=5123 if kind == 'SCALAR' else 5126)
        if kind == 'VEC3':
            entry.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        doc['accessors'].append(entry)
        return len(doc['accessors'])-1

    for i, name in enumerate(('crag', 'shale', 'wedge')):
        source, raw = read(files[i])
        doc['asset'] = source['asset']
        node, = source['nodes']
        assert node['name'] == name
        assert doc['asset']['extras']['sculta_yup']
        prim, = source['meshes'][node['mesh']]['primitives']

        def attr(index):
            a = source['accessors'][index]
            v = source['bufferViews'][a['bufferView']]
            dtype = {5123:'<u2', 5125:'<u4', 5126:'<f4'}[a['componentType']]
            return np.frombuffer(raw, dtype, count=a['count']*(3 if a['type']=='VEC3' else 1),
                                 offset=v['byteOffset']+a.get('byteOffset', 0))

        indices = attr(prim['indices'])
        pos, normals = [attr(prim['attributes'][k]).reshape(-1, 3)[indices] for k in ('POSITION', 'NORMAL')]
        tri = np.unique(pos, axis=0, return_inverse=True)[1].reshape(-1, 3)
        edges = np.sort(np.stack([tri, np.roll(tri, 1, axis=1)], axis=-1).reshape(-1, 2))
        assert np.all(np.unique(edges, axis=0, return_counts=True)[1] == 2)
        # Split at facet boundaries so neither the caps nor steep walls smear.
        axis = np.abs(normals[::3]).argmax(axis=1).repeat(3)
        uv = np.stack((np.where(axis == 0, pos[:, 2], pos[:, 0]),
                       np.where(axis == 1, pos[:, 2], -pos[:, 1])), axis=1)
        uv = .5 + .38*uv
        assert uv.min() >= 0 and uv.max() <= 1 and len(pos) < 65536
        attrs = dict(POSITION=emit(pos, 'VEC3'), NORMAL=emit(normals, 'VEC3'), TEXCOORD_0=emit(uv, 'VEC2'))
        index = emit(np.arange(len(pos), dtype='<u2'), 'SCALAR')
        doc['nodes'].append(dict(mesh=i, name=name))
        doc['meshes'].append(dict(name=name, primitives=[dict(attributes=attrs, indices=index, material=0)]))
    doc['images'] = [dict(mimeType='image/png', bufferView=view(strata()))]
    doc['buffers'] = [dict(byteLength=len(data))]
    save(out, doc, data)


if __name__ == '__main__':
    pack(sys.argv[1:4], sys.argv[4])
