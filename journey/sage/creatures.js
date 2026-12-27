import * as T from './three.min.js';
import {forgedShapes} from './forge.js';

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
    material.shininess=33;
    material.specular.setHex(0x392f26);
    material.vertexColors=true;
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float rim=1.0-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        outgoingLight+=vec3(.16,.117,.066)*rim*rim*rim;
        #include <opaque_fragment>
      `);
    };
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
  if(!staticBatch){
    Object.assign(shapes,forgedShapes());
    for(const geometry of Object.values(shapes)){
      if(geometry.attributes.color)continue;
      const white=new Float32Array(geometry.attributes.position.count*3).fill(1);
      geometry.setAttribute('color',new T.BufferAttribute(white,3));
    }
  }
  shapes.hoop=new T.RingGeometry(.89,1,36);
  const halo=new T.MeshBasicMaterial({side:T.DoubleSide});
  const temp=new T.Object3D(),color=new T.Color(),combined=new T.Matrix4();
  const palette=new Map();
  function add(kind,paint,x,y,z,w,h,d,ax=0,ay=0,az=0,aligned=false){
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
    if(!aligned)temp.rotation.set(ax,ay,az,'YXZ');
    temp.scale.set(w,h,d);
    temp.updateMatrix();
    m.setMatrixAt(i,combined.multiplyMatrices(api.frame.matrix,temp.matrix));
    if(typeof paint==='number'){
      let rgb=palette.get(paint);
      if(!rgb){
        rgb=new T.Color(paint);
        if(palette.size<256)palette.set(paint,rgb);
      }
      color.copy(rgb);
    }else color.set(paint);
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
    const height=kind==='club'||kind==='spike'||kind==='lamp'?len:len*.56;
    add(kind,paint,(x+X)/2,(y+Y)/2,(z+Z)/2,r,height,d,0,0,0,true);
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

const movement=new WeakMap();
const shotWindow={ranged_archer:.22,ranged_spider:.2,aoe_ghost:.15,mini_boss_golem:.18,mini_boss_commander:.2};
const ease=x=>(x=clamp(x),x*x*(3-2*x));

export function creature(kit,e,p,time,reduced,dt=0){
  const {add:o,frame:f,link:b}=kit;
  const boar=e.typeKey==='ember_boar',fox=e.typeKey==='mist_fox';
  const ape=e.typeKey.includes('monkey')||e.typeKey.includes('ape')||e.typeKey.includes('macaque');
  const guard=e.typeKey==='campaign_dragon_guard';
  const spider=e.behavior==='ranged_spider'&&!guard,ghost=e.behavior==='aoe_ghost',bow=e.behavior==='ranged_archer';
  const tank=e.behavior==='mini_boss_golem';
  const brute=tank||e.behavior==='mini_boss_commander';
  const death=e.isDying?clamp(1-e.deathTimer/e.deathMaxDuration):0;
  const down=e.isSubdued?1:e.isKnockedDown?Math.min(1,e.knockdownTimer*4,(e.knockdownMaxDuration-e.knockdownTimer)*6):0;
  const swing=e.isAttacking?clamp(1-e.attackDuration/e.attackMaxDuration):0;
  // Use the remaining-time thresholds of the ordinary enemy attacks.
  const at=clamp(1-(shotWindow[e.behavior]??.16)/(e.attackMaxDuration||1));
  const release=ease((swing-at+.17)/.17);
  const wind=e.intent?clamp(1-e.intent.windup/e.intent.time):ease(swing/Math.max(.1,at-.17))*(1-release);
  const attack=release*(1-ease((swing-at)/Math.max(.01,1-at)));
  const hurt=e.hurtTimer>0&&!e.isSubdued?clamp(e.hurtTimer*5):0;
  kit.flashColor.setHex(e.freezeTimer>0?0x78eaff:e.burnTimer>0?0xff4e14:0xffcd98);
  kit.flash=hurt*.42+(e.freezeTimer>0||e.burnTimer>0 ? .24 : 0);
  let motion=movement.get(e);
  const angle=PI/2-(e.intent?.angle??(e.isAttacking?e.attackAngle:Math.atan2(p.y-e.y,p.x-e.x)));
  if(!motion||time<motion.last||time-motion.last>.25){
    motion={x:e.x,y:e.y,yaw:angle,phase:(e.x+e.y)*.024,last:time,pace:0};
    movement.set(e,motion);
  }
  const still=reduced||e.stunTime>0||e.freezeTimer>0||down||death;
  if(dt){
    const dist=Math.min(Math.hypot(e.x-motion.x,e.y-motion.y),dt*290);
    const delta=angle-motion.yaw;
    motion.yaw+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*(e.isAttacking?26:12)));
    motion.pace+=(Math.min(1,dist/(dt*105))-motion.pace)*(1-Math.exp(-dt*20));
    if(!still)motion.phase+=dist*(brute?.072:.11);
    motion.x=e.x;motion.y=e.y;motion.last=time;
  }
  const move=still?0:motion.pace,phase=motion.phase;
  const walk=sin(phase)*move;
  const breath=still?0:sin(time*3.5+e.maxHp);
  const size=(e.radius/24)*(1-death**3*.98);
  const yaw=motion.yaw;
  f.position.set(e.x,(e.mobilityLift||0)+death*12+(ghost?11+4*breath:0),e.y);
  f.rotation.set((e.stunTime>0?.38:0)-hurt*.2-1.4*Math.max(down,death),yaw,walk*.025,'YXZ');
  f.scale.setScalar(size);
  f.updateMatrix();
  const sides=[-1,1];
  if(spider){
    const lift=wind*6-attack*4;
    o('orb',0x151725,0,22,-11,17,16,22);
    for(let i=-1;i<3;i++){
      o('shell',i===2?0x685a48:0x294457,0,28+i+lift*.4,-14+i*8,17-Math.abs(i)*1.5,10,10,-.4);
      o('lamp',0x93ef73,0,38+i+lift*.4,-14+i*8,2,1,3);
    }
    o('orb',0x161523,0,20+lift,12,13,12,12);
    for(const s of sides){
      b('horn',bone,s*6,18+lift,21,s*8,6+lift,25,2.6);
      for(let i=0;i<3;i++)o('lamp',0xbbff63,(4+i*3.6)*s,23+i+lift,23-i*2,2.7-i*.6,2.4-i*.6,2);
      for(let j=0;j<4;j++){
        const z=(j-1.5)*13,offset=s*(j%2?1:-1),dy=offset*walk*4;
        const x=s*(27+6*sin(j)),y=37+dy+lift;
        b('club',0x476275,s*8,22,z*.6,x,y,z,3.5);
        o('rock',gold,x,y,z,3.5,4,4);
        b('spike',0x30253a,x,y,z,1.43*x,Math.max(0,offset*cos(phase))*move*9,z*1.7+dy*2,4);
      }
    }
    return 54*size;
  }
  if(fox||boar){
    const fur=fox?0xcdbfda:0x45282a, trim=fox?0x9354cf:0xaa3921;
    // These two use an intent timer instead of isAttacking. The fox
    // clears its intent when it fires. The boar keeps it through the rush.
    const firing=fox&&motion.primed&&!e.intent&&!still;
    if(dt){
      motion.primed=!!e.intent&&wind>.85;
      if(firing)motion.snap=1;
      else motion.snap=(motion.snap||0)*Math.exp(-dt*14);
    }
    const charge=boar&&e.intent&&!e.intent.windup;
    const lunge=still?0:charge?1:motion.snap||0;
    const brace=charge?0:wind;
    const y=25+Math.abs(walk)*2-brace*3;
    const rush=lunge*6-brace*4;
    o('orb',fur,0,y,-2,fox?11:18,fox?12:17,26);
    for(const s of sides){
      for(const k of sides){
        const gait=s*k*walk,x=s*(fox?7:11),z=k*15;
        const foot=z+gait*11,raise=Math.max(0,s*k*cos(phase))*move*9;
        const knee=z-k*5+gait*6;
        b('orb',fur,x,y,z,x,14+raise,knee,fox?5:8);
        b('club',fox?0x675271:ink,x,16+raise,knee,x,4+raise,foot,fox?3:5);
        o('orb',ink,x,3+raise,foot+1,fox?3.6:5,3,6);
      }
      for(let i=0;i<4;i++){
        const z=12-i*7;
        b('lock',fox?0xfde4cd:0x211826,s*5,y+9,z,s*(fox?9:13),y+(fox?14:21)-i,z-16,5);
      }
    }
    {
      kit.push(0,y+6+breath+brace*3,22+rush,.35*lunge-.34*brace-.13,.12*walk);
      o('orb',fur,0,0,0,fox?12:16,13,13);
      o('orb',fox?bone:0x94534a,0,-5,10,fox?6:10,6,10);
      o('orb',ink,0,-4,19,fox?3:8,fox?2.2:5,2);
      for(const s of sides){
        b('lock',fur,s*6,6,0,s*13,fox?25:19,-5,6,4);
        b('leaf',trim,s*7,9,2,s*12,fox?22:18,-1,3,2);
        o('orb',ink,s*7,2,10,5,2.4,2,0,0,s*.4);
        o('lamp',fox?0xff7af1:0xff913e,s*7,2,11.7,2.8,1.2,1,0,0,s*.4);
        for(let i=0;i<3;i++)b('lock',fox?0xffecd4:0x72412d,s*9,3-i*3,5,s*18,-i*5,-5,3.8);
        if(boar){
          o('orb',0xbf6a5a,3*s,-4,21,1.4,2,.8);
          b('horn',bone,s*10,-11,13,s*15,7,18,3.7);
        }
      }
      kit.pop();
    }
    if(fox)for(let j=-1;j<=1;j++){
      const sway=breath*6+walk*6;
      const x=j*18+sway,z=-44+Math.abs(j)*5;
      b('orb',fur,0,y,-14,x,37,z,7.2);
      b('lock',trim,x*.62,29,z+8,x*1.2,56+wind*6,z-6,8);
      b('lock',0xffe1e4,x,43,z,x*1.36,62+wind*6,z+1,5);
    }
    return (fox?69:61)*size;
  }

  const coat=ape?0x593322:ghost?0x194b52:bow?0x25445c:guard?0x176879:tank?0x43495b:0x382939;
  const accent=ghost?0x54cfbb:bow?0x337c94:guard?0x20999c:ape?red:brute?0x8d2a1b:0xab6c2e;
  const hip=ghost?33:(ape?25:28)+2*Math.abs(walk)-wind*5-attack*3;
  const broad=tank?1.32:brute?1.15:bow?.85:1;
  const twist=.17*walk+(bow?-.55:.55)*wind-.6*attack;
  if(!ghost){
    for(const s of sides){
      const rise=Math.max(0,s*cos(phase))*move*8,step=s*walk;
      const z=step*11-s*(4+attack*7),knee=z*.5+7+rise*.44;
      b('orb',coat,6*s,hip,0,9*s,15+rise*.4,knee,6.8);
      b('club',ink,9*s,16+rise*.4,knee,10*s,4+rise,z,4.9);
      o('shell',ape?0x5e3d2b:gold,9*s,15+rise*.4,knee+1,5.7,4,6);
      o('orb',ink,10*s,4+rise,z+3,5.6,4,8);
    }
  }else for(let i=0;i<7;i++){
    const a=i*2*PI/7;
    b('lock',i%2?coat:0x327471,10*sin(a),hip,10*cos(a),18*sin(a)+breath*5,2,17*cos(a)-11,8,5);
  }

  kit.push(0,hip,0,(ape?.21:.05)+move*.1-.19*wind+attack*.26,twist,.025*breath);
  o('mail',ape?0x865239:tank?0x5c646a:coat,0,11,0,16*broad,15,12*broad);
  o('club',0x231821,0,0,0,14*broad,6,11*broad);
  o('shell',gold,0,1,11*broad,4,3,3,PI/2);
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    o('leaf',i%2?coat:accent,sin(a)*12*broad,-3,cos(a)*10*broad,5,8,1.9,-.45,a);
  }
  for(const s of sides){
    b('club',gold,0,10,11*broad,12*s*broad,21,7*broad,1.35);
    o('shell',gold,15*s*broad,18,0,9,6,10,0,0,-s*.23);
    o('shell',accent,15*s*broad,21,0,9.3,6.2,10.6,0,0,-s*.23);
    for(let i=0;i<3;i++)o('orb',gold,(11+i*4)*s*broad,18,9.6-i*.35,1.2,1.2,1);
    if(brute)b('horn',bone,s*17*broad,22,0,s*24*broad,36,-3,4);
    b('leaf',accent,s*7,22,-6,s*(15+breath*3),8+move*13,-26-8*move,5,2);
  }
  o('orb',gold,0,11,11*broad,4,4,2);
  o('orb',ink,0,11,12*broad,2.8,2.8,1.5);
  if(ape){
    let x=0,y=0,z=-7;
    for(let j=1;j<=8;j++){
      const X=-j*3.1,Y=j*2.6+breath*j*.5,Z=-11-15*sin(j*.42)-walk*4;
      b('club',coat,x,y,z,X,Y,Z,3.8-j*.21);
      x=X;y=Y;z=Z;
    }
  }
  kit.push(0,33+.7*breath,ape?6:3,-.17-.11*move+.19*attack,-.78*twist);
  o('orb',ape?coat:ink,0,0,0,11.5,13,11.5);
  if(ape){
    o('orb',0xc07951,0,-2,7,9,8,5);
    o('orb',0xd59866,0,-5,12,6.4,4.5,4);
    o('orb',0x271816,0,-3,15,3.5,1.5,1);
    o('orb',ink,0,-6,15,4,.55+attack,1.3);
    for(let i=-3;i<=3;i++)b('lock',i%2?0x64321e:0x8a4a27,i*2,7,1,i*4,21-Math.abs(i)*2,-12+walk*3,4);
  }else{
    o('helm',tank?0x677385:coat,0,11,-1,14,9,14);
    o('club',gold,0,5,-1,13.8,1.4,14);
    o('leaf',gold,0,11,11,2.7,7,2,-.48);
    b('lock',accent,0,14,-2,breath*4,21,-20,6,4);
    for(let j=0;j<3;j++)o('club',0x685341,0,-4-j*2.1,9,6-j,.9,3);
  }
  for(const s of sides){
    if(ape){
      o('orb',0x9f5235,s*11,0,2,3,5,2.5);
      for(let i=0;i<4;i++)b('lock',i%2?coat:0x844728,s*9,4-i*3,6,s*(17-i),-i*5,-3,4);
    }else{
      o('leaf',accent,s*12,-2,1,3,10,6,.2,0,.25*s);
      if(!bow)b('horn',guard?gold:bone,s*9,11,0,s*18,23,-4,3.6);
      else for(let i=0;i<3;i++)b('leaf',i%2?gold:accent,s*10,5,1,s*(21-i*2),15-i*4,-9,3);
    }
    const eye=ape?12:11.5;
    o('orb',ink,s*4.6,1,eye,4,2.4,1.35,0,0,s*.34);
    o('lamp',ghost||guard?0x76fff2:0xffad42,s*4.6,1,eye+1.1,2.5,1.05,1,0,0,s*.34);
    b('leaf',ape?coat:gold,s*.8,2,eye+1,s*10,5,eye-2,1.5);
  }
  kit.pop();

  for(const s of sides){
    const x=s*15*broad,drive=s===1||brute?attack:0;
    const hx=bow?(s>0?14:-2-wind*6):x+s*(4-drive*6);
    const hy=bow?(s>0?12:8)+wind*(s>0?6:10):7+wind*(s>0?25:4)+drive*5;
    const hz=bow?(s>0?22+wind*7:19-wind*14):10+walk*s*6+drive*18;
    const ex=x+s*(6+wind*5),ey=11+wind*8,ez=walk*s*3-wind*7+drive*12;
    b('orb',coat,x,20,0,ex,ey,ez,6);
    b('club',ink,ex,ey,ez,hx,hy,hz,5.7);
    o('orb',ape?coat:ink,hx,hy,hz,5.5,5.5,5.5);
    if(tank){
      o('shell',0x635757,hx,hy,hz,11,12,11,PI/2);
      for(let i=-1;i<=1;i++)o('rock',gold,hx+4*i,hy+4,hz+8,2.6,3,3);
      o('lamp',0xffa548,hx,hy,hz+10,2,6,2);
    }
    if(s<0||tank)continue;
    if(bow){
      for(const side of sides){
        b('club',gold,hx,hy,hz,hx,hy+side*13,hz+3,2.1);
        b('club',coat,hx,hy+side*13,hz+3,hx,hy+side*24,hz-5,1.9);
        b('club',bone,hx,hy+side*24,hz-5,-2-wind*6,8+wind*10,19-wind*14,.45);
      }
      if(!e.shotFired)b('spike',bone,-2-wind*6,8+wind*10,19-wind*14,hx+4,hy,hz+14,1.1);
    }else{
      kit.push(hx,hy,hz,.28-wind*.99+attack*1.69,0,-.21);
      o('club',ape?0x814326:ink,0,4,0,2.25,56,2.25);
      o('club',gold,0,23,0,3,4,3);
      if(ghost)o('lamp',accent,0,30,0,5,6,5);
      else if(ape)o('shell',0xb37c3a,0,29,0,5,8,5);
      else b('leaf',bone,0,23,0,0,48,0,4,1.7);
      kit.pop();
    }
  }
  kit.pop();
  return (ghost?102:ape?82:88)*size;
}
