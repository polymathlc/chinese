import assert from 'node:assert/strict';
import {join} from 'node:path';
import {browser,dir,errors,open,openLive} from './journey-browser-fixture.mjs';

// Jump via the real campaign entry point in a temporary offline profile.
function encounter({chapter,erlang=false,action=1,distance=230,delay=5}){
  closeAllOverlays();
  Object.assign(gameState,{isPaused:false,ruyiAcquired:true,playableHero:erlang?'erlang':'wukong',
    campaignRoute:erlang?'fengshen':'journey',totalChambers:erlang?38:100});
  player.resetForRun();
  player.castCooldown=0;player.specialCooldown=0;
  startChamber(chapter);
  if(gameState.dialogueActive)skipBossDialogue();
  player.invulnTimer=100;
  player.y=0;
  gameState.chamberSpawned=gameState.chamberTotalQuota;
  const bosses=enemies.filter(e=>e.isBoss);
  bosses.forEach((e,i)=>{
    e.x=bosses.length>1?(i-1)*215:distance;
    e.y=bosses.length>1?-200:0;
    e.attackCooldown=delay;
    e.campaignActionIndex=action;
    e.speed=0;
  });
  if(window.step)step(2);
  return bosses.map(e=>[e.typeKey,sageStage.models.get(e)]);
}
try{
  const p=await open();
  const step=n=>p.evaluate(n=>step(n),n);
  const snap=async name=>{if(dir)await p.screenshot({path:join(dir,name+'.png')})};
  const start=(chapter,opts={})=>p.evaluate(encounter,{chapter,...opts});
  const models=new Set();
  for(const erlang of [false,true]){
    const chapters=await p.evaluate(f=>Object.keys(f?ERLANG_CAMPAIGN_BOSSES:CAMPAIGN_BOSSES).map(Number),erlang);
    for(const ch of chapters){
      const pairs=await start(ch,{erlang});
      assert(pairs.length,'Missing chapter '+ch);
      for(const [key,model] of pairs){
        assert.equal(model,key.replace(/^(campaign_|fengshen_)/,''),key);
        models.add(model);
      }
    }
  }
  console.log('Unique story boss models',models.size);
  assert.equal(models.size,39);
  await p.keyboard.press('r');await step(20);
  assert(await p.evaluate(()=>sageStage.form==='erlang'&&player.isManifested&&sageStage.models.get(player.hound)==='hound'));
  await p.mouse.move(950,450);
  await p.keyboard.press('e');await step(12);
  assert(await p.evaluate(()=>player.castActive?.kind==='erlang_judgment'&&fxList.some(f=>f instanceof HadesMagicCircleAOEFX&&sageStage.drawn.has(f))));
  await snap('erlang');
  await start(29,{erlang:true,distance:380});
  await p.mouse.move(1120,450);
  await p.keyboard.press('q');await step(20);
  assert(await p.evaluate(()=>fxList.some(f=>f instanceof ExtendedStaffBeam&&sageStage.drawn.has(f))));
  await step(20);
  await p.mouse.click(1120,450,{button:'right'});await step(28);
  assert(await p.evaluate(()=>player.hound.state==='hound_empowered_slam'&&player.hound.houndVisualLift>75&&!player.hound.shotFired));
  const impact=await p.evaluate(()=>{
    const dog=player.hound,boss=dog.attackTarget,hp=boss.hp;
    for(let t=0;t<32&&!dog.shotFired;t++)step();
    return [1-dog.attackDuration/dog.attackMaxDuration,dog.houndVisualLift,boss.hp<hp,boss.freezeTimer>0];
  });
  assert(impact[0]>=.72&&impact[0]<.75);
  assert.deepEqual(impact.slice(1),[0,true,true]);
  console.log('Eye lance and hound impact',impact);
  for(const form of ['dragon','tiger','roc','ape','tortoise']){
    await start(67,{distance:150});
    await p.evaluate(f=>{player.activeTransformationForm=f;player.qi=100},form);
    await p.keyboard.press('r');await step(20);
    assert.equal(await p.evaluate(()=>sageStage.form),form==='ape'?'titan':form);
    await p.keyboard.press('e');
    assert.equal(await p.evaluate(()=>player.qi),55,form+' qi');
    await step(12);
    assert(await p.evaluate(f=>fxList.some(v=>v instanceof TransformationSpellFX&&v.form===f&&sageStage.drawn.has(v)),form),form+' spell');
    await snap(form);
    await step(45);await p.mouse.down();await step(5);await p.mouse.up();
    assert(await p.evaluate(()=>player.isAttacking),form+' attack');
    await step(60);
    if(form==='tiger'){
      await p.keyboard.press('q');await step(30);
      assert(await p.evaluate(()=>sageStage.hero.staff.visible&&projectiles.some(q=>q instanceof RuyiBoomerangProjectile&&sageStage.drawn.has(q))));
      await step(100);
      assert(await p.evaluate(()=>!sageStage.hero.staff.visible));
    }
    await p.evaluate(()=>{player.transformDuration=.01;step(3)});
    assert(await p.evaluate(()=>!player.isTransformed&&sageStage.form==='wukong'&&sageStage.hero.root.visible));
  }
  console.log('Five forms, spells, melee and reversion, plus Erlang and hound passed');
  const patterns=new Set();
  for(const ch of [45,50,55,65,67,77,81,94,99]){
    await start(ch,{delay:0});
    await step(30);
    const [pattern,expected,actual]=await p.evaluate(()=>{
      const profile=enemies[0].campaignBossProfile;
      return [profile.pattern||'fan',profile.projectiles,projectiles.filter(q=>q instanceof BossSkillProjectile&&sageStage.drawn.has(q)).length];
    });
    assert.equal(actual,expected,'ranged chapter '+ch);
    patterns.add(pattern);
  }
  console.log('Projectiles',Array.from(patterns));
  assert.equal(patterns.size,3);
  for(const offset of [-5,5]){
    await start(55,{delay:0,action:2});
    await p.evaluate(offset=>{
      const e=enemies[0];
      player.x=e.x-e.campaignBossProfile.aoeRadius*.72-player.radius-offset;
      player.invulnTimer=0;player.hp=player.maxHp=500;
      step(43);
    },offset);
    assert(await p.evaluate(()=>player.hp===500&&enemies[0].pendingBossAttack?.type==='campaign_aoe'));
    await snap(offset<0?'inside':'outside');
    await step(12);
    assert.equal(await p.evaluate(()=>player.hp<500),offset<0,'area contact '+offset);
  }
  await start(81,{delay:0,action:0});await step(17);
  const landing=await p.evaluate(()=>[enemies[0].mobilityTargetX,enemies[0].mobilityTargetY]);
  assert(await p.evaluate(()=>enemies[0].mobilityLift>0));
  await step(30);
  assert.deepEqual(await p.evaluate(()=>[enemies[0].x,enemies[0].y]),landing);
  console.log('Area contact and flight passed');
  await start(96);
  await p.evaluate(()=>{for(const e of enemies.slice(0,2))for(let i=0;i<25&&!e.isSubdued;i++)e.takeDamage(e.maxHp);step(15)});
  assert(await p.evaluate(()=>!gameState.bossOutcomeActive&&enemies.filter(e=>e.isSubdued).length===2));
  const ashes=await p.evaluate(()=>gameState.ashes);
  await p.evaluate(()=>{const e=enemies[2];for(let i=0;i<25&&!e.isSubdued;i++)e.takeDamage(e.maxHp);step()});
  assert(await p.evaluate(()=>gameState.bossOutcomeActive&&gameState.isPaused&&pendingBossOutcomeGroup.length===3));
  await p.evaluate(()=>{bossOutcomeUnlockAt=0;refreshBossOutcomeInputLock()});
  await p.click('#outcome-neutral');await step(2);
  assert.deepEqual(await p.evaluate(()=>[gameState.ashes,gameState.chamberCleared,exitGates.length]),[ashes+180,true,3]);
  await p.evaluate(()=>{
    const g=exitGates[0];g.rewardType='ashes';
    player.x=g.x;player.y=g.y;player.hp=player.maxHp-40;step();
  });
  await p.locator('#quiz-host .qz-opt').first().waitFor();
  const before=await p.evaluate(()=>[player.hp,gameState.ashes,window._nanoClock]);
  for(let i=0;i<3;i++){
    const index=await p.evaluate(()=>{const q=jqSession.questions[jqSession.index];return q.options.findIndex(o=>o.id===q.correctId)});
    await p.locator('#quiz-host .qz-opt').nth(index).click();
    await p.locator('#quiz-host .qz-foot .qz-btn').click();
    await step(3);
  }
  assert.deepEqual(await p.evaluate(()=>[player.hp,window._nanoClock]),[before[0]+30,before[2]]);
  await p.locator('#quiz-host .qz-foot .qz-btn').click();
  assert.deepEqual(await p.evaluate(()=>[gameState.chamberIndex,gameState.ashes]),[97,before[1]+70]);
  console.log('Triple subdual, shared choice, gate, 3/3 quiz, +30 HP, +70 ashes and chapter 97 passed');
  await start(32,{distance:325});
  await p.evaluate(()=>{
    const random=Math.random;
    try{Math.random=()=>.17;enemies[0].attackTimer=3.2;step()}finally{Math.random=random}
    player.invulnTimer=0;player.hp=player.maxHp=500;step(40);
  });
  assert(await p.evaluate(()=>enemies[0].telegraphZone.radius===175&&player.hp===500));
  await p.keyboard.press('Escape');
  const time=await p.evaluate(()=>enemies[0].telegraphZone.timer);
  await step(30);
  assert.equal(await p.evaluate(()=>enemies[0].telegraphZone.timer),time);
  await p.keyboard.press('Escape');await step(30);
  assert(await p.evaluate(()=>player.hp<500&&fxList.some(f=>f instanceof AnimatedBuddhaPalmSlam&&sageStage.drawn.has(f))));
  await p.evaluate(()=>{const e=enemies[0];for(let i=0;i<25&&!e.isSubdued;i++)e.takeDamage(e.maxHp*.52);step()});
  assert(await p.evaluate(()=>gameState.buddhaImprisoned&&gameState.isPaused&&enemies[0].hp===enemies[0].maxHp/2));
  assert(await p.evaluate(()=>{
    if(gameState.chamberCleared||exitGates.length||!enemies.some(e=>e.isSubdued))return false;
    for(let i=0;i<5&&buddhaCutsceneActive;i++)nextBuddhaCutsceneStep();
    if(!gameState.bossOutcomeActive||pendingBossOutcomeGroup[0]?.typeKey!=='campaign_buddha')return false;
    bossOutcomeUnlockAt=0;refreshBossOutcomeInputLock();resolveBossOutcome('good');
    return gameState.chamberIndex===33&&!gameState.bossOutcomeContinuation;
  }));
  await start(36);
  assert(await p.evaluate(()=>{
    const e=enemies.find(b=>b.isBoss);
    for(let i=0;i<24&&!e.isSubdued;i++)e.takeDamage(e.maxHp);
    bossOutcomeUnlockAt=0;refreshBossOutcomeInputLock();resolveBossOutcome('good');
    return gameState.chamberIndex===36&&gameState.chamberCleared&&exitGates.length===3;
  }));
  console.log('Palm, half-health, Buddha choice, chapter 33 and chapter 36 gates passed');
  await p.close();
  const live=await openLive();
  await live.evaluate(encounter,{chapter:96,delay:.1});
  await live.mouse.move(720,310);
  await live.waitForTimeout(1300);
  await live.evaluate(()=>{enemies.forEach(e=>e.attackCooldown=0);player.activeTransformationForm='dragon'});
  await live.keyboard.press('r');await live.keyboard.press('e');
  await live.mouse.down();
  const stats=await live.evaluate(async()=>{
    const samples=[],start=performance.now();
    let last=start,peak=0;
    while(last<start+6000){
      await new Promise(requestAnimationFrame);
      const now=performance.now();samples.push(now-last);last=now;peak=Math.max(peak,projectiles.length);
    }
    const r=sageStage.renderer;
    return {fps:Math.round(samples.length*10000/(last-start))/10,p95ms:samples.sort((a,b)=>a-b)[Math.floor(.95*samples.length)],peak,draws:r.info.render.calls,shadows:r.shadowMap.enabled,width:r.domElement.width,bosses:sageStage.models.size,form:sageStage.form};
  });
  console.log('Chapter 96, live Chrome at 1440×900',stats);
  assert.equal(stats.bosses,3);assert(stats.peak>0);assert.equal(stats.form,'dragon');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
