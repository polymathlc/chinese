import assert from 'node:assert/strict';
import {join} from 'node:path';
import {browser,dir,errors,open,openLive,url} from './journey-browser-fixture.mjs';
try{
  const p=await open();
  const step=n=>p.evaluate(n=>step(n),n);
  const snap=async name=>{if(dir)await p.screenshot({path:join(dir,name+'.png')})};
  await p.mouse.move(720,660);
  await p.mouse.wheel(0,-900);
  await p.waitForFunction(()=>arenaZoom()>2.5);
  await step(12);
  await snap('sage');
  await p.mouse.wheel(0,720);
  await p.waitForFunction(()=>arenaZoom()<1.5);
  const types=await p.evaluate(()=>enemies.map(e=>e.typeKey));
  for(const type of ['jade_weaver','mist_fox','ember_boar','shrine_keeper','mountain_archer','campaign_monkey'])assert(types.includes(type));
  await p.keyboard.down('d');await step(20);await p.keyboard.up('d');
  const x=await p.evaluate(()=>player.x);
  assert(x>40);
  await p.keyboard.down('ArrowUp');await step(12);await p.keyboard.up('ArrowUp');
  assert(await p.evaluate(()=>player.y<150));
  await p.keyboard.down('d');await p.keyboard.press('Space');await step(18);await p.keyboard.up('d');
  assert(await p.evaluate(x=>player.x>x+120,x));
  await p.keyboard.press('Escape');
  const frozen=await p.evaluate(()=>[player.x,player.y,window._nanoClock]);
  await p.keyboard.down('a');await step(4);await p.keyboard.up('a');
  assert.deepEqual(await p.evaluate(()=>[player.x,player.y,window._nanoClock]),frozen);
  await p.keyboard.press('Escape');
  await p.mouse.move(1240,450);
  // Place real, stationary test targets on and off the line of the thrust.
  await p.evaluate(()=>{
    gameState.chamberSpawned=gameState.chamberTotalQuota;
    enemies=[[95,0],[255,0],[425,0],[185,90]].map(([x,z])=>new Enemy('campaign_monkey',player.x+x,player.y+z));
    for(const e of enemies)e.speed=0;
    fxList=[];projectiles=[];
  });
  await p.mouse.down();await step(8);
  assert(await p.evaluate(()=>player.isAttacking&&enemies[0].hp===enemies[0].maxHp));
  await step(6);
  assert(await p.evaluate(()=>enemies[0].hp<enemies[0].maxHp&&enemies[1].hp===enemies[1].maxHp));
  await step(18);
  assert(await p.evaluate(()=>player.activeRuyiContactProfile?.mode==='ring'));
  await step(27);await p.mouse.up();
  assert(await p.evaluate(()=>player.activeRuyiContactProfile?.mode==='slam'));
  await step(53);
  await p.evaluate(()=>{
    enemies=[[95,0],[255,0],[425,0],[185,90]].map(([x,z])=>new Enemy('campaign_monkey',player.x+x,player.y+z));
    for(const e of enemies)e.speed=0;
  });
  await p.keyboard.press('x');await step(21);
  const thrust=await p.evaluate(()=>({hits:enemies.map(e=>e.hp<e.maxHp),reach:player.activeAttackReach,tip:sageStage.pose.tip.x-player.x}));
  console.log('Training thrust',thrust);
  assert.deepEqual(thrust.hits,[true,true,false,false]);
  assert(Math.abs(thrust.tip-thrust.reach-18)<3);
  await step(34);await p.keyboard.press('x');
  assert(await p.evaluate(()=>!player.isAttacking&&sageStage.pose.front<70));
  await step(64);
  await p.evaluate(()=>{
    gameState.chamberIndex=18;gameState.isBossChamber=true;enemies=[];checkChamberClear();
    startChamber(19);
    if(gameState.dialogueActive)skipBossDialogue();
    enemies=[['shrine_keeper',345,0],['campaign_monkey',180,-100],['mist_fox',-175,-94],['jade_weaver',-224,125],['mountain_archer',45,223],['ember_boar',-298,5]].map(([key,x,z])=>new Enemy(key,player.x+x,player.y+z));
    fxList=[];floatingTexts=[];projectiles=[];gameState.chamberSpawned=gameState.chamberTotalQuota;
  });
  assert(await p.evaluate(()=>player.hasRuyiStaff));
  await p.mouse.move(1200,450);
  await p.keyboard.press('x');await step(21);
  console.log('Jingubang',await p.evaluate(()=>[player.activeAttackReach,sageStage.pose.front,enemies[0].hp,gameState.isPaused]));
  assert(await p.evaluate(r=>player.activeAttackReach>r&&enemies[0].hp<enemies[0].maxHp,thrust.reach));
  await snap('jingubang');
  await step(34);await p.keyboard.press('q');await step(40);
  assert(await p.evaluate(()=>projectiles.some(q=>q instanceof RuyiBoomerangProjectile)));
  await step(76);
  assert(await p.evaluate(()=>!projectiles.some(q=>q instanceof RuyiBoomerangProjectile)));
  await p.keyboard.press('e');
  await p.keyboard.press('Escape');await step(45);
  assert.equal(await p.evaluate(()=>monkeyClones.length),0);
  await p.keyboard.press('Escape');await step(36);
  assert.equal(await p.evaluate(()=>monkeyClones.length),7);
  await p.evaluate(()=>{
    enemies=[];projectiles=[];monkeyClones=[];gameState.chamberSpawned=gameState.chamberTotalQuota;
    checkChamberClear();const g=exitGates[0];g.rewardType='ashes';
    player.x=g.x;player.y=g.y;player.hp=player.maxHp-40;step();
  });
  await p.locator('#quiz-host .qz-opt').first().waitFor();
  if(dir)await p.waitForTimeout(350);
  await snap('quiz');
  const before=await p.evaluate(()=>[player.hp,gameState.ashes,window._nanoClock]);
  for(let i=0;i<3;i++){
    const index=await p.evaluate(()=>{const q=jqSession.questions[jqSession.index];return q.options.findIndex(o=>o.id===q.correctId)});
    await p.locator('#quiz-host .qz-opt').nth(index).click();
    await p.locator('#quiz-host .qz-foot .qz-btn').click();
    await step(3);
  }
  assert.deepEqual(await p.evaluate(()=>[player.hp,window._nanoClock]),[before[0]+30,before[2]]);
  await p.locator('#quiz-host .qz-foot .qz-btn').click();
  assert.deepEqual(await p.evaluate(()=>[gameState.chamberIndex,gameState.ashes]),[20,before[1]+70]);
  // Sample actual sole vertices in world space along a straight run.
  // The planted part of each boot should stay put while the torso moves.
  const gait=await p.evaluate(()=>{
    const {root,pose}=sageStage.hero;
    const feet=[];
    root.traverse(part=>{
      if(!/^boot[LR]$/.test(part.name))return;
      const {index,attributes:{position}}=part.geometry;
      const sole=[...new Set(index.array)].filter(i=>position.getY(i)<-.41);
      if(!sole.length)throw Error('Boot has no sole');
      feet.push({part,position,sole,low:Infinity,high:-Infinity,frames:0,held:0,drift:0});
    });
    const actor={x:0,y:0,vx:0,vy:210};
    for(let n=0;n<150;n++){
      actor.y+=actor.vy/60;
      pose(actor,{},n/60,1/60,Math.PI/2,null,null);
      if(n<45)continue;
      for(const foot of feet){
        const {part,position,sole}=foot,m=part.matrixWorld.elements;
        let min=Infinity;
        for(const i of sole)min=Math.min(min,m[1]*position.getX(i)+m[5]*position.getY(i)+m[9]*position.getZ(i)+m[13]);
        foot.low=Math.min(foot.low,min);
        foot.high=Math.max(foot.high,min);
        if(min<.55){
          if(!foot.frames)foot.start=m[14];
          foot.held=Math.max(foot.held,++foot.frames);
          foot.drift=Math.max(foot.drift,Math.abs(m[14]-foot.start));
        }else foot.frames=0;
      }
    }
    return feet.map(({low,high,held,drift})=>({low,high,held,drift}));
  });
  console.log('Boot contact',gait);
  assert.equal(gait.length,2);
  for(const foot of gait){
    assert(foot.low>-.75&&foot.high>6);
    assert(foot.held>=10&&foot.drift<1);
  }
  await p.close();
  const mobile=await open({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  const stick=await mobile.locator('#touch-stick').boundingBox();
  const touch=await mobile.context().newCDPSession(mobile);
  const point={x:stick.x+stick.width*.85,y:stick.y+stick.height*.5};
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await mobile.evaluate(()=>step(16));
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert(await mobile.evaluate(()=>player.x>40));
  await mobile.tap('#extend-staff');await mobile.evaluate(()=>step(12));
  assert(await mobile.evaluate(()=>player.currentAttackToken==='X'&&player.isAttacking));
  if(dir)await mobile.screenshot({path:join(dir,'mobile.png')});
  await mobile.evaluate(()=>step(40));await mobile.tap('[data-touch-action=attack]');
  assert(await mobile.evaluate(()=>player.isAttacking&&player.currentAttackToken==='L'));
  await mobile.close();
  // The compatibility path should stay fully playable without the GLB or WebGL.
  const classic=await browser.newPage();
  await classic.route('https://**/*',r=>r.abort());
  classic.on('pageerror',e=>errors.push(e.message));
  await classic.goto(url+'?view=classic',{waitUntil:'domcontentloaded'});
  await classic.click('#start-game-btn');
  await classic.keyboard.press('x');
  assert(await classic.evaluate(()=>!window.sageStage && player.currentAttackToken==='X'));
  const roster=await classic.evaluate(()=>enemies.map(e=>e.typeKey));
  for(const type of ['jade_weaver','shrine_keeper','mountain_archer'])assert(roster.includes(type));
  await classic.close();
  const missing=await browser.newPage({reducedMotion:'reduce'});
  await missing.route('https://**/*',r=>r.abort());
  await missing.route('**/sage/sage.bin',r=>r.abort());
  missing.on('pageerror',e=>errors.push(e.message));
  const fallback=missing.waitForEvent('console',m=>m.text().includes('Using the canvas renderer'));
  await missing.goto(url,{waitUntil:'domcontentloaded'});
  await fallback;
  await missing.click('#start-game-btn');
  await missing.keyboard.press('2');
  assert(await missing.evaluate(()=>!window.sageStage&&!document.querySelector('#sage-stage')&&
    gameState.reducedMotion&&player.staffArt?.id==='pull'));
  await missing.close();
  console.log('Classic roster and automatic fallback after failed geometry load passed');
  const live=await openLive();
  await live.mouse.move(1180,450);
  await live.waitForTimeout(2100);
  await live.mouse.down();
  const stats=await live.evaluate(async()=>{
    const samples=[],start=performance.now();
    let last=start,peak=0;
    while(last<start+6000){
      await new Promise(requestAnimationFrame);
      const now=performance.now();samples.push(now-last);last=now;peak=Math.max(peak,enemies.length);
    }
    const r=sageStage.renderer;
    return {fps:Math.round(samples.length*10000/(last-start))/10,p95ms:samples.sort((a,b)=>a-b)[Math.floor(.95*samples.length)],peak,draws:r.info.render.calls,shadows:r.shadowMap.enabled,width:r.domElement.width};
  });
  assert.deepEqual(errors,[]);
  console.log('Passed desktop, touch, quiz, progression. Live Chrome at 1440×900',stats);
}finally{await browser.close()}
