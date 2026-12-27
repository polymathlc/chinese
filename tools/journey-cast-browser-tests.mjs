// Bind every registered actor against the same meshes as the game. Optionally
// save the instancing transforms for the static GLB turntable exports.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {browser,errors,open,url} from './journey-browser-fixture.mjs';
try{
  const page=await open();
  const poses=await page.evaluate(async()=>{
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
        if(!parts.some(part=>['mail','pelt','scalehide','visage'].includes(part.name)))throw Error('No body '+id);
        if(id==='mountain_archer'&&!parts.some(part=>part.name==='bow'))throw Error('Missing bow');
        if(!attack)poses[id]=parts;
      }
    }
    return poses;
  });
  assert(Object.keys(poses).length>=90);
  if(process.env.CAST_POSES)await writeFile(process.env.CAST_POSES,JSON.stringify(poses));
  console.log(Object.keys(poses).length,'idle and attack constructions, including summons and transformations');
  await page.close();
  const backup=await browser.newPage();
  backup.on('pageerror',e=>errors.push(e.message));
  await backup.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().endsWith('/cast.glb')?r.continue():r.abort());
  await backup.goto(url,{waitUntil:'domcontentloaded'});
  await backup.waitForFunction(()=>window.sageStage&&beastArt.floor());
  await backup.click('#start-game-btn');
  await backup.waitForFunction(()=>window.sageStage?.active);
  assert(await backup.evaluate(async()=>!(await import('./sage/cast.js')).currentCast()));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
