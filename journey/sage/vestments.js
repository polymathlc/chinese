// Joint-local tailoring. The parent rig owns contact, floor placement, yaw
// and animation time. No actor or simulation state is written here.
const {sin,cos,abs,PI}=Math;
const sides=[-1,1],silver=0xc0d4dd,ink=0x171623,brass=0xd39a48,ivory=0xffe3b9,
  jade=0x309c92,steel=0x475671,red=0xb12927,ox=0x392523,pearl=0xd8f7e8;

export function generalFace({add:o,link:b},m){
  const {t,wind,hit,fur,cloth,fire}=m;
  o('portrait',fur,0,0,0,12.2,16,12);
  o('orb',ink,0,9,-3,13,10,13);
  o('pelt',ink,0,17,-6,7,10,7,-.25);
  o('club',silver,0,16,-5,7.5,4,7.5);
  o('club',brass,0,21,-6,.95,32,.95,0,0,PI/2);
  o('club',silver,0,11,-1,13,2.2,12.8);
  // Narrow upturned eyes and the vertical eye of truth.
  for(const s of sides){
    o('orb',fur,s*11,-1,.4,2,4,2);
    b('lock',ink,s*10,8,5,s*11,-7,1,1.9);
    o('orb',ink,s*4.7,.3,10.65,3.45,1.32,1.12,0,.26*s,.21*s);
    o('orb',ivory,s*4.6,.08,11.25,2.8,.83,1,0,.26*s,.16*s);
    o('orb',ink,s*4.33,.19,12.06,1,1,.42);
    o('lamp',fire,s*4.06,.44,12.43,.44,.43,.22);
    b('leaf',ink,s*1.9,2,12.2,s*10,4.3,9.4,1.18,.88);
    b('leaf',silver,s*2.1,6,12.6,s*14,13,3,2,1.9);
    b('horn',silver,s*7,10,2,s*12,23,-7,2);
    // A pair of long narrow pheasant feathers with delayed flex.
    let x=s*5,y=17,z=-6;
    for(let j=1;j<=7;j++){
      const u=j/7,X=s*(5+27*u)+u*u*3*sin(t*3-j*.35);
      const Y=17+sin(PI*u)*19-u*u*(16+10*hit-9*wind-3*sin(t*3-j*.53));
      const Z=-6-54*u;
      b('silk',j%2?cloth:silver,x,y,z,X,Y,Z,1.9-.45*u,.79);
      x=X;y=Y;z=Z;
    }
  }
  o('portrait',0xd89c75,0,-2.4,11.6,1.54,3.26,2.2);
  o('orb',0x853e32,0,-6.5,10.75,3.6,.58,.82);
  o('leaf',brass,0,7.1,12.1,3.4,6.6,2);
  o('orb',ink,0,7,13.7,1.93,3.42,.9);
  o('lamp',fire,0,7,14.4,1.1,2.9,.7);
  b('leaf',silver,0,10,10,0,28,0,3.2,2.2);
  for(let j=-1;j<=1;j++)b('lock',ink,j*3,17,-8,j*7+sin(t*3)*4,-17+5*hit,-25-12*m.pace,4);
}

export function oxFace({add:o,link:b},m){
  const {t,hit,wind,fire}=m;
  o('mane',ox,0,0,-2,17,17,14,.14);
  o('hide',0x633e30,0,-4,8,10,10,9,.32);
  o('hide',0x8d5b49,0,-8,18,13,7.4,8,.2);
  o('orb',ink,0,-12,19,9,1.5+hit,5);
  o('pelt',ox,0,-14-hit*2,16,10,4,7);
  o('hoop',brass,0,-12,26,5.4,5.4,1);
  for(const s of sides){
    o('orb',ink,s*5,-6.4,24,3,1.96,2,.1,s*.31,s*.3);
    o('orb',ink,s*9.4,2.8,14.1,5,2.65,2.5,0,.18*s,.42*s);
    o('lamp',fire,s*9.4,2.8,16.2,3.15,1.23,1.3,0,.28*s,.43*s);
    b('mane',0x51312a,s*4,4,15,s*17,10,6,2.45,2.1);
    b('horn',ivory,s*9,-14,18,s*14,-3,22,2.2);
    b('leaf',0x7e493e,s*13,3,-3,s*29,0,-6,6,3);
    // Broad black roots, a bronze binding, then polished ivory tips.
    let x=11,y=9,z=0;
    for(let j=1;j<=9;j++){
      const a=j*.246,X=11+33*sin(a),Y=9+19*(1-cos(a)),Z=9*sin(2*a)-a*4;
      const r=9-j*.87;
      b('club',j===3||j===5?brass:j<5?0x312523:ivory,x*s,y,z,X*s,Y,Z,r);
      o('orb',j<5?0x312523:ivory,X*s,Y,Z,r*.81,r*.81,r*.81);
      x=X;y=Y;z=Z;
    }
    b('spike',ivory,x*s,y,z,29*s,46,-9,1.4);
    for(let j=0;j<5;j++){
      b('lock',j%2?0x593331:ink,s*(12+j),4-j*3,3,s*(24-j),-10-j*4,-6,5);
      b('lock',j%2?0x311d20:0x63372a,s*j*3,12,2,s*j*4,27-2*j+3*wind,-11,4);
    }
  }
  for(let i=-2;i<=2;i++)b('lock',ink,i*3,-12,14,i*4,-31+abs(i)*4+sin(t*4+i)+hit*4,13,3.4);
}

