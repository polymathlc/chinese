// Run staged, repeatable fights with the production simulation, including
// hit stop, full waves, drops and death. Skip GPU draws for the long matrix.
// No leaderboard, sign-in, live question bank or personal save is touched.
import assert from 'node:assert/strict';
import {browser,errors,url} from './journey-browser-fixture.mjs';

function fight({chapter,seed,style='chain',gear='regular',limit=75,carry=false}){
  const ch=chapter;
  if(!carry){
    let rng=seed;
    Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
    closeAllOverlays();resetRunStats();
    Object.assign(gameState,{hasStarted:true,isPaused:false,hudTimer:0,ruyiAcquired:ch>18,playableHero:'wukong',
      campaignRoute:'journey',totalChambers:100,transformationDoctrine:ch>12?'36':null});
    player.resetForRun();
    // Model an attack boon growing about one rank per four chapters and
    // a heart gate with one correct answer per twelve. No permanent upgrades.
    const rank=gear==='lean'?Math.floor(ch/10):Math.floor(ch/4);
    if(rank)player.boons.attack={...GODS.nezha.boons[0],level:rank,godKey:'nezha'};
    const hearts=Math.floor(ch/(gear==='lean'?22:12));
    if(hearts)player.increaseRunMaxHp(45*hearts,45*hearts);
    staffArts.reset({seed});
    for(let n=1;n<ch;n++){
      gameState.chamberIndex=n;
      const root=document.createElement('div'),accept=staffArts.offer(root,n%4===0?3:2);
      if(!accept)continue;
      const options=[...root.querySelectorAll('[data-scroll]')];
      const preferred=['gale','iron','break','reach','breath','peach','tide','echo','cloud','fury','shift','thunder','harvest','ember','mist'];
      options.sort((a,b)=>preferred.indexOf(a.dataset.scroll)-preferred.indexOf(b.dataset.scroll));
      options[0].click();accept();
    }
    startChamber(ch);
    lastTime=100;window._nanoClock=0;
  }
  if(gameState.dialogueActive)skipBossDialogue();
  if(document.querySelector('#transformation-choice-modal').style.display==='flex')chooseTransformationDoctrine('36');
  worldHitStopRemaining=0;
  const startHp=Math.round(player.hp),hp0=player.maxHp,bosses=enemies.filter(e=>e.isBoss),total=bosses.reduce((s,b)=>s+b.hp,0);
  let frames=0,peak=0,biggest=0,drinks=0,dodges=0,art=null;
  const skills={spin:0,pull:0,stun:0};
  const d=e=>Math.hypot(e.x-player.x,e.y-player.y);
  for(;frames<limit*30&&!isGameplayPaused()&&!gameState.chamberCleared;frames++){
    if(!(frames%3)){
      const hostile=enemies.filter(e=>e.alive&&!e.isDying&&!e.isAlly&&!e.isSubdued).sort((a,b)=>d(a)-d(b));
      peak=Math.max(peak,hostile.length);
      const nearest=hostile[0];
      const boss=hostile.find(e=>e.isBoss);
      const target=boss&&d(boss)<300?boss:nearest;
      if(target){
        const dx=target.x-player.x,dy=target.y-player.y,dist=d(target);
        gameState.mouse.x=viewWidth/2+dx;gameState.mouse.y=viewHeight/2+dy;
        const k=gameState.keys;
        k.w=dist>108&&dy< -36;k.s=dist>108&&dy>36;
        k.a=dist>108&&dx< -36;k.d=dist>108&&dx>36;
        const danger=bosses.find(b=>!b.isSubdued&&(
          (b.pendingBossAttack?.type==='campaign_aoe'&&b.attackDuration<.55&&b.attackDuration>.33&&d(b)<b.campaignBossProfile.aoeRadius*.72+player.radius)||
          (b.telegraphZone&&b.telegraphZone.timer<.22&&d(b.telegraphZone)<175)));
        if(danger&&player.dashCharges>0&&!player.isDashing){
          player.requestDash();if(player.isDashing)dodges++;
        }
        if(player.hp<player.maxHp*.69&&staffArts.gourd.charges&&!staffArts.gourd.cd){staffArts.drink();drinks++}
        if(player.awakenGauge>=player.maxAwakenGauge&&!player.isAwakened)player.triggerAwakening();
        const close=hostile.filter(e=>d(e)<346).length;
        const ready=i=>!document.querySelectorAll('#staff-arts [data-art]')[i].classList.contains('low');
        if(!player.isDashing&&!player.isAttacking&&!player.staffArt&&!player.isSpecialActive){
          if(style==='chain'&&close>=3&&ready(1)&&player.qi>=35)staffArts.request(1);
          else if(style==='chain'&&dist<180&&ready(2))staffArts.request(2);
          else if(style!=='basic'&&dist<170&&ready(0))staffArts.request(0);
          else if(dist<155)player.handleCombatInput('L');
          else if(dist<300&&!player.extensionCooldown)player.extendStaff();
          else if(dist>300&&player.specialCooldown<=0)player.performQSkill();
        }
      }else gameState.keys={};
    }
    const before=player.hp;
    gameLoop(lastTime+1000/30);
    biggest=Math.max(biggest,before-player.hp);
    if(art!==player.staffArt&&player.staffArt)skills[player.staffArt.id]++;
    art=player.staffArt;
  }
  const clear=gameState.bossOutcomeActive||gameState.chamberCleared||buddhaCutsceneActive;
  const left=bosses.reduce((s,e)=>s+e.hp,0);
  return {ch,seed,gear,style,result:clear?'win':player.hp<=0?'death':isGameplayPaused()?'paused':'timeout',
    startHp,attack:player.boons.attack?.level||0,time:+(frames/30).toFixed(1),hp0,hp:Math.round(player.hp),lives:player.lives,drinks,dodges,peak,
    boss:Math.round(total),remaining:total?Math.round(left*100/total):0,maxHit:Math.round(biggest),
    kills:gameState.enemiesKilled,...skills};
}

