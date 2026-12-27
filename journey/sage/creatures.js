import * as T from './three.min.js';

const {sin,cos,PI}=Math;
const ink=0x201c2a,gold=0xdf9c42,bone=0xf3dfab,red=0xa32f23;
const clamp=x=>Math.max(0,Math.min(1,x));

// Each family shares a handful of instanced buffers, including articulated parts.
export function batch(scene,capacity,staticBatch=false){
  const material=new T.MeshPhongMaterial({shininess:12,specular:0x27211f});
  if(!staticBatch){
    // A small shared grain and darkening at the ends of each plate bring
    // the procedural surfaces closer to the painted armor of the Sage.
    const tile=document.createElement('canvas');
    tile.width=tile.height=128;
    const context=tile.getContext('2d'),image=context.createImageData(128,128);
    for(let i=0;i<128*128;i++){
      const v=i>>7,u=i%128,noise=Math.sin(i*541.7+Math.cos(i*19.94)*256);
      const edge=Math.sin(v*Math.PI/128);
      const value=Math.min(255,185+56*edge+12*noise+7*Math.sin(u*.5+v*.25));
      image.data.set([value,value,value,255],i*4);
    }
    context.putImageData(image,0,0);
    material.map=new T.CanvasTexture(tile);
    material.map.colorSpace=T.SRGBColorSpace;
    material.shininess=25;
    material.specular.setHex(0x41352e);
  }
  const glow=new T.MeshBasicMaterial();
  const meshes={},counts={};
  const shapes={
    orb:new T.SphereGeometry(1,10,7), spike:new T.CylinderGeometry(.04,1,1,8),
    club:new T.CylinderGeometry(.8,1,1,9), rock:new T.DodecahedronGeometry(1),
    box:new T.BoxGeometry(2,2,2),lamp:new T.SphereGeometry(1,9,6)
  };
  // A tapered, ridged blade works for individual feathers, scales and petals.
  const leaf=shapes.leaf=new T.SphereGeometry(1,8,7);
  const pos=leaf.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);
    pos.setXYZ(i,pos.getX(i)*(1-y*.65),y,pos.getZ(i)+y*y*.54);
  }
  leaf.computeVertexNormals();
  shapes.hoop=new T.RingGeometry(.89,1,36);
  const halo=new T.MeshBasicMaterial({side:T.DoubleSide});
  const temp=new T.Object3D(),color=new T.Color(),combined=new T.Matrix4();
  function add(kind,paint,x,y,z,w,h,d,ax=0,ay=0,az=0){
    if(!meshes[kind]){
      const m=meshes[kind]=new T.InstancedMesh(shapes[kind],kind==='lamp'?glow:kind==='hoop'?halo:material,capacity);
      m.frustumCulled=false;
      m.castShadow=kind!=='lamp'&&kind!=='hoop';
      m.receiveShadow=staticBatch;
      if(!staticBatch)m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(m);
      counts[kind]=0;
    }
    const m=meshes[kind],i=counts[kind]++;
    if(i>=capacity)return;
    temp.position.set(x,y,z);
    temp.rotation.set(ax,ay,az,'YXZ');
    temp.scale.set(w,h,d);
    temp.updateMatrix();
    m.setMatrixAt(i,combined.multiplyMatrices(api.frame.matrix,temp.matrix));
    color.set(paint);
    if(api.flash)color.lerp(api.flashColor,api.flash);
    m.setColorAt(i,color);
  }
  // Compose local joints directly into the instanced draw buffers. No scene
  // nodes or geometry are allocated per finger, link, wing or armor plate.
  const stack=[],direction=new T.Vector3(),up=new T.Vector3(0,1,0);
  let level=0;
  function push(x,y,z,pitch=0,yaw=0,roll=0,scale=1){
    const parent=stack[level++]??=new T.Matrix4();
    parent.copy(api.frame.matrix);
    temp.position.set(x,y,z);
    temp.rotation.set(pitch,yaw,roll,'YXZ');
    temp.scale.setScalar(scale);
    temp.updateMatrix();
    api.frame.matrix.multiplyMatrices(parent,temp.matrix);
  }
  function pop(){api.frame.matrix.copy(stack[--level])}
  function link(kind,paint,x,y,z,X,Y,Z,r,d=r){
    direction.set(X-x,Y-y,Z-z);
    const len=direction.length();
    if(len<.001)return;
    temp.quaternion.setFromUnitVectors(up,direction.normalize());
    const {x:rx,y:ry,z:rz}=temp.rotation;
    add(kind,paint,(x+X)/2,(y+Y)/2,(z+Z)/2,r,kind==='orb'||kind==='leaf'?len*.56:len,d,rx,ry,rz);
  }
  function flush(){
    if(level)throw Error('Unbalanced model joints');
    for(const k in meshes){
      const m=meshes[k];
      m.count=Math.min(capacity,counts[k]);
      // Avoid uploading thousands of unused matrices in small fights.
      if(m.count){
        for(const attribute of [m.instanceMatrix,m.instanceColor]){
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0,m.count*attribute.itemSize);
          attribute.needsUpdate=true;
        }
      }
      counts[k]=0;
    }
  }
  const api={add,link,push,pop,flush,frame:new T.Object3D(),flash:0,flashColor:new T.Color(0xffc395)};
  return api;
}

