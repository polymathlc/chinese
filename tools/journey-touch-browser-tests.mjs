// Real touch taps on both sides of the guide and staff buttons. Only the
// optional font pass permits public Google Fonts GETs. No account endpoints.
import assert from 'node:assert/strict';
import {browser,errors,url,dir} from './journey-browser-fixture.mjs';
import {join} from 'node:path';
const sizes=[[320,568],[360,640],[375,667],[390,844],[400,855],[401,855],[412,915],
  [430,932],[600,960],[480,320],[568,320],[640,360],[667,375],[844,390]];
try{
  for(const fonts of process.env.TEST_WEB_FONTS? [true,false]:[false]){
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message));
    const loaded=new Set();
    page.on('response',r=>{if(r.ok()&&r.url().startsWith('https://fonts.gstatic.com/'))loaded.add(r.url())});
    await page.route('**/*',r=>{
      const link=r.request().url();
      if(r.request().method()!=='GET'||link.endsWith('/staff-arts.js'))return r.abort();
      if(link.startsWith(url)||fonts&&['https://fonts.googleapis.com','https://fonts.gstatic.com'].includes(new URL(link).origin))return r.continue();
      return r.abort();
    });
    await page.addInitScript(()=>{
      const raf=requestAnimationFrame;
      window.requestAnimationFrame=f=>f.name==='gameLoop'?1:raf(f);
      window.step=(n=1)=>{while(n-->0)gameLoop((lastTime||100)+1000/60)};
    });
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.sageStage&&beastArt.floor());
    await page.click('#start-game-btn');
    await page.evaluate(()=>{
      step(3);
      // Keep the initial hint on screen for slower CI and font loads.
      clearTimeout(startJourney.tutorialTimer);
      player.invulnTimer=60;
    });
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      for(const lang of ['zh','en']){
        const label=[width,height,lang,fonts?'web':'local'].join('-');
        const metrics=await page.evaluate(async lang=>{
          setGameLanguage(lang);
          step(3);
          await new Promise(requestAnimationFrame);
          await document.fonts.ready;
          const charge=document.querySelector('#awaken-text');
          if(charge.scrollWidth>charge.clientWidth+1)throw Error('Truncated charge at '+innerWidth);
          const buttons=[...document.querySelectorAll('#staff-arts button,#extend-staff,.touch-action,.quick-buttons button,#combo-chain-readout,#tutorial-card')].filter(b=>b.offsetWidth&&getComputedStyle(b).clipPath==='none');
          const problems=[];
          const hint=document.getElementById('tutorial-card');
          if(hint.offsetWidth&&lang==='en'&&/[一-龥]/.test(hint.innerText))problems.push(['hint language']);
          if(hint.offsetWidth){
            const r=hint.getBoundingClientRect();
            if(r.top<innerHeight*.52&&r.bottom>innerHeight*.4&&r.left<innerWidth*.5&&r.right>innerWidth*.5)
              problems.push(['hint over player']);
          }
          for(const [i,b] of buttons.entries()){
            const a=b.getBoundingClientRect();
            if(a.left<-.01||a.top<-.01||a.bottom>innerHeight+.01||a.right>innerWidth+.01||b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1)
              problems.push(['clip',i,b.innerText.slice(0,15),a.left,a.top,b.scrollWidth,b.clientWidth,b.scrollHeight,b.clientHeight]);
            for(const c of buttons.slice(i+1)){
              const q=c.getBoundingClientRect();
              if(Math.min(a.right,q.right)-Math.max(a.left,q.left)>1&&Math.min(a.bottom,q.bottom)-Math.max(a.top,q.top)>1)
                problems.push(['overlap',i,buttons.indexOf(c)]);
            }
          }
          const edge=(selector,side)=>{
            const b=document.querySelector(selector),r=b.getBoundingClientRect();
            const x=side==='left'?r.left+4:r.right-4,y=(r.top+r.bottom)/2;
            if(document.elementFromPoint(x,y)?.closest('button')!==b)problems.push(['blocked',selector,side]);
            return [x,y];
          };
          const book=edge('[data-book]','right'),staff=edge('#extend-staff','left');
          return {problems,book,staff};
        },lang);
        if(metrics.problems.length)console.log(label,JSON.stringify(metrics.problems));
        if(dir&&[320,390,412,568,844].includes(width))await page.screenshot({path:join(dir,label+'.jpg')});
        if(width===390||width===568||width===320){
          await page.touchscreen.tap(...metrics.book);
          assert(await page.evaluate(()=>document.querySelector('#staff-guide').style.display==='flex'),label+' guide');
          await page.keyboard.press('Escape');
          await page.touchscreen.tap(...metrics.staff);
          assert(await page.evaluate(()=>{step(2);return player.currentAttackToken==='X'&&player.isAttacking}),label+' Extend');
          await page.evaluate(()=>{step(150)});
        }
        if(metrics.problems.length)errors.push(label);
      }
    }
    console.log(sizes.length*2,'layouts, loaded font responses',loaded.size);
    if(fonts)assert(loaded.size>0,'No web font was loaded');
    await page.close();
  }
  const classic=await browser.newPage({serviceWorkers:'block'});
  classic.on('pageerror',e=>errors.push(e.message));
  await classic.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().endsWith('/staff-arts.js')?r.continue():r.abort());
  await classic.goto(url+'?view=classic',{waitUntil:'domcontentloaded'});
  await classic.click('#start-game-btn');
  await classic.keyboard.press('2');
  assert(await classic.evaluate(()=>!window.sageStage&&player.staffArt?.id==='pull'&&
    !!createRunCheckpoint().run.staffArts.seed),'Classic Vortex and checkpoint');
  await classic.close();
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
