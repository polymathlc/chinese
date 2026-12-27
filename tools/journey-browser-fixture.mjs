// Run with the local site already served. All external requests are blocked.
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE):'playwright');
const url=process.env.JOURNEY_URL||'http://127.0.0.1:8765/journey/';
const dir=process.env.JOURNEY_SCREENSHOTS;
if(dir)await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL||'chrome'});
const errors=[];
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
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.sageStage && beastArt.floor());
  await page.click('#start-game-btn');
  if(manual)await page.evaluate(()=>step(2));
  await page.waitForFunction(()=>window.sageStage?.active);
  return page;
}
export {browser,dir,errors,url};