export function creature(kit,e,p,time,reduced){
  const {add:o,frame:f}=kit;
  const boar=e.typeKey==='ember_boar',fox=e.typeKey==='mist_fox';
  const ape=e.typeKey.includes('monkey')||e.typeKey.includes('ape')||e.typeKey.includes('macaque');
  const spider=e.behavior==='ranged_spider',ghost=e.behavior==='aoe_ghost',bow=e.behavior==='ranged_archer';
  const tank=e.behavior==='mini_boss_golem';
  const brute=tank||e.behavior==='mini_boss_commander';
  const death=e.isDying?clamp(1-e.deathTimer/e.deathMaxDuration):0;
  const down=e.isSubdued?1:e.isKnockedDown?Math.min(1,e.knockdownTimer*4,(e.knockdownMaxDuration-e.knockdownTimer)*6):0;
  const swing=e.isAttacking?clamp(1-e.attackDuration/e.attackMaxDuration):0;
  const attack=e.intent?1-e.intent.windup/e.intent.time:sin(PI*swing);
  const hurt=e.hurtTimer>0&&!e.isSubdued?clamp(e.hurtTimer*5):0;
  kit.flashColor.setHex(e.freezeTimer>0?0x78eaff:e.burnTimer>0?0xff4e14:0xffcd98);
  kit.flash=hurt*.42+(e.freezeTimer>0||e.burnTimer>0 ? .24 : 0);
  const phase=e.animClock*11+e.maxHp;
  const move=(!e.stunTime&&!reduced&&!down&&!death)?Math.min(1,Math.hypot(e.vx,e.vy)/110):0;
  const walk=sin(phase)*move;
  const size=(e.radius/24)*(1-death**3*.98);
  const yaw=PI/2-(e.intent?.angle??(e.isAttacking?e.attackAngle:Math.atan2(p.y-e.y,p.x-e.x)));
  f.position.set(e.x,(e.mobilityLift||0)+Math.abs(walk)*4+death*12+(ghost?11+5*sin(time*4+e.x*.01):0),e.y);
  f.rotation.set((e.stunTime>0?.38:0)-hurt*.24+attack*.14-1.4*Math.max(down,death),yaw,walk*.06,'YXZ');
  f.scale.setScalar(size);
  f.updateMatrix();
  if(spider){
    o('orb',0x21334c,0,24,-10,18,17,22);
    o('orb',0x141327,0,21,10,14,13,14);
    for(const s of [-1,1]){
      o('spike',bone,7*s,13,23,3,13,3,2.8);
      o('lamp',0xafff4a,6*s,25,21,4,4,3);
      for(let j=0;j<4;j++){
        const z=(j-1.5)*13,dy=walk*s*(j%2?1:-1)*5;
        o('club',0x47757b,s*20,26+dy,z,3,28,3,0,0,-s*1.15);
        o('spike',ink,s*36,17+dy,z,4,37,4,0,0,-s*2.84);
      }
    }
    for(let j=-1;j<=1;j++)o('lamp',0x71dc67,j*8,39-Math.abs(j)*2,-10,2,1,9);
    return 51*size;
  }
  if(fox||boar){
    const fur=fox?0xd7c0e9:0x472626, trim=fox?0xc77bfc:0xca4721;
    o('orb',fur,0,25,0,fox?12:19,fox?13:18,26);
    o('rock',trim,0,34,4,fox?12:19,11,18);
    o('orb',fur,0,31,21,fox?13:17,14,14);
    o('orb',fox?bone:0x9e5041,0,27,33,fox?7:11,7,8);
    o('orb',ink,0,28,40,5,4,2);
    for(const s of [-1,1]){
      o('spike',fur,s*10,46,19,7,21,6,0,0,-s*.26);
      o('lamp',fox?0xfa58ff:0xffbd42,8*s,35,32,3,2,2,0,0,s*.4);
      if(boar){
        o('spike',bone,s*13,30,34,4,22,4,.36,0,-s*.3);
        o('rock',gold,s*14,34,6,7,12,11);
      }
      for(const k of [-1,1]){
        o('club',fur,10*s,13,15*k+s*k*walk*5,5,22,5,s*k*walk*.7);
        o('orb',ink,10*s,4,15*k+s*k*walk*10,5,4,7);
      }
    }
    if(fox)for(let j=-1;j<=1;j++){
      const a=j*.53+sin(time*4)*.15;
      o('orb',trim,j*11,36,-27,8,22,9,-.58,0,-a);
      o('spike',0xffdfff,j*18,52,-38,7,22,7,-.7,0,-a);
    }
    return (fox?65:57)*size;
  }

  const coat=ape?0x583222:ghost?0x1e555f:bow?0x305777:tank?0x425163:0x392e42;
  const accent=ghost?0x53f5db:bow?0x61b8de:ape?red:brute?0xcd5023:gold;
  const y=ghost?37:33;
  if(!ghost){
    for(const s of [-1,1]){
      o('club',coat,9*s,18,3*s*walk,7,25,7,-s*walk*.52);
      o('orb',ink,9*s,5,5+s*walk*8,8,5,11);
      o('club',gold,9*s,10,2+s*walk*6,7.3,3,7.3);
    }
  }else{
    o('spike',coat,0,18,0,19,42,18,3);
    for(let j=-1;j<=1;j++)o('spike',accent,j*10,8,-4,3,22,4,2.9+sin(time*5)*.45);
  }
  o('orb',coat,0,y,0,17,20,13);
  o('club',ink,0,y-8,0,17,7,14);
  o('rock',gold,0,y-8,14,5,5,2);
  o('club',accent,0,y+12,0,18,7,16);
  // Layered lamellar plates and a brass chest mirror.
  for(let j=0;j<3;j++){
    o('club',j===2?gold:ink,0,y-4+j*5,0,16.8,4.7,14);
    o('club',gold,0,y-5+j*5,0,17,1.2,14.5);
  }
  o('orb',gold,0,y+4,13,6,6,2);
  o('orb',accent,0,y+4,15,4,4,2);
  if(ape||bow){
    o('box',accent,-10,y+8,-20,4,2,14,.14,.4,sin(time*5)*.3);
    o('box',gold,-12,y+9,-25,4.1,2.1,1,.14,.4);
  }
  o('orb',coat,0,y+24,3,15,15,14);
  o('orb',ape?0xcf9164:ink,0,y+23,12,12,10,7);
  if(ape){
    o('orb',0xe5ad80,0,y+19,17,8,6,5);
    o('orb',ink,0,y+22,22,4,2,1);
    for(let j=-2;j<=2;j++)o('spike',coat,j*5,y+37,0,5,17-Math.abs(j)*3,5,-.57,0,-j*.2);
    for(let i=0;i<8;i++)o('orb',coat,-i*3,y-13+3*i,-13-12*sin(i*.45),4,5,5);
  }else{
    o('rock',coat,0,y+34,0,18,9,15);
    o('club',gold,0,y+32,4,17,3,15);
    o('spike',accent,0,y+43,-5,6,21,6,-.68);
  }
  for(const s of [-1,1]){
    if(ape)o('orb',0xbd7745,s*14,y+24,6,5,6,4);
    else o('spike',bone,14*s,y+36,2,4,19,4,0,0,-s*.46);
    o('box',ink,6*s,y+29,17,5,1.3,2,0,0,s*.35);
    o('lamp',ghost?accent:0xff9231,6*s,y+26,18,3,1.9,1.7,0,0,s*.27);
    o('rock',brute?0x716151:accent,17*s,y+8,0,brute?12:8,9,11);
    o('club',gold,17*s,y+6,0,brute?13:9,3,11.7,0,0,-s*.22);
    if(tank) {
      o('rock',0x465266,23*s,y-7,14,13,13,14);
      o('lamp',0xff9930,25*s,y-8,26,3,6,2);
    }
    const punch=s===1?attack:0;
    o('club',coat,19*s,y-1,6+walk*s*5+punch*10,7,24,7,-.4-walk*s*.45-punch*1.2);
    o('rock',brute?0x887362:ink,20*s,y-8+punch*14,11+walk*s*9+punch*18,brute?12:7,9,8);
    if(brute)o('spike',bone,23*s,y+17,0,5,23,5,0,0,-s*.46);
  }
  if(bow){
    for(let j=-4;j<=4;j++)o('orb',gold,20,y+4+j*6,36-j*j*.8,2,5,4);
    o('club',bone,20,y+4,27,1,49,1,PI/2);
  }else if(!tank){
    const a=.34+attack*1.85, z=11+walk*9+attack*18,h=y-8+attack*14;
    o('club',ape?0x8a552b:gold,20,h,z,2.6,64,2.6,a);
    o(ghost?'lamp':'rock',ghost?accent:ape?0x88603e:bone,20,h+cos(a)*30,z+sin(a)*30,6,10,6,a);
  }
  return (ghost?105:ape?81:93)*size;
}
