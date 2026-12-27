import * as T from './three.min.js';
import {batch} from './creatures.js';

const {sin,cos,PI}=Math;
function texture(size,paint){
  const c=document.createElement('canvas');
  c.width=c.height=size;
  paint(c.getContext('2d'),size);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
export function radial(){
  return texture(128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [k,v] of [[0,1],[.15,.8],[.46,.29],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+v+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}

export function courtyard(scene,soft){
  let seed=189;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const kit=batch(scene,1400,true), add=kit.add;
  const stone=0x374852,bronze=0x8b5d30,roof=0x21323e;
  const embers=[];
  const lanternMaterial=new T.SpriteMaterial({map:soft,color:0xff6b18,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  function lantern(x,z,s){
    kit.frame.position.set(x,0,z);
    kit.frame.scale.setScalar(s);
    kit.frame.updateMatrix();
    for(const [y,w,h,col] of [[4,28,4,stone],[11,23,3,bronze],[18,21,5,stone],[46,10,26,stone],[72,17,4,bronze],[80,24,4,roof],[122,25,3,roof]]){
      add('box',col,0,y,0,w,h,w);
    }
    add('lamp',0xffb33e,0,101,0,18,25,18);
    for(const i of [-1,1])for(const j of [-1,1]){
      add('box',bronze,15*i,101,15*j,2,19,2);
      add('spike',roof,24*i,133,24*j,5,22,5,.55*j,0,-.55*i);
    }
    add('spike',roof,0,137,0,36,30,36);
    add('orb',bronze,0,154,0,6,9,6);
    const glow=new T.Sprite(lanternMaterial);
    glow.position.set(x,111*s,z+19*s);
    scene.add(glow);
    embers.push({glow,s});
  }
  for(const d of [-1,1]){
    for(let i=-4;i<=4;i++)lantern(280*i,910*d,d===1?.63:1);
    for(let i=-2;i<=2;i++)lantern(1210*d,i*300,.93);
    for(const k of [-1,1])lantern(d*525,k*463,.68);
  }
  kit.frame.position.set(0,0,0);
  kit.frame.scale.setScalar(1);
  kit.frame.updateMatrix();
  for(const d of [-1,1]){
    add('box',stone,0,-10,918*d,1200,22,20);
    add('box',bronze,0,12,918*d,1200,2,12);
    add('box',stone,1218*d,-10,0,20,22,900);
    add('box',bronze,1218*d,12,0,12,2,900);
    for(let i=0;i<90;i++){
      const z=rand()*2900-1450,x=rand()*3300-1650;
      add('rock',roof,x,-90, d*(1020+rand()*190),75+rand()*100,70+rand()*150,95,0,rand(),rand());
      add('rock',stone,d*(1320+rand()*190),-100,z,90,80+rand()*180,105,0,rand(),rand());
    }
    // Wind-bent maples outside the walkable rectangle.
    for(let i=-2;i<=2;i++){
      const x=i*530+100,z=d*1080,s=d>0?.48:1;
      add('club',0x312429,x,95*s,z,28,260*s,26,0,0,.31);
      for(let j=0;j<35;j++){
        const a=rand()*PI*2,r=rand()*175,h=(280-r*.48+rand()*49)*s;
        const lx=x-47+cos(a)*r,lz=z+sin(a)*r*.65;
        if(j%5===0)add('club',0x352428,(x+lx)/2-22,h*.7,lz,10,h*.74,10,0,0,(x-lx)/165);
        add('rock',[0x822c23,0xba4927,0x6c2226,0xb3632a][j%4],lx,h,lz,78,35*s,61,0,a,.22);
      }
    }
  }
  kit.flush();
  const material=new T.MeshLambertMaterial({color:0xa3a1aa});
  const floor=new T.Mesh(new T.PlaneGeometry(2400,1800),material);
  floor.name='courtyard';
  floor.rotation.x=-PI/2;
  floor.receiveShadow=true;
  scene.add(floor);
  let previous=null;
  function setFloor(image){
    if(!image||previous===image)return;
    previous=image;
    const old=material.map;
    material.map=texture(2048,(c,n)=>{
      c.drawImage(image,0,0,n,n);
      c.translate(n/2,n/2);
      c.scale(n/2400,n/1800);
      c.globalCompositeOperation='multiply';
      for(let i=0;i<175;i++){
        const x=rand()*2600-1300,z=rand()*2100-1050;
        const g=c.createRadialGradient(x,z,0,x,z,80+rand()*220);
        g.addColorStop(0,'#1423386b');g.addColorStop(1,'#10213500');
        c.fillStyle=g;c.fillRect(x-310,z-310,620,620);
      }
      c.globalCompositeOperation='source-over';
      for(const [r,width] of [[322,1],[325,3],[356,2],[362,1],[678,4],[687,2]]){
        c.strokeStyle='#eeaf5977';c.lineWidth=width;
        c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke();
      }
      for(let i=0;i<64;i++){
        c.rotate(PI/32);c.fillStyle='#ffcb7366';
        for(let j=0;j<3;j++)c.fillRect(-10,330+8*j,20,4);
      }
      for(let i=0;i<2300;i++){
        c.save();
        c.translate((rand()-.5)*2400,(rand()-.5)*1800);c.rotate(rand()*6.28);
        c.fillStyle=i%3?'#b44e2f9c':'#edac4a99';
        c.beginPath();c.moveTo(-5,0);c.lineTo(0,-2);c.lineTo(7,0);c.lineTo(0,2);c.fill();
        c.restore();
      }
      c.globalCompositeOperation='screen';
      for(const {glow} of embers){
        const {x,z}=glow.position;
        const g=c.createRadialGradient(x,z,0,x,z,195);
        g.addColorStop(0,'#ff932dd6');g.addColorStop(.38,'#ef6a1c61');g.addColorStop(1,'#c8560900');
        c.fillStyle=g;c.fillRect(x-195,z-195,390,390);
      }
    });
    material.needsUpdate=!old;
    old?.dispose();
  }
  const motes=new T.BufferGeometry(),pos=new Float32Array(380*3);
  for(let i=0;i<pos.length;i+=3){
    pos[i]=rand()*2650-1325;pos[i+1]=rand()*360;pos[i+2]=rand()*2000-1000;
  }
  motes.setAttribute('position',new T.BufferAttribute(pos,3));
  const swarm=new T.Points(motes,new T.PointsMaterial({map:soft,size:7,color:0xffb854,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(swarm);
  const dent=dentFloor(floor);
  return (image,time,reduced,mark)=>{
    dent(mark);
    setFloor(image);
    swarm.visible=!reduced;
    swarm.position.set(44*sin(time*.3),23*cos(time*.7),34*sin(time*.8));
    for(const {glow,s} of embers)glow.scale.setScalar(s*(168+(reduced?0:14*sin(time*5+glow.position.z))));
  };
}

// Concentrate the floor subdivisions under the strike, stretching the four
// outer strips to the arena boundary. UVs remain fixed in world space.
function dentFloor(floor){
  const grid=40,plane=new T.PlaneGeometry(2400,1800,grid,grid);
  const {position,uv}=plane.attributes;
  const shade=new T.BufferAttribute(new Float32Array(position.count*3).fill(1),3);
  plane.setAttribute('color',shade);
  floor.geometry.dispose();
  floor.geometry=plane;
  floor.frustumCulled=false;
  floor.material.vertexColors=true;
  let previous,depth=0;
  const limit=(n,v)=>Math.min(n,Math.max(-n,v));
  return mark=>{
    if(!previous&&!mark)return;
    if(mark&&mark.depth===depth&&previous===mark)return;
    depth=mark?.depth||0;
    const center=mark||previous;
    for(let i=0;i<position.count;i++){
      const col=i%(grid+1),row=Math.floor(i/(grid+1));
      const x=col===0?-1200:col===grid?1200:limit(1200,center.x+(col-grid/2)*7);
      const z=row===0?-900:row===grid?900:limit(900,center.z+(row-grid/2)*7);
      const dx=x-center.x,dz=z-center.z,a=Math.atan2(dz,dx);
      const d=Math.hypot(dx,dz)/(1+.066*sin(5*a)+.052*cos(9*a));
      const split=sin(a*11+.8*sin(d*.12)+sin(a*5))>.81;
      const basin=Math.max(0,1-(d/75)**2);
      const lip=Math.max(0,1-Math.abs(d-78)/20);
      const chip=Math.max(0,1-d/111)*(split?1:.04)*(.6+.4*cos(17*i));
      const h=depth*(-25*basin+lip*(6+3*sin(83*i))-10*chip);
      const value=1+depth*(lip*.64-.61*Math.sqrt(basin)-.60*chip);
      position.setXYZ(i,x,-z,h);
      uv.setXY(i,.5+x/2400,.5-z/1800);
      shade.setXYZ(i,Math.max(.048,value),Math.max(.034,value-.13*depth*lip),Math.max(.027,value-.22*depth*lip));
    }
    position.needsUpdate=uv.needsUpdate=shade.needsUpdate=true;
    plane.computeVertexNormals();
    previous=mark;
  };
}
