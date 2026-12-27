// Silhouettes, materials and equipment for both story routes.
// Profiles own only appearance. The campaign supplies movement, timing and stats.
import {generalFace,oxFace,seaFace,court} from './vestments.js';
import {footfall,clearance} from './stride.js';
const {sin,cos,PI,atan2,hypot,min,max}=Math;
const tau=2*PI, sides=[-1,1], gold=0xd29a49,light=0xffdb80,ink=0x171928,
  steel=0x536477,ivory=0xf4deb3,red=0xb63227,skin=0xe5a976,jade=0x168f83;
const clamp=x=>min(1,max(0,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const profiles={
  monkey_chief:['ape','club',0x674937,0x688050,0xc2ed74],
  yuanshi:['sage','sceptre',ivory,0x553d87,0xd999ff],
  dragon_king:['dragon','trident',0x328eab,0x193f6c,0x51ebff],
  nezha:['child','rings',skin,0xc12643,0xff6748],
  king_chiguo:['king','pipa',0x57999b,0x236a66,0x56ffcb],
  king_zengzhang:['king','blade',0xbb5030,0x832e23,0xff843e],
  king_guangmu:['king','serpent',0x819966,0x315152,0x49ff88],
  king_duowen:['king','parasol',0x547aad,0x283875,0x7d99ff],
  erlang:['general','spear',skin,0x274783,0x8cdfff],
  buddha:['buddha','palm',0xe0a050,0xd47020,0xffce55],
  zhubajie:['boar','rake',0xbd7e65,0x513944,0xffba4c],
  shawujing:['monk','crescent',0x598597,0x244c6d,0x69dfff],
  baigujing:['skull','bones',0xf4eddd,0x45385c,0xdcbcff],
  spider_queen:['spider','web',0xc498bd,0x6f246c,0xff4acd],
  bull_king:['bull','maul',0x442e2f,0x792221,0xff5027],
  red_boy:['child','flame',skin,0xda4215,0xff9f26],
  iron_fan:['royal','fan',skin,0x16664a,0x7aff9d],
  nine_headed_beast:['hydra','fang',0x8b3244,0x532036,0xff566d],
  yellow_brows:['monk','cymbals',0xd29445,0x95381f,0xffdd32],
  giant_python:['python','fang',0xa33525,0x69252a,0xff6737],
  sai_taisui:['lion','bells',0xc3824f,0x683988,0xcf70ff],
  hundred_eyed:['sage','eyes',0xb88944,0x594428,0xffdc32],
  azure_lion:['lion','sabre',0x238395,0x114e6a,0x57fbff],
  white_elephant:['elephant','halberd',0xccccbc,0x365763,0xffe2ac],
  golden_peng:['eagle','crescent',0xa86122,0x992c14,0xffbc3a],
  white_deer:['deer','branch',0xf5e6c4,0x206753,0xa0ffab],
  white_mouse:['mouse','needles',0xd5c4c0,0x9d415a,0xffe3ed],
  leopard_king:['leopard','claws',0xb67a45,0x324558,0x93ceff],
  yellow_lion:['lion','rake',0xde9934,0x723f20,0xffd057],
  nine_spirit:['lion','nine',0xd1a057,0x753830,0xffda87],
  rhino_cold:['rhino','ice',0x477894,0x214070,0x78eaff],
  rhino_heat:['rhino','fire',0x87352a,0x671a15,0xff6428],
  rhino_dust:['rhino','sand',0x977d57,0x53463a,0xffdf92],
  jade_rabbit:['rabbit','pestle',0xe4ddec,0x6553a0,0xc8afff],
  zhang_guifang:['general','trident',0xb67353,0x156065,0x5aebfb],
  wen_zhong:['sage','whips',0xba7d52,0x743219,0xffc447],
  yunxiao:['royal','dipper',skin,0xa05c38,0xffec94],
  kong_xuan:['general','plumes',skin,0x315878,0xff76f9],
  yuan_hong:['ape','pole',0xe2d7c5,0x8c293e,0xff6889],
  // Hero and summon variants use the same joints with different proportions.
  titan:['ape','fists',0x40303a,0xaf3516,0xff8226],
  clone:['ape','pole',0x804527,0xb73518,0xffd15a],
  tiger:['tiger','paws',0xe3dac8,0x45362d,0xffb642],
  dragon:['dragon','tide',0x228caa,0x133364,0x5bfaff],
  roc:['eagle','talons',0xffd17a,0xba5120,0xffe464],
  tortoise:['turtle','shell',0x317d78,0x152952,0x54ffbb],
  hound:['hound','paws',0x262b47,0x207c99,0x87efff],
  phoenix:['eagle','talons',0xffb12f,0xd32c1f,0xff7840]
};
const aliases={boss_spider:'spider_queen',boss_baigu:'baigujing',boss_buddha:'buddha',
  boss_tongbei:'yuan_hong',boss_erlang:'erlang',boss_jin_yin:'yellow_brows'};
export function identity(e){
  if(e.isHound)return 'hound';
  return aliases[e.typeKey]||e.typeKey.replace(/^(campaign_|fengshen_)/,'');
}

// All models look along local +Z. Parts are specified in a roughly 100-unit bind pose.
function face(k,m,kind=m.kind){
  const {add:o,link:b}=k,{fur,cloth,fire,weapon:w,t,hit}=m;
  if(k.cast){
    if(m.id==='erlang')return generalFace(k,m);
    if(kind==='bull')return oxFace(k,m);
    if(m.id==='dragon_king')return seaFace(k,m);
  }
  const human=['king','sage','child','royal','general','buddha','monk','spider'].includes(kind);
  const feline=['lion','leopard','tiger'].includes(kind),ape=kind==='ape',dragon=kind==='dragon';
  const serpent=kind==='python';
  const long=serpent||dragon||kind==='hound'||kind==='deer'||kind==='rhino';
  const bull=kind==='bull', rhino=kind==='rhino';
  const muzzle=long?21:bull?20:16;
  const jaw=2*hit+Math.max(0,sin(t*3))*.45;
  o(human?'visage':serpent||dragon?'scalehide':'pelt',fur,0,0,0,14,15,13);
  if(!human&&kind!=='eagle'){
    o('orb',ape?0xbd865a:fur,0,-3,10,bull||rhino?12:10,7,long||bull?14:9);
    o('orb',ink,0,-8-jaw,13,8,1+jaw,muzzle-12);
    o('orb',fur,0,-10-jaw*1.7,13,8,3,muzzle-12);
    o('orb',kind==='boar'?0xe69c7f:bull||rhino?0x704343:ink,0,-3,muzzle+2,bull||rhino||kind==='boar'?9:5,bull||rhino?5:2.8,3);
    if(serpent){
      for(const s of sides){
        b('horn',ivory,7*s,-6,17,6*s,-15-jaw,22,2);
        b('lock',cloth,s*7,4,1,s*21,-8,-16,6);
        b('horn',gold,8*s,6,0,16*s,16,-10,3);
        b('spike',ivory,8*s,4,4,24*s,6,-4,2);
      }
    }
    if(bull||rhino||dragon){
      for(const s of sides){
        o('orb',ink,s*4,-3,muzzle+4.3,1.9,1.6,1,.2,0,s*.4);
        b('horn',ivory,s*7,-7,muzzle-2,s*6,-12-jaw*.4,muzzle+1,1.35);
        for(let j=0;j<5;j++){
          const x=s*(10+j%2*2),end=s*(19-j+sin(t*3+j)*.7);
          b('lock',j%2?fur:dragon?0x5ba6ad:0x372124,x,5-j*3,6,end,1-j*5,-9+2*j,4,3);
        }
      }
      for(let j=-3;j<=3;j++)b('lock',dragon?0xc6bc8b:0x302023,j*2,-10,10,j*3,-29+abs(j)*3-jaw,12+sin(4*t+j)*2,3);
    }
  }
  if(human){
    o('orb',kind==='buddha'?0x513126:ink,0,7,-3,15,11,14);
    o('orb',fur,0,-2,13,1.8,3,1.8);
    o('orb',0x633735,0,-7,11,4,.8,1);
    if(['sage','monk','king'].includes(kind)){
      const hair=kind==='sage'?ivory:ink;
      for(let i=-3;i<=3;i++)b('leaf',hair,i*2.5,-7,10,i*1.8,-34+abs(i)*4,16+sin(t*3+i)*2,3,2);
    }
    if(kind==='royal'||kind==='child'||kind==='spider'){
      o('orb',ink,0,1,-11,13,17,9);
      for(const s of sides){
        o('orb',ink,11*s,11,-6,8,8,8);
        o('orb',gold,11*s,11,0,5,5,3);
        o('lamp',fire,11*s,11,2,2.5,2.5,2);
        if(kind!=='child')b('leaf',ink,s*11,6,-6,s*16,-39,-14+sin(t*4)*5,6);
      }
    }
    if(kind==='buddha'){
      for(let j=0;j<3;j++)for(let i=0;i<12;i++){
        const a=i*tau/12+j*.2;
        o('orb',0x292237,(14-j*2)*sin(a),6+j*4,(14-j*2)*cos(a)-1,3,3,3);
      }
      o('orb',0x292237,0,17,-2,7,6,7);
    }else if(kind!=='child'&&kind!=='monk'){
      o('club',gold,0,10,0,16,6,15);
      for(let i=-2;i<=2;i++)b('leaf',i%2?cloth:gold,i*5,9,7,i*9,29-abs(i)*4,4,4,2);
    }
    if(kind==='general'||kind==='buddha'||w==='whips'){
      o('orb',gold,0,6,12,3,5,1.6);o('lamp',fire,0,6,13,1.4,3,1);
    }
  }
  if(kind==='eagle'){
    b('spike',gold,0,-2,9,0,-6,28,8);
    b('spike',gold,0,-5,25,0,-13,26,3);
    for(let j=-2;j<=2;j++)b('leaf',j%2?gold:cloth,j*4,10,0,j*6,23-abs(j)*3,-23,4,2);
  }
  if(kind==='rhino'){
    b('horn',ivory,0,1,18,0,22,30,6);
    o('shell',steel,0,10,-2,15,8,14);
    for(let i=0;i<3;i++)b('horn',cloth,0,12,-4*i,0,24-i*2,-8-5*i,4);
    b('spike',gold,0,2,10,0,12,16,4);
  }
  if(kind==='elephant'){
    let x=0,y=-2,z=13;
    for(let i=0;i<10;i++){
      const X=x+sin(i*.44+t*2)*1.8,Y=y-4*cos(i*.21+hit),Z=z+3*sin(i*.25+hit);
      b('club',fur,x,y,z,X,Y,Z,7-i*.42);x=X;y=Y;z=Z;
    }
  }
  if(kind==='lion'){
    for(let i=0;i<20;i++){
      const a=i*tau/20;
      b('leaf',i%2?fur:cloth,10*cos(a),10*sin(a),0,28*cos(a),28*sin(a)-5,-5,6,5);
    }
  }
  for(const s of sides){
    const ex=human?5:bull||rhino?8.5:7;
    o('orb',ink,s*ex,1,11.7,4,2.8,2,0,0,s*.25);
    o('lamp',fire,s*ex,rhino||bull?1.65:1,bull||rhino||dragon?14:13.2,2.1,human?1:1.48,1.2,0,0,s*.27);
    b('leaf',w==='cymbals'?light:ink,s*(ex-5),2.6,13,s*(ex+6),6,11,1.55,1.9);
    if(!human)b('leaf',dragon?light:fur,s*ex,5,12,s*17,10,5,2.4,2);
    if(human){
      o('orb',fur,s*13,-1,2,2.3,4,2);
      b('lock',ink,s*11,7,3,s*13,-6,2,2.3);
    }
    if(kind==='skull'){
      o('orb',ink,0,-2,19,3,3,2);
      for(let i=0;i<4;i++)o('box',ivory,s*(1+i*1.8),-8,18, .8,2,1);
    }
    if(kind==='boar')o('orb',ink,s*3,-3,21,1.4,2,1);
    if(ape||kind==='mouse'||kind==='elephant'||feline){
      const r=kind==='elephant'?14:kind==='mouse'?9:5;
      o('orb',fur,s*14,feline||kind==='mouse'?10:0,0,r,r*1.2,r*.56);
      o('orb',cloth,s*15,feline||kind==='mouse'?10:0,3,r*.6,r*.73,2);
    }
    if(['hound','rhino','deer','boar'].includes(kind))b('leaf',fur,s*9,7,1,s*20,18,-5,6,3);
    if(kind==='rabbit'){
      const x=s*(13+sin(t*3+s)*3);
      b('leaf',fur,s*6,9,0,x,48,-6,6,4);
      b('leaf',0xc283a9,s*6,12,3,x,44,-3,3.4,2);
    }
    if(dragon||kind==='deer'){
      b('club',gold,s*8,8,0,s*16,20,-6,2.8);
      for(let j=0;j<3;j++)b('spike',gold,s*(13+j*2),17+j*2,-5,s*(10+j*8),30+j*2,-15+j*5,2.4);
      if(dragon){
        for(let i=0;i<5;i++)b('lock',i%2?cloth:0x237b87,s*9,8-i*3,2,s*(23+i),17-6*i,-20+sin(t*3+i)*2,6,4);
        let x=s*6,y=-5,z=22;
        for(let j=1;j<=9;j++){
          const X=s*(6+j*4),Y=-5+sin(j*.56)*6+sin(t*4-j*.41)*j*.38,Z=22+sin(j*.46)*6;
          b('club',light,x,y,z,X,Y,Z,1.25-j*.102);
          x=X;y=Y;z=Z;
        }
      }
    }
    if(kind==='bull'){
      // Broad ridged bases taper into inward-curving ivory points.
      for(let j=0;j<5;j++){
        const a=j*.35,A=a+.35;
        b('club',j===1?gold:ivory,s*(11+21*sin(a)),7+20*(1-cos(a)),j,
          s*(11+21*sin(A)),7+20*(1-cos(A)),j+1,6-j*.74);
      }
      b('horn',ivory,s*31,30,5,s*25,43,9,2.9);
      b('lock',fur,s*11,2,0,s*24,0,1,4);
      for(let i=0;i<5;i++)b('lock',i%2?0x58332c:ink,s*(i*3),9,1,s*i*4,27-i*3,-13,5);
      if(s===1)o('hoop',gold,0,-9,25,5,5,1);
    }
    if(kind==='elephant'||kind==='boar'||feline||ape||dragon){
      const tusk=kind==='elephant';
      b('spike',ivory,s*7,-7,15,s*(tusk?16:8),tusk?-12:kind==='boar'?1:-13,tusk?38:19,tusk?4:2);
    }
    if(feline)for(let i=0;i<3;i++)b('spike',ink,s*12,9-i*4,7,s*6,7-i*4,13,1.7);
    if(kind==='leopard')for(let j=0;j<5;j++)o('orb',ink,s*(4+j%2*4),13-j,6+j,1.8,1.3,1.3);
    if(!['tiger','hound','eagle'].includes(kind))o('hoop',gold,s*14,-5,5,3,4,1);
  }
  if(!human&&kind!=='eagle'){
    o('club',gold,0,9,0,12,3,12);
    o('leaf',gold,0,10,11,4,7,2);
    o('lamp',fire,0,10,13,2,3,1);
  }
}
const abs=Math.abs;

function wings(k,m,spread=1){
  const {link:b,add:o}=k;
  for(const s of sides){
    const flap=sin(m.t*5)*.36+m.wind*.6-m.hit*.5;
    k.push(s*10,0,0,0,s*.15,s*flap,spread);
    b('orb',m.cloth,0,0,0,s*47,17,-10,10,9);
    for(let i=0;i<12;i++){
      const x=20+i*2.7;
      const X=28+i*6.6,Y=-9+i*2.8,Z=-59+i*3+5*sin(m.t*5-i*.23);
      b('leaf',i%3?m.fur:gold,s*x,11,-10,s*X,Y,Z,6,3);
      b('leaf',i%2?m.cloth:gold,s*(x-9),8,-5,s*X*.75,Y+5,Z*.72,5,4);
      o('orb',light,s*x,16,-12,2.5,2,2);
    }
    k.pop();
  }
}

function weapon(k,m,s){
  const {add:o,link:b}=k,{weapon:w,fire,cloth,t}=m;
  if(w==='fists'||w==='web'||w==='nine'||w==='eyes'||w==='plumes')return;
  if(w==='cymbals'){
    o('orb',gold,0,0,5,18,18,3);o('orb',light,0,0,8,6,6,4);return;
  }
  if(w==='claws'||w==='needles'){
    for(let i=-1;i<=1;i++)b('spike',w==='claws'?ivory:light,3*i,2,1,6*i,12,27,1.8);
    return;
  }
  if(s<0){
    if(w==='rings')o('hoop',light,0,2,1,16,16,1);
    if(w!=='whips')return;
  }
  if(w==='dipper'||w==='bells'){
    for(let i=0;i<(w==='bells'?3:1);i++){
      const x=w==='bells'?(i-1)*12:0,r=w==='bells'?6:14;
      o('club',gold,x,13,0,r,12,r,w==='bells'?0:PI);
      o('lamp',fire,x,7,0,r*.7,3,r*.7);
    }
    return;
  }
  if(w==='pipa'){
    o('orb',jade,0,6,0,13,18,5);
    o('orb',ivory,0,6,3,11,15,3);
    o('box',gold,0,30,1,3,17,2);
    for(let i=-2;i<=2;i++)o('box',ink,i,18,6,.26,21,.4);
    return;
  }
  if(w==='serpent'||w==='whips'){
    let x=0,z=0;
    for(let j=0;j<13;j++){
      const X=s*sin(j*.66+t*4)*j*.8,Z=cos(t*3+j*.34)*j;
      b('club',j%2?gold:cloth,x,j*4,z,X,j*4+4,Z,w==='serpent'?4:2.7);
      x=X;z=Z;
    }
    o('rock',fire,x,53,z,5,6,5);
    return;
  }
  const staff=['rake','crescent','maul','pole','trident','spear','rings','flame','halberd','branch','club'].includes(w);
  o('club',ink,0,staff?0:11,0,2.1,staff?103:50,2.1);
  for(const y of [7,28,34,staff?-49:-12])o('club',gold,0,y,0,2.8,4,2.8);
  if(k.cast&&w==='maul'){
    o('basalt',0x503337,0,37,0,16,17,15);
    for(const y of [24,49])o('club',gold,0,y,0,17,3,16);
    for(const side of sides){
      b('horn',ivory,side*11,40,0,side*23,56,2,4);
      b('leaf',fire,side*9,30,13,0,44,14,2);
    }
    o('lamp',fire,0,36,15,2,6,1);
    return;
  }
  switch(w){
    case 'pestle':
      o('club',0xbdf6d0,0,34,0,8,22,8);
      for(const y of [23,43])o('club',gold,0,y,0,9,4,9);
      break;
    case 'palm':break;
    case 'parasol':
      o('spike',cloth,0,42,0,32,19,32);
      for(let j=0;j<12;j++){
        const a=j*tau/12,x=cos(a)*30,z=sin(a)*30;
        b('club',gold,x,33,z,0,52,0,1);
        o('leaf',red,x,27,z,1,7,1);
      }break;
    case 'fan':
      for(let j=-6;j<=6;j++){
        const a=j*.102;
        b('leaf',j%2?jade:0x51a450,0,7,0,55*sin(a),58*cos(a),-4,4,1.8);
        b('spike',light,0,8,2,55*sin(a),58*cos(a),-2,.8);
      }break;
    case 'rake':
      o('box',steel,0,50,0,18,3,2);
      for(let j=-4;j<=4;j++)b('spike',ivory,4*j,51,0,4*j,61,6,2);
      break;
    case 'crescent':
      for(let i=-5;i<=5;i++)o('orb',light,3*i,50+i*i*.38,0,3.4,4,2);
      break;
    case 'maul':case 'club':
      o('mail',steel,0,35,0,12,16,12);
      for(const y of [21,48])o('shell',gold,0,y,0,13,5,13,y===21?PI:0);
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        o('leaf',gold,11*sin(a),36,11*cos(a),2,13,2,0,a);
        o('rock',fire,12*sin(a),35,12*cos(a),1.6,3,1.6);
      }
      o('spike',ivory,0,55,0,4,12,4);
      break;
    case 'spear':case 'trident':case 'flame':case 'rings':case 'halberd':
      for(let i=-1;i<=1;i++){
        const dx=w==='halberd'?13:w==='trident'?14:10;
        b('leaf',w==='spear'?0xd5e8fa:i===0?ivory:gold,0,37,0,i*dx,i===0?72:56,0,i===0?4.6:3,1.8);
        if(i&&w==='trident')b('horn',ivory,i*dx,54,0,i*dx*.85,67,0,1.9);
      }
      o('leaf',red,0,31,0,4,12,4);break;
    case 'blade':case 'sabre':case 'ice':case 'fire':case 'sand':
      o('leaf',gold,0,9,0,3,14,3,0,0,PI*.5);
      b('leaf',steel,0,8,0,0,64,0,6,2);
      for(const side of sides){
        b('spike',fire,0,9,side*2,0,64,side,1.25);
        b('horn',gold,side*6,8,0,side*11,17,0,2.5);
      }
      break;
    case 'branch':
      for(let j=-2;j<=2;j++)b('spike',gold,0,31,0,9*j,54-4*abs(j),0,2.5);
      break;
    case 'pole':
      o('club',gold,0,46,0,3,12,3);break;
    default:
      o('hoop',gold,0,41,0,12,12,1);
      o('lamp',fire,0,41,0,5,7,5);
      if(w==='bones')for(let i=-1;i<=1;i++)o('rock',ivory,i*8,33,0,5,6,4);
  }
}

function warrior(k,m){
  const {add:o,link:b}=k,{kind,weapon:w,cloth,fur,fire,t,walk,pace,wind,hit,down,turn}=m;
  const titan=w==='fists',spider=kind==='spider',beast=['bull','ape','lion','boar','rhino','elephant'].includes(kind);
  const robe=['royal','sage','skull','mouse','rabbit','monk'].includes(kind);
  const general=m.id==='erlang',ox=kind==='bull',sea=m.id==='dragon_king',child=kind==='child';
  const courtDress=k.cast&&(robe||kind==='general'||sea||ox||spider||kind==='deer');
  const draped=courtDress&&(robe||sea);
  const broad=titan?1.34:ox?1.39:general?.83:sea?1:child?.72:beast?1.1:robe?.83:.94;
  const breath=sin(t*(ox?2.2:2.8))*(ox?1.1:.85);
  const rest=spider?41:ox?46:general?62:sea?57:child?46:beast?49:53;
  const leg=ox?25:general?30.5:sea?28:child?23:beast?24:26;
  const hip=rest-pace*((ox?4:3)-1.4*cos(2*m.phase+.52))-6*wind-5*hit-26*down;
  const heave=ox?.32:sea?-.04:beast?.14:0;
  if(spider){
    o('scalehide',ink,0,34,-24,25,23,31);
    for(let i=0;i<4;i++)for(const s of sides){
      const lift=max(0,s*(i%2?walk:-walk))*12;
      const x=(42+(i%3)*5)*s,z=(i-1.5)*24;
      b('club',cloth,11*s,37,-8,x,47+lift,z,5.5);
      o('rock',gold,x,47+lift,z,6,6,6);
      b('spike',ink,x,47+lift,z,x*1.48,lift,z*1.3+s*walk*12,6);
      o('lamp',fire,s*(i*3+2),49,-32+i*6,2,3,3);
    }
  }else for(const s of sides){
    const cycle=m.travel+(s<0?.5:0);
    const rise=clearance(cycle)*pace*12;
    const foot=footfall(cycle,17)*pace+s*(7+hit*8)*(1-pace);
    const dy=hip-4-rise,d=hypot(dy,foot);
    const offset=Math.sqrt(max(0,leg**2-.25*d*d));
    const knee=foot*.5+offset*dy/d;
    const kneeY=hip-dy*.5+offset*foot/d;
    const x=s*(ox?16:general||child?8:beast?12:10),r=ox?9.3:general||child?5:beast?7.2:6.3;
    if(!draped){
      b('sleeve',cloth,x*.68,hip+1,0,x,kneeY,knee,r*1.18);
      o('shell',steel,x,kneeY,knee,r,6,r);
      o('leaf',gold,x,kneeY-2,knee+r*.72,3.5,7,2);
    }
    b('sleeve',ink,x,kneeY,knee,x,4+rise,foot,draped?r*.74:r*.92);
    if(ox&&k.cast){
      for(const toe of sides)o('basalt',0x362830,x+toe*4,4+rise,foot+2,4.55,4,11,.04*rise,.09*toe);
    }else o('shoe',ink,x,4+rise,foot+2,r,4,10,.041*rise,.13*s);
    o('club',gold,x,8+rise,foot,r*.82,1.8,r*.78);
    if(w==='rings'||w==='flame'){
      o('hoop',fire,s*12,rise,foot+5,11,11,1,0,PI/2);
      b('leaf',red,s*12,rise,foot,s*12,rise+9,foot-29,4);
    }
  }
  if(draped){
    // Hang from the pelvis, independent of shoulder twist. Shorten the
    // hem on a drop so it cannot pass through the floor.
    const length=min(sea?47:42,hip-6);
    const hem=sea?0x11616b:kind==='monk'?0xaf4622:kind==='royal'?0x7dc8ae:cloth;
    o('brocade',hem,0,hip-length*.5+2,1,sea?25:23,length*.5+2,21+pace*2,-.04,-turn*.13,walk*.035);
  }
  if(robe&&!courtDress){
    o('club',cloth,0,hip-15,-2,18,44,16);
    o('club',gold,0,hip-36,-2,18,2,16);
  }
  // Lead with the hips and shoulder. The head counter-rotates to track the target.
  k.push(0,hip,0,heave+.12*pace-.23*wind+.32*hit+.62*down,turn+.15*walk,(ox?.06:.023)*walk,child?.87:1,ox?1:child?.77:beast?.92:.86);
  if(courtDress) court(k,m);
  else {
    o('mail',robe||child?cloth:kind==='lion'?0x6a4537:0x384456,0,18+breath*.4,0,22*broad,18,17*broad);
    o('club',gold,0,3,0,17*broad,4,14*broad);
    o('shell',cloth,0,31+breath,0,19*broad,8,14*broad);
    for(const s of sides){
      b('club',gold,s*17*broad,30,6*broad,s*4,21,17*broad,2);
      b('club',cloth,s*15*broad,7,8*broad,s*4,16,16*broad,2);
      for(let i=0;i<5;i++){
        const x=(6+i*2)*s*broad;
        b('leaf',i%2?gold:cloth,x,4,13*broad-i,x*1.18,-15+abs(i-1)*2+2*walk*s,17*broad-i,3,1.4);
      }
    }
    o('club',cloth,0,0,0,18*broad,7,15*broad);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      o('leaf',j%2?cloth:steel,sin(a)*17*broad,-6,cos(a)*14*broad,5,12,2,-.36,a);
      o('orb',gold,sin(a)*18*broad,-1,cos(a)*15*broad,1.4,2,1.4);
    }
    for(const s of sides){
      k.push(s*21*broad,28+breath,0,0,0,s*(.23+wind*.3));
      for(let j=0;j<(child?1:3);j++){
        o('shell',j===1?gold:cloth,s*(2-j),7-j*5,0,13-j,8,15-j);
        for(let i=-1;i<=1;i++)o('orb',gold,s*(2-j)+i*6,2-j*5,13-j-abs(i)*2,1.5,1.5,1.5);
      }
      k.pop();
      if(beast||kind==='dragon')for(let j=0;j<6;j++)
        b('lock',j%2?fur:ink,s*(11+j)*broad,36,2-j,s*(20+j)*broad,47-j*2+breath,-18-j*2,6,4);
      if(beast||kind==='king')for(let j=0;j<3;j++)
        b('spike',ivory,s*(18+3*j)*broad,30,j*3,s*(22+5*j)*broad,46-4*j,3*j,3);
      // The cloth tips lag behind the shoulder on the return stroke.
      for(let j=0;j<3;j++){
        const x=s*(10+j*3),z=-13-j*6;
        const X=x+s*(5+2*j)+3*sin(t*3+j),Z=z-9-9*pace;
        b('leaf',cloth,x,30,z,X,6,Z,7,2.3);
        b('leaf',j===1?red:cloth,X,9,Z,X+s*5+6*sin(t*3+j-1.4)-m.sway*12,-17-j*5,Z-7-18*pace+6*cos(t*4+j),6,2);
      }
    }
    o('orb',gold,0,19,16*broad,9,9,4);
    o('orb',ink,0,19,18*broad,7.6,7.6,3);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      o('leaf',gold,5*sin(a),19+5*cos(a),20*broad,1.55,3.9,1.1,0,0,-a);
    }
    o('orb',gold,0,19,21*broad,4.4,4.4,2.2);
    o('lamp',fire,0,19,22*broad,2.5,2.5,1.6);
  }
  if(kind==='monk')for(let j=0;j<9;j++)o('orb',w==='cymbals'?gold:ivory,(j-4)*4,20+(j-4)**2*.6,17-abs(j-4),3.2,3.2,3.2);
  if(w==='sand'){
    // The three rhinos fight together. Separate Dust's two hanging
    // standards from Heat's radial headdress even without their colors.
    for(const side of sides){
      const x=side*38;
      b('club',ink,side*11,14,-15,x,77,-22,2.2);
      b('horn',gold,x,77,-22,x+side*5,88,-22,3);
      b('club',gold,x-side*6,72,-22,x+side*19,72,-22,1.6);
      const swing=side*(walk*4+wind*6+sin(t*3)*1.7);
      b(k.cast?'brocade':'leaf',cloth,x+side*7,72,-22,x+side*7+swing,36,-25,11,1.6);
      b('leaf',gold,x+side*7,68,-19,x+side*7+swing,41,-22,6,1.2);
      o('lamp',fire,x+side*7+swing*.5,55,-19,3,4,1);
    }
  }
  if(w==='plumes'||w==='eyes'||w==='nine'||w==='ice'||w==='fire'){
    const n=w==='nine'?8:w==='plumes'?15:w==='eyes'?19:7;
    for(let j=0;j<n;j++){
      const a=(j/(n-1)-.5)*PI*1.3;
      const x=sin(a),y=cos(a),r=55+sin(t*3+j)*3+wind*10;
      const tint=w==='plumes'?[0x32c290,0xd54c48,0xf1cb5a,0x5fb0eb,0xc64fe6][j%5]:fire;
      if(w==='nine'){
        b('club',cloth,9*x,31,-9,r*x,44+y*r,-6,6);
        k.push(r*x,44+y*r,-6,-.18,x*.42,0,.53);
        face(k,m,'lion');k.pop();
      }else{
        b(w==='ice'?'spike':'leaf',cloth,x*7,26,-15,x*r,36+r*y,-25,6,3);
        o('orb',gold,x*r*.86,36+r*y*.86,-20,5,5,4);
        o('lamp',tint,x*r*.86,36+r*y*.86,-17,3,4,3);
        if(w==='eyes')o('orb',ink,x*r*.86,36+r*y*.86,-14,1.2,2,1);
      }
    }
  }
  if(w==='pestle'||w==='sceptre'||w==='dipper'){
    o('hoop',fire,0,53,-19,39,39,1);
    for(let i=0;i<12;i++){
      const a=i*PI/6+t*.38;
      o('rock',gold,42*cos(a),53+42*sin(a),-18,2,2,2,0,0,a);
    }
  }
  if(child&&k.cast){
    // Nezha's red armillary sash billows behind his twin rings.
    for(const s of sides){
      let x=s*10,y=27,z=-4;
      for(let j=1;j<=9;j++){
        const u=j/9,X=s*(10+32*sin(u*2.35)),Y=27+22*sin(5*u)-u*29+4*sin(t*4+j*.56),Z=-4-u*26-pace*12;
        b('silk',w==='rings'?0xe42839:0xed6c1e,x,y,z,X,Y,Z,3.7,1.3);
        x=X;y=Y;z=Z;
      }
    }
  }
  if(kind==='eagle'){k.push(0,32,-10);wings(k,m,.85);k.pop()}
  if(kind==='ape'){
    for(let j=0;j<12;j++)o('orb',fur,-5-j*2,-8+sin(j*.5)*7,-13-j*2.3,3.5,3.5,3.5);
  }
  if(!sea||!k.cast)o('club',ox?fur:cloth,0,36,2,ox?14:7,14,ox?14:7);
  const neck=sea&&k.cast?62:ox?43:general?49:47;
  k.push(0,neck+breath,ox?16:sea?11:beast?8:5,(general?-.09:ox?.035:sea?-.065:-.25)-heave-.32*turn*turn+down*.45,
    -turn*.7,.04*sin(t*3)-.11*m.sway,child?1.08:ox?1:general?.79:beast?.87:.82);
  face(k,m);
  k.pop();
  for(const s of sides){
    const active=s===1||titan||m.area||w==='cymbals'||w==='whips';
    const drive=active?hit:0,pull=active?wind:0;
    const x=s*21*broad,elbow=x+s*((general?4:6)+pull*10);
    const ey=10+pull*15+drive*12,ez=1-pull*10+drive*17-s*walk*8;
    const hx=x+s*(6+pull*3-drive*10),hy=(s===1?3:-4)-(general?5:0)+pull*35+drive*12, hz=15+drive*28-s*walk*12;
    const r=titan?13:ox?10:general?4.75:child?5:beast?8:6;
    const loose=k.cast&&(sea||robe);
    const upper=ox?fur:general?0x233456:cloth;
    b(k.cast&&ox?'pelt':loose?'brocade':'sleeve',upper,x,28,0,elbow,ey,ez,loose?r*1.57:r*1.12);
    o('orb',upper,elbow,ey,ez,r,r,r);
    b(ox&&k.cast?'hide':'sleeve',ox?0x672f24:general?0xa9c2ce:steel,elbow,ey,ez,hx,hy,hz,r*1.1);
    if(loose)b('brocade',sea?0x1c7a7c:cloth,elbow,ey-18+5*hit,ez-3,hx,hy+3,hz-2,10,9);
    b('club',gold,elbow,ey,ez,elbow+(hx-elbow)*.3,ey+(hy-ey)*.3,ez+(hz-ez)*.3,r*1.22);
    if(!general&&!loose)o('shell',ox?0x703c36:gold,hx,hy+1,hz-3,r*1.17,r*1.14,r*1.2,PI/2);
    o('orb',fur,hx,hy,hz+2,r,r,r);
    if(titan)for(let j=-2;j<=2;j++)o('rock',ink,hx+j*5,hy,hz+12,3,6,5);
    for(let j=-1;j<=1;j++)o('orb',fur,hx+s*j*r*.42,hy-.5,hz+r*.96,r*.32,r*.48,r*.45);
    const angle=(general?.11:sea?.06:ox?.08:.25)-(beast?1.28:.93)*pull+drive*(m.area?2.04:1.33)+.06*walk+.035*breath;
    k.push(hx,hy,hz+4,angle,0,(general?-.67:sea?-.48:ox?-.62:-.23)*s+.39*drive*s+.18*m.sway);
    weapon(k,m,s);k.pop();
  }
  k.pop();
}

