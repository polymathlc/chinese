import assert from 'node:assert/strict';
import {join} from 'node:path';
import {browser,dir,errors,open,openLive} from './journey-browser-fixture.mjs';

try{
  const p=await open();
  const step=n=>p.evaluate(n=>step(n),n);
  const key=k=>p.keyboard.press(k);
  const snap=async id=>{if(dir)await p.screenshot({path:join(dir,id+'.jpg'),quality:93})};
  const fixture=async (count=8)=>p.evaluate(count=>{
    player.resetForRun();startChamber(1);
    player.x=player.y=0;
    gameState.chamberSpawned=gameState.chamberTotalQuota;
    player.invulnTimer=100;
    enemies=Array.from({length:count},(_,i)=>{
      const t=i*2*Math.PI/count,r=i===7?480:310;
      const e=new Enemy(['mist_fox','ember_boar','mountain_archer','shrine_keeper'][i%4],r*Math.cos(t),r*Math.sin(t));
      e.hp=e.maxHp=1500;e.speed=0;e.attackCooldown=8;
      return e;
    });
    fxList=[];floatingTexts=[];step(2);
  },count);
  await fixture();
  await p.mouse.move(1000,450);
  await key('2');await step(11);
  assert(await p.evaluate(()=>player.staffArt.id==='pull'&&!enemies[0].pullTime&&player.qi<86));
  await step(10);await snap('pull');
  await key('v');await step(1);
  const frozen=await p.evaluate(()=>[player.staffArt.time,enemies[0].x,player.qi,window._nanoClock]);
  if(dir)await p.waitForTimeout(320);
  await snap('guide');await key('3');await step(10);
  assert.deepEqual(await p.evaluate(()=>[player.staffArt.time,enemies[0].x,player.qi,window._nanoClock]),frozen);
  await key('Escape');await step(24);
  assert(await p.evaluate(()=>enemies.slice(0,7).every(e=>Math.hypot(e.x,e.y)<150)&&enemies[7].hp===1500));
  await key('2');assert(await p.evaluate(()=>!player.staffArt));
  await key('3');await step(20);
  assert(await p.evaluate(()=>!enemies[0].stunTime));await step(8);
  await snap('quake');
  assert(await p.evaluate(()=>enemies.slice(0,7).every(e=>e.stunTime>1.8)&&!enemies[7].stunTime));
  await step(15);await key('1');await step(9);
  const hp=await p.evaluate(()=>enemies[0].hp);
  await step(21);await snap('spin');await step(46);
  const total=await p.evaluate(()=>[player.staffArt.hits,enemies[0].hp,player.qi]);
  assert.equal(total[0],6);
  assert(Math.abs(hp-total[1]-6*40*.68*1.3)<.001);
  assert(total[2]<45);
  await step(58);
  assert(await p.evaluate(()=>!enemies[0].stunTime&&!player.staffArt&&enemies[7].hp===1500));
  console.log('Three-stage combo, range, recovery, cooldown, six damage pulses and pause passed');

  await fixture(1);
  await p.evaluate(()=>{player.hp=43});
  await key('4');await key('4');
  assert.deepEqual(await p.evaluate(()=>[player.hp,staffArts.gourd.charges]),[68,0]);
  await p.evaluate(()=>{player.qi=7});
  await key('1');assert(await p.evaluate(()=>!player.staffArt&&player.qi===7));
  await p.mouse.click(1080,450);await step(27);
  assert(await p.evaluate(()=>player.qi<9),'Whiff should not generate Qi');
  await p.evaluate(()=>{enemies[0].x=player.x+68;enemies[0].y=0});
  await p.mouse.click(1080,450);await step(26);
  assert(await p.evaluate(()=>player.qi>15),'Confirmed hit restores Qi');
  await fixture();
  await key('1');await p.keyboard.down('d');await step(22);
  assert(await p.evaluate(()=>player.x>45&&player.staffArt.hits===1));
  await key('Space');await p.keyboard.up('d');await step(3);
  assert(await p.evaluate(()=>player.isDashing&&!player.staffArt));
  assert.equal(await p.evaluate(()=>{const q=player.qi;player.takeDamage(15);player.takeDamage(15);return player.qi-q}),12);
  await step(16);await key('r');await step(1);await key('3');
  assert(await p.evaluate(()=>!player.staffArt&&player.isTransformed));
  await fixture(1);
  await p.keyboard.down('Alt');await p.mouse.click(505,499);await p.keyboard.up('Alt');
  await step(65);
  assert(await p.evaluate(()=>player.x< -165&&!player.order));
  await p.keyboard.down('Alt');await p.mouse.click(1270,493);await p.keyboard.up('Alt');
  await step(134);
  assert(await p.evaluate(()=>enemies[0].hp<1500&&player.order?.foe===enemies[0]));
  console.log('Melee Qi, perfect dodge, cancel, form exclusion and Alt-click movement passed');
  await p.evaluate(()=>{
    player.resetForRun();startChamber(55);if(gameState.dialogueActive)skipBossDialogue();
    const e=enemies[0];e.x=player.x+147;e.y=player.y;e.speed=0;e.campaignActionIndex=2;e.attackCooldown=0;
    step(3);
  });
  await key('2');await step(24);
  assert(await p.evaluate(()=>enemies[0].exposed>2&&!enemies[0].pullTime&&enemies[0].x===147&&enemies[0].pendingBossAttack.type==='campaign_aoe'));
  await step(20);await key('3');await step(27);
  assert(await p.evaluate(()=>!enemies[0].stunTime&&enemies[0].exposed>3.8&&!enemies[0].pendingBossAttack));
  console.log('Boss exposure without displacement or action cancellation passed');

  // Complete a real offline gate in a staged room, then save and reload its scroll.
  await fixture();
  await p.evaluate(()=>{
    enemies=[];checkChamberClear();const g=exitGates[0];g.rewardType='ashes';
    player.x=g.x;player.y=g.y;player.hp=player.maxHp-40;step();
  });
  await p.locator('#quiz-host .qz-opt').first().waitFor();
  const before=await p.evaluate(()=>[gameState.ashes,player.hp]);
  for(let i=0;i<3;i++){
    const index=await p.evaluate(()=>{const q=jqSession.questions[jqSession.index];return q.options.findIndex(o=>o.id===q.correctId)});
    await p.locator('#quiz-host .qz-opt').nth(index).click();
    await p.locator('#quiz-host .qz-foot .qz-btn').click();
    await step(3);
  }
  const cards=p.locator('.scroll-choice');
  assert.equal(await cards.count(),4);
  await cards.nth(1).click();
  const learned=await cards.nth(1).getAttribute('data-scroll');
  await snap('scrolls');
  await p.locator('#quiz-host .qz-foot .qz-btn').click();
  assert.deepEqual(await p.evaluate(id=>[gameState.chamberIndex,gameState.ashes,player.hp,staffArts.rank(id)],learned),[2,before[0]+70,before[1]+30,1]);
  const saved=await p.evaluate(()=>{
    const e=enemies.find(e=>e.elite);
    persistRunCheckpoint(currentChapterStartCheckpoint);
    return [e.elite.id,staffArts.snapshot()];
  });
  await p.evaluate(()=>{restoreRunCheckpoint(loadRunCheckpoint(),false);if(gameState.dialogueActive)skipBossDialogue();step()});
  assert.deepEqual(await p.evaluate(()=>[enemies.find(e=>e.elite).elite.id,staffArts.snapshot()]),saved);
  const pickup=await p.evaluate(()=>{
    const e=enemies.find(e=>e.elite);
    player.hp=40;player.qi=0;
    // Confirm the crown resists an opening one-shot, then finish it.
    e.takeDamage(e.maxHp);
    if(!e.alive||e.hp>=e.maxHp)throw Error('Elite hit curve');
    for(let i=0;i<6&&e.alive;i++)e.takeDamage(e.maxHp);
    const loot=staffArts.loot.length;
    player.x=e.x;player.y=e.y;step(2);
    return [loot,staffArts.loot.length,player.hp,player.qi];
  });
  assert(pickup[0]===1&&pickup[1]===0&&pickup[2]>=48&&pickup[3]>=20);
  // Exercise seeded variants in ordinary slots, including the protection
  // window of an armored elite. No extra kills are required to open the gate.
  const types=await p.evaluate(()=>{
    const set=new Set();
    for(let i=0;i<10&&set.size<3;i++){
      staffArts.reset({seed:i*911});
      startChamber(2);if(gameState.dialogueActive)skipBossDialogue();
      const e=enemies.find(e=>e.elite),k=e.elite;
      if(set.has(k.id))continue;
      set.add(k.id);
      enemies=[e];gameState.chamberSpawned=gameState.chamberTotalQuota;
      e.x=player.x+175;e.y=player.y;e.speed=0;e.attackCooldown=10;
      player.invulnTimer=100;k.timer=.01;step(3);
      if(k.id==='armor'){
        const hp=e.hp;
        e.takeDamage(20,false,false,true);
        if(hp-e.hp!==10)throw Error('Armor');
        player.qi=100;staffArts.request(2);step(25);
        if(e.stunTime<.9||e.stunTime>1)throw Error('Stun resistance');
        const before=e.hp;e.takeDamage(20,false,false,true);
        if(before-e.hp!==26)throw Error('Stun window');
      }else{
        if(!k.warning)throw Error('Missing windup');
        step(77);
        if(k.id==='storm'&&projectiles.length!==8)throw Error('Storm');
        if(k.id==='fire'&&!fxList.some(f=>f instanceof AnimatedFireExplosion))throw Error('Fire');
      }
    }
    return [...set];
  });
  assert.equal(types.length,3);
  console.log('Elite windups and resistance',types);
  const drafts=await p.evaluate(()=>{
    const options=score=>{
      gameState.chamberIndex=4;
      const root=document.createElement('div');
      staffArts.offer(root,score);
      return [...root.querySelectorAll('[data-scroll]')].map(c=>c.dataset.scroll);
    };
    const low=options(0),perfect=options(3);
    return [low.length,new Set(perfect).size,low.every((s,i)=>s===perfect[i])];
  });
  assert.deepEqual(drafts,[3,4,true]);
  await p.evaluate(()=>startJourney(false));
  assert.deepEqual(await p.evaluate(()=>staffArts.snapshot().ranks),{});
  console.log('4-way perfect quiz choice, rewards, checkpoint, elite pickup and new-run reset passed');
  await p.close();
  const m=await open({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  await m.tap('[data-art=pull]');await m.evaluate(()=>step(18));
  assert(await m.evaluate(()=>player.staffArt.id==='pull'));
  await m.tap('[data-book]');assert(await m.evaluate(()=>isGameplayPaused()));
  await m.tap('#staff-guide button');assert(await m.evaluate(()=>!isGameplayPaused()));
  await m.close();
  assert.deepEqual(errors,[]);
  console.log('Touch skill and guide passed');
  // Drive the actual opening waves with input events, without editing the
  // player, enemy health, spawn locations, timers or damage.
  const battle=await open();
  const result=await battle.evaluate(()=>{
    let seed=921;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    startJourney(false);
    const keys=new Set(),used=new Set();
    function hold(k,on){
      if(keys.has(k)===on)return;
      if(on)keys.add(k);else keys.delete(k);
      window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k}));
    }
    const tap=k=>{hold(k,true);hold(k,false)};
    let attack=false,frames=0;
    for(;frames<1800&&!jqBusy&&!isGameplayPaused();frames++){
      if(player.hp<70&&staffArts.gourd.charges&&staffArts.gourd.cd<=0)tap('4');
      const distance=e=>Math.hypot(e.x-player.x,e.y-player.y);
      const targets=enemies.filter(e=>e.alive&&!e.isAlly&&!e.isDying).sort((a,b)=>distance(a)-distance(b));
      // A gate that spawned under the player must be exited before it
      // accepts entry. Walk to an available gate using normal input.
      const target=gameState.chamberCleared?exitGates.find(g=>!g.waitForExit):targets[0];
      const art=player.staffArt?.id;
      if(art)used.add(art);
      if(target&&frames%3===0){
        const dx=target.x-player.x,dy=target.y-player.y,d=distance(target),a=Math.atan2(dy,dx);
        const opt={clientX:720+300*Math.cos(a),clientY:450+300*.69*Math.sin(a),button:0,bubbles:true};
        canvas.dispatchEvent(new MouseEvent('mousemove',opt));
        const move=(d>98||gameState.chamberCleared)&&!art;
        hold('w',move&&dy< -28);hold('s',move&&dy>28);
        hold('a',move&&dx< -28);hold('d',move&&dx>28);
        if(!gameState.chamberCleared&&!art){
          const nearby=targets.filter(e=>distance(e)<340).length;
          if(nearby>=2&&player.qi>=65&&!used.has('pull'))tap('2');
          else if(used.has('pull')&&!used.has('stun'))tap('3');
          else if(used.has('stun')&&!used.has('spin'))tap('1');
          else if(used.has('spin')&&nearby>=3&&player.qi>=30&&frames%12===0)tap('1');
          else if(used.has('spin')&&nearby>=3&&player.qi>=20&&frames%12===3)tap('3');
          else if(used.has('spin')&&nearby>=4&&player.qi>=15&&frames%12===6)tap('2');
          else if(d>160&&d<310&&player.extensionCooldown<=0)tap('x');
          else if(targets.length>=3&&player.qi>=75&&!player.isAttacking)tap('e');
          else if(d>170&&player.specialCooldown<=0&&!player.isAttacking)tap('q');
        }
        if(attack!==(d<170&&!gameState.chamberCleared&&!art)){
          attack=!attack;canvas.dispatchEvent(new MouseEvent(attack?'mousedown':'mouseup',opt));
        }
      }
      gameLoop((lastTime||100)+1000/30);
    }
    return {seconds:frames/30,cleared:gameState.chamberCleared,hp:player.hp,quiz:jqBusy,spawned:gameState.chamberSpawned,used:[...used]};
  });
  console.log('Full wave to gate via controls',result);
  assert(result.cleared&&result.quiz&&result.used.length===3);
  await battle.close();
  // Measure real RAF, independently of the stepped timing and capture runs.
  const live=await openLive();
  await live.evaluate(()=>{
    startChamber(19);
    if(gameState.dialogueActive)skipBossDialogue();
    player.invulnTimer=30;
  });
  await live.waitForTimeout(1700);
  const stats=await live.evaluate(async()=>{
    const samples=[],used=new Set(),start=performance.now();
    let last=start,peak=0;
    // gameLoop caps dt at 50 ms. On software WebGL a wall-clock key
    // sequence can overwrite a queued art before the prior windup ends.
    // Keep measuring wall time for FPS and enforce a real stall deadline.
    const origin=window._nanoClock,schedule=[[0,'2'],[.85,'3'],[1.65,'1'],[6.3,'1']];
    while(last-start<8000||window._nanoClock-origin<8){
      if(last-start>90000)throw Error('Combat clock stalled at '+(window._nanoClock-origin));
      if(schedule.length&&window._nanoClock-origin>=schedule[0][0]){
        const [,key]=schedule.shift();
        for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{key}));
      }
      await new Promise(requestAnimationFrame);
      const now=performance.now();samples.push(now-last);last=now;peak=Math.max(peak,enemies.length);
      if(player.staffArt)used.add(player.staffArt.id);
    }
    const r=sageStage.renderer;
    return {wallSeconds:(last-start)/1000,gameSeconds:window._nanoClock-origin,fps:Math.round(samples.length*10000/(last-start))/10,p95ms:samples.sort((a,b)=>a-b)[Math.floor(.95*samples.length)],peak,used:[...used],draws:r.info.render.calls,shadows:r.shadowMap.enabled,width:r.domElement.width};
  });
  console.log('Live Chrome, 1440×900, 8 game seconds',stats);
  assert.equal(stats.used.length,3);assert(stats.peak>=12);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
