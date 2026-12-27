// Offline, stepped tests of the release game and the optional stone pack.
import assert from 'node:assert/strict';
import {browser,errors,open,url} from './journey-browser-fixture.mjs';

try{
  const page=await open();
  await page.waitForFunction(()=>sageStage.hero.root.parent.getObjectByName('crag')!==undefined);
  for(const mode of ['normal','quiet','missing']){
    if(mode==='missing'){
      await page.route('**/stone.glb',r=>r.abort());
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.sageStage&&beastArt.floor());
      await page.click('#start-game-btn');
    }
    await page.mouse.move(1160,485);
    await page.evaluate(mode=>{
      player.resetForRun();startChamber(1);
      player.x=player.y=0;player.invulnTimer=20;
      gameState.reducedMotion=mode==='quiet';
      gameState.chamberSpawned=gameState.chamberTotalQuota;
      enemies=[135,-150,560].map((x,i)=>{
        const e=new Enemy('mist_fox',x,0);
        e.speed=0;e.hp=e.maxHp=1500;e.attackCooldown=10;
        if(i===1)e.elite={id:'armor',name:['铁壁','Bulwark'],color:'#6deec3',timer:10};
        return e;
      });
      fxList=[];floatingTexts=[];step(2);
      const scene=sageStage.hero.root.parent;
      window.snapshot=()=>{
        const pos=scene.getObjectByName('courtyard').geometry.attributes.position;
        let low=0,high=0;
        for(let i=0;i<pos.count;i++){
          low=Math.min(low,pos.getZ(i));high=Math.max(high,pos.getZ(i));
        }
        const stones=['crag','shale','wedge'].map(name=>scene.getObjectByName(name));
        const count=stones.reduce((n,m)=>n+(m?.visible?m.count:0),0);
        return {low,high,count,textured:stones.every(m=>m?.material.map.image.width===384),
          time:player.staffArt?.time,hits:player.staffArt?.hits,tip:sageStage.pose.tip.toArray(),
          stun:enemies.map(e=>e.stunTime||0),hp:enemies.map(e=>e.hp)};
      };
    },mode);
    const sample=n=>page.evaluate(n=>{step(n);return snapshot()},n);
    await page.keyboard.press('2');
    const wind=await page.evaluate(()=>{
      const path=[];
      for(let i=0;i<43;i++){
        step();
        const tip=sageStage.pose.tip;
        path.push([tip.x,tip.y,tip.z,player.staffArt?.hits,enemies[0].hp,enemies[2].hp]);
      }
      return path;
    });
    assert(wind.every(row=>row.slice(0,3).every(Number.isFinite)&&row[5]===1500));
    assert.equal(wind.findIndex(row=>row[3]===1),13);
    assert.equal(wind[12][4],1500);
    assert(wind[13][4]<1500);
    const sweep=Math.hypot(wind[13][0]-wind[28][0],wind[13][2]-wind[28][2]);
    if(mode==='quiet')assert(sweep<130);
    else assert(sweep>195);
    assert(await page.evaluate(()=>Math.abs(enemies[0].x)<105&&Math.abs(enemies[1].x)<105));
    await page.keyboard.press('3');
    const hoist=await sample(14),before=await sample(8);
    assert(hoist.tip[1]>165&&before.tip[1]>0&&before.time<.38);
    assert(!before.hits&&!before.count&&!before.low&&before.hp[0]===wind[13][4]&&before.hp[2]===1500);
    const impact=await sample(1);
    assert(impact.time>=.38&&impact.time<.397&&impact.hits===1&&impact.tip[1]<=2.01);
    assert(impact.stun[0]>1.97&&impact.stun[1]>.97&&impact.stun[1]<=1&&!impact.stun[2]);
    assert(impact.hp[0]<before.hp[0]&&impact.hp[1]<before.hp[1]&&impact.hp[2]===1500);
    await page.keyboard.down('a');
    const planted=await sample(4);
    await page.keyboard.up('a');
    assert(Math.hypot(planted.tip[0]-impact.tip[0],planted.tip[2]-impact.tip[2])<.1);
    const full=await sample(8);
    assert(full.low<=-24&&full.high>4);
    assert.equal(full.textured,mode!=='missing');
    assert.equal(full.count,mode==='missing'?0:mode==='quiet'?19:54);
    assert.deepEqual(full.hp,impact.hp);
    await page.keyboard.press('v');
    assert.deepEqual(await sample(10),full);
    await page.keyboard.press('Escape');
    const settled=await sample(68);
    assert(settled.low<=-24&&!settled.stun[1]&&settled.stun[0]>0);
    if(mode==='quiet')await page.evaluate(()=>startChamber(1));
    const reset=await sample(mode==='quiet'?1:125);
    assert(!reset.low&&!reset.high&&!reset.count&&!reset.stun[0]);
    console.log(mode,{sweep,contact:impact.time,stun:impact.stun,instances:full.count,depth:full.low});
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