function buddha(k,m){
  const {add:o,link:b}=k;
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    o('leaf',i%2?gold:0xc05d48,36*cos(a),7,36*sin(a),7,15,5,.9,PI/2-a);
    b('spike',light,37*cos(a),71+37*sin(a),-25,52*cos(a),71+52*sin(a),-25,3);
  }
  for(const r of [34,41])o('hoop',m.fire,0,71,-26,r,r,1);
  o('orb',m.cloth,0,45,0,28,33,22);
  for(const s of sides){
    o('orb',gold,s*13,21,9,27,13,19,0,s*.5);
    b('orb',gold,21*s,58,0,s*29,35,13,10);
    const y=s===1?51+m.wind*21-m.hit*11:30;
    b('club',m.fur,s*29,35,13,s*18,y,29,7);
    o('orb',m.fur,s*18,y,29,8,8,5);
    for(let i=-2;i<=2;i++)o('orb',light,s*18+3*i,y+8,29,1.7,7-abs(i),2);
    b('leaf',red,s*20,58,13,0,28,24,8,3);
  }
  k.push(0,82,0,-.14+.3*m.down,0,0,1.32);face(k,m);k.pop();
}

function serpent(k,m){
  const {add:o,link:b}=k, hydra=m.kind==='hydra',dragon=m.kind==='dragon';
  const n=hydra?9:1;
  const count=hydra?9:22;
  for(let j=0;j<n;j++){
    let x=0,y=hydra?21:12,z=0;
    const a=(j-4)*.44;
    for(let i=0;i<=count;i++){
      const u=i/count,w=sin(u*5+m.t*3+j),r=hydra?7:dragon?5+u*8:13;
      let X,Y,Z;
      if(hydra){
        X=sin(a)*u*57+5*w;Y=22+u*(26+42*cos(a)+m.wind*12);Z=u*(j===4?37:-14+abs(j-4)*6)+m.hit*19;
      }else if(dragon){
        X=sin(u*7+m.t*4)*22*(1-u);Y=27+u*32+10*w+m.wind*18*u;Z=-90+u*(133+24*m.hit);
      }else{
        X=cos(u*9)*38*(1-u**4)+w*4;Y=11+u**2*67+m.wind*18*u;Z=sin(u*9)*38+u**6*(19+m.hit*34);
      }
      if(i)b('club',m.fur,x,y,z,X,Y,Z,r);
      o('scalehide',m.fur,X,Y,Z,r,r,r);
      if(hydra&&i%2===0){
        for(const s of sides)b('leaf',i===8?gold:m.cloth,X+s*3,Y+3,Z,X+s*11,Y-5,Z-5,3,2);
        o('orb',i===8?gold:0xb46439,X,Y-2,Z+5,5,3,2);
      }
      if(i%2===0){
        o('orb',m.cloth,X,Y+r*.6,Z,r*.81,r*.53,r*.9);
        b('spike',gold,X,Y+r*.6,Z,X,Y+r*1.62,Z-r*.65,3);
      }
      if(dragon&&(i===9||i===17))for(const s of sides){
        b('club',m.fur,X,Y,Z,X+s*24,Y-17,Z+10,5);
        for(let l=-1;l<=1;l++)b('spike',ivory,X+s*24,Y-17,Z+10,X+s*27+l*4,Y-20,Z+20,2);
      }
      x=X;y=Y;z=Z;
    }
    k.push(x,y,z,m.hit*.3-.23,hydra?a*.48:0,0,hydra?.69:1.16);
    face(k,m,dragon?'dragon':'python');k.pop();
  }
  if(hydra){
    o('mail',m.cloth,0,23,0,37,20,29);
    for(let i=0;i<16;i++){
      const a=i*PI/8,x=sin(a),z=cos(a),curl=sin(m.t*3+i);
      b('lock',i%2?m.fur:0x5b2129,22*x,24,17*z,43*x,6+curl*3,35*z,9,5);
      b('horn',i%2?ivory:gold,28*x,24,23*z,40*x,38+curl*3,33*z,3);
    }
    o('shell',gold,0,23,28,9,5,9,PI/2);
    o('lamp',m.fire,0,23,32,3,5,2);
  }
}

