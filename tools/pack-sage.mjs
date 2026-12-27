// Offline conversion of the revised Sculta GLB. Requires existing three and sharp modules.
// node tools/pack-sage.mjs path/to/Sage_Textured.glb [three package directory] [sharp directory]
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const sharp=require(process.argv[4] || 'sharp');
const three=process.argv[3] || resolve(require.resolve('three'),'../..');
const {MeshoptSimplifier:opt}=await import(resolve(three,'examples/jsm/libs/meshopt_simplifier.module.js'));
await opt.ready;
const {Vector3,Quaternion}=await import(resolve(three,'build/three.module.js'));
const data=fs.readFileSync(process.argv[2]), size=data.readUInt32LE(12);
const gltf=JSON.parse(data.toString('utf8',20,20+size));
const dest=new URL('../journey/sage/',import.meta.url);
function view(id){
  const v=gltf.bufferViews[id], start=28+size+(v.byteOffset||0);
  return data.subarray(start,start+v.byteLength);
}
function read(id){
  const a=gltf.accessors[id],bytes=view(a.bufferView), T={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  return new T(bytes.buffer,bytes.byteOffset,bytes.length/T.BYTES_PER_ELEMENT);
}
// Keep the painted color maps in a single atlas with padded tile edges.
const tiles=await Promise.all(gltf.materials.map(async ({pbrMetallicRoughness:m},i)=>{
  const bytes=view(gltf.images[gltf.textures[m.baseColorTexture.index].source].bufferView);
  const input=await sharp(bytes).resize(152).extend({top:4,bottom:4,left:4,right:4,extendWith:'copy'}).png().toBuffer();
  return {input,left:i%5*160,top:Math.floor(i/5)*160};
}));
await sharp({create:{width:800,height:800,channels:3,background:'black'}}).composite(tiles).webp({quality:94}).toFile(fileURLToPath(new URL('sage.webp',dest)));
function bone(group,node,center){
  const side=center[0]>0?'R':'L';
  switch(group){
    case 'Face':case 'Circlet':return 'head';
    case 'Hands':return 'hand'+side;
    case 'Pauldrons':return 'arm'+side;
    case 'Arms':return (/^(Sleeve|Elbow|Piping|Cuff)/.test(node)?'arm':'fore')+side;
    case 'CloudBoots':return (node.startsWith('Breeches')?'hip':'shin')+side;
    case 'Ruyi_Jingu_Bang':return node==='Vermilion'?'shaft':center[1]>5?'tip':'butt';
    case 'Wind':return 'silk';
    case 'Tail':return 'tail';
    case 'BattleSkirt':case 'Girdle':return 'pelvis';
    default:return 'chest';
  }
}
let parts={};
function visit(id,group){
  const n=gltf.nodes[id];
  if(n.name==='Somersault_Cloud')return;
  if(n.children)n.children.forEach(c=>visit(c,n.name));
  if(n.mesh==null)return;
  if(n.scale||n.matrix)throw Error('Unexpected transform '+n.name);
  for(const primitive of gltf.meshes[n.mesh].primitives){
    const a=primitive.attributes,P=read(a.POSITION),N=read(a.NORMAL),U=read(a.TEXCOORD_0);
    const t=n.translation||[0,0,0],box=gltf.accessors[a.POSITION];
    const center=box.min.map((min,i)=>100*(t[i]+(min+box.max[i])/2));
    const hair=n.extras?.strands, name=hair?(n.name.startsWith('Tail')?'tail':'head'):bone(group,n.name,center);
    const part=parts[name]??={vertices:[],indices:[]};
    const remap=new Map(),m=primitive.material;
    function vertex(i){
      if(remap.has(i))return remap.get(i);
      const idx=part.vertices.length/8;
      remap.set(i,idx);
      const p=[0,1,2].map(k=>100*P[i*3+k]);
      const normal=[N[3*i],N[3*i+1],N[3*i+2]];
      if(n.rotation){
        const q=new Quaternion(...n.rotation);
        for(const a of [p,normal])new Vector3(...a).applyQuaternion(q).toArray(a);
      }
      for(let k=0;k<3;k++)p[k]+=100*t[k];
      if(hair){ // Broaden retained strands to preserve silhouette at gameplay distances.
        const k=i-i%3;
        for(let c=0;c<3;c++)p[c]+=120*(P[i*3+c]-(P[3*k+c]+P[3*k+3+c]+P[3*k+6+c])/3);
      }
      const uv=[0,1].map(k=>{const x=U[i*2+k];return x>=0&&x<=1?x:x-Math.floor(x)});
      part.vertices.push(...p,...normal,(tiles[m].left+4+152*uv[0])/800,(tiles[m].top+4+152*uv[1])/800);
      return idx;
    }
    if(hair){
      let strand=0;
      for(let i=0;i<P.length/3;){
        let end=i+3;
        while(end<P.length/3&&U[2*end+1]>U[2*(end-3)+1])end+=3;
        if(strand++%(n.name.startsWith('Crown')?6:name==='tail'?16:12)===0){
          for(let l=i;l<end-3;l+=6){
            const r=Math.min(l+6,end-3);
            for(let j=0;j<3;j++){
              const k=(j+1)%3;
              part.indices.push(...[l+j,l+k,r+j,r+j,l+k,r+k].map(vertex));
            }
          }
        }
        i=end;
      }
      if(strand!==hair)throw Error('Unrecognized strand layout');
    }else{
      let indices=read(primitive.indices);
      if(indices.length>150)[indices]=opt.simplify(indices,P,3,3*Math.floor(indices.length*.32/3),.026);
      for(const i of indices)part.indices.push(vertex(i));
    }
  }
}
gltf.scenes[0].nodes.forEach(i=>visit(i));
// Eight shorts per vertex, then local unsigned triangle indices. Align each section to four bytes.
const chunks=[],layout={};let triangles=0;
for(const [name,{indices,vertices}] of Object.entries(parts)){
  if(vertices.length/8>65535)throw Error('part overflow '+name);
  const v=Int16Array.from(vertices,(x,i)=>Math.round(x*(i%8<3?3000:32767)));
  layout[name]=[v.length/8,indices.length];
  triangles+=indices.length/3;
  chunks.push(Buffer.from(v.buffer),Buffer.from(new Uint16Array(indices).buffer),Buffer.alloc(indices.length%2*2));
}
const header=Buffer.from(JSON.stringify(layout)),offsets=Buffer.alloc(4);
offsets.writeUInt32LE(header.length);
fs.writeFileSync(new URL('sage.bin',dest),Buffer.concat([offsets,header,Buffer.alloc(-header.length&3),...chunks]));
console.log(layout,triangles,'triangles');
