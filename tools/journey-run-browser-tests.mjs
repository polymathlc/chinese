// Regression checks for campaign data, healing, scrolls and encounter pacing.
import assert from 'node:assert/strict';
import {browser,errors,open} from './journey-browser-fixture.mjs';

try{
  const p=await open();
  const checks=await p.evaluate(()=>{
    let count=0;
    const check=(condition,why)=>{if(!condition)throw Error(why);count++};
    const room=n=>{
      startChamber(n);
      if(gameState.dialogueActive)skipBossDialogue();
    };
    const draw=score=>{
      const root=document.createElement('div'),claim=staffArts.offer(root,score);
      const cards=[...root.querySelectorAll('[data-scroll]')];
      return {claim,cards,ids:cards.map(c=>c.dataset.scroll)};
    };
    for(const seed of [921,147,375,0,4294967295]){
      staffArts.reset({seed});
      let prev='',bag=[];
      for(let i=1;i<=99;i++){
        gameState.chamberIndex=i;
        if(i>1&&!CAMPAIGN_BOSSES[i]&&!STORY_ONLY_CHAPTERS.has(i)){
          gameState.chamberType='normal';
          const group=Array.from({length:12},(_,j)=>{
            gameState.chamberSpawned=j;
            const unit={maxHp:145};
            staffArts.spawn(unit);
            return unit.elite?.id;
          }).filter(Boolean);
          check(group.length===1&&group[0]!==prev,'elite repetition '+i);
          prev=group[0];bag.push(prev);
          if(bag.length===3){check(new Set(bag).size===3,'elite variety');bag=[]}
        }
        if((i-1)%3){check(!draw(3).claim,'out of turn');continue}
        const base=draw(0),full=draw(3);
        check(base.ids.length===3&&full.ids.length===4&&new Set(full.ids).size===4,'draft size '+i);
        check(base.ids.every((id,j)=>id===full.ids[j]&&staffArts.rank(id)<3),'credit changed offers');
        if(i<13)check(!full.ids.includes('shift'),'early beast form');
        if(i===1)check(['gale','break','reach','thunder'].includes(full.ids[0]),'no opening attack');
        full.cards[i%4].click();full.claim();full.cards[0].click();full.claim();
        check(Object.values(staffArts.snapshot().ranks).reduce((a,b)=>a+b,0)===(i+2)/3,'double claim');
      }
    }
    // Keep raw values and improve a high-rank character without letting
    // one boon multiply every other reward without limit.
    player.resetForRun();
    gameState.ruyiAcquired=true;gameState.transformationDoctrine='36';room(67);
    const high=createRunCheckpoint();
    high.player.boons.attack={id:'nezha_strike',level:240,godKey:'nezha'};
    high.player.hp=284;high.player.maxHp=1330;high.player.runMaxHpBonus=1230;
    high.run.staffArts={seed:147,ranks:{thunder:2,iron:3,gale:1}};
    check(persistRunCheckpoint(high)&&restoreRunCheckpoint(loadRunCheckpoint(),false),'persist high ranks');
    if(gameState.dialogueActive)skipBossDialogue();
    check(player.boons.attack.level===240&&player.hp===284&&player.maxHp===1330&&player.hasRuyiStaff,'save ledger');
    check(staffArts.rank('thunder')===2&&staffArts.rank('iron')===3&&staffArts.snapshot().seed===147,'scroll ledger');
    check(combatRank(16)===16&&combatRank(240)<40&&combatRank(241)>combatRank(240),'rank taper');
    check(staffPower(6)>2.5&&staffPower(6)<staffPower(7)&&staffPower(7)<staffPower(16),'practice');
    check(secondaryRank(30)<12&&secondaryRank(30)>secondaryRank(29),'compounding');
    check(journeyVolleyDamage(40,235)===40&&journeyVolleyDamage(40,2000)===120,'heart scaling');
    gameState.isNewGamePlus=true;
    check(combatRank(240)===240&&journeyVolleyDamage(40,2000)===40,'NG+ scaling');
    gameState.isNewGamePlus=false;
    jqBonusRanks=3;
    const forecast=getPeachRankForecast(player.boons.attack);
    check(forecast.minLevel===244&&getBoonUpgradePreview(player.boons.attack).includes('244'),'peach preview');
    openPeachModal();
    const peach=document.querySelector('#pom-choices-container button');
    peach.click();peach.click();
    check(player.boons.attack.level===244&&jqBonusRanks===0,'single peach claim');
    const after=createRunCheckpoint();
    check(after.player.boons.attack.level===244&&after.player.boonLevels.nezha_strike===244,'saved earned ranks');
    player.resetForRun();gameState.ruyiAcquired=false;room(9);
    player.procAttackBoonOnHit(enemies[0],'yanluo_strike',1,30,false);
    player.performCast();
    const pending=combatActions.length;
    check(pending===16,'delayed seal plus clone cast');
    gameState.isPaused=true;step(20);gameState.isPaused=false;
    check(combatActions.length===pending&&!monkeyClones.length,'paused queue');
    room(9);step(4);
    check(!combatActions.length&&!monkeyClones.length&&!player.castActive,'stale cast');
    player.resetForRun();room(9);
    const legacy=createRunCheckpoint();
    delete legacy.run.staffArts;
    legacy.player.hp=41;legacy.player.qi=29;
    check(restoreRunCheckpoint(legacy,false)&&gameState.chamberIndex===9&&player.hp===41&&player.qi===29,'v1 restore');
    check(!Object.keys(staffArts.snapshot().ranks).length,'old ranks');
    if(gameState.dialogueActive)skipBossDialogue();
    staffArts.reset({seed:0,ranks:{peach:3,shift:5,iron:-1,mist:3,other:1}});
    check(JSON.stringify(staffArts.snapshot().ranks)===JSON.stringify({peach:3,mist:3,shift:3}),'invalid ranks');
    const g=staffArts.gourd;
    player.hp=player.maxHp;staffArts.drink();check(g.charges===1,'wasted drink');
    player.hp-=50;gameState.isPaused=true;staffArts.drink();gameState.isPaused=false;
    check(g.charges===1,'paused drink');
    staffArts.drink();check(g.charges===0&&g.cd===3.5&&player.hp===player.maxHp-16,'healing ranks');
    for(let j=0;j<18;j++){
      staffArts.defeated({});
      check(g.charges===Math.min(2,Math.floor((j+1)/6)),'drink threshold');
    }
    staffArts.drink();check(g.charges===2,'cooldown ignored');
    player.resetForRun();room(96);
    const [a,b,c]=enemies;
    check(new Set([a,b,c].map(e=>e.attackCooldown)).size===3,'synchronized kings');
    a.applyFreeze(30);check(a.freezeTimer===.55,'freeze cap');
    a.freezeTimer=0;a.applyFreeze(30);check(!a.freezeTimer,'freeze lock');
    a.hp=1;a.takeDamage(2);updateHUD();
    check(Math.abs(parseFloat(document.querySelector('#boss-bar-fill').style.width)-200/3)<.1,'boss bar jumped');
    check(g.charges===1,'refill too early');
    b.hp=b.maxHp*.5;b.takeDamage(1);
    check(g.charges===2,'group refill missing');
    player.hp=40;staffArts.drink();c.hp=c.maxHp*.4;c.takeDamage(1);
    check(g.charges===1&&!gameState.bossOutcomeActive,'extra refill');
    room(2);
    gameState.chamberSpawned=gameState.chamberTotalQuota;enemies=[];
    setupExitGates();player.x=exitGates[0].x;player.y=exitGates[0].y;
    checkChamberClear();step(3);
    check(!jqBusy&&exitGates[0].waitForExit,'gate chose itself');
    player.x=player.y=0;step(2);
    player.x=exitGates[0].x;player.y=exitGates[0].y;step();
    check(jqBusy&&jqSession.questions.length===3,'re-entry');
    return count;
  });
  // Exercise native focus traversal inside the quiz shadow root.
  await p.evaluate(()=>{
    jqSession.gate.rewardType='ashes';
    gameState.chamberIndex=4;
  });
  for(let i=0;i<3;i++){
    await p.keyboard.press('1');
    await p.locator('#quiz-host .qz-foot button').focus();
    await p.keyboard.press('Enter');
  }
  const cards=p.locator('#quiz-host .scroll-choice');
  await cards.first().waitFor();
  await cards.first().focus();
  await p.keyboard.press('Shift+Tab');
  assert.deepEqual(await p.evaluate(()=>[jqShadow.activeElement?.className,
    [...document.querySelectorAll('.modal-overlay')].filter(m=>getComputedStyle(m).display!=='none').map(m=>m.id)]),['qz-btn',['quiz-modal']]);
  await p.keyboard.press('Tab');await p.keyboard.press('Tab');
  const selected=await cards.nth(1).getAttribute('data-scroll');
  const oldRank=await p.evaluate(id=>staffArts.rank(id),selected);
  await p.keyboard.press('Enter');
  assert.equal(await cards.nth(1).getAttribute('aria-pressed'),'true');
  await p.keyboard.press('Space');
  assert(await p.evaluate(()=>jqBusy&&gameState.chamberIndex===4&&!player.staffArt));
  await p.locator('#quiz-host .qz-foot button').focus();await p.keyboard.press('Enter');
  assert.deepEqual(await p.evaluate(id=>[gameState.chamberIndex,staffArts.rank(id)],selected),[5,oldRank+1]);
  console.log('Keyboard quiz, focus wrap, scroll selection and one explicit claim passed');
  assert.deepEqual(errors,[]);
  console.log(checks,'campaign and run checks passed');
}finally{await browser.close()}