function beast(k,m){
  const {add:o,link:b}=k,{kind,cloth,fur,fire,hit,wind,pace,phase,t}=m;
  const turtle=kind==='turtle', dog=kind==='hound', bird=kind==='eagle';
  if(bird){
    o('pelt',fur,0,45,0,18,17,37,-.18);
    k.push(0,55,25,-.13+hit*.41);face(k,m);k.pop();
    k.push(0,52,0);wings(k,m);k.pop();
    for(let j=-3;j<=3;j++)b('leaf',j%2?gold:cloth,j*2,43,-18,j*8,42+sin(t*5+j)*6,-76+abs(j)*6,7,3);
    for(const s of sides){
      b('club',gold,s*9,41,4,s*12,23,15+hit*18,4);
      for(let i=-1;i<=1;i++)b('spike',ink,s*12,23,15+hit*18,s*12+i*4,17,24+hit*18,2);
    }
    return;
  }
  o(turtle?'scalehide':'pelt',fur,0,31,0,turtle?34:17,17,36);
  if(turtle){
    o('scalehide',cloth,0,38,0,39,27,42);
    o('club',gold,0,36,0,41,4,45);
    for(let j=-2;j<=2;j++)for(let l=-2;l<=2;l++){
      const d=j*j+l*l;if(d>5)continue;
      const h=64-d*2.85;
      o('rock',jade,14*j,h,14*l,8,5,9);
      o('rock',cloth,14*j,h+2,14*l,7,5,7);
    }
    o('hoop',fire,0,72,0,14,14,1,-PI/2);
    for(let i=0;i<10;i++)o('orb',fur,26*cos(i*.6+t),49+2*i,26*sin(i*.6+t),8,7,8);
    o('rock',jade,26*cos(6+t),71,26*sin(6+t),10,9,10);
  }else{
    for(let i=0;i<11;i++){
      const u=i/10;
      o('orb',i%2?fur:ink,sin(t*4-u)*u*11,34+u*u*27,-31-u*29,4,5,5);
    }
    if(!dog)for(let j=-3;j<=3;j++)o('orb',ink,0,39,j*6,15-abs(j),10-abs(j),1.8,0,.12*j);
    o('club',gold,0,36,23,19,5,18,1.18);
  }
  k.push(0,turtle?29:43,32+hit*14,-.25+.38*hit,0,0,turtle?.84:1.1);
  face(k,m);k.pop();
  for(const s of sides)for(const front of sides){
    const stride=phase+(front*s===1?PI:0);
    const x=s*(turtle?26:12),y=6+max(0,cos(stride))*pace*14+(front>0?wind*19:0);
    const z=front*21+sin(stride)*pace*14+(front>0?hit*24:0);
    const knee=front*16+sin(stride)*pace*7;
    b('club',fur,x,33,front*19,x,17+y*.5,knee,8);
    b('club',cloth,x,17+y*.5,knee,x,y,z,6);
    o('orb',fur,x,y,z,8,6,10);
    for(let j=-1;j<=1;j++)b('spike',ivory,x+j*4,y,z+4,x+j*4,y-2,z+14,1.8);
  }
}