// Sea King's whiskers, forked antlers and streaming silver beard. The
// transformed river dragon still uses its own serpentine head and jaw.
export function seaFace({add:o,link:b},m){
  const {hit,wind,t,fire}=m;
  o('scalehide',jade,0,0,-1,14,14,15);
  o('tide',0x48ae9d,0,-4,14,7,15,6,PI/2);
  o('orb',ink,0,-8,17,7.6,1+hit,14);
  o('pelt',pearl,0,-10-hit*2,15,7.5,2.7,14);
  o('orb',0x24605c,0,-2,28,8,4.9,5);
  o('club',brass,0,10,-1,12,3,13);
  o('orb',pearl,0,12,10,4,4,4);
  o('lamp',fire,0,12,13,2.4,2.4,1.5);
  for(const s of sides){
    o('orb',ink,s*3.7,-.4,31,1.95,1.25,2);
    o('orb',ink,s*8,2,11.4,5.4,2.7,2.1,0,.52*s,.26*s);
    o('lamp',fire,s*8,2,13.1,3.8,1.25,1.9,0,.52*s,.29*s);
    b('lock',pearl,s*3,4.7,13,s*20,12,1,2.6,2);
    for(let j=0;j<3;j++){
      b('horn',ivory,s*(8-j),-5,24-j*5,s*(9-j),-13+2*j,27-j*5,1.8);
      const x=8+6*j,y=7+9*j,z=-4-j*9;
      b('club',brass,s*x,y,z,s*(x+6),y+10,z-10,3.1-j*.54);
      b('horn',ivory,s*(x+4),y+6,z-5,s*x,y+19,z-5,1.9);
    }
    for(let j=0;j<6;j++)
      b('leaf',j%2?jade:pearl,s*10,8-j*3,2,s*(22+j*.9),21-j*5,-23+sin(t*3+j)*2,6,2);
    let x=6,y=-4,z=26;
    for(let j=1;j<=12;j++){
      const u=j/12,X=6+37*sin(u*2),Y=-5+5*sin(u*6)+u*(4*sin(t*4-u*4)+8*hit),Z=26+10*sin(u*4);
      b('club',ivory,x*s,y,z,X*s,Y,Z,1.54-u*1.14);
      x=X;y=Y;z=Z;
    }
  }
  for(let j=-4;j<=4;j++)
    b('lock',j%2?pearl:0x70c2b3,j*1.85,-10,13,j*3.2+3*sin(t*3+j*.3),-48+abs(j)*4+wind*5,8+8*sin(t*2+j*.2),3.3);
}

