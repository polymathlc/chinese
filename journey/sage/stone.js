import * as T from './three.min.js';
import {readPack} from './cast.js';
const {sin,cos,PI,max,min}=Math;
const clamp=x=>max(0,min(1,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));

// One impact at a time. All positions are in arena coordinates, independent
// of player motion and camera shake. No actors, collision or save fields.
export function createFracture(scene,kit,soft){
  const rock=[],matrix=new T.Object3D(),color=new T.Color();
  const names=['crag','shale','wedge'];
  readPack(new URL('./stone.glb',import.meta.url),names.join(' ')).then(({shapes,map})=>{
    const surface=new T.MeshPhongMaterial({map,shininess:5,specular:0x18161a});
    for(const name of names){
      const mesh=new T.InstancedMesh(shapes[name],surface,48);
      mesh.name=name;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.frustumCulled=false;
      mesh.visible=false;mesh.count=0;
      scene.add(mesh);rock.push(mesh);
    }
  }).catch(()=>console.warn('Using built-in rubble for Quake'));
  function place(i,x,y,z,w,h,d,rx,ry,rz,shade){
    const mesh=rock[i%3];
    if(!mesh){
      kit.add('rock',shade,x,y,z,w,h,d,rx,ry,rz);
      return;
    }
    matrix.position.set(x,y,z);
    matrix.rotation.set(rx,ry,rz,'YXZ');
    matrix.scale.set(w,h,d);
    matrix.updateMatrix();
    mesh.setColorAt(mesh.count,color.setHex(shade));
    mesh.setMatrixAt(mesh.count++,matrix.matrix);
  }
  const dust=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false}),30);
  dust.frustumCulled=false;
  scene.add(dust);
  function cloud(x,z,t){
    const u=clamp(t/.86);
    dust.visible=u<1;
    if(!dust.visible)return;
    dust.material.opacity=.55*(1-u)**2;
    dust.count=0;
    for(let i=0;i<30;i++){
      const a=i*2.4,drift=1-(1-u)**3;
      const r=48+drift*(58+64*sin(i*39)**2);
      const w=(72+86*drift)*(.55+.52*sin(i*19)**2);
      matrix.position.set(x+cos(a)*r,4+u*57*cos(i*17)**2,z+sin(a)*r);
      matrix.rotation.set(-.81,0,0);
      matrix.scale.set(w,w*(.43+.48*u),1);
      matrix.updateMatrix();
      dust.setColorAt(i,color.setHex(i%3?0xbc9876:0x795f53));
      dust.setMatrixAt(dust.count++,matrix.matrix);
    }
    dust.instanceMatrix.needsUpdate=dust.instanceColor.needsUpdate=true;
  }
  // Share the dust batch between the rush of air and the settling grit.
  function eddy(p,art){
    const phase=clamp(art.time/art.wind),t=clamp((art.time-art.wind)/.41);
    dust.visible=true;
    dust.material.opacity=.31*phase*clamp((art.duration-art.time)/.18);
    dust.count=0;
    for(let i=0;i<30;i++){
      const a=art.angle+i*2.4+phase*.74+t*(2.5+t*1.8);
      const r=(58+(art.radius-58)*(1-t)**2)*(.58+.34*sin(i*12)**2);
      matrix.position.set(p.x+cos(a)*r,6+sin(i*19)**2*(12+t*82),p.y+sin(a)*r);
      matrix.rotation.set(-.81,0,-a-PI/2);
      matrix.scale.set(90+r*.38,37+sin(i*17)**2*44,1);
      matrix.updateMatrix();
      dust.setColorAt(i,color.setHex(i%4?0x67afa7:0xb2c1a3));
      dust.setMatrixAt(dust.count++,matrix.matrix);
    }
    dust.instanceMatrix.needsUpdate=dust.instanceColor.needsUpdate=true;
  }
  let mark;
  return function update(p,time,chapter,quiet){
    dust.visible=false;
    const art=p?.staffArt;
    if(mark&&(!p||mark.chapter!==chapter||time<mark.start||time-mark.start>=3.2))mark=null;
    if(art?.id==='stun'&&art.hits&&mark?.art!==art){
      mark={art,chapter,start:time-(art.time-art.wind),
        x:p.x+cos(art.angle)*84,z:p.y+sin(art.angle)*84};
    }
    for(const mesh of rock){mesh.count=0;mesh.visible=false}
    if(!quiet&&art?.id==='pull')eddy(p,art);
    if(!mark)return;
    const {x,z}=mark,t=mark.age=time-mark.start;
    if(!quiet&&!dust.visible)cloud(x,z,t);
    mark.depth=(quiet?1:clamp(t/.085))*(1-ease((t-2.45)/.75));
    // Fragments shear up in staggered clusters. Lower the near lip so
    // the player and crowd control icons stay legible from the camera.
    for(let i=0;i<19;i++){
      const a=i*2.39996+mark.art.angle,dx=cos(a),dz=sin(a);
      const large=i%4===0,aspect=.5+.5*sin(37*i+5);
      const r=large?76+aspect*15:58+aspect*59;
      const size=(large?22:9)+aspect*11;
      const h=size*(large?1.65:.84)*(dz>.3?.52:1);
      const u=quiet?1:clamp((t-.00052*r-.024*sin(7*i))/.14);
      const sink=quiet?.65:ease((t-.48-aspect*.35)/.56);
      const rise=(1-(1-u)**3)*(1-.62*sink);
      if(!u||!mark.depth)continue;
      const dist=r+u*9;
      const y=(-1.45+rise*1.95)*h;
      place(i,x+dist*dx,y*mark.depth,z+dist*dz,size*mark.depth,h*mark.depth,size*.76*mark.depth,
        .18+u*.41,PI/2-a,.16*sin(i*43),i%3?0xe9c7aa:0xaeacae);
    }
    if(!quiet&&t<.89)for(let i=0;i<35;i++){
      const a=i*2.4,s=sin(43*i+2)**2,u=t/(.38+.49*s);
      if(u>=1)continue;
      const d=39+u*(45+80*cos(i*3.8)**2),h=u*(1-u)*(160+350*s);
      const w=(2+5*sin(28*i)**2)*(1-u**6);
      place(i,x+cos(a)*d,h,z+sin(a)*d,w,w*1.48,w*.83,u*9,a,u*6,0xe4c8a9);
    }
    for(const mesh of rock)if(mesh.count){
      mesh.visible=true;
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
    return mark;
  };
}