// A clock per actor keeps gait tied to travel and stops it during hit-stop,
// quizzes, dialogue and reward choices. Animation never writes simulation state.
const motion=new WeakMap();
export function drawMyth(k,id,e,player,time,dt,aim,reduced){
  const [kind,weapon,fur,cloth,fire]=profiles[id];
  const hero=e===player,clone=id==='clone',hound=id==='hound';
  const form=hero&&id!=='erlang',t=reduced?0:time;
  const moving=clone?e.state==='run':hypot(e.vx,e.vy)>8;
  const attacking=clone?e.state==='attack':e.isAttacking;
  const cast=hero&&e.isCastingSpell, special=hero&&e.isSpecialActive;
  const action=attacking?e.campaignAction:null;
  const area=action==='aoe'||cast;
  const progress=attacking?clamp(1-e.attackDuration/e.attackMaxDuration):
    cast?clamp(1-e.castSpellDuration/e.castSpellMaxDuration):special?clamp(1-e.specialDuration/e.specialMaxDuration):0;
  // The hound's leap reaches the target later than its normal bite.
  let contact=.55;
  if(hero){
    if(attacking)contact=e.activeAttackContactAt||.5;
    else if(cast)contact=.18;
    else if(special)contact=form?.20:e.specialMaxDuration===.46?.38:.48;
  }else if(hound)contact=e.state==='hound_empowered_slam'?.72:.58;
  else if(action==='aoe')contact=e.isBuddhaBoss?.99:.72;
  else if(action==='mobility')contact=.84;
  if(e.pendingBossAttack?.contactAt)contact=e.pendingBossAttack.contactAt;
  const wind=ease(progress/(contact*.68))*(1-ease((progress/contact-.68)/.32));
  const hit=ease((progress/contact-.7)/.3)*(1-ease((progress-contact)/(1-contact)));
  const dash=e.isDashing?clamp(1-e.dashDuration/e.dashMaxDuration):0;
  const target=clone?e.targetEnemy:hound?e.attackTarget:player;
  let a=hero?aim:target?atan2(target.y-e.y,target.x-e.x):0;
  if((hero||hound)&&moving)a=atan2(e.vy,e.vx);
  if((attacking||cast||special)&&!clone&&!e.isBuddhaBoss)a=e.attackAngle;
  if(cast&&e.castActive?.kind==='erlang_judgment')a=atan2(e.castActive.y-e.y,e.castActive.x-e.x);
  if(dash)a=atan2(e.dashTargetY-e.dashStartY,e.dashTargetX-e.dashStartX);
  let state=motion.get(e);
  if(!state||state.id!==id||time<state.last||time-state.last>.2){
    state={id,x:e.x,y:e.y,yaw:PI/2-a,phase:0,travel:0,pace:0,down:0,sway:0,last:time,born:time};
    motion.set(e,state);
  }
  const size=clone?.79*clamp(e.duration/.4):hound?.82:hero?(id==='titan'?1.77:id==='erlang'?(e.isManifested?1.79:1.36):1.34):
    id==='buddha'?2.14:min(1.94,e.radius/38);
  const dist=hypot(e.x-state.x,e.y-state.y);
  if(dt){
    const delta=PI/2-a-state.yaw;
    state.yaw+=atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*(attacking?26:11)));
    state.pace+=((moving&&!dash&&!e.isSubdued?1:0)-state.pace)*(1-Math.exp(-dt*16));
    state.phase+=min(dist,dt*360)*.047;
    if(!dash&&!e.isSubdued)state.travel+=min(dist,dt*360)*.42/(34*max(.5,size));
    state.sway+=((wind-hit)-state.sway)*(1-Math.exp(-dt*9));
    state.down+=((e.isSubdued||e.isKnockedDown?1:0)-state.down)*(1-Math.exp(-dt*10));
    state.x=e.x;state.y=e.y;state.last=time;
  }
  if(e.isSubdued&&!dt)state.down=1;
  const {down,pace,travel}=state;
  const biped=!['hydra','python','spider'].includes(kind)&&!['roc','tortoise','tiger','hound','phoenix','dragon'].includes(id);
  const phase=biped?travel*tau:state.phase;
  const walk=(biped?cos(phase+.24):sin(phase))*pace;
  const turn=(wind*.68-hit*.84)*(e.currentCombo===1?-1:1);
  const appear=form&&!reduced?ease((time-state.born)/.24):1;
  const flying=e.campaignBossProfile?.mobility==='fly'||id==='roc'||id==='dragon';
  const hover=flying?(14+6*sin(t*4))*(1-down):0;
  const lift=(e.mobilityLift||e.houndVisualLift||0)+hover+sin(dash*PI)*36;
  const duck=area?hit*5:0;
  const f=k.frame;
  f.position.set(e.x,lift+duck+wind*(form?12:3),e.y);
  f.rotation.set(.09*hit-.09*wind-.13*clamp(e.hurtTimer||0),state.yaw,biped?0:walk*.034,'YXZ');
  const vanish=action==='mobility'&&e.campaignBossProfile?.mobility==='teleport'&&!reduced?sin(progress*PI)**6:0;
  const scale=size*(.68+.32*appear)*(1-.65*vanish);
  f.scale.set(scale,scale*(1-.22*down),scale);
  f.updateMatrix();
  k.flashColor.setHex(e.freezeTimer>0?0x6bdeff:e.burnTimer>0?0xff521a:0xffe4af);
  k.flash=e.isSubdued?0:min(.58,.49*clamp((e.hurtTimer||0)*5)+.2*vanish+(e.freezeTimer>0||e.burnTimer>0?.18:0)+.42*(1-appear));
  const m={id,kind,weapon,fur,cloth,fire,t,walk,phase,travel,pace,down,area,hit,wind,turn,sway:reduced?0:state.sway};
  if(id==='buddha')buddha(k,m);
  else if(kind==='hydra'||kind==='python'||id==='dragon')serpent(k,m);
  else if(['tiger','tortoise','roc','hound','phoenix'].includes(id))beast(k,m);
  else warrior(k,m);
  if(hero&&e.isManifested){
    for(const s of sides)k.add('hoop',fire,0,74,-22,42+s*4,42+s*4,1);
  }
  k.flash=0;
  return fire;
}
