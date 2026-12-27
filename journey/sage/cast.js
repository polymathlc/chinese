// Narrow reader for the local Sculta pack. Only tightly packed, indexed
// triangles with one embedded atlas. Loading never changes game entities.
import * as T from './three.min.js';

let cast;
export function currentCast(){return cast}

export async function loadCast(){
  if(cast)return;
  cast=await readPack(new URL('./cast.glb',import.meta.url),
    'straw cuirass mane silk brocade basalt portrait tide hide bow box club helm horn leaf lock mail mask orb pelt rock scalehide shell shoe sleeve spike visage');
}

export async function readPack(url,required){
  const response=await fetch(url,{signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw Error('Cast HTTP '+response.status);
  const data=await response.arrayBuffer(),header=new DataView(data);
  const n=header.getUint32(12,true),base=28+n;
  if(header.getUint32(0,true)!==0x46546c67||header.getUint32(8,true)!==data.byteLength)
    throw Error('Invalid cast GLB');
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,n)));
  const shapes={};
  function attribute(i,components,Type=Float32Array){
    const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];
    if(v.byteLength!==a.count*components*Type.BYTES_PER_ELEMENT)throw Error('Cast attribute size');
    return new T.BufferAttribute(new Type(data,base+v.byteOffset,a.count*components),components);
  }
  for(const {name,mesh} of doc.nodes){
    const {attributes:a,indices}=doc.meshes[mesh].primitives[0];
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',attribute(a.POSITION,3));
    geometry.setAttribute('normal',attribute(a.NORMAL,3));
    geometry.setAttribute('uv',attribute(a.TEXCOORD_0,2));
    geometry.setIndex(attribute(indices,1,Uint16Array));
    geometry.name=name;
    shapes[name]=geometry;
  }
  for(const name of required.split(' '))
    if(!shapes[name])throw Error('Missing cast part '+name);
  const v=doc.bufferViews[doc.images[0].bufferView];
  const bytes=new Uint8Array(data,base+v.byteOffset,v.byteLength);
  const image=new Image(),src=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
  try{image.src=src;await image.decode()}finally{URL.revokeObjectURL(src)}
  const map=new T.Texture(image);
  map.flipY=false;
  map.colorSpace=T.SRGBColorSpace;
  map.needsUpdate=true;
  return {shapes,map};
}
