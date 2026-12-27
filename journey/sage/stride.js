// The packed sculpture was posed on a stand. Refit the rigid parts once
// in bind space. All distances here are local to the model, never colliders.
import * as T from './three.min.js';

const thigh=2.17,calf=2.05,sole=.42;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);

// Keep complete pieces of the embossed boot together at the ankle seam.
// The long greave and the boot overlap inside the cuff. No triangles are cut.
function splitBoot(g){
  const index=g.index.array,y=g.attributes.position;
  const links=new Uint16Array(y.count),top=new Float32Array(y.count);
  for(let i=0;i<links.length;i++)links[i]=i;
  function find(i){
    while(links[i]!==i)i=links[i]=links[links[i]];
    return i;
  }
  for(let i=0;i<index.length;i+=3){
    const a=find(index[i]);
    links[find(index[i+1])]=a;
    links[find(index[i+2])]=a;
  }
  for(let i=0;i<links.length;i++){
    const j=find(i);
    top[j]=Math.max(top[j],y.getY(i));
  }
  const foot=[],leg=[];
  for(let i=0;i<index.length;i+=3){
    const part=top[find(index[i])]<1.06?foot:leg;
    part.push(index[i],index[i+1],index[i+2]);
  }
  const boot=g.clone();
  g.setIndex(leg);
  return boot.setIndex(foot);
}

export function fitSage(shapes,bones,joint){
  const {pelvis,chest,head,silk}=bones;
  pelvis.geometry.scale(.83,.95,.83);
  chest.geometry.scale(.87,1.06,.86);
  head.scale.setScalar(.715);
  head.position.set(0,2.55,.12);
  silk.position.set(-.72,2.38,-.34);
  silk.geometry.scale(.93,.93,.86);
  bones.tail.position.set(-.33,-.1,-.48);
  for(const s of [-1,1]){
    const k=s<0?'L':'R';
    shapes['boot'+k]=splitBoot(shapes['shin'+k]);
    joint('hip'+k,'pelvis',s*.52,4,0);
    joint('shin'+k,'hip'+k,s*.88,2.5,-s*.105);
    joint('boot'+k,'shin'+k,s*.99,.83,-s*.105);
    const hip=bones['hip'+k],shin=bones['shin'+k],boot=bones['boot'+k];
    // Straighten the cast's splayed thighs along their new joint axes.
    hip.geometry.applyMatrix4(new T.Matrix4().set(
      .94,.2256*s,0,0, 0,thigh/1.5,0,0, 0,.092,.95,0, 0,0,0,1));
    hip.position.x=s*.79;
    shin.position.set(0,-thigh,0);
    shin.geometry.applyMatrix4(new T.Matrix4().set(
      .85,.056*s,0,0, 0,calf/1.67,0,0, 0,0,.93,0, 0,0,0,1));
    boot.position.set(0,-calf,0);
    boot.geometry.scale(.91,1,1.06);

    // Extend the sleeve below the shoulder plate, keeping the elbow and
    // the wrist on their original center lines, including the bent staff arm.
    const arm=bones['arm'+k],fore=bones['fore'+k],hand=bones['hand'+k];
    arm.position.set(s*1.01,1.6,0);
    const p=arm.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),w=smooth(clamp((-y+.08)/.94));
      p.setXYZ(i,.79*p.getX(i)-s*.09*w,y*.89-.61*w,.83*p.getZ(i));
    }
    fore.position.set(s*.25,-1.375,.05);
    const axis=hand.position.clone().normalize();
    const {x,y,z}=axis, extension=(s>0?1.09:1.42)-.85;
    const stretch=new T.Matrix4().makeScale(.85,.85,.85);
    for(const [i,a] of [x,y,z].entries())for(const [j,b] of [x,y,z].entries())
      stretch.elements[4*i+j]+=extension*a*b;
    fore.geometry.applyMatrix4(stretch);
    hand.position.applyMatrix4(stretch);
    hand.geometry.scale(.89,.89,.89);
  }
}

// During stance the foot travels backwards by the distance covered by
// the root. Quintic recovery carries the toe past the planted foot.
export function footfall(cycle,span){
  const t=cycle-Math.floor(cycle);
  if(t<.42)return span*(1-2*t/.42);
  // Match ground speed at both ends of the swing. A zero-tangent
  // interpolation here would drag a still-loaded boot forwards.
  const u=(t-.42)/.58;
  return span*(1+2*(u*u*u*(10-15*u+6*u*u)-t)/.42);
}
export function clearance(cycle){
  const t=cycle-Math.floor(cycle);
  return t<=.42?0:Math.sin(Math.PI*(t-.42)/.58)**2;
}

// Remove the small fore/aft motion caused by the pelvis counter-turn.
function hipOffset(b,k){
  return b['hip'+k].position.x*Math.sin(b.pelvis.rotation.y);
}

export function poseLeg(b,k,s,cycle,pace,height,drive,brace,flip){
  const swing=clearance(cycle)*pace;
  const z=footfall(cycle,1.63)*pace-s*(.59+.48*brace)*(1-pace)-drive
    +hipOffset(b,k);
  const h=height-sole-.84*swing;
  const length=Math.min(thigh+calf,Math.max(.25,Math.hypot(h,z)));
  const bend=Math.acos(Math.max(-1,Math.min(1,(length*length-thigh*thigh-calf*calf)/(2*thigh*calf))));
  const pitch=-Math.atan2(z,h)-Math.atan2(calf*Math.sin(bend),thigh+calf*Math.cos(bend));
  const hip=b['hip'+k];
  hip.rotation.set(pitch-.52*flip,s*.08*(1-pace)-b.pelvis.rotation.y,0,'YXZ');
  b['shin'+k].rotation.x=bend+1.05*flip;
  b['boot'+k].rotation.x=-pitch-bend+.49*swing;
}
