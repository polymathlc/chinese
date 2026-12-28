// Run with the local site already served. All external requests are blocked.
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE):'playwright');
const url=process.env.JOURNEY_URL||'http://127.0.0.1:8765/journey/';
const dir=process.env.JOURNEY_SCREENSHOTS;
if(dir)await mkdir(dir,{recursive:true});
const launch=()=>chromium.launch({channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL||'chrome'});
let browser=await launch();
const errors=[];

// Closing a page doesn't retire Chromium's GPU process. Start a fresh
// browser after the bursts of stepped draws before measuring real RAF.
export async function openLive(){
  await browser.close();
  browser=await launch();
  return open({},false);
}
export async function open(options={},manual=true){
  const page=await browser.newPage({viewport:{width:1440,height:900},...options});
  await page.route('https://**/*',r=>r.abort());
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/Game loop render error|3D stage unavailable|WebGL: INVALID|THREE.WebGLProgram: Shader Error|WebGLProgram: Program Info Log:.*ERROR/.test(m.text()))errors.push(m.text())});
  if(manual)await page.addInitScript(()=>{
    const raf=requestAnimationFrame;
    window.requestAnimationFrame=fn=>fn.name==='gameLoop'?1:raf(fn);
    window.step=(n=1)=>{while(n-->0)gameLoop((lastTime||100)+1000/60)};
  });
  const timeout=90000;
  await page.goto(url,{waitUntil:'domcontentloaded',timeout});
  try{
    await page.waitForFunction(()=>window.sageStage && beastArt.floor(),null,{timeout});
  }catch(error){
    console.error('Could not initialize the arena',errors,await page.evaluate(()=>({
      stage:!!window.sageStage,floor:typeof beastArt!=='undefined'&&!!beastArt.floor(),state:document.readyState
    })).catch(()=>null));
    throw error;
  }
  await page.click('#start-game-btn');
  if(manual)await page.evaluate(()=>step(2));
  await page.waitForFunction(()=>window.sageStage?.active,null,{timeout});
  return page;
}
export {browser,dir,errors,url};