export function court({add:o,link:b},m){
  const {kind,cloth,fur,fire,pace,walk,t,hit,wind,sway}=m;
  const drift=sin(t*2.8),royal=kind==='royal',divine=m.id==='erlang';
  if(kind==='bull'){
    o('mane',0x603428,0,18,-2,30,23,19);
    o('mane',ox,0,31,-7,32,19,22,.42);
    o('hide',0x55271c,0,0,0,22,10,18);
    o('basalt',0x633c2d,0,1,16,7,7,4);
    o('hoop',brass,0,1,20,6,6,1);
    o('lamp',fire,0,1,21,2.2,2.2,1);
    for(const s of sides){
      b('hide',0x311f1b,s*22,35,9,s*7,0,16,4.8,2.1);
      b('club',brass,s*20,34,11,s*5,0,18,.8);
      for(let j=0;j<6;j++){
        b('lock',j%2?ox:0x673c2f,s*(7+4*j),38,-6,s*(16+4*j),49-j,-22+sin(t*3+j)*2,6.6);
        const a=j*.56;
        b('silk',j%2?0x8c2318:0x451827,s*18*sin(a),0,15*cos(a),s*25*sin(a),-24+6*cos(a*2)+walk*s*4,22*cos(a)-pace*9,7,3);
      }
      if(s<0){
        o('basalt',0x5e4944,-29,31,0,17,13,19,0,0,.15);
        o('club',brass,-30,24,0,17.5,3,19.5,0,0,.15);
        for(let j=-1;j<=1;j++)b('horn',ivory,-31,38,8*j,-45,55-j*4,12*j,4);
      }else{
        o('pelt',0x61372b,30,28,0,14,14,15);
        for(let j=-1;j<=1;j++)b('hide',red,28+j*5,18,11,28+j*5,37,8,2.4);
      }
    }
    return;
  }
  if(kind==='dragon'){
    o('brocade',0x114966,0,19,-1,21,21,15);
    o('tide',jade,0,39,2,10,22,10,.23);

    o('club',0xf5bb66,0,1,0,19,5,15);
    for(const s of sides){
      b('silk',pearl,s*14,36,6,-s*8,4,15,4,1.5);
      for(let j=0;j<5;j++){
        b('leaf',j%2?0x237878:0x72d6bf,s*12,25-j*2,-4,s*(32+j*3),58-10*j,-18-j*4,8,3);
        b('club',brass,s*12,25-j*2,-4,s*(33+j*3),58-10*j,-18-j*4,1.2);
      }
      for(let j=0;j<3;j++){
        const x=s*(18+j*6),y=6-j*4,z=-20-j*6;
        b('silk',j===1?pearl:jade,s*11,31,-4,x,y,z,5,1.9);
        b('silk',j===1?pearl:jade,x,y,z,x+s*(11+drift*6)-sway*11,-30-j*5,z-14-pace*11,4,1.8);
      }
    }
    o('orb',brass,0,4,17,6,6,4);
    o('lamp',fire,0,4,20,4,4,2);
    return;
  }
  if(['sage','royal','monk','mouse','rabbit','skull','spider'].includes(kind)){
    const monk=kind==='monk',hem=monk?0xaf4622:royal?0x7dc8ae:cloth;
    o('brocade',cloth,0,16,0,19,21,14);
    if(kind==='spider')o('brocade',hem,0,-8,-2,22,14,18);
    for(const s of sides){
      b('silk',monk?0xf6b551:ivory,s*13,34,5,-s*10,6,14,3,1.3);
      b('silk',cloth,s*12,28,2,s*23,1+walk*s*4,-6,11,5);
      b('silk',s===1?cloth:hem,s*11,1,12,s*(16+drift*3),-36+walk*s*4,17-pace*9,6,2);
    }
    o('club',brass,0,4,0,18,5,17);
    return;
  }
  const trim=divine?silver:brass;
  o('cuirass',divine?0x8fa6bf:cloth,0,17,0,divine?18:20,19,14);
  o('club',ink,0,1,0,15,7,12);
  o('shell',trim,0,1,12,4,3,3,PI/2);
  for(const s of sides){
    b('club',trim,s*14,30,8,0,14,15,1.45);
    b('silk',cloth,s*9,0,9,s*15,-25+walk*s*6,13,6,1.5);
    b('silk',trim,s*14,0,9,s*20,-25+walk*s*6,13,1,1);
    for(let j=0;j<3;j++){
      b('leaf',j===1?cloth:trim,s*14,25+j,-2,s*(27+4*j),26+j*6,-8-j*3,5-j*.5,2);
    }
    const x=s*16+drift*3,y=5+pace*12,z=-18-pace*14;
    b('silk',cloth,s*11,29,-4,x,y,z,9,2);
    b('silk',cloth,x,y,z,x+s*(5+5*sin(t*3+s)),-32+6*drift+pace*10,z-10-pace*18,8,2);
  }
  if(divine){
    for(const s of sides){
      b('leaf',steel,s*4,29,10,s*18,35,0,4,2);
      b('club',silver,0,24,14,s*16,31,6,1.3);
      o('shell',steel,s*16,28,0,5.3,4.5,7,0,0,-.23*s);
    }
  }
  // A single red sash tied at one hip, split behind the lead leg.
  o('club',red,0,4,0,15,4,12,0,0,-.13);
  for(let j=0;j<2;j++)b('silk',red,-12,3,5,-23-7*j+5*drift,-27+12*j,-9-10*j-pace*15,3,1.3);
  o('leaf',trim,0,21,14,4,9,1.8);
  o('lamp',fire,0,22,15,1.4,3,1.3);
}
