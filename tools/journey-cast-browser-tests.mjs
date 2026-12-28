// Bind every registered actor against the same meshes as the game. Optionally
// save the instancing transforms for the static GLB turntable exports.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {browser,errors,open,url} from './journey-browser-fixture.mjs';
// A static reduced-motion idle should still react to an attack. Exercise
// both the current pack and the emergency meshes with the same clock.
async function checkMotion(page){
  await page.evaluate(async()=>{
    const T=await import('./sage/three.min.js');
    const {batch,creature}=await import('./sage/creatures.js');
    const {identity,drawMyth}=await import('./sage/myths.js');
    const scene=new T.Scene(),kit=batch(scene,3600),target={x:0,y:255};
    for(const id of ['mountain_archer','campaign_monkey','shrine_keeper','campaign_dragon_king','campaign_erlang','campaign_bull_king',
      'campaign_rhino_dust','ngp_thunder_drum_colossus','ngp_lion_fang_brute']){
      const e=new Enemy(id,0,0);
      const pose=t=>{
        if(e.isBoss)drawMyth(kit,identity(e),e,target,t,.016,0,true);
        else creature(kit,e,target,t,true,.016);
        kit.flush();
        const state=[];
        for(const m of scene.children){
          if(!m.count)continue;
          if(!m.geometry.attributes.position)throw Error('Missing geometry '+id);
          state.push(...m.instanceMatrix.array.subarray(0,m.count*16));
        }
        if(!state.length||!state.every(Number.isFinite))throw Error('Invalid pose '+id);
        return JSON.stringify(state);
      };
      const idle=pose(1);
      if(pose(1.13)!==idle)throw Error('Reduced motion idle changed '+id);
      Object.assign(e,{isAttacking:true,attackAngle:Math.PI/2,attackMaxDuration:1,attackDuration:.45});
      if(pose(1.14)===idle)throw Error('Missing attack cue '+id);
    }
  });
}
try{
  const page=await open();
  const {poses,samples}=await page.evaluate(async()=>{
    const T=await import('./sage/three.min.js');
    const {batch,creature}=await import('./sage/creatures.js');
    const {identity,drawMyth}=await import('./sage/myths.js');
    const scene=new T.Scene(),kit=batch(scene,3600);
    const poses={},p={x:0,y:255};
    if(!kit.cast)throw Error('Missing cast');
    const variants=['tiger','dragon','roc','titan','tortoise','clone','phoenix','erlang'];
    for(const id of [...Object.keys(ENEMY_TYPES),...variants]){
      const form=variants.includes(id);
      const e=new Enemy(form?'campaign_erlang':id,0,0);
      Object.assign(e,{vx:0,vy:0,duration:2});
      const actor=form?id:e.isBoss||e.isHound?identity(e):null;
      for(const attack of [false,true]){
        Object.assign(e,{isAttacking:attack,attackAngle:Math.PI/2,attackMaxDuration:1,attackDuration:.45});
        if(actor)drawMyth(kit,actor,e,form&&id!=='clone'?e:p,1.6,.016,Math.PI/2,true);
        else creature(kit,e,p,1.6,false,.016);
        kit.flush();
        const parts=[];
        for(const m of scene.children){
          const name=m.geometry.name||(m.geometry.isRingGeometry||m.geometry.type==='RingGeometry'?'hoop':'lamp');
          for(let i=0;i<m.count;i++){
            const matrix=Array.from(m.instanceMatrix.array.subarray(i*16,i*16+16));
            const rgb=Array.from(m.instanceColor.array.subarray(i*3,i*3+3));
            if(!matrix.every(Number.isFinite)||!rgb.every(Number.isFinite))throw Error('Invalid '+id+' '+name);
            parts.push({name,matrix,rgb});
          }
        }
        if(!parts.some(part=>['mail','pelt','scalehide','visage','cuirass','brocade','mane','hide','basalt'].includes(part.name)))throw Error('No body '+id);
        if(id==='mountain_archer'&&!parts.some(part=>part.name==='bow'))throw Error('Missing bow');
        if(!attack)poses[id]=parts;
      }
    }
    // Track the planted boot / cloven hoof through a steady, straight
    // approach. Measure in world space after the distance-driven warm-up.
    const field=(name)=>scene.children.find(x=>x.geometry.name===name);
    const samples={};
    for(const id of ['mountain_archer','campaign_monkey','shrine_keeper','campaign_erlang','campaign_bull_king']){
      const e=new Enemy(id,0,0);
      const model=e.isBoss?identity(e):null;
      e.vx=0;e.vy=128;
      const feet=[{},{}];
      let worst=0,held=0;
      for(let j=0;j<170;j++){
        e.y=j*e.vy/60;
        const target={x:0,y:e.y+300};
        if(model)drawMyth(kit,model,e,target,4+j/60,1/60,0,false);
        else creature(kit,e,target,4+j/60,false,1/60);
        kit.flush();
        if(j<75)continue;
        const ox=id==='campaign_bull_king',mesh=field(ox||id==='shrine_keeper'?'basalt':'shoe');
        for(let i=0;i<2;i++){
          const a=mesh.instanceMatrix.array,slot=(ox?2*i:id==='shrine_keeper'?2*i+1:i)*16;
          if(slot>=mesh.count*16)throw Error('Missing foot '+id);
          const foot=feet[i],height=a[slot+13],z=a[slot+14];
          const rest=4*(model?Math.min(1.94,e.radius/38):e.radius/24);
          if(height>rest+.01){foot.count=0;continue}
          if(!foot.count){foot.count=0;foot.start=z}
          held=Math.max(held,++foot.count);
          if(foot.count>2)worst=Math.max(worst,Math.abs(foot.start-z));
        }
      }
      samples[id]=[held,worst];
    }
    return {poses,samples};
  });
  console.log('Contact frames and longitudinal drift',samples);
  for(const [id,[held,drift]] of Object.entries(samples)){
    assert(held>=10&&drift<.5,id+" planted foot slid or released early");
  }
  const signatures={
    mountain_archer:['straw','hide','bow'],shrine_keeper:['basalt'],
    campaign_erlang:['portrait','cuirass','silk'],campaign_dragon_king:['tide','brocade'],
    campaign_bull_king:['mane','basalt','hide']
  };
  for(const [id,names] of Object.entries(signatures)){
    for(const name of names)assert(poses[id].some(part=>part.name===name),id+' missing '+name);
  }
  // Ignore paint, pose and world scale. Different combatants in these
  // groups must be identifiable by their equipment even without color.
  for(const ids of [
    ['campaign_rhino_cold','campaign_rhino_heat','campaign_rhino_dust'],
    ['ngp_thunder_drum_colossus','ngp_lion_fang_brute'],
    ['campaign_erlang','campaign_bull_king','campaign_dragon_king'],
    ['campaign_monkey','mountain_archer','shrine_keeper']
  ]){
    const shapes=ids.map(id=>poses[id].map(part=>part.name).sort().join(','));
    assert.equal(new Set(shapes).size,ids.length,'Shared geometry inventory '+ids);
  }
  assert(Object.keys(poses).length>=90);
  if(process.env.CAST_POSES)await writeFile(process.env.CAST_POSES,JSON.stringify(poses));
  console.log(Object.keys(poses).length,'idle and attack constructions, including summons and transformations');
  await checkMotion(page);
  await page.close();
  const backup=await browser.newPage();
  backup.on('pageerror',e=>errors.push(e.message));
  await backup.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().endsWith('/cast.glb')?r.continue():r.abort());
  await backup.goto(url,{waitUntil:'domcontentloaded'});
  await backup.waitForFunction(()=>window.sageStage&&beastArt.floor());
  await backup.click('#start-game-btn');
  await backup.waitForFunction(()=>window.sageStage?.active);
  assert(await backup.evaluate(async()=>!(await import('./sage/cast.js')).currentCast()));
  await checkMotion(backup);
  console.log("Reduced-motion poses and attack cues passed with and without the cast pack");
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