// Follow real offers, carry HP and build forward, use the offline quiz UI.
// Click choices synchronously, skipping presentation delays only.
function advance({score}){
  const ch=gameState.chamberIndex;
  for(let i=0;i<5&&buddhaCutsceneActive;i++)nextBuddhaCutsceneStep();
  if(ch===32&&(!gameState.bossOutcomeActive||pendingBossOutcomeGroup[0]?.typeKey!=='campaign_buddha'))
    throw Error('Chapter 32 must present the Buddha decision');
  if(gameState.bossOutcomeActive){
    bossOutcomeUnlockAt=0;refreshBossOutcomeInputLock();
    document.querySelector('#outcome-good').click();
  }
  if(gameState.bossOutcomeContinuation)throw Error('Stale story transition after '+ch);
  if(ch===32)return {next:gameState.chamberIndex,gate:'story'};
  if(!gameState.chamberCleared||!exitGates.length)throw Error('No gates '+JSON.stringify({
    ch,next:gameState.chamberIndex,cleared:gameState.chamberCleared,boss:gameState.bossOutcomeActive,
    pause:gameState.isPaused,cut:buddhaCutsceneActive,dialogue:gameState.dialogueActive,quiz:jqBusy,
    group:pendingBossOutcomeGroup.length,enemies:enemies.map(e=>[e.typeKey,e.alive,e.isSubdued]),
    modals:[...document.querySelectorAll('.modal-overlay')].filter(e=>e.style.display==='flex').map(e=>e.id)
  }));
  gameState.keys={};
  staffArts.drink();
  const pick=type=>exitGates.find(g=>g.rewardType===type);
  const gate=pick('heart')||exitGates.find(g=>g.rewardType==='god'&&GODS[g.godKey].boons.some(b=>getBoonSlotKey(b.slot)==='attack'))||pick('peach')||pick('god');
  jqOpenGate(gate);
  const read=sel=>jqShadow.querySelector(sel);
  if(!isGameplayPaused()||jqSession.questions.length!==3||jqSession.questions.some(q=>q.fromBank))throw Error('Expected three offline questions');
  for(let i=0;i<3;i++){
    const q=jqSession.questions[i];
    const index=q.options.findIndex(o=>(o.id===q.correctId)===(i<score));
    jqShadow.querySelectorAll('.qz-opt')[index].click();
    read('.qz-foot button').click();
  }
  const offered=[...jqShadow.querySelectorAll('[data-scroll]')];
  if(offered.length!==((ch-1)%3===0?(score===3?4:3):0))throw Error('Draft size '+ch);
  (offered.find(b=>['gale','iron','break','peach'].includes(b.dataset.scroll))||offered[0])?.click();
  read('.qz-foot button').click();
  if(['god','peach'].includes(gate.rewardType)){
    const cards=[...document.querySelectorAll(gate.rewardType==='god'?'#boon-choices-container button':'#pom-choices-container button')];
    (cards.find(c=>/普攻|普通攻击|Normal Attack/i.test(c.innerText))||cards[0]).click();
  }
  return {next:gameState.chamberIndex,gate:gate.rewardType,ranks:Object.values(staffArts.snapshot().ranks).reduce((a,b)=>a+b,0)};
}

