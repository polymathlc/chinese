// Rehearse the two historical writers on the same isolated origin as the
// candidate. Load the real commit-specific scripts and models. No remote reads.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {browser,errors,url} from './journey-browser-fixture.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const deployed='5e44c779ae072ee3dff2d8b6166018c047198ff1';
const rc1='8a76df6f4eaa7ec5727630c11a2a88b913cab15a';
const source=(sha,name)=>execFileSync('git',['show',sha+':journey/'+name],{cwd:root,maxBuffer:3e6});
const saveKey='havocInHeavenRunCheckpointV1';
const prefix='@journey/staff/v1/';

try {
  assert(['127.0.0.1','localhost'].includes(new URL(url).hostname));
  // A historical page paired with the current combat-arts module can call
  // sound.cue on a SoundEngine that predates it. Ignore query-string cache
  // versions, and serve each writer's complete runtime from its Git tree.
  const history={old:deployed,rc1};
  const types={html:'text/html',js:'text/javascript',css:'text/css',webp:'image/webp',
    bin:'application/octet-stream',glb:'model/gltf-binary'};
  const assets=new Map();
  for(const [build,sha] of Object.entries(history)){
    const tree=execFileSync('git',['ls-tree','-r','--name-only',sha,'journey'],{cwd:root,encoding:'utf8'});
    const paths=tree.trim().split('\n').map(f=>f.slice('journey/'.length));
    assets.set(build,new Set(paths));
  }
  const cache=new Map();
  const served=new Set();
  let version;
  const p=await browser.newPage({serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
    const link=route.request().url();
    if(!link.startsWith(url)||route.request().method()!=='GET')return route.abort();
    if(assets.has(version)){
      const name=decodeURIComponent(new URL(link).pathname.slice(new URL(url).pathname.length))||'index.html';
      if(!assets.get(version).has(name))return route.abort();
      if(/\.(html|js|css)$/.test(name)||name.startsWith('sage/')){
        const key=version+'/'+name;
        if(!cache.has(key))cache.set(key,source(history[version],name));
        served.add(key);
        return route.fulfill({contentType:types[name.split('.').pop()],body:cache.get(key)});
      }
    }
    return route.continue();
  });
  await p.addInitScript(key=>{
    const raf=requestAnimationFrame;
    window.requestAnimationFrame=fn=>fn.name==='gameLoop'?1:raf(fn);
    // Keep the normal storage backend. A per-tab switch simulates quota.
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k===key&&sessionStorage.blockSave)throw new DOMException('Quota','QuotaExceededError');
      return write.call(this,k,v);
    };
  },saveKey);
  const raw=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
  const start=async()=>{
    await p.click('#start-game-btn');
    await p.evaluate(()=>{if(gameState.dialogueActive)skipBossDialogue()});
  };
  async function load(build,play=true){
    version=build;
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.JourneyBank?.state==='error'&&typeof createRunCheckpoint==='function');
    if(play)await start();
  }
  const save=async()=>{
    assert(await p.evaluate(()=>saveAndExitToTitle()));
    return raw();
  };
  const snap=()=>p.evaluate(()=>staffArts.snapshot());
  const summary=()=>p.evaluate(()=>[gameState.chamberIndex,player.hp,player.maxHp,player.boons.attack?.level,
    player.boonLevels.nezha_strike,gameState.enemiesKilled,gameState.gold]);
  // Begin with a genuine old-format checkpoint and a high-rank synthetic build.
  await load('old');
  await p.evaluate(()=>{
    gameState.ruyiAcquired=true;gameState.transformationDoctrine='36';
    startChamber(66);
    const c=createRunCheckpoint();
    c.player.hp=1240;c.player.maxHp=1330;c.player.runMaxHpBonus=1230;
    c.player.boons.attack={id:'nezha_strike',level:240,godKey:'nezha'};
    c.player.boonLevels.nezha_strike=240;
    c.player.boonLevels.unrelated=19;
    if(!persistRunCheckpoint(c))throw Error('legacy save');
  });
  const legacy=await raw();
  await load('candidate');
  assert.deepEqual(await raw(),legacy);
  assert.deepEqual((await snap()).ranks,{});
  assert.deepEqual((await summary()).slice(0,5),[66,1240,1330,240,240]);
  console.log('Original V1 checkpoint loaded unchanged, no invented ranks');

  // Existing RC1 save must be protected at the title, before Continue.
  await load('rc1');
  const build={seed:0,ranks:{thunder:2,iron:3,peach:1}};
  await p.evaluate(b=>{staffArts.reset(b);captureChapterStartCheckpoint()},build);
  const prior=await save();
  assert.deepEqual(prior.run.staffArts,build);
  assert.equal(prior.player.boonLevels[prefix+'seed'],undefined);
  await p.evaluate(()=>{sessionStorage.blockSave='1'});
  await load('candidate',false);
  assert.deepEqual(await raw(),prior);
  assert(await p.locator('#run-checkpoint-status').evaluate(e=>/备份失败|backup failed/.test(e.innerText)));
  await p.evaluate(()=>{delete sessionStorage.blockSave});
  await load('candidate',false);
  const protectedSave=await raw();
  assert.equal(protectedSave.player.boonLevels[prefix+'seed'],0);
  assert.equal(protectedSave.savedAt,prior.savedAt);
  assert.deepEqual(await p.evaluate(()=>loadRunCheckpoint()),prior);
  await start();
  assert.deepEqual(await snap(),build);
  assert.deepEqual((await save()).run.staffArts,build);
  console.log('RC1 automatic protection, blocked write, retry and clean combat ledger passed');

  // Play the deployed build, including real spawning, movement and damage.
  await load('old');
  const fight=await p.evaluate(()=>{
    let seed=921;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    lastTime=100;window.skipDrawing=true;sound.muted=true;
    const dist=e=>Math.hypot(e.x-player.x,e.y-player.y);
    for(let n=0;n<3600&&!gameState.chamberCleared&&player.hp>0;n++){
      const e=enemies.filter(e=>e.alive&&!e.isDying&&!e.isAlly).sort((a,b)=>dist(a)-dist(b))[0];
      if(e){
        const dx=e.x-player.x,dy=e.y-player.y,move=dist(e)>95;
        gameState.mouse.x=viewWidth/2+dx;gameState.mouse.y=viewHeight/2+dy;
        Object.assign(gameState.keys,{w:move&&dy< -30,s:move&&dy>30,a:move&&dx< -30,d:move&&dx>30});
        if(!player.isAttacking&&dist(e)<155)player.handleCombatInput('L');
      }
      gameLoop(lastTime+1000/30);
    }
    return [gameState.chamberCleared,gameState.enemiesKilled,gameState.chamberSpawned,player.hp];
  });
  assert(fight[0]&&fight[1]>0&&fight[3]>0,JSON.stringify(fight));
  await p.evaluate(()=>{
    const gate=exitGates[0];
    gate.rewardType='heart';
    jqOpenGate(gate);
    if(jqSession.questions.length!==3||jqSession.questions.some(q=>q.fromBank))throw Error('practice only');
    for(const q of jqSession.questions){
      jqAnswer(q.correctId);
      jqShadow.querySelector('.qz-foot button').click();
    }
    jqShadow.querySelector('.qz-foot button').click();
  });
  const progress=await summary();
  assert.equal(progress[0],67);assert.equal(progress[2],1405);assert.equal(progress[3],240);
  const oldSave=await save();
  assert.equal(oldSave.run.staffArts,undefined);
  assert.equal(oldSave.player.boonLevels[prefix+'rank/iron'],3);
  await load('old');
  assert.deepEqual(await summary(),progress);
  const resaved=await save();
  assert.equal(resaved.run.staffArts,undefined);
  console.log('Legacy combat, three practice questions, +75 max HP and two saves',progress);

  await load('candidate',false);
  assert.deepEqual(await raw(),{...resaved,run:{...resaved.run,staffArts:build}});
  await start();
  assert.deepEqual(await summary(),progress);
  assert.deepEqual(await snap(),build);
  assert.deepEqual(await p.evaluate(()=>player.boonLevels),{nezha_strike:240,unrelated:19});
  await p.evaluate(()=>restartCurrentChapter());
  assert.deepEqual(await snap(),build);
  const recovered=await save();
  await load('candidate');
  assert.deepEqual(await snap(),build);assert.deepEqual(await summary(),progress);
  console.log('Recovery, chapter retry and re-upgrade retained seed, ranks and legacy gains');

  // A new draft in RC1 can leave the previous copy stale. Modern wins,
  // even when the new ranks are explicitly empty. Preserve 32-bit seeds.
  const updated={seed:4294967295,ranks:{gale:3}};
  await load('rc1');
  await p.evaluate(b=>{staffArts.reset(b);captureChapterStartCheckpoint()},updated);
  await save();
  await load('candidate');
  assert.deepEqual(await snap(),updated);
  await load('old');await save();
  await load('candidate');assert.deepEqual(await snap(),updated);

  const guards=await p.evaluate(({cp,prefix})=>{
    const check=alter=>{
      const c=structuredClone(cp);
      delete c.run.staffArts;alter(c);
      localStorage.setItem(RUN_CHECKPOINT_SAVE_KEY,JSON.stringify(c));
      const out=loadRunCheckpoint();
      if(Object.keys(out.player.boonLevels).some(k=>k.startsWith(prefix)))throw Error('ledger leak');
      return out.run.staffArts?.ranks??null;
    };
    return [check(c=>c.run.staffArts={seed:0,ranks:{}}),
      check(c=>c.hero='erlang'),check(c=>c.route='fengshen'),check(c=>c.isNewGamePlus=true),
      check(c=>delete c.player.boonLevels[prefix+'seed']),
      check(c=>delete c.player.boonLevels[prefix+'rank/iron']),
      check(c=>c.player.boonLevels[prefix+'rank/iron']=4)];
  },{cp:recovered,prefix});
  assert.deepEqual(guards,[{},null,null,null,null,null,null]);
  console.log('Canonical precedence, seed bounds, mode and damage checks passed');

  // No per-user backup, no storage outside the checkpoint, no stale
  // recovery even when an older version starts a completely new run.
  await p.evaluate(cp=>localStorage.setItem(RUN_CHECKPOINT_SAVE_KEY,JSON.stringify(cp)),recovered);
  await load('old',false);
  p.once('dialog',d=>d.accept());
  await p.click('#start-fresh-btn');
  assert.equal(await raw(),null);
  const fresh=await save();
  assert.equal(fresh.chapter,1);assert.deepEqual(fresh.player.boonLevels,{});
  await load('candidate');
  assert.deepEqual((await snap()).ranks,{});
  const resets=await p.evaluate(cp=>{
    restoreRunCheckpoint(cp,false);
    restartRun();
    const empty=()=>!loadRunCheckpoint()&&!Object.keys(staffArts.snapshot().ranks).length;
    const restarted=empty();
    restoreRunCheckpoint(cp,false);
    campaignUnlocks.newGamePlus=true;startNewGamePlus();
    const plus=empty()&&gameState.isNewGamePlus;
    staffArts.reset({seed:147,ranks:{mist:1}});
    persistRunCheckpoint(createRunCheckpoint());
    campaignUnlocks.erlangPlayable=true;gameState.playableHero='erlang';startNewRun();
    return [restarted,plus,empty()&&gameState.campaignRoute==='fengshen'];
  },recovered);
  assert.deepEqual(resets,[true,true,true]);
  // Exercise every scroll ID and the positive NG+ flag in a second old
  // writer round trip. Use the concrete enrolled ranks, never a new draft.
  const all={seed:147,ranks:{gale:1,reach:2,tide:3,echo:1,break:2,breath:3,iron:1,
    cloud:2,peach:3,fury:1,thunder:2,harvest:3,ember:1,mist:2,shift:3}};
  await p.evaluate(({cp,all})=>{
    cp.isNewGamePlus=true;cp.run.staffArts=all;
    if(!persistRunCheckpoint(cp))throw Error('NG+ save');
  },{cp:recovered,all});
  await load('old');await save();
  await load('candidate');
  assert(await p.evaluate(()=>gameState.isNewGamePlus));
  assert.deepEqual(await snap(),all);
  for(const build of Object.keys(history))for(const file of ['index.html','combat-arts.js','nano-audio.js','combat-guardians.js']){
    assert(checked(build,file),build+' omitted '+file);
  }
  function checked(build,file){return served.has(build+'/'+file)}
  assert(checked('rc1','staff-arts.js')&&checked('rc1','sage/stage.js'));
  console.log('Both historical audio and combat runtimes served from their own Git commits');
  assert.deepEqual(errors,[]);
  console.log('All 15 scroll IDs and NG+ restored through legacy save');
  console.log('Legacy fresh start, current restart, NG+ and Erlang isolation passed');
}finally{await browser.close()}
