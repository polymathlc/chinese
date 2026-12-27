import {currentCast} from './cast.js';
import {footfall,clearance} from './stride.js';
import * as T from './three.min.js';
import {forgedShapes} from './forge.js';

const {sin,cos,PI}=Math;
const ink=0x201c2a,gold=0xdf9c42,bone=0xf3dfab,red=0xa32f23;
const clamp=x=>Math.max(0,Math.min(1,x));

// Each family shares a handful of instanced buffers, including articulated parts.
export function batch(scene,capacity,staticBatch=false){
  const material=new T.MeshPhongMaterial({shininess:12,specular:0x27211f});
  const cast=staticBatch?null:currentCast();
  if(!staticBatch&&!cast){
    // A small shared grain and darkening at the ends of each plate bring
    // the procedural surfaces closer to the painted armor of the Sage.
    const tile=document.createElement('canvas');
    tile.width=tile.height=128;
    const context=tile.getContext('2d'),image=context.createImageData(128,128);
    for(let i=0;i<128*128;i++){
      const v=i>>7,u=i%128,noise=Math.sin(i*541.7+Math.cos(i*19.94)*256);
      const edge=Math.sin(v*Math.PI/128);
      const grain=Math.sin(v*1.7+2*Math.sin(u*.1)+noise);
      const stain=Math.sin(.24*u+.18*v)+Math.sin(.21*v-.09*u);
      const value=Math.max(0,Math.min(255,154+71*edge+19*noise+12*grain+11*stain));
      image.data.set([value,value,value,255],i*4);
    }
    context.putImageData(image,0,0);
    material.map=new T.CanvasTexture(tile);
    material.map.colorSpace=T.SRGBColorSpace;
  }
  if(!staticBatch){
    if(cast)material.map=cast.map;
    material.shininess=21;
    material.specular.setHex(0x211c16);
    material.vertexColors=true;
    material.onBeforeCompile=shader=>{
      // The warm channel in the atlas marks exposed brass. Apply a
      // little of its own color even when dyeing the backing cloth black.
      if(cast)shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float gilt=smoothstep(.24,.83,sampledDiffuseColor.r-sampledDiffuseColor.b);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.356,.087),gilt*.85);
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float rim=1.0-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        outgoingLight+=vec3(.085,.066,.044)*rim*rim*rim;
        #include <opaque_fragment>
      `);
    };
  }
  // Identical shaders share programs. Cloth absorbs the key light,
  // polished silver catches it and the rain hat stays matte.
  function finish(shininess,specular){
    const variant=material.clone();
    variant.onBeforeCompile=material.onBeforeCompile;
    variant.shininess=shininess;
    variant.specular.setHex(specular);
    return variant;
  }
  const fabrics=cast?finish(7,0x13151a):material;
  const alloy=cast?finish(48,0x777f89):material;
  const wet=cast?finish(30,0x57665e):material;
  const finishes={mane:fabrics,pelt:fabrics,lock:fabrics,straw:fabrics,silk:fabrics,
    brocade:fabrics,portrait:fabrics,basalt:fabrics,cuirass:alloy,tide:wet,scalehide:wet};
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
    if(cast)Object.assign(shapes,cast.shapes);
    else {
      Object.assign(shapes,forgedShapes());
      for(const key of ['mask','visage','pelt','scalehide'])shapes[key]=shapes.orb;
    }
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
      const m=meshes[kind]=new T.InstancedMesh(shapes[kind],kind==='lamp'?glow:kind==='hoop'?halo:finishes[kind]||material,capacity);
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
  function push(x,y,z,pitch=0,yaw=0,roll=0,scale=1,girth=scale){
    const parent=stack[level++]??=new T.Matrix4();
    parent.copy(api.frame.matrix);
    temp.position.set(x,y,z);
    temp.rotation.set(pitch,yaw,roll,'YXZ');
    temp.scale.set(girth,scale,girth);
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
  const api={cast:!!cast,add,link,push,pop,flush,frame:new T.Object3D(),flash:0,flashColor:new T.Color(0xffc395)};
  return api;
}

// Cloth and bindings differentiate related patrol rigs at arena scale.
const livery={
  fengshen_mirror_disciple:[0x354064,0x9aaecc],fengshen_soul_guard:[0x46223b,0xcf6852],
  fengshen_array_adept:[0x412354,0x928ae3],fengshen_meishan_raider:[0x94754c,0xb33220],
  ngp_stoneback_macaque:[0x534541,0xa67b54],ngp_wind_scout:[0x146064,0x88dcc0],
  ngp_jade_sword_adept:[0x244e3e,0x61a581],ngp_thunder_talisman:[0x332951,0x9280e2],
  ngp_bronze_guardian:[0x734732,0xbe804b],ngp_coral_sentinel:[0x194557,0xe66f55],
  ngp_pearl_siren:[0x1f566c,0xd2b6d2],ngp_abyssal_shell:[0x17424c,0x389388],
  ngp_cloud_lancer:[0x476382,0xb8ceca],ngp_star_fire_archer:[0x69322d,0xe4853c],
  ngp_thunder_drum_colossus:[0x33284d,0xa271ba],ngp_nether_chain_warden:[0x313549,0x677f9c],
  ngp_white_bone_stalker:[0x857e66,0xf4dbc8],ngp_flame_cloud_spearling:[0x883325,0xff9550],
  ngp_iron_fan_witch:[0x1e514a,0x7abe7c],ngp_lion_fang_brute:[0x382b24,0xc47c3b],
  ngp_shadow_mouse:[0x47324b,0xb67491],ngp_frost_hare:[0x859ba8,0xc1ddf2],
  ngp_dustbreaker:[0x604634,0xd5ab71],campaign_disciple:[0x334270,0x95acc9],
  campaign_thorn_spirit:[0x2b492f,0x80a54d],campaign_late_acolyte:[0x61352a,0xd99753],
  tianbing:[0x475074,0xc99141],tian_archer:[0x1e4464,0xb09253],
  bagua_golem:[0x625445,0xba492f],tianbing_commander:[0x7e3525,0xdea84b],
  demon_ape:[0x342a31,0xa74022]
};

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
  const stride=brute?15:ape?12:14;
  const bip=!spider&&!boar&&!fox;
  const still=reduced||e.stunTime>0||e.freezeTimer>0||down||death;
  if(dt){
    const dist=Math.min(Math.hypot(e.x-motion.x,e.y-motion.y),dt*290);
    const delta=angle-motion.yaw;
    motion.yaw+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*(e.isAttacking?26:12)));
    motion.pace+=(Math.min(1,dist/(dt*105))-motion.pace)*(1-Math.exp(-dt*20));
    if(!still)motion.phase+=bip?dist*PI*.42/(stride*(e.radius/24)):.11*dist;
    motion.x=e.x;motion.y=e.y;motion.last=time;
  }
  const move=still?0:motion.pace,phase=motion.phase;
  const walk=(bip?cos(phase+.24):sin(phase))*move;
  const breath=still?0:sin(time*3.5+e.maxHp);
  const size=(e.radius/24)*(1-death**3*.98);
  const yaw=motion.yaw;
  f.position.set(e.x,(e.mobilityLift||0)+death*12+(ghost?11+4*breath:0),e.y);
  f.rotation.set((e.stunTime>0?.38:0)-hurt*.2-1.4*Math.max(down,death),yaw,bip?0:walk*.025,'YXZ');
  f.scale.setScalar(size);
  f.updateMatrix();
  const sides=[-1,1];
  if(spider){
    const lift=wind*6-attack*4;
    o('scalehide',0x151725,0,22,-11,17,16,22);
    for(let i=-1;i<3;i++){
      o('shell',i===2?0x685a48:e.typeKey==='ngp_web_cocoon_hexer'?0x783c73:e.typeKey==='cave_spider'?0x42335a:0x294457,0,28+i+lift*.4,-14+i*8,17-Math.abs(i)*1.5,10,10,-.4);
      o('lamp',0x93ef73,0,38+i+lift*.4,-14+i*8,2,1,3);
    }
    o('scalehide',0x161523,0,20+lift,12,13,12,12);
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
    o('pelt',fur,0,y,-2,fox?11:18,fox?12:17,26);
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
      o('pelt',fur,0,0,0,fox?12:16,13,13);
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

  const uniform=livery[e.typeKey];
  const coat=uniform?uniform[0]:ape?0x593322:ghost?0x194b52:bow?0x25445c:guard?0x176879:tank?0x43495b:0x382939;
  const accent=uniform?uniform[1]:ghost?0x54cfbb:bow?0x337c94:guard?0x20999c:ape?red:brute?0x8d2a1b:0xab6c2e;
  const hip=(ghost?35:ape?35:tank?38:brute?41:bow?48:43)-move*(2.4-1.3*cos(phase*2+.45))-wind*5-attack*3;
  const broad=tank?1.46:brute?1.13:bow?.78:ape?.89:.92;
  // Keep the string drawn until the simulation actually releases the shot.
  const draw=bow&&e.isAttacking?(e.shotFired?attack:ease(swing/Math.max(.1,at-.12))):0;
  const twist=bow?-.38-.44*draw+.1*walk:(ape?.18:.12)+.19*walk+.55*wind-.62*attack;
  if(!ghost){
    for(const s of sides){
      const cycle=phase/(2*PI)+(s<0?.5:0);
      const rise=clearance(cycle)*move*9;
      const z=footfall(cycle,stride)*move-s*((1-move)*5+attack*7);
      const ankle=4+rise,dy=hip-ankle;
      const length=Math.hypot(dy,z),bend=Math.sqrt(Math.max(0,((ape?18:bow?23.5:21)**2-.25*length*length)));
      const kneeZ=.5*z+bend*dy/length,kneeY=.5*(ankle+hip)+bend*z/length;
      const x=(tank?12:brute?10:bow?6.5:7.5)*s,thick=tank?1.52:brute?1.22:bow?.85:1;
      b('sleeve',coat,.68*x,hip+2,0,x,kneeY,kneeZ,5.7*thick);
      b('sleeve',ink,x,kneeY,kneeZ,x,ankle,z,3.65*thick);
      o(tank&&kit.cast?'basalt':'shell',ape?0x76442d:0x625042,x,kneeY,kneeZ+1,4.4*thick,4,4.4);
      b('leaf',gold,x,kneeY+2,kneeZ+4.6,x,kneeY-6,kneeZ+3.1,1.9,.9);
      o('club',0x9c6a39,x,ankle+4.2,z,3.28*thick,1.5,3.28*thick);
      o(tank&&kit.cast?'basalt':'shoe',ink,x,ankle,z+1.7,4.1*thick,4,7.6,.048*rise,s*.12);
    }
  }else for(let i=0;i<7;i++){
    const a=i*2*PI/7;
    b('lock',i%2?coat:0x327471,10*sin(a),hip,10*cos(a),18*sin(a)+breath*5,2,17*cos(a)-11,8,5);
  }

  kit.push(0,hip,0,(ape?.32:tank?.2:bow?.12:.075)+move*.12-.21*wind+attack*.34,twist,.033*walk);
  const scout=bow&&kit.cast,stone=tank&&kit.cast;
  if(scout){
    // Low profile on the drawing side. Leave the bowstring path clear.
    o('hide',0x835031,0,13,0,10,15,7.8);
    o('brocade',coat,0,-5,0,12,9,9);
    o('club',0x3c241d,0,2,0,9.6,4,8.2);
    o('box',gold,1,2,8,2.2,1.56,.73);
    o('silk',accent,0,26,0,10,4.8,8);
    o('club',ink,0,30,0,4.6,9,4.5);
    for(const s of sides){
      const x=-15+breath*2+s*3,y=18+2*walk,z=-13-5*move;
      b('silk',accent,-6,26,0,x,y,z,3,1.6);
      b('silk',s>0?coat:accent,x,y,z,-24+3*walk,2+move*12+s*4,-27-9*move,3.3,1.5);
      b('silk',coat,s*5,3,7,s*9,-17+walk*s*6,10,4,1.5);
    }
    o('shell',0x7a4724,10,21,0,6.7,5,6);
  }else if(stone){
    const slate=uniform?coat:0x706c62;
    o('basalt',slate,0,14,0,19,16,13);
    o('club',ink,0,0,0,14,6,11);
    for(const side of sides){
      o('basalt',slate,side*19,24+breath,0,10.6,11.5,14.3,0,0,-side*.23);
      o('basalt',0x48514a,side*21,33+breath,-1,8,4,11,0,0,-side*.19);
      b('basalt',slate,side*8,1,0,side*12,-10,0,6,9);
      b('club',0xb48141,side*14,21,11,side*4,11,14,1.1);
      for(let j=0;j<3;j++)o('rock',0x576238,side*(17+4*j),37-j+breath,5-j*4,4,2.7,5);
    }
    o('orb',ink,0,14,13,7,7,2);
    o('hoop',gold,0,14,15,6,6,1);
    o('lamp',0xff9e35,0,14,16,2.4,4,1);
  }else if(ape&&kit.cast){
    o('mane',coat,0,13,0,12,16,8.2);
    o('pelt',0x9f6241,0,13,7.75,7.5,10.5,3.65);
    o('brocade',accent,0,-2,0,13,6,10,0,0,-.12);
    o('club',0xb78540,0,1,0,10,2,9.3,0,0,-.12);
    for(const s of sides){
      b('silk',accent,-7,1,4,-17+s*3,-13+walk*s*4,-12,3,1);
      for(let j=0;j<4;j++)b('lock',j%2?coat:0x784129,s*6,26,-3,s*(14+j),27-3*j,-11,4);
    }
  }else if(ghost&&kit.cast){
    o('brocade',coat,0,13,0,13,17,10);
    for(const s of sides){
      b('silk',accent,s*8,25,4,-s*4,3,9,2.4,1.3);
      b('silk',coat,s*12,23,-4,s*28,-7+breath*4,-10,8,3);
    }
  }else{
    o('mail',uniform?coat:ape?0x83513b:tank?0x505964:coat,0,13,0,12.7*broad,15,9.5*broad);
    o('club',ink,0,1,0,10.6*broad,5,8.3*broad);
    o('shell',gold,0,1,8.2*broad,3.1,2.4,1.5,PI/2);
    o('club',ape?coat:ink,0,27,1,5.4,10,5.4);
    o('shell',accent,0,25,0,10*broad,4.2,8*broad);
    for(let i=0;i<10;i++){
      const a=(i+.5)*PI/5;
      o('leaf',i%2?coat:accent,sin(a)*11*broad,-4,cos(a)*9.6*broad,
        4,8+cos(a),1.6,-.38+walk*sin(a)*.22,a);
    }
    for(const s of sides){
      // Two panels of overlapping lamellae with a split for the forward knee.
      for(let j=0;j<4;j++){
        const z=9.1*broad+1.4*j-walk*s*j*.77;
        o('box',j===3?0x8b5e33:ink,s*(3.4+.51*j),-1-j*2.7,z,3.24,1.6,.63,-.36,.17*s,.1*s);
        o('box',j%2?coat:accent,s*(3.4+.51*j),-.62-j*2.7,z+.42,2.92,1.15,.55,-.36,.17*s,.1*s);
      }
      b('club',gold,0,4,8*broad,5*s*broad,14,9*broad,.68);
      b('club',gold,5*s*broad,14,9*broad,9*s*broad,23,7.4*broad,.68);
      for(let j=0;j<3;j++)
        o('shell',j===1?0x78522d:accent,(13-j)*s*broad,19+j*3,0,6.4*broad,4.8,7.4,0,0,-s*.23);
      for(let i=0;i<3;i++)o('orb',gold,(10+i*2.7)*s*broad,19,6.9-i*.4,.78,.75,.68);
      if(brute)b('horn',bone,s*13*broad,23,0,s*22*broad,34,-3,2.8);
      b('leaf',accent,s*6,23,-5,s*(12+breath*2),5+move*13,-21-7*move,4,1.2);
    }
    o('shell',gold,0,13,9.6*broad,2.8,1.4,3,PI/2);
    o('orb',ink,0,13,10.7*broad,1.65,1.85,.6);
  }
  if(e.typeKey==='ngp_thunder_drum_colossus'){
    for(const s of sides){
      b('club',gold,s*8,17,-5,s*21,38,-11,1.5);
      o('club',coat,s*21,38,-11,10,10,10,PI/2);
      o('hoop',gold,s*21,38,-5.8,10,10,1);
      o('orb',bone,s*21,38,-6,9,9,1);
      o('hoop',ink,s*21,38,-4.8,5,5,1);
    }
  }
  if(bow&&kit.cast){
    // Back quiver, fletching and crossed baldric stay with the rib cage.
    b('sleeve',0x5d2d1e,3,2,-9,-15,31,-12,4);
    b('club',gold,-14,29,-12,-15,31,-12,4.3);
    b('club',0x7b3e22,-9,25,5,8,2,6,1.55);
    for(let i=-1;i<=1;i++){
      b('club',bone,-14,29,-12,-22+4*i,45-i*i*3,-14,.55);
      b('leaf',i?accent:0xac3929,-19+3*i,38-i*i*3,-14,-23+4*i,48-i*i*3,-14,1.6);
    }
  }
  if(ape){
    let x=0,y=0,z=-7;
    for(let j=1;j<=8;j++){
      const X=-j*3.1,Y=j*2.6+breath*j*.5,Z=-11-15*sin(j*.42)-walk*4;
      b('club',coat,x,y,z,X,Y,Z,3.8-j*.21);
      x=X;y=Y;z=Z;
    }
  }
  kit.push(0,(ape?32:34)+.38*breath,ape?5:tank?8:2,(tank?-.12:bow?-.03:-.17)-.11*move+.19*attack,-.78*twist,0,
    ape?.72:tank?.7:.605);
  if(scout){
    o('portrait',0xc5885c,0,0,0,10,13,11.6);
    o('hide',coat,0,-5,3,10.4,8,10);
    o('straw',0xd39b4a,0,12,-1,22,9,21,-.05,0,-.115);
    o('club',accent,0,15,-1,9,2.4,9);
    b('leaf',accent,-7,13,1,-20,28,-10,3.6,1.7);
    b('leaf',red,-7,14,1,-14,27,-13,2.3,1.4);
    for(const s of sides){
      b('club',0x69401c,s*15,6,4,s*6,-10,9,.8);
      b('lock',ink,s*9,5,1,s*11,-9,-2,2.2);
    }
  }else if(stone){
    o('basalt',0x958879,0,-1,0,13,14,13);
    o('basalt',0x514f4b,0,8,0,16,5,14);
    o('box',ink,0,1,12,10,3.5,2);
    o('box',0xb18c56,0,-2,14,2.6,5,2);
    o('box',ink,0,-9,11,7,1,1.8);
    o('leaf',gold,0,9,13,4,6,2);
  }else o(ape?'pelt':'mask',ape?coat:ink,0,0,0,10.7,13,11.5);
  if(ape){
    o('visage',0xc07951,0,-2,7,9,8,5);
    o('orb',0xd59866,0,-5,12,6.4,4.5,4);
    o('orb',0x271816,0,-3,15,3.5,1.5,1);
    o('orb',ink,0,-6,15,4,.55+attack,1.3);
    for(let i=-3;i<=3;i++)b('lock',i%2?0x432519:0x78422e,i*2,7,1,i*3.5,18-Math.abs(i)*2,-16+walk*3,3.7);
  }else if(!scout&&!stone){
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
    }else if(!stone){
      if(!scout)o('leaf',accent,s*12,-2,1,3,10,6,.2,0,.25*s);
      if(e.typeKey==='ngp_lion_fang_brute'){
        b('horn',bone,s*6,-4,12,s*12,-16,17,3.6);
        for(let i=0;i<4;i++)b('lock',i%2?coat:accent,s*10,9-4*i,3,s*(26-i*2),12-i*9,-7,5);
      }
      else if(e.typeKey==='ngp_frost_hare')b('lock',accent,s*6,14,0,s*11,37,-7,3.5);
      else if(e.typeKey==='campaign_thorn_spirit'){
        b('horn',coat,s*8,12,0,s*14,27,-4,2.4);
        b('leaf',accent,s*11,18,0,s*20,27,2,3);
      }
      else if(!bow)b('horn',guard?gold:bone,s*9,11,0,s*18,23,-4,3.6);
      else if(!scout)for(let i=0;i<3;i++)b('leaf',i%2?gold:accent,s*10,5,1,s*(21-i*2),15-i*4,-9,3);
    }
    if(stone){
      o('lamp',0xffa342,s*6,1,14,3.8,1,1,0,0,s*.17);
      continue;
    }
    const eye=ape?12:scout?10.45:11.5;
    o('orb',ink,s*4.6,1,eye,4,2.4,1.35,0,0,s*.34);
    o('lamp',ghost||guard?0x76fff2:0xffad42,s*4.6,1,eye+1.1,2.5,.83,1,0,0,s*.34);
    b('leaf',ape||scout?ink:gold,s*.8,2,eye+1,s*10,5,eye-2,1.5);
  }
  kit.pop();

  const aimX=bow?-sin(twist):0,aimZ=bow?cos(twist):0;
  const bowX=9+4*draw,bowY=10+11*draw,bowZ=20+8*draw;
  const span=13+18*draw;
  const nockX=bowX-aimX*span,nockZ=bowZ-aimZ*span;
  for(const s of sides){
    const x=s*12*broad,drive=s===1||brute?attack:0;
    const hx=bow?(s>0?bowX:nockX):x+s*(3-drive*6);
    const hy=bow?bowY:(ape?-6:s<0?-5:-1)+wind*(s>0?31:6)+drive*13;
    const hz=bow?(s>0?bowZ:nockZ):9-walk*s*10+drive*20;
    const ex=bow?x+s*(6-3*draw):x+s*(4+wind*4);
    const ey=bow?9+(s>0?10:15)*draw:7+wind*9+drive*6;
    const ez=bow?(s>0?10+4*draw:-1-6*draw):-walk*s*6-wind*9+drive*14-2;
    const r=tank?6.6:brute?5.3:ape?4.25:bow?3.12:3.35;
    b(stone?'basalt':ape&&kit.cast?'pelt':'sleeve',coat,x,22,0,ex,ey,ez,r*1.17);
    o('orb',coat,ex,ey,ez,r*.87,r*.87,r*.87);
    b(stone?'basalt':'sleeve',ape?0xa7835a:ink,ex,ey,ez,hx,hy,hz,r);
    b('club',gold,ex,ey,ez,ex*.84+hx*.16,ey*.84+hy*.16,ez*.84+hz*.16,r*1.03);
    o('orb',ape?coat:ink,hx,hy,hz,r*.89,r,r*.94);
    if(tank){
      o(stone?'basalt':'shell',0x61544e,hx,hy,hz,9.4,10,9.7,PI/2);
      for(let i=-1;i<=1;i++)o('rock',gold,hx+3*i,hy+2,hz+5.5,1.8,3,2);
      o('lamp',0xffa548,hx,hy,hz+9,1.2,4,1.6);
    }else for(let j=-1;j<=1;j++)
      o('orb',ape?0x8b5433:0x574335,hx+j*r*.4,hy+.1,hz+.74*r,r*.26,r*.53,r*.35);
    if(s<0||tank)continue;
    if(bow){
      // The grip, both tips and the arrow are in the same local plane.
      const tx=hx-5*aimX,tz=hz-5*aimZ;
      if(kit.cast)o('bow',0x99532e,tx,hy,tz,1.55,24,4.9,0,-twist);
      for(const side of sides){
        if(!kit.cast){
          b('club',gold,hx,hy,hz,hx,hy+side*13,hz+3,1.4);
          b('club',coat,hx,hy+side*13,hz+3,tx,hy+side*24,tz,1.25);
        }
        b('club',bone,tx,hy+side*24,tz,e.shotFired?tx:nockX,hy,e.shotFired?tz:nockZ,.29);
      }
      if(!e.shotFired){
        b('club',bone,nockX,hy,nockZ,nockX+aimX*35,hy,nockZ+aimZ*35,.43);
        b('spike',gold,nockX+aimX*34,hy,nockZ+aimZ*34,nockX+aimX*39,hy,nockZ+aimZ*39,1.5);
      }
    }else{
      kit.push(hx,hy,hz,.28-wind*.99+attack*1.69,0,-.21);
      o('club',ape?0x814326:ink,0,4,0,1.54,62,1.54);
      o('club',gold,0,23,0,2.35,4,2.35);
      if(ghost)o('lamp',accent,0,30,0,5,6,5);
      else if(ape){
        o('shell',0xb37c3a,0,31,0,4,7,4);
        o('club',ink,0,27,0,4.1,1.7,4.1);
      }
      else b('leaf',bone,0,23,0,0,48,0,4,1.7);
      kit.pop();
    }
  }
  kit.pop();
  return (ghost?102:ape?85:bow?102:93)*size;
}
