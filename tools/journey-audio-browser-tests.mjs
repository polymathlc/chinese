// Real Web Audio on a local origin. No microphone, system audio or accounts.
import assert from 'node:assert/strict';
import {browser,errors,open,url} from './journey-browser-fixture.mjs';

async function meter(page){
  await page.evaluate(async()=>{
    // Observe the master after its volume control. The worklet has silent
    // output so it never doubles the game or touches other tabs.
    const c=sound.ctx;
    const code=`class Meter extends AudioWorkletProcessor{
      process(inputs){
        let peak=0;
        for(const channel of inputs[0])for(const x of channel)peak=Math.max(peak,Math.abs(x));
        this.port.postMessage(peak);
        return true;
      }
    }
    registerProcessor("meter",Meter)`;
    const link=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    await c.audioWorklet.addModule(link);
    URL.revokeObjectURL(link);
    const tap=new AudioWorkletNode(c,'meter');
    window.peaks=[];
    tap.port.onmessage=e=>peaks.push(e.data);
    sound.output.connect(tap);
    tap.connect(c.destination);
  });
}
try{
  const p=await open();
  await p.waitForFunction(()=>window.JourneyStaffFoley&&sound.mix&&sound.ctx.state==='running');
  await meter(p);
  await p.mouse.move(1240,450);
  await p.evaluate(()=>{
    window.events=[];
    const play=sound.mix.play;
    sound.mix.play=function(id,opts){
      const ok=play(id,opts);
      events.push({id,ok,time:player.staffArt?.time,hp:enemies[0]?.hp});
      return ok;
    };
    window.targets=(n,r)=>{
      player.resetForRun();startChamber(1);
      player.x=player.y=0;player.qi=100;player.invulnTimer=100;
      gameState.chamberSpawned=gameState.chamberTotalQuota;
      enemies=Array.from({length:n},(_,i)=>{
        const t=2*Math.PI*i/n;
        const e=new Enemy('campaign_monkey',r*Math.cos(t),r*Math.sin(t));
        e.hp=e.maxHp=1500;e.speed=0;e.attackCooldown=10;
        return e;
      });
      fxList=[];projectiles=[];floatingTexts=[];worldHitStopRemaining=0;step(2);events.length=0;
    };
    targets(1,750);
  });
  await p.mouse.click(1240,450);
  await p.evaluate(()=>step(28));
  assert.deepEqual(await p.evaluate(()=>events.map(e=>e.id)),['swing']);
  await p.waitForTimeout(160);
  await p.evaluate(()=>targets(1,95));
  await p.mouse.click(1240,450);
  const melee=await p.evaluate(()=>{step(15);return events});
  assert.equal(melee[0].id,'swing');
  assert.equal(melee[0].hp,1500);
  assert(melee.some(e=>e.id==='hit'&&e.hp<1500&&e.ok));
  await p.evaluate(()=>targets(1,240));
  await p.keyboard.press('x');
  const thrust=await p.evaluate(()=>{step(27);return events});
  assert.deepEqual(thrust.map(e=>e.id),['charge','thrust','hit']);
  await p.evaluate(()=>targets(9,310));
  for(const [key,n] of [['2',46],['3',44],['1',98]]){
    await p.keyboard.press(key);
    await p.evaluate(n=>step(n),n);
  }
  const arts=await p.evaluate(()=>events);
  for(const [name,start,count] of [['vortex',.22,1],['quake',.38,1],['spinHit',.17,6]]){
    const pulses=arts.filter(e=>e.id===name);
    assert.equal(pulses.length,count,JSON.stringify(arts));
    pulses.forEach((e,i)=>assert(Math.abs(e.time-start-.20*i)<.018));
  }
  console.log('Whiff, confirmed hit, X, pull, slam and six simulation-timed whirlwind pulses passed');
  // Each independently synthesized variant is cached as a stereo buffer.
  const sequence=await p.evaluate(async()=>{
    journeyCombat.setPaused(true);journeyCombat.setPaused(false);
    const c=sound.ctx,make=c.createBufferSource.bind(c),clips=[],buffers=[];
    c.createBufferSource=()=>{
      const source=make(),start=source.start.bind(source);
      source.start=(...args)=>{
        if(source.buffer.numberOfChannels===2){
          if(!buffers.includes(source.buffer))buffers.push(source.buffer);
          clips.push([buffers.indexOf(source.buffer),args[1]]);
        }
        start(...args);
      };
      return source;
    };
    for(let i=0;i<6;i++){
      sound.playStaffSwing(0,false);
      await new Promise(r=>setTimeout(r,130));
    }
    c.createBufferSource=make;
    return clips;
  });
  assert.equal(sequence.length,6);
  for(let i=1;i<sequence.length;i++)assert.notDeepEqual(sequence[i],sequence[i-1]);
  const priority=await p.evaluate(()=>{
    sound.mix.stop();
    for(const id of ['bow','fire','bolt','fall','smash'])sound.cue(id);
    const hurt=sound.cue('hurt');
    sound.cue('guard');
    const before=sound.mix.stats();
    const quake=sound.cue('quake'),spin=sound.cue('spinHit');
    const after=sound.mix.stats();
    return {hurt,quake,spin,added:after.used-before.used,peak:after.active};
  });
  assert(priority.hurt&&priority.quake&&priority.spin&&priority.added===2&&priority.peak<=16,JSON.stringify(priority));
  console.log('Crowded mix preserved damage, Quake and Whirlwind instruments',priority);
  await p.evaluate(()=>{
    journeyCombat.setPaused(true);journeyCombat.setPaused(false);
    sound.volume=1;journeyCombat.syncAudio();
  });
  await p.waitForTimeout(200);
  const pressure=await p.evaluate(async()=>{
    peaks.length=0;
    const before=sound.mix.stats().dropped;
    for(let j=0;j<6;j++){
      for(const name of ['quake','hit','bow','hurt','fire','bolt','enemy','smash','fall','warning','spin','magic']){
        for(let i=0;i<15;i++)sound.cue(name);
      }
      await new Promise(r=>setTimeout(r,75));
    }
    const stats=sound.mix.stats();
    return {peak:Math.max(...peaks),voices:stats.peak,dropped:stats.dropped-before};
  });
  assert(pressure.peak>.1&&pressure.peak<.88&&pressure.voices<=16&&pressure.dropped>800,JSON.stringify(pressure));
  console.log('Full-volume overlap',pressure);
  await p.evaluate(()=>{journeyCombat.setPaused(true);sound.playStaffSmash(true)});
  await p.waitForTimeout(100);
  await p.evaluate(()=>{peaks.length=0});
  await p.waitForTimeout(100);
  assert(await p.evaluate(()=>peaks.length>0&&Math.max(...peaks)===0&&sound.mix.stats().active===0));
  await p.close();

  for(const fail of [false,true]){
    const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    mobile.on('pageerror',e=>errors.push(e.message));
    let files=0;
    await mobile.route('**/*',r=>{
      const link=r.request().url();
      if(!link.startsWith(url))return r.abort();
      if(/\.(wav|mp3|ogg|m4a)(\?|$)/i.test(link)){files++;return r.abort()}
      if(fail&&link.includes('staff-foley.js'))return r.abort();
      return r.continue();
    });
    await mobile.goto(url,{waitUntil:'domcontentloaded'});
    await mobile.waitForFunction(()=>window.sageStage&&beastArt.floor());
    assert(await mobile.evaluate(()=>!sound.ctx));
    assert.equal(files,0);
    await mobile.tap('#start-game-btn');
    await mobile.waitForFunction(()=>sound.ctx?.state==='running'&&sound.mix&&!sound.paused);
    assert.equal(await mobile.evaluate(()=>!!window.JourneyStaffFoley),!fail);
    await meter(mobile);
    await mobile.evaluate(()=>{player.invulnTimer=40;player.qi=100;peaks.length=0});
    await mobile.tap('[data-art="stun"]');
    await mobile.waitForFunction(()=>sound.mix.stats().last.quake>0&&Math.max(...peaks)>.06);
    const state=await mobile.evaluate(()=>sound.mix.stats());
    assert.equal(state.used===0,fail);
    assert.equal(files,0);
    await mobile.evaluate(async()=>{await sound.ctx.suspend()});
    await mobile.tap('[data-art="spin"]');
    await mobile.waitForFunction(()=>sound.ctx.state==='running');
    await mobile.evaluate(()=>{
      const slider=document.querySelector('.journey-volume input');
      slider.value='26';slider.dispatchEvent(new Event('input'));
      journeyCombat.toggleMute();
    });
    await mobile.waitForTimeout(100);
    assert(await mobile.evaluate(()=>sound.muted&&sound.output.gain.value===0&&!sound.mix.stats().active));
    await mobile.reload({waitUntil:'domcontentloaded'});
    await mobile.waitForFunction(()=>window.sageStage&&beastArt.floor());
    assert(await mobile.evaluate(()=>sound.muted&&sound.volume===.26&&!sound.ctx));
    await mobile.tap('#start-game-btn');
    assert(await mobile.evaluate(()=>!sound.ctx));
    assert.equal(files,0);
    await mobile.close();
    console.log('Touch unlock, interrupt/resume and stored controls passed',fail?'missing staff renderer':'synthesized staff, zero media requests');
  }
  // The sound module and the optional shaper can fail independently of the staff renderer.
  for(const fault of ['script','shaper']){
    const page=await browser.newPage({serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const link=r.request().url();
      if(!link.startsWith(url)||(fault==='script'&&link.includes('impact-audio.js')))return r.abort();
      return r.continue();
    });
    await page.addInitScript(fault=>{
      if(fault==='shaper')AudioContext.prototype.createWaveShaper=()=>{throw Error('Unavailable')};
      const raf=requestAnimationFrame;
      window.requestAnimationFrame=f=>f.name==='gameLoop'?1:raf(f);
      window.step=n=>{while(n-->0)gameLoop((lastTime||100)+1000/60)};
    },fault);
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.sageStage&&beastArt.floor());
    await page.click('#start-game-btn');
    await page.waitForFunction(()=>gameState.hasStarted&&sound.ctx?.state==='running');
    await page.evaluate(()=>{step(2);player.qi=100;player.invulnTimer=20});
    await meter(page);
    await page.keyboard.press('3');
    await page.evaluate(()=>step(26));
    assert(await page.evaluate(()=>!sound.mix&&player.staffArt?.hits===1));
    await page.waitForFunction(()=>Math.max(...peaks)>.02);
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{step(2);setGameLanguage('en')});
    const toggle=page.locator('#pause-audio-btn');
    assert.equal(await toggle.getAttribute('aria-checked'),'true');
    await toggle.press('Space');
    for(const lang of ['en','zh']){
      await page.evaluate(lang=>setGameLanguage(lang),lang);
      for(const id of ['title','pause']){
        const t=page.locator('#'+id+'-audio-btn');
        assert.equal(await t.getAttribute('role'),'switch');
        assert.equal(await t.getAttribute('aria-label'),lang==='en'?'Sound':'音效');
        assert.equal(await t.getAttribute('aria-checked'),'false');
      }
    }
    assert(await page.evaluate(()=>sound.muted&&sound.output.gain.value===0));
    await page.close();
    console.log('Start, synthesized Quake and bilingual keyboard switches passed without',fault);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
