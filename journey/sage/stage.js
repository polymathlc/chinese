import {loadCast} from './cast.js';
import * as T from './three.min.js';
import {drawMyth,identity} from './myths.js';
import {createFracture} from './stone.js';
import {createEffects} from './effects.js';
import {createHero} from './hero.js';
import {batch,creature} from './creatures.js';
import {courtyard,radial} from './arena.js';

const depth=.69,vertical=Math.sqrt(1-depth*depth),focus=44;
const {PI}=Math;
export async function createStage(canvas){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  const surface=renderer.domElement;
  surface.id='sage-stage';
  surface.hidden=true;
  surface.setAttribute('aria-hidden','true');
  canvas.before(surface);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,5500);
  scene.background=new T.Color(0x0c1924);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const key=new T.DirectionalLight(0xffdfad,2.7);
  key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-960,right:960,top:960,bottom:-960,near:10,far:3800});
  key.shadow.normalBias=1.2;
  key.shadow.bias=-.00025;
  key.shadow.radius=2;
  const rim=new T.DirectionalLight(0xffb055,2.25);
  rim.position.set(1,1,-2);
  scene.add(new T.HemisphereLight(0xd9edff,0xbe998c,1.55),rim,key,key.target);
  let hero;
  try {
    [hero]=await Promise.all([createHero(scene),loadCast().catch(e=>{
      console.warn('Using built-in character meshes',e);
    })]);
  } catch(error) {
    // Incomplete asset loads must leave the original canvas usable.
    renderer.dispose();
    surface.remove();
    throw error;
  }
  const soft=radial(),ground=courtyard(scene,soft),kit=batch(scene,3600);
  const effects=createEffects(scene,kit),fracture=createFracture(scene,kit,soft);
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:soft,color:0x080615,transparent:true,opacity:.94,depthWrite:false
  }),96);
  shadows.frustumCulled=false;
  scene.add(shadows);
  const blob=new T.Object3D();
  blob.rotation.x=-PI/2;
  function shadow(x,z,r){
    blob.position.set(x,1,z);
    blob.scale.set(r*3.4,r*2.55,1);
    blob.updateMatrix();
    shadows.setMatrixAt(shadows.count++,blob.matrix);
  }
  const ring=new T.Mesh(new T.RingGeometry(34,35.7,72),new T.MeshBasicMaterial({color:0xffd77a,transparent:true,opacity:.82}));
  ring.rotation.x=-PI/2;
  scene.add(ring);
  const shine=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xffaa27,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  scene.add(shine);
  const trail=[],seen=new Set(),models=new Map(),bars=[];
  let zoomFactor=1.12,previousTime=-1,quality=1,lastFrame=0,slow=0;
  let lastPlayerForm='',changedAt=-2,previousChamber,trailChapter;
  const api={depth,focus,renderer,hero,seen,models,drawn:effects.drawn,active:false,zoom:()=>zoomFactor,
    clearFracture(){fracture(null)},
    hide(){fracture(null);surface.hidden=true;api.active=false;trail.length=0;},
    render({w,h,x,y,zoom,p,state,time,aim,foes,floor,shot,contact,paused,clones,spells,missiles,guardian,kite,loot,gourd}){
      const dt=paused?0:Math.max(0,Math.min(.05,time-previousTime));
      // Keep the last GPU image while a question or menu owns the screen.
      if(paused&&api.active&&previousChamber===foes&&time===previousTime&&camera.right===w/(2*zoom)&&camera.top===h/(2*zoom)
        && camera.position.x===x && camera.position.z===y+vertical*2600) return;
      if(time<previousTime||trailChapter!==state.chamberIndex||state.reducedMotion)trail.length=0;
      trailChapter=state.chamberIndex;
      previousChamber=foes;
      const stamp=performance.now();
      if(!paused&&lastFrame&&stamp-lastFrame>26)slow++;
      else slow=Math.max(0,slow-1);
      if(slow>22&&quality===1){
        quality=.8;
        renderer.shadowMap.enabled=false;
        scene.traverse(o=>{if(o.material)o.material.needsUpdate=true});
      }
      lastFrame=stamp;
      previousTime=time;
      const scale=Math.min(devicePixelRatio,1.5,Math.sqrt(2300000/(w*h)))*quality;
      const bw=Math.round(w*scale),bh=Math.round(h*scale);
      if(surface.width!==bw||surface.height!==bh)renderer.setSize(bw,bh,false);
      const hw=w/(2*zoom),hh=h/(2*zoom);
      if(camera.right!==hw||camera.top!==hh){
        Object.assign(camera,{left:-hw,right:hw,top:hh,bottom:-hh});
        camera.updateProjectionMatrix();
      }
      camera.position.set(x,depth*2600,y+vertical*2600);
      camera.lookAt(x,0,y);
      const sx=Math.round(p.x/32)*32,sz=Math.round(p.y/32)*32;
      key.position.set(sx-720,1300,sz+670);
      key.target.position.set(sx,0,sz);
      const mark=fracture(p,time,state.chamberIndex,state.reducedMotion);
      ground(floor,time,state.reducedMotion,mark);
      shadows.count=0;
      shadow(p.x,p.y,35);
      ring.position.set(p.x,1.4,p.y);

      const form=state.playableHero==='erlang'?'erlang':p.isTransformed?
        (p.activeTransformationForm==='ape'?'titan':p.activeTransformationForm):'';
      if(form!==lastPlayerForm){
        changedAt=time;
        lastPlayerForm=form;
        trail.length=0;
      }
      hero.root.visible=!form;
      hero.staff.visible=!form||!!shot;
      const pose=hero.pose(p,state,time,dt,aim,shot,contact,mark);
      api.pose=pose;
      const wind=p.staffArt?.id==='pull',slam=p.staffArt?.id==='stun';
      shine.visible=(!form&&pose.reach>.05)||!!shot;
      let tint=0xffcd55;
      if(form)tint=drawMyth(kit,form,p,p,time,dt,aim,state.reducedMotion);
      api.form=form||'wukong';
      ring.material.color.setHex(p.isAwakened?0xff793a:tint);
      shine.material.color.set(slam?0xffbd53:p.staffArt?.color||0xffaa27);
      shine.position.copy(pose.tip);
      shine.scale.setScalar(shot?49:84*pose.reach);
      if(dt>0){
        // Only paint the descending strike. Replaying the lift out of the
        // crater would leave a second apparent contact in the air.
        const stroke=!slam||(p.staffArt.time>.23&&!p.staffArt.hits);
        if(shine.visible&&stroke&&!state.reducedMotion)
          trail.push({t:time,point:pose.tip.clone(),hand:pose.grip.clone(),wind,slam});
        while(trail.length&&time-trail[0].t>.115)trail.shift();
      }
      seen.clear();models.clear();bars.length=0;
      for(const e of foes){

        seen.add(e);
        const myth=e.isBoss||e.isHound;
        const margin=myth?380:150;
        if(Math.abs(e.x-x)>hw+margin||Math.abs(e.y-y)*depth>hh+margin)continue;
        if(myth){
          const id=identity(e);
          drawMyth(kit,id,e,p,time,dt,aim,state.reducedMotion);
          models.set(e,id);
        }
        const height=myth?0:creature(kit,e,p,time,state.reducedMotion,dt);
        shadow(e.x,e.y,e.radius);
        if(!e.isDying&&!myth&&!e.isAlly)bars.push({e,height});
      }
      for(const clone of clones){
        drawMyth(kit,'clone',clone,p,time,dt,aim,state.reducedMotion);
        shadow(clone.x,clone.y,17);
      }
      effects.begin(time,state.reducedMotion);
      for(const e of foes){
        if(e.isBoss)effects.warning(e);
        if(!e.isSubdued&&!e.isDying)effects.status(e);
      }
      effects.staff(p,loot,mark,pose.tip);
      if(gourd.glow>0){
        for(let i=0;i<3;i++)effects.arc(p.x,p.y,44-i*6,(.7-gourd.glow)*126+i*11,0x54ffa7,gourd.glow,7,0,2*PI,23);
      }
      for(const q of missiles)if(q!==shot)effects.projectile(q);
      if(shot)effects.drawn.add(shot);
      for(const fx of spells)effects.effect(fx);
      effects.guardian(guardian,p);
      const morph=(time-changedAt)/.52;
      if(morph<1&&!state.reducedMotion){
        for(let j=0;j<3;j++)effects.arc(p.x,p.y,54+30*morph,5,tint,1-morph,10,j*2+morph*9,j*2+3+morph*9,45,130);
      }
      if(p.isManifested||p.formBarrier>0||p.isAwakened)effects.arc(p.x,p.y,52,4,tint,.6,9,0,PI*2,79);
      if(kite){
        const {add:o}=kit;
        o('rock',0xce8f3d,kite.x,70,kite.y,9,11,24);
        for(const side of [-1,1])o('leaf',0xffc675,kite.x+side*21,70,kite.y,9,20,4,0,0,side*(1.4+.37*Math.sin(time*11)));
      }
      effects.finish();
      kit.flush();
      shadows.instanceMatrix.needsUpdate=true;
      renderer.render(scene,camera);
      surface.hidden=false;
      api.active=true;
    },
    overlay(ctx){
      ctx.save();
      ctx.scale(1,1/depth);
      for(const {e,height} of bars){
        const w=40,x=e.x-w/2,y=e.y*depth-height*vertical-4;
        if(e.isAttacking && !e.shotFired && !e.isKnockedDown){
          const zone=e.behavior==='aoe_ghost'?160:e.behavior==='mini_boss_golem'?120:e.behavior==='mini_boss_commander'?125:0;
          if(zone){
            ctx.strokeStyle='#ff8448';
            ctx.lineWidth=1.5;
            ctx.fillStyle='#da411125';
            ctx.beginPath();ctx.ellipse(e.x,e.y*depth,zone,zone*depth,0,0,PI*2);
            ctx.fill();ctx.stroke();
          }
        }
        ctx.fillStyle='#130d12e0';ctx.fillRect(x-1,y-1,w+2,6);
        ctx.fillStyle=e.hurtTimer>0?'#ffb877':'#dd4938';ctx.fillRect(x,y,w*e.hp/e.maxHp,3);
        ctx.fillStyle='#ffd0a388';ctx.fillRect(x,y,w*e.hp/e.maxHp,1);
        if(e.isAttacking||e.intent?.windup){
          ctx.fillStyle='#ffbb54';ctx.fillRect(x,y+5,w*(1-(e.intent?e.intent.windup/e.intent.time:e.attackDuration/e.attackMaxDuration)),2);
        }
      }
      const line=(point,k,hand)=>ctx.lineTo(point.x*k+hand.x*(1-k),(point.z*depth-point.y*vertical)*k+(hand.z*depth-hand.y*vertical)*(1-k));
      ctx.globalCompositeOperation='lighter';
      for(let i=1;i<trail.length;i++){
        const a=trail[i-1],b=trail[i];
        if(a.point.distanceToSquared(b.point)>190**2)continue;
        for(const j of [.35,.86,.98]){
          const fade=b.slam?Math.max(0,1-(previousTime-b.t)/.09):1;
          ctx.fillStyle=(b.wind?'rgba(95,220,212,':'rgba(255,155,44,')+(i/trail.length*j*.53*fade)+')';
          ctx.beginPath();line(a.point,j,a.hand);line(a.point,1,a.hand);
          line(b.point,1,b.hand);line(b.point,j,b.hand);ctx.fill();
        }
      }
      ctx.restore();
    }
  };
  canvas.addEventListener('wheel',e=>{
    if(!api.active||e.ctrlKey)return;
    e.preventDefault();
    zoomFactor=Math.min(2.6,Math.max(.7,zoomFactor*Math.exp(-e.deltaY*.001)));
  },{passive:false});
  surface.addEventListener('webglcontextlost',()=>{api.hide();window.sageStage=null});
  return api;
}
