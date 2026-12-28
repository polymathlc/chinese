import * as T from './three.min.js';
const {sin,cos,PI,max,min,atan2}=Math,tau=2*PI;
const blue=0x55ddff,gold=0xffb435,fire=0xff521d,white=0xfff6ce;
const elements={thunder:blue,water:0x34a9ff,ice:0xafffff,fire,alchemy:0xcb62ff,wind:0x55ff99,golden:gold};
const forms={dragon:blue,roc:0xffd45b,tiger:0xffae45,ape:fire,tortoise:0x37fcb5,phoenix:0xff6231};
const clamp=t=>max(0,min(1,t));

// A single depth-tested dynamic mesh draws ribbons and telegraphs. Inner/outer
// edges have independent height and alpha, so they wrap through the fight.
export function createEffects(scene,kit){
  const geometry=new T.BufferGeometry(),limit=49152;
  const vertex=new T.BufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',vertex);
  geometry.setAttribute('color',colors);
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true}));
  mesh.frustumCulled=false;
  scene.add(mesh);
  const rgb=new T.Color(),drawn=new Set(),{add:o,link:b}=kit;
  let n=0,clock=0,quiet=false;
  function point(x,y,z,a){
    vertex.setXYZ(n,x,y,z);colors.setXYZW(n++,rgb.r,rgb.g,rgb.b,a);
  }
  function arc(x,z,r,h,color,alpha,width=3,start=0,end=tau,rise=0,drift=0){
    if(alpha<=0||r<=0)return;
    rgb.set(color);
    const steps=max(5,Math.ceil((quiet?6:9)*Math.abs(end-start)));
    let c=cos(start),s=sin(start),y=h;
    for(let i=1;i<=steps&&n+6<=limit;i++){
      const a=start+(end-start)*i/steps,C=cos(a),S=sin(a),Y=h+drift*i/steps;
      const inner=max(0,r-width),edge=rise?0:alpha*.37;
      point(x+c*r,y,z+s*r,alpha);point(x+C*r,Y,z+S*r,alpha);point(x+c*inner,y+rise,z+s*inner,edge);
      point(x+c*inner,y+rise,z+s*inner,edge);point(x+C*r,Y,z+S*r,alpha);point(x+C*inner,Y+rise,z+S*inner,edge);
      c=C;s=S;y=Y;
    }
  }
  function seal(x,z,r,color,alpha,angle=0){
    arc(x,z,r,2,color,alpha,3);
    arc(x,z,r*.87,2,color,alpha*.55,1.6);
    for(let j=0;j<8;j++){
      const a=angle+j*PI/4;
      arc(x,z,r*.97,2,color,alpha,5,a,a+.24);
      arc(x,z,r*.79,2,color,alpha*.58,7,a-.14,a+.14);
    }
  }
  function danger(x,z,r,progress,color){
    const f=clamp(progress);
    arc(x,z,r,2,0xff3920,.19+f*.18,r);
    arc(x,z,r,3,0xff4020,1,4);
    arc(x,z,r*f,4,color,.88,3);
    arc(x,z,r,4,fire,.5,5,0,tau,14+f*20);
    for(let j=0;j<12;j++)arc(x,z,r-6,3,white,.9,4,j*PI/6,j*PI/6+.1);
  }
  function sparks(x,z,color,t,r=60,h=5,count=12){
    if(quiet||t>=1)return;
    for(let j=0;j<count;j++){
      const a=j*2.4,d=t*r*(.55+.45*sin(j*8)**2);
      const y=h+(1+sin(j*4)*.48)*r*t*(1-t)*2;
      o('lamp',j%3?color:white,x+cos(a)*d,y,z+sin(a)*d,1.7*(1-t),5*(1-t),1.7*(1-t),a,0,a*3);
    }
  }
  function bolt(x,y,z,X,Y,Z,c){
    const count=quiet?2:9;
    let a=x,h=y,d=z;
    for(let j=1;j<=count;j++){
      const u=j/count,w=sin(u*PI)*15;
      const A=x+(X-x)*u+w*sin(j*19+clock*35),H=y+(Y-y)*u+w*cos(j*4),D=z+(Z-z)*u+w*sin(j*5);
      b('lamp',j%3?c:white,a,h,d,A,H,D,1.7);
      a=A;h=H;d=D;
    }
  }
  function palm(x,z,h,r){
    const s=r/125;
    kit.push(x,h,z,0,-.25,0,s);
    o('orb',0xd79337,0,0,-30,36,17,34);
    o('club',gold,0,0,-49,39,12,20,PI/2);
    o('orb',gold,0,0,0,46,15,50);
    const curl=clamp(h/350);
    for(let j=0;j<4;j++){
      const x=(j-1.5)*21,l=[38,42,40,30][j];
      kit.push(x,0,29,0,(j-1.5)*.1,0);
      o('orb',gold,0,0,13,11,11,23);
      kit.push(0,0,27,curl*.47);
      o('orb',gold,0,0,l*.38,10,10,l*.65);
      o('orb',0xffe3a1,0,7,l*.69,7,3,9);
      kit.pop();kit.pop();
    }
    o('orb',gold,-49,-2,8,15,12,34,0,-.65);
    o('orb',gold,-68,-3,31,11,10,19,0,-.48);
    o('hoop',white,0,16,0,21,21,1,-PI/2);
    o('hoop',0xf79323,0,16,0,16,16,1,-PI/2);
    kit.pop();
  }
  function warning(e){
    const z=e.telegraphZone;
    if(z){
      const u=clamp(1-z.timer/z.maxTimer);
      danger(z.x,z.y,z.radius,u,gold);
      palm(z.x,z.y,12+350*(1-u**5),z.radius);
    }
    const a=e.pendingBossAttack;
    if(!a?.profile||e.isSubdued)return;
    const f=clamp((1-e.attackDuration/e.attackMaxDuration)/a.contactAt);
    const c=a.profile.color;
    if(a.type==='campaign_aoe')danger(e.x,e.y,a.profile.aoeRadius*.72,f,c);
    if(a.type==='campaign_mobility'){
      seal(a.targetX,a.targetY,e.radius+14,c,.84,clock);
      arc(e.x,e.y,e.radius,7,c,.6,10,0,tau,e.mobilityLift+40);
    }
    if(a.type==='campaign_ranged'){
      const count=a.profile.projectiles,mode=a.profile.pattern;
      for(let i=0;i<count;i++){
        const theta=a.angle+(mode==='ring'||mode==='spiral'?tau*i/count+(mode==='spiral'?(e.animClock+max(0,e.attackDuration-e.attackMaxDuration*(1-a.contactAt)))*.55:0):(i-(count-1)*.5)*(count<=3?.17:.12));
        arc(e.x,e.y-12,97+120*f,4,c,.32+.45*f,128,theta-.012,theta+.012);
        o('lamp',c,e.x+cos(theta)*e.radius,44+18*(1-f),e.y-12+sin(theta)*e.radius,5*f,5*f,5*f);
      }
    }
  }
  // Each gust unwinds from a narrow brush tip into a soft inner wake.
  // Wind speed and curvature increase as the pull radius closes.
  function gust(x,z,phase,distance,span,height,width,alpha,tint,bank){
    rgb.set(tint);
    let px,py,pz,qx,qy,qz,fade;
    const count=34;
    for(let i=0;i<=count&&n+6<=limit;i++){
      const t=i/count,v=1-t,envelope=sin(PI*t);
      const a=phase+span*t*(.61+.39*t),c=cos(a),s=sin(a);
      const r=distance*(1-.79*t)+6*sin(3*a+bank);
      const h=height*(.14+.86*t*t)+9*sin(2*a+bank)*envelope;
      const w=width*envelope*(.82+.18*cos(a*4+bank));
      const X=x+c*r,Z=z+s*r,Y=h+6;
      const U=X-c*w,V=Z-s*w,H=Y+w*(.61+.51*cos(a+bank));
      const opacity=alpha*envelope*(1-.24*v);
      if(i){
        point(px,py,pz,fade);point(X,Y,Z,opacity);point(qx,qy,qz,0);
        point(qx,qy,qz,0);point(X,Y,Z,opacity);point(U,H,V,0);
      }
      px=X;py=Y;pz=Z;qx=U;qy=H;qz=V;fade=opacity;
    }
  }
  function vortex(v,x,z,tip,u,f){
    const t=clamp((v.time-v.wind)/.41),r=v.radius;
    const d=70+(r-70)*(1-t)**2;
    if(quiet){
      arc(x,z,r,3,v.color,f*.74,3);
      arc(x,z,72,5,v.color,u*f,6);
      return;
    }
    const turn=v.angle-1.48+u*.98+t*(2.6+1.7*t);
    const alpha=u*f;
    // A few broken strokes mark the outer limit during anticipation only.
    for(let i=0;i<3;i++){
      const a=turn+i*tau/3;
      arc(x,z,r,2,v.color,.58*(1-t)**3,2,a,a+1.45);
    }
    const size=r*(.57+.43*u)*(1-.67*t);
    for(let i=0;i<3;i++){
      const a=turn+[0,2.03,4.31][i],height=[115,39,77][i]*(.57+.43*u);
      const span=[3.85,3.32,4.42][i],reach=size*(1-.079*i);
      gust(x,z,a,reach,span,height,43,alpha*.43,0x21c9be,i);
      gust(x,z,a,reach,span,height,7,alpha*.96,0xb4fff0,i);
      gust(x,z,a+.045,reach+9,span*.88,height*.77,3,alpha*.69,0x80faff,i);
      gust(x,z,a-.12,reach*.85,span*.81,height*1.16,3,alpha*.68,0xffcd71,i);
    }
    // Sweep up individual red maple leaves, grit and flecks of gold.
    for(let i=0;i<39;i++){
      const a=i*2.4+turn*(1+.12*sin(i*5));
      const radius=(d-18)*(.58+.47*cos(i*13)**2);
      const scale=alpha*(.68+.34*cos(i*17));
      const h=4+u*(14+sin(i*91)**2*87)*(.25+.75*t);
      const X=x+cos(a)*radius,Z=z+sin(a)*radius;
      if(i%3===0)o('leaf',i%2?0xd44a20:0xffad3a,X,h,Z,4*scale,9*scale,1.6*scale,a*2,-a,a*.54);
      else b('lamp',i%4?0xffca66:0x7afdfa,X,h,Z,X-sin(a)*scale*14,h+3,Z+cos(a)*scale*14,1.25*scale);
    }
    const pulse=1-clamp(t/.44);
    arc(tip.x,tip.z,12,tip.y,v.color,alpha*pulse,8,0,tau,13);
  }
  function rupture(mark){
    const {age:t,x,z}=mark;
    if(t>=.85||quiet)return;
    const f=1-clamp(t/.58);
    const d=clamp(t/.32);
    if(f>0){
      arc(x,z,9+112*(1-(1-d)**3),7,0xffb258,f*.44,13,0,tau,18*(1-d));
      arc(x,z,24,3,0xff8728,f**5,21,0,tau,84*f);
      sparks(x,z,0xff9f32,1-f,155,9,25);
      // Fissures open at the butt of the staff and fade from the center.
      for(let i=0;i<11;i++){
        let X=x,Z=z;
        for(let j=1;j<=5;j++){
          const a=i*2.4+.12*sin(7*i+2*j),r=(21+7*sin(5*i))*j*clamp(d*2.9);
          const U=x+cos(a)*r,V=z+sin(a)*r;
          b('lamp',j>3?0xff7535:0xf89940,X,3,Z,U,3,V,1.63*f*f*(1-j/7));
          X=U;Z=V;
        }
      }
    }
  }
  function staff(p,loot,mark,tip){
    if(mark)rupture(mark);
    if(p.order){
      const {x,y,foe}=p.order;
      const size=foe?foe.radius+10:22;
      for(let j=0;j<4;j++){
        const a=j*PI/2+clock;
        arc(x,y,size,4,foe?fire:gold,.96,5,a,a+1.1);
      }
    }
    for(const d of loot){
      const h=24+4*sin(clock*4);
      for(const s of sides)o('orb',0xff7876,d.x+5*s,h,d.y,11,15,12,0,0,-.3*s);
      b('leaf',0x63ff8a,d.x,h+12,d.y,d.x+19,h+22,d.y-7,5);
      arc(d.x,d.y,28,3,0x6dfbb8,.85,6,0,tau,46);
      arc(d.x,d.y,12,3,0xffd287,.46,9,0,tau,143);
    }
    const v=p.staffArt;
    if(!v)return;
    const x=p.x,z=p.y,c=v.color,r=v.radius,u=clamp(v.time/v.wind);
    const f=clamp((v.duration-v.time)/.19),after=clamp((v.time-v.wind)/(v.duration-v.wind));
    if(v.id!=='pull')arc(x,z,r,3,c,f*.7,3);
    if(v.id==='spin'){
      const a=v.angle+(quiet?0:clamp((v.time-v.wind)/1.2)*6*PI);
      for(let j=0;j<3;j++){
        const theta=a+j*tau/3,d=r*(.68+.16*j);
        arc(x,z,d,8+j*8,c,.78*u*f,21,theta-3.9,theta,26,34);
        arc(x,z,d-2,8+j*8,white,.89*u*f,3,theta-1.88,theta,1,34);
      }
      if(!quiet)for(let j=0;j<15;j++){
        const t=a+j*2.4,d=r*(.72+.28*sin(j)**2)*u;
        o('rock',0xac7953,x+cos(t)*d,28+30*sin(t+j)**2,z+sin(t)*d,3*f,4*f,6*f,t,t);
      }
    }else if(v.id==='pull'){
      vortex(v,x,z,tip,u,f);
    }else if(!v.hits){
      arc(x,z,r*u,3,c,u*.7,4);
      const X=x+cos(v.angle)*84,Z=z+sin(v.angle)*84;
      arc(X,Z,43-30*u,3,gold,u,5);
      if(!quiet)arc(tip.x,tip.z,17*u,tip.y,gold,u,13,0,tau,19);
    }else{
      arc(x,z,r,3,c,f*.55,8,0,tau,18*(1-after));
    }
  }
  function combatStatus(e){
    const x=e.x,z=e.y,r=e.radius;
    if(e.pullTime>0){
      const a=atan2(z-e.pullY,x-e.pullX);
      arc(x,z,r+4,5,0x5af1de,.65,6,a-1.4,a+1.4,16);
    }
    if(e.stunTime>0){
      const y=r*3.2+24;
      arc(x,z,21,y,gold,.9,2);
      for(let j=0;j<3;j++){
        const a=clock*5+j*tau/3;
        o('rock',0xffba29,x+cos(a)*21,y,z+sin(a)*21,5,7,5,0,a,.5);
      }
    }
    if(e.exposed>0){
      arc(x,z,r+13,6,0xffbb42,1,9,0,tau*clamp(e.exposed/(e.exposureDuration||3)),58);
      for(let i=0;i<4;i++)arc(x,z,r+22,5,gold,.88,12,i*PI/2-.12,i*PI/2+.12);
    }
    const k=e.elite;
    if(!k)return;
    const h=r*3.2+46;
    for(let j=-1;j<=1;j++)b('spike',k.color,x+8*j,h,z,x+15*j,h+18-6*Math.abs(j),z,6);
    arc(x,z,r+8,4,k.color,.83,4,0,tau,k.id==='armor'&&!e.pullTime&&!e.stunTime&&!e.isKnockedDown?62:9);
    const w=k.warning;
    if(!w)return;
    if(k.id==='fire')danger(w.x,w.y,w.r,1-w.left/1.25,k.color);
    else{
      seal(w.x,w.y,w.r,k.color,.9,0);
      for(let j=0;j<8;j++)arc(w.x,w.y,145,6,k.color,.92,105,j*PI/4-.026,j*PI/4+.026);
    }
  }
  function status(e){
    combatStatus(e);
    const {x,y:z,radius:r}=e;
    if(e.judgmentMarkTimer>0||e.formWeakPointTimer>0){
      const c=e.judgmentMarkTimer>0?blue:gold;
      for(let j=0;j<4;j++){
        const a=clock+PI*j/2;
        arc(x,z,r+11,6,c,.92,6,a,a+.56);
      }
    }
    if(e.freezeTimer>0||e.burnTimer>0){
      const ice=e.freezeTimer>0;
      for(let j=0;j<7;j++){
        const a=j*tau/7,d=r*.83;
        const h=ice?32+12*cos(j*5):22+16*sin(clock*12+j*5);
        b(ice?'spike':'leaf',ice?blue:fire,x+cos(a)*d,1,z+sin(a)*d,
          x+cos(a)*r,h,z+sin(a)*r,6);
      }
    }
  }
  function projectile(p){
    const name=p.constructor.name;
    if(!['BossSkillProjectile','Projectile','FormFeatherProjectile','ClockworkKiteRocket'].includes(name))return;
    drawn.add(p);
    const x=p.x,z=p.y,r=p.radius||8,h=r+4,a=p.angle??atan2(p.vy,p.vx);
    const c=p.color||(p.isEnemy?fire:gold);
    const feather=name==='FormFeatherProjectile';
    const dx=cos(a),dz=sin(a);
    arc(x,z,r*1.05,2,p.isEnemy?0xff6035:blue,.94,2.5);
    o(feather?'leaf':'lamp',c,x,h,z,r*.8,r*(feather?2.3:.85),r*.8,PI/2,PI/2-a);
    o('lamp',white,x+dx*r*.42,h+r*.32,z+dz*r*.42,r*.55,r*.55,r*.55);
    if(quiet)return;
    for(const side of sides){
      const bend=sin(clock*16+x*.02)*side*6;
      b('spike',c,x-dz*side*r*.56,h,z+dx*side*r*.56,x-dx*r*3,h+bend,z-dz*r*3,r*.32);
    }
  }
  const sides=[-1,1];
  function spell(x,z,r,form,u){
    const c=forms[form]||gold,f=clamp(1-u),angle=clock*1.7;
    seal(x,z,r,c,f,angle);
    arc(x,z,r*(1-f**4),4,c,f,8,0,tau,33);
    if(form==='dragon'){
      for(let i=0;i<5;i++){
        const a=i*tau/5,d=r*.6;
        if(u>i*.1&&u<i*.1+.28)bolt(x+d*cos(a),3,z+d*sin(a),x+d*cos(a)+40,245,z+d*sin(a),c);
      }
    }else if(form==='roc'||form==='phoenix'){
      for(let j=0;j<6;j++)arc(x,z,r*(.4+j*.1),j*11,c,f,16,angle+j,angle+j+PI*1.5,22,84);
    }else if(form==='ape'){
      for(let i=0;i<13;i++){
        const a=i*tau/13,h=(30+sin(i*5)*12)*sin(PI*u);
        o('rock',0x643327,x+r*.8*cos(a),h*.45,z+r*.8*sin(a),12*f,h,14*f,.3,a);
        b('spike',c,x,3,z,x+r*cos(a),3,z+r*sin(a),3*f);
      }
    }else if(form==='tiger'){
      for(let j=0;j<3;j++)arc(x,z,r*clamp(u*3-j*.38),5,c,f,12,0,tau,32);
    }else{
      for(let j=0;j<3;j++)arc(x,z,r*(1-u*.4),12,c,f,12,angle+2*j,angle+2*j+1.9,94);
    }
    sparks(x,z,c,u,r,8,25);
  }
  function effect(v){
    const name=v.constructor.name,x=v.x,z=v.y,a=v.angle||0;
    const c=v.color||elements[v.slashType||v.type]||gold;
    const f=clamp(v.maxDuration?v.duration/v.maxDuration:v.maxLife?v.life/v.maxLife:v.alpha??v.life/.45),u=1-f;
    const r=v.reach||v.radius||v.size||v.length||90;
    switch(name){
      case 'BossSkillAnimatedFX':
        if(v.row===1){
          if(u>.72)arc(x,z,r*.72,5,c,f*3,22,0,tau,160*f*3);
        }else if(v.row===2)arc(x,z,r*(1-f**3),3,c,f,12,0,tau,68);
        else sparks(x,z,c,u,r*.67,28);
        break;
      case 'AnimatedBuddhaPalmSlam': palm(x,z,10-u*38,r);sparks(x,z,gold,u,r);break;
      case 'TransformationSpellFX':spell(x,z,r,v.form,u);break;
      case 'FormPulseDamageFX':
      case 'Shockwave':arc(x,z,v.currentRadius||r,3,c,f,7,0,tau,23*f);break;
      case 'AnimatedLightningStrike':bolt(x,3,z,x+36,264,z,blue);arc(x,z,39,4,blue,f,20,0,tau,85*f);break;
      case 'AnimatedFireExplosion':
        arc(x,z,r,4,fire,f,16,0,tau,72*f);
        sparks(x,z,fire,u,r,20,22);break;
      case 'HadesMagicCircleAOEFX':seal(x,z,r,c,min(1,v.duration*4),clock*.31);break;
      case 'RuyiStaffSpecialSlamFX':case 'StaffPillarSlamFX':case 'GroundSmashPillarEruptionFX':
        o('club',0xa64c25,x,95,z,19*f,210,19*f);
        for(let i=0;i<4;i++)o('lamp',gold,x,10+i*55,z,21*f,6,21*f);
        arc(x,z,r*(1-f**3),4,c,f,12,0,tau,42);
        break;
      case 'ColossalStaffNovaFX':case 'NetherGhostSoulAOEFX':case 'PortalSummonFX':
        arc(x,z,r*(1-f**3),4,c,f,11,0,tau,60*f);sparks(x,z,c,u,r*.8);break;
      case 'AnimatedAttackSweep':case 'HadesDivineStaffSlashFX':case 'ElementalSlashFX':
      case 'StaffMotionWaveFX':case 'EnemyClawSwipeFX':case 'EnemySoulStrikeFX':case 'AnimatedWaterWave':{
        const width=v.isFullCircle?PI:name==='EnemyClawSwipeFX'?.59:1.08;
        const start=a-width+.8*u,end=a+width;
        const d=name==='AnimatedWaterWave'?v.dist:r*(.8+.2*u);
        for(let j=0;j<(name==='EnemyClawSwipeFX'?3:1);j++){
          arc(x,z,d-j*8,19+j*5,c,.9*f,16,start,end,18,27);
          arc(x,z,d-j*8,19+j*5,white,f,2,start,end,0,27);
        }
        break;
      }
      case 'GroundFissureFX':case 'ExtendedStaffBeam':case 'EnemySpearThrustFX':{
        const h=name==='GroundFissureFX'?3:36;
        b('lamp',c,x,h,z,x+r*cos(a),h,z+r*sin(a),3*f);
        if(h===3)for(let j=0;j<7;j++)b('spike',c,x+j*r/7*cos(a),h,z+j*r/7*sin(a),x+j*r/7*cos(a)+22*sin(j*5),h+9,z+j*r/7*sin(a)+24*cos(j*5),3*f);
        break;
      }
      case 'RuyiImpactBurstFX':case 'HadesHitSparkFX':case 'SlashSparksFX':case 'RadialSparksFX':
        sparks(x,z,c,u,name==='RuyiImpactBurstFX'?84:51,22);
        arc(x,z,28*u+6,16,c,f,8,0,tau,19);break;
      case 'DeathSoulFX':sparks(x,z,c,1-v.life/.65,52,24);break;
      case 'GlowingHairTrailFX':{
        const q=v.progress;
        o('lamp',c,x,40+sin(q*PI)*100,z,4,6,4);break;
      }
      default:return; // Glyphs, speech and HUD feedback retain localized canvas text.
    }
    drawn.add(v);
  }
  function guardian(g,p){
    if(!g)return;
    if(g.shield||g.charge===3){
      arc(p.x,p.y,54,4,g.color,.55,7,0,tau,g.shield?94:18);
    }
    for(const d of g.drops){
      const y=20+sin(clock*4+d.x)*5;
      o('rock',g.color,d.x,y,d.y,9,13,9,0,clock);
      o('hoop',gold,d.x,y,d.y,14,14,1,-.45,clock);
      arc(d.x,d.y,21,2,g.color,.6,5,0,tau,19);
    }
    for(const v of g.flashes)bolt(v.x,56,v.y,v.tx,42,v.ty,blue);
    if(g.burst)spell(g.burst.x,g.burst.y,83,g.id,clamp(1-g.burst.time/.52));
  }
  function begin(time,reduced){
    n=0;quiet=reduced;clock=quiet?0:time;drawn.clear();
    kit.flash=0;kit.frame.matrix.identity();
  }
  function finish(){
    geometry.setDrawRange(0,n);
    if(!n)return;
    for(const a of [vertex,colors]){
      a.clearUpdateRanges();
      a.addUpdateRange(0,n*a.itemSize);
      a.needsUpdate=true;
    }
  }
  return {begin,warning,status,staff,projectile,effect,guardian,arc,finish,drawn};
}
