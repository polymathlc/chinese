import {fitSage,poseLeg} from './stride.js';
import * as T from './three.min.js';
import {finishSage,crown,skirt} from './regalia.js';

const {sin,cos,PI}=Math, up=new T.Vector3(0,1,0);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const vec=(...v)=>new T.Vector3(...v);

async function readSage(){
  const [response,map]=await Promise.all([
    fetch(new URL('sage.bin',import.meta.url)),
    new T.TextureLoader().loadAsync(new URL('sage.webp',import.meta.url).href)
  ]);
  if(!response.ok)throw Error('Sage geometry unavailable');
  map.colorSpace=T.SRGBColorSpace;
  map.flipY=false;
  map.anisotropy=4;
  const bytes=await response.arrayBuffer(),size=new DataView(bytes).getUint32(0,true);
  const layout=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
  let offset=4+((size+3)&~3);
  const shapes={};
  for(const [key,[n,count]] of Object.entries(layout)){
    const g=shapes[key]=new T.BufferGeometry();
    const v=new Int16Array(bytes,offset,n*8);
    offset+=v.byteLength;
    for(const [attr,width,start,den] of [['position',3,0,3000],['normal',3,3,32767],['uv',2,6,32767]]){
      const a=new Float32Array(n*width);
      for(let i=0;i<n;i++)for(let k=0;k<width;k++)a[i*width+k]=v[i*8+start+k]/den;
      g.setAttribute(attr,new T.BufferAttribute(a,width));
    }
    g.setIndex(new T.BufferAttribute(new Uint16Array(bytes,offset,count),1));
    offset+=(count+count%2)*2;
  }
  return {map,shapes};
}

