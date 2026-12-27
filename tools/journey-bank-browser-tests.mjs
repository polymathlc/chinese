// Exercise the real module and quiz UI against local, in-memory Firebase
// substitutes. Never use browser credentials, the network, or real student data.
import assert from 'node:assert/strict';
import {browser,errors,open,url} from './journey-browser-fixture.mjs';

async function practice(page,reason,score){
  const result=await page.evaluate(({reason,score})=>{
    const bank=window.JourneyBank;
    if(bank.why!==reason||bank.questions.length||bank.usable)throw Error('stale bank '+bank.why);
    let published=0;
    bank.publishBoard=()=>published++;
    startChamber(1);
    if(gameState.dialogueActive)skipBossDialogue();
    player.hp=player.maxHp-50;
    const before=player.hp,ashes=gameState.ashes;
    jqOpenGate({rewardType:'ashes'});
    const one=s=>jqShadow.querySelector(s);
    if(reason==='signed-out')one('.qz-btn.ghost').click();
    const questions=jqSession.questions;
    if(questions.some(q=>q.fromBank)||!jqShadow.textContent.includes(jqWhyBuiltin()))throw Error('Unexpected source');
    for(let i=0;i<3;i++){
      if(!isGameplayPaused()||gameState.chamberIndex!==1)throw Error('Gate unlocked too early');
      const q=questions[i];
      const choice=q.options.findIndex(o=>(o.id===q.correctId)===(i<score));
      jqShadow.querySelectorAll('.qz-opt')[choice].click();
      one('.qz-foot button').click();
    }
    const cards=jqShadow.querySelectorAll('[data-scroll]').length;
    one('.qz-foot button').click();
    return [new Set(questions.map(q=>q.id)).size,player.hp-before,gameState.ashes-ashes,cards,
      gameState.chamberIndex,published,window.localWrites||0];
  },{reason,score});
  assert.deepEqual(result,[3,10*score,25+15*score,score===3?4:3,2,0,0]);
  console.log(reason,score+'/3 passed, three distinct questions, correct healing and reward, zero writes');
}
try{
  const offline=await open();
  await practice(offline,'offline',3);
  await offline.close();
  const p=await browser.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**/*',r=>r.abort());
  await p.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({
    headers:{'access-control-allow-origin':'*'},contentType:'text/javascript',body:`
      export const initializeApp=()=>({}),initializeAppCheck=()=>{},ReCaptchaV3Provider=class {};
      export const getAuth=()=>({}),getFirestore=()=>({}),doc=()=>({}),collection=()=>({});
      export const onAuthStateChanged=(a,cb)=>{window.authEvent=cb;cb({uid:'local'})};
      export const getDoc=async()=>({exists:()=>true,data:()=>({uid:'teacher'})});
      export const GoogleAuthProvider=class {};
      export async function signInWithPopup(auth){
        auth.currentUser={uid:'new'};
        return {user:auth.currentUser};
      }
      export const addDoc=async()=>window.localWrites++,Timestamp={now:()=>0};
      window.localWrites=0;
      export async function getDocs(){
        if(window.testMode==='deny')throw Error('permission denied');
        if(window.testMode==='slow')await new Promise(resolve=>window.finishRead=resolve);
        return [{id:'fixture',data:()=>({topic:'词语',blocks:[
          {type:'text',content:'小鸟在天空中____。'},
          {type:'image',url:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',alt:'两只小鸟张开翅膀，下面是树林。'},
          {type:'mcq',options:[{id:'a',text:'飞翔'},{id:'b',text:'游泳'}],correctId:'a'}
        ]})}];
      }`
  }));
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.sageStage&&beastArt.floor());
  await p.click('#start-game-btn');
  assert.equal(await p.evaluate(async()=>{await JourneyBank.ready;return JourneyBank.usable}),1);
  await p.evaluate(async()=>{window.testMode='deny';await JourneyBank.reload()});
  await practice(p,'denied',2);
  await p.evaluate(()=>{window.testMode='slow';window.pendingRead=JourneyBank.reload()});
  await p.waitForFunction(()=>!!window.finishRead);
  await p.evaluate(async()=>{authEvent(null);finishRead();await pendingRead});
  await practice(p,'signed-out',0);
  // Simulate the popup resolving before the observer. Count local stub
  // calls only, including the case of a pupil changing mid-question.
  for(const switched of [false,true]){
    await p.evaluate(()=>{
      startChamber(1);
      if(gameState.dialogueActive)skipBossDialogue();
      testMode='ready';window.localWrites=0;window.submitted=[];
      JourneyBank.publishBoard=v=>window.submitted.push(v);
      jqSignInRefused=false;
      jqOpenGate({rewardType:'ashes'});
    });
    if(!switched)await p.locator('#quiz-host .qz-btn:not(.ghost)').click();
    await p.locator('#quiz-host .qz-opt').first().waitFor();
    const figure=p.locator('#quiz-host .qz-pic');
    assert.equal(await figure.getAttribute('alt'),'两只小鸟张开翅膀，下面是树林。');
    await figure.dispatchEvent('error');
    assert.equal(await p.locator('#quiz-host .qz-figure-note').innerText(),'两只小鸟张开翅膀，下面是树林。');
    assert.deepEqual(await p.evaluate(async switched=>{
      if(switched){authEvent({uid:'other'});await JourneyBank.ready}
      const fromBank=jqSession.questions.filter(q=>q.fromBank).length;
      for(const q of jqSession.questions){
        jqAnswer(q.correctId);jqShadow.querySelector('.qz-foot button').click();
      }
      jqShadow.querySelector('.qz-foot button').click();
      return [fromBank,window.localWrites,window.submitted.map(v=>[v.correct,v.answered]),gameState.chamberIndex];
    },switched),[1,switched?0:1,switched?[]:[[1,1]],2]);
  }
  console.log('Mixed local bank and practice, sign-in and account change passed');
  // Checkpoint scope remains the local browser. An auth event must neither
  // post a recovery as a quiz nor resurrect a previous player's deleted run.
  const authSave=await p.evaluate(async()=>{
    const before=JSON.stringify([window.localWrites,window.submitted]);
    authEvent({uid:'fixture-before-rollback'});await JourneyBank.ready;
    const build={seed:147,ranks:{gale:2,echo:1}};
    staffArts.reset(build);
    if(!persistRunCheckpoint(createRunCheckpoint()))throw Error('local save');
    const cp=JSON.parse(localStorage.getItem(RUN_CHECKPOINT_SAVE_KEY));
    delete cp.run.staffArts; // the legacy writer keeps only the compatibility copy
    localStorage.setItem(RUN_CHECKPOINT_SAVE_KEY,JSON.stringify(cp));
    authEvent(null);
    protectStoredScrolls();
    const recovered=loadRunCheckpoint();
    const raw=localStorage.getItem(RUN_CHECKPOINT_SAVE_KEY);
    authEvent({uid:'another-fixture'});await JourneyBank.ready;
    const unchanged=raw===localStorage.getItem(RUN_CHECKPOINT_SAVE_KEY);
    startNewRun();
    const cleared=!loadRunCheckpoint();
    if(!persistRunCheckpoint(createRunCheckpoint()))throw Error('fresh save');
    authEvent({uid:'other'});await JourneyBank.ready;
    return [recovered.run.staffArts,unchanged,!raw.includes('fixture-before-rollback'),cleared,
      loadRunCheckpoint().run.staffArts.ranks,before===JSON.stringify([window.localWrites,window.submitted])];
  });
  assert.deepEqual(authSave,[{seed:147,ranks:{gale:2,echo:1}},true,true,true,{},true]);
  console.log('Sign-out recovery, account switch, fresh run and no additional quiz or board writes passed');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