try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  await page.route('https://**/*',r=>r.abort());
  await page.route(url,async route=>{
    const response=await route.fetch();
    const html=await response.text();
    assert(html.includes('// Render Canvas'));
    await route.fulfill({response,body:html.replace('// Render Canvas','if(window.skipDrawing)return;')});
  });
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/Game loop render error|3D stage unavailable/.test(m.text()))errors.push(m.text())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame;
    window.requestAnimationFrame=fn=>fn.name==='gameLoop'?1:raf(fn);
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.sageStage&&beastArt.floor());
  await page.click('#start-game-btn');
  await page.evaluate(()=>{
    gameLoop(100);window.skipDrawing=true;sound.muted=true;
  });
  if(process.env.LINKED){
    const seed=Number(process.env.SEEDS||921);
    for(let chapter=1;chapter<=Number(process.env.LINKED);chapter++){
      const row=await page.evaluate(fight,{chapter,seed,carry:chapter>1});
      assert.deepEqual(errors,[]);
      if(row.result!=='win')throw Error(JSON.stringify(row));
      const choice=await page.evaluate(advance,{score:Number(process.env.SCORE||2)});
      assert.deepEqual(errors,[]);assert.equal(choice.next,chapter+1);
      console.log(JSON.stringify({...row,...choice}));
      if(chapter===99){
        assert(await page.evaluate(()=>{
          if(gameState.dialogueActive)skipBossDialogue();
          return campaignUnlocks.journeyComplete&&campaignUnlocks.newGamePlus&&campaignUnlocks.erlangPlayable&&
            document.querySelector('#gameover-title').classList.contains('victory');
        }),'Chapter 100 must end in victory and grant the campaign unlocks');
      }
    }
  }else{
    const chapters=(process.env.CHAPTERS||'1,2,5,9,18,19,32,48,55,65,67,81,92,96,99').split(',').map(Number);
    const rows=[];
    for(const gear of (process.env.GEAR||'regular').split(','))
      for(const style of (process.env.STYLES||'chain').split(','))
        for(const seed of (process.env.SEEDS||'921,147,375').split(',').map(Number))
          for(const chapter of chapters){
            const result=await page.evaluate(fight,{chapter,seed,gear,style});
            assert.deepEqual(errors,[]);assert.notEqual(result.result,'paused','unexpected pause, chapter '+chapter);
            console.log(JSON.stringify(result));rows.push(result);
          }
    assert(rows.every(r=>Number.isFinite(r.hp)&&r.peak>0));
    if(process.env.REQUIRE_CLEAR==='1'){
      const misses=rows.filter(r=>r.result!=='win');
      assert.equal(misses.length,0,'Uncleared encounters '+JSON.stringify(misses));
    }
    // The deliberately under-equipped routes are stress tests. Only
    // enforce progression and pacing on the reference build and seeds.
    if(!process.env.CHAPTERS&&!process.env.SEEDS&&!process.env.GEAR&&!process.env.STYLES){
      for(const ch of chapters){
        const runs=rows.filter(r=>r.ch===ch);
        assert(runs.filter(r=>r.result==='win').length>=2,'Difficulty spike in chapter '+ch);
        if(runs[0].boss)assert(runs.every(r=>r.time>=8&&r.maxHit<=Math.ceil(.45*r.hp0)),'Boss pacing '+ch);
      }
      for(const skill of ['spin','pull','stun','drinks','dodges'])assert(rows.some(r=>r[skill]>0),skill);
    }
  }
}finally{await browser.close()}