export async function createHero(scene){
  const {map,shapes}=await readSage();
  const {suit:armor,staff:weapon,wind:scarf}=finishSage(shapes,map);
  const bones={}, pivots={root:vec()};
  const root=bones.root=new T.Group();
  scene.add(root);
  function joint(name,parent,x,y,z){
    const pivot=pivots[name]=vec(x,y,z);
    const mesh=bones[name]=new T.Mesh(shapes[name].translate(-x,-y,-z),armor);
    mesh.name=name;
    mesh.position.copy(pivot).sub(pivots[parent]);
    mesh.castShadow=true;
    bones[parent].add(mesh);
  }
  joint('pelvis','root',0,4,0);
  joint('chest','pelvis',0,4.38,0);
  joint('tail','pelvis',-.4,3.88,-.57);
  joint('head','chest',0,6.67,0);
  joint('silk','chest',-.9,6.6,-.38);
  for(const s of [-1,1]){
    const k=s<0?'L':'R';
    joint('arm'+k,'chest',s*1.18,5.84,0);
    joint('fore'+k,'arm'+k,s*1.61,4.98,.06);
    joint('hand'+k,'fore'+k,s>0?2.2:-1.2,s>0?6.04:4.53,.85);
  }

  fitSage(shapes,bones,joint);

  // The scalloped end caps slide on a telescoping core and never stretch.
  const staff=new T.Group();
  scene.add(staff);
  const shaft={};
  for(const key of ['shaft','butt','tip']){
    const g=shapes[key].translate(-2.206,-6.1,-.85).rotateZ(.112);
    const mesh=shaft[key]=new T.Mesh(g,weapon);
    mesh.castShadow=true;
    staff.add(mesh);
  }
  const plumes=crown(bones.head),panels=skirt(bones.pelvis);
  const grip=vec(), tip=vec(), axis=vec(), target=vec(), idle=vec();
  let heading=0,stride=0,pace=0,lag=0,lagSpeed=0,settle=0,landing=0;
  const lastPosition=vec();
  function pose(p,state,time,dt,aim,flying,contact,mark){
    const b=bones, reduced=state.reducedMotion;
    if(reduced)time=0; // Stop idle tail and silk oscillation as well as secondary wind.
    const art=p.staffArt,whirl=art?.id==='spin',quake=art?.id==='stun',pull=art?.id==='pull';
    const charge=art?smooth(art.time/art.wind):0;
    const recover=art?smooth((art.duration-art.time)/(whirl?.17:pull?.23:.28)):0;
    const power=charge*recover;
    const turns=whirl?clamp((art.time-art.wind)/1.2)*6*PI:0;
    // Plant, hoist, then accelerate the ferrule into the courtyard.
    const phase=art?clamp(art.time/art.wind):0;
    const fall=quake?smooth((phase-.61)/.39):0;
    const jump=quake?smooth(phase/.59)*(1-fall):0;
    const brace=quake?fall*smooth((art.duration-art.time)/.20):0;
    const draw=pull?smooth((art.time-art.wind)/.37):0;
    const coil=pull?(1-draw)*charge:0;
    const speed=Math.hypot(p.vx,p.vy);
    const attack=p.isAttacking, mode=p.activeRuyiContactProfile?.mode;
    const spin=mode==='ring',slam=mode==='slam',thrust=mode==='thrust';
    const t=attack?clamp(1-p.attackDuration/p.attackMaxDuration):0;
    const at=p.activeAttackContactAt||.5;
    const wind=smooth(t/at),follow=smooth((t-at-.035)/(.965-at));
    const extension=slam?smooth((t/at-.62)/.37):smooth((t/at-.3)/.68);
    const reach=art?power:spin?smooth(t/.12)*(1-smooth((t-.9)/.1)):extension*(1-smooth((t-at-.04)/(.96-at)));
    const load=sin(PI*wind), strike=wind*(1-follow), sweep=sin(PI*t);
    const dash=p.isDashing?clamp(1-p.dashDuration/p.dashMaxDuration):0;
    const flip=sin(dash*PI),cast=p.isCastingSpell?sin(PI*p.castSpellDuration/p.castSpellMaxDuration):0;
    const release=p.isSpecialActive?sin(PI*(1-p.specialDuration/p.specialMaxDuration)):0;
    const moving=speed>5&&!dash;
    pace+=((moving?1:0)-pace)*(1-Math.exp(-dt*18));
    // Advance footfalls by distance, even with speed boons. Limit the step
    // when a new chamber or a dash relocates the hero between frames.
    const distance=Math.hypot(p.x-lastPosition.x,p.y-lastPosition.z);
    const size=(p.isAwakened?19:16)*.96;
    if(moving)stride+=Math.min(distance,speed*dt)*.42/(3.26*size);
    const beat=2*PI*stride;
    lastPosition.set(p.x,0,p.y);
    const walk=cos(beat+.24)*pace,breath=reduced?0:sin(time*2.8);
    const swing=spin?contact.angle-p.attackAngle:thrust?0:slam?-.32*load:1.6*load-1.3*sin(PI*follow);
    let angle=attack||p.isSpecialActive?p.attackAngle:moving?Math.atan2(p.vy,p.vx):aim;
    if(dash)angle=Math.atan2(p.dashTargetY-p.dashStartY,p.dashTargetX-p.dashStartX);
    const yaw=PI/2-(art?art.angle:angle);
    const turn=Math.atan2(sin(yaw-heading),cos(yaw-heading));
    heading+=turn*(1-Math.exp(-dt*(attack?32:16)));
    // Damped follow-through for the silk, tail and neck after a turn.
    const tension=reduced?0:Math.max(-.85,Math.min(.85,turn*.55+(spin?.85:.37*swing)));
    lagSpeed+=(105*(tension-lag)-15*lagSpeed)*dt;
    lag+=lagSpeed*dt;
    // Let the hips settle under the slam. Contact and active frames
    // still come exclusively from the simulation.
    const weight=quake?brace:slam?strike:0;
    if(dt){
      landing+=((reduced?0:weight)-landing)*(1-Math.exp(-dt*30));
      settle+=(landing-settle)*(1-Math.exp(-dt*12));
    }
    const followThrough=landing-settle;
    root.scale.setScalar(size);
    root.position.set(p.x,0,p.y);
    const drive=thrust?.63*strike:.34*strike+.28*power;
    b.pelvis.position.z=drive-.26*load+.14*pace;
    b.pelvis.position.x=.085*sin(beat)*pace-.12*strike;
    root.rotation.y=heading+(spin?-swing:0);
    const lift=slam?1.8*load:0;
    const stance=4.46-(.23-.055*cos(beat*2+.52))*pace-.39*strike-.21*load-.32*followThrough+.018*breath;
    b.pelvis.position.y=stance+lift+flip*3.1;
    b.pelvis.rotation.set(reduced?flip*.48:dash*PI*2,-.115*walk+.22*swing*(spin?0:1),0);
    b.chest.rotation.set(.21*pace+.31*strike-.27*load+.03+.03*breath+.27*followThrough,.24*walk+(spin?0:.65*swing)-.55*strike-.5*release-.11,-.18*strike-.055*walk);
    b.head.rotation.set(-.23-.17*pace+.05*breath-.14*strike,-b.chest.rotation.y*.55+.16*lag,.035*breath-.1*followThrough);
    b.tail.rotation.set(.22*sin(time*4)+pace*.46,.42*sin(time*3.2)+.44*walk-.56*sweep-lag*.76,.22*sin(time*3.2));
    b.silk.rotation.set(.25*sin(time*4),-.55*pace-.15+.19*sin(time*4.5)+.52*sweep-lag,.16*sin(time*5)-.24*pace);
    b.armL.rotation.set(-.68*walk-.53*sweep-1.68*cast-.54*flip-.08-.1*load,.1,-.15-.6*sweep-.17*strike);
    b.foreL.rotation.x=.19-.55*pace-.99*cast-.55*load;
    b.armR.rotation.set(.39*walk-.84*strike-.95*release-.48*cast-.63*load,-.18-.65*strike,.055+.36*load);
    b.foreR.rotation.set(.46+.26*pace+.68*strike-.92*load-.37*cast,-.08-.31*strike,.23);
    b.handR.rotation.x=-.95*reach;
    const crouch=quake?.72*brace:pull?.41*coil:.58*power;
    b.pelvis.position.y-=crouch;
    if(art){
      // Load the back leg, turn the hips before the shoulders, and let the
      // staff follow through at the same instants used by the damage pulses.
      const sweep=reduced?0:turns;
      root.rotation.y-=sweep;
      b.pelvis.position.y+=jump*(reduced?0:1.17);
      b.pelvis.rotation.y+=power*(whirl?-.35:.26);
      b.chest.rotation.x+=quake?-.36*jump+.72*brace:pull?.26*coil-.21*draw*power:.13*power;
      b.chest.rotation.y+=whirl?power*(.45+.22*sin(sweep)):-.25*power;
      if(pull&&!reduced){
        const torque=1.18*coil-.62*draw*power;
        b.pelvis.rotation.y+=torque*.48;
        b.chest.rotation.y+=torque*.75;
        b.head.rotation.y-=torque*.68;
        b.silk.rotation.y+=torque*.68;
        b.tail.rotation.y-=torque*.85;
      }
      b.head.rotation.x-=.24*power;
      b.armR.rotation.x-=quake?2.65*jump+1.03*brace:pull?1.32*power+.39*coil:power*1.24;
      b.armR.rotation.z+=pull?.88*coil+.18*power:power*(whirl?.84:.24);
      b.foreR.rotation.x-=.78*power;
      b.armL.rotation.x-=jump*2.16+(quake?brace:pull?1.14*power+.51*coil:.9*power);
      b.armL.rotation.z-=power*(pull?1.2:.81);
      b.tail.rotation.y+=whirl?power*1.3:jump;
      b.silk.rotation.y-=power*(whirl?1.36:.6);
    }
    for(const s of [-1,1]){
      poseLeg(b,s<0?'L':'R',s,stride+(s<0?.5:0),pace,stance-crouch,
        drive-.26*load,strike+.76*power,flip+(reduced?0:jump*.4));
    }
    // The crown tips flex behind a turn while the free end of the scarf
    // rolls along its length. The circlet and neck stay rigid.
    scarf.value.set(time*6.2,pace*.74+lag,reduced?0:1);
    plumes(time,pace,lag+.27*power,landing,reduced);
    panels(time,pace,lag,whirl?power:.35*reach,reduced);
    root.updateMatrixWorld();
    grip.set(.02,.06,0).applyMatrix4(b.handR.matrixWorld);
    staff.position.copy(grip);
    const back=(5.65-3.55*reach)*size;
    idle.set(.22+.26*pace+.03*breath,.95,-.18-.65*pace-.08*lag).normalize().applyQuaternion(root.quaternion);
    if(slam&&load)idle.lerp(vec(.14,.72,-1.3).normalize().applyQuaternion(root.quaternion),load).normalize();
    if(dash&&!reduced)idle.applyAxisAngle(vec(1,0,0).applyQuaternion(root.quaternion),dash*PI*2);
    axis.copy(idle);
    let front=3.9*size;
    if(attack&&contact){
      const a=spin?contact.angle:p.attackAngle-swing;
      target.set(p.x+cos(a)*(contact.reach+18),slam?4:thrust?49:54,p.y+sin(a)*(contact.reach+18));
      if(spin||Math.abs(t-at)<.06)target.set(contact.endX,target.y,contact.endY);
      target.sub(grip);
      front+=(target.length()-front)*reach;
      if(slam)front+=72*load*(1-reach);
      axis.lerp(target.normalize(),reach).normalize();
    }
    if(art){
      const a=art.angle+(reduced?0:turns);
      if(whirl)target.set(p.x+cos(a)*art.radius,49+13*sin(turns),p.y+sin(a)*art.radius);
      else if(quake){
        if(mark?.art===art)target.set(mark.x,2-16*mark.depth,mark.z);
        else target.set(p.x+cos(a)*84,2,p.y+sin(a)*84);
      }else{
        // A broad hook narrows to the chest as the victims arrive.
        const hook=a+(reduced?0:-1.48+draw*3.54),radius=82+116*coil;
        target.set(p.x+cos(hook)*radius,50+72*draw,p.y+sin(hook)*radius);
      }
      target.sub(grip);
      const d=target.length();
      if(quake){
        const hoist=smooth(phase/.59),down=clamp((phase-.6)/.4);
        const pitch=2.02+(Math.asin(target.y/d)-2.02)*down**1.8;
        const yaw=Math.atan2(target.z,target.x);
        const release=1-smooth((art.duration-art.time)/.2);
        const angle=pitch+(PI/2-pitch)*release;
        axis.lerp(target.set(cos(yaw)*cos(angle),sin(angle),sin(yaw)*cos(angle)),
          hoist*(1-release*release)).normalize();
        front+=(d-front)*brace+74*jump;
      }else{
        axis.lerp(target.normalize(),power).normalize();
        front+=(d-front)*power;
      }
    }
    if(flying){
      staff.position.set(flying.x,48,flying.y);
      axis.set(cos(flying.spinRotation),.1,sin(flying.spinRotation)).normalize();
      front=68;
    }
    // Rest the ferrule above the ground when the hand drops during a step.
    // Only the rear section shortens. The simulation owns the striking tip.
    const rear=flying?68:axis.y>.1?Math.max(0,Math.min(back,(grip.y-1)/axis.y)):back;
    staff.quaternion.setFromUnitVectors(up,axis);
    const thickness=size*(p.weaponStyle==='titan'?1.8:1.12);
    shaft.shaft.scale.set(thickness,(rear+front)/9.5,thickness);
    shaft.tip.scale.set(thickness,size,thickness);
    shaft.butt.scale.copy(shaft.tip.scale);
    shaft.shaft.position.y=front-3.83*shaft.shaft.scale.y;
    shaft.tip.position.y=front-3.83*size;
    shaft.butt.position.y=5.67*size-rear;
    weapon.color.setHex(p.hasRuyiStaff?0xffefb4:0xe8dbce);
    weapon.emissive.setHex(p.hasRuyiStaff?0xff9a15:0xe47f27).multiplyScalar((p.hasRuyiStaff ? .045 : .018)+.52*reach+(flying ? .45 : 0));
    armor.emissive.setHex(p.isAwakened?0x713107:0x080403);
    tip.copy(staff.position).addScaledVector(axis,front);
    return {tip,grip:flying?staff.position:grip,reach,front};
  }
  return {root,staff,pose};
}
