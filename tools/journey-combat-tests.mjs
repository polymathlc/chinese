import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../journey/combat-arts.js',import.meta.url),'utf8');
const context=vm.createContext({});vm.runInContext(source,context);const rules=context.JourneyCombat;
const plain=v=>JSON.parse(JSON.stringify(v));
test('old saves receive one usable art for each hero without losing learned ranks',()=>{
 const old=rules.sanitize();assert.equal(old.ranks.rhythm,1);assert.equal(old.ranks.verdict,1);
 const next=rules.sanitize({ranks:{recall:2,guard:900,clones:-3},equipped:{wukong:'recall',erlang:'rhythm'}});
 assert.equal(next.ranks.recall,2);assert.equal(next.ranks.guard,3);assert.equal(next.ranks.clones,0);assert.equal(next.equipped.wukong,'recall');assert.equal(next.equipped.erlang,'verdict');
});
test('all six branches are reachable at explicit costs and cap at three ranks',()=>{
 for(const art of rules.ARTS){let state=rules.sanitize(),balance=1000;const initial=state.ranks[art.id];for(let r=initial;r<3;r++){const result=rules.purchase(state,art.id,balance);assert.equal(balance-result.merit,rules.cost(r));assert.equal(result.state.ranks[art.id],r+1);assert.equal(result.state.equipped[art.hero],art.id);state=result.state;balance=result.merit;}assert.equal(rules.purchase(state,art.id,balance),null);}
});
test('unaffordable and malformed purchases cannot spend currency or mutate saves',()=>{
 const state=rules.sanitize(),before=plain(state);for(const amount of [-1,0,11,NaN,Infinity])assert.equal(rules.purchase(state,'recall',amount),null);
 assert.equal(rules.purchase(state,'unknown',100),null);assert.deepEqual(plain(state),before);
});
test('equipping cannot cross hero boundaries or equip an unlearned art',()=>{
 const state=rules.sanitize({ranks:{recall:0,pack:2},equipped:{wukong:'pack',erlang:'clones'}});assert.equal(state.equipped.wukong,'rhythm');assert.equal(state.equipped.erlang,'verdict');
});
test('swept collision catches fast projectiles and returns the first contact',()=>{
 assert.equal(rules.impactTime(0,0,200,0,100,0,10),.45);
 assert.equal(rules.impactTime(0,0,200,0,100,30,10),null);
 assert.equal(rules.impactTime(0,0,0,0,0,0,10),0);
 assert.equal(rules.impactTime(0,0,0,0,30,0,10),null);
 assert.equal(rules.impactTime(0,0,10,0,30,0,10),null);
 assert.equal(rules.impactTime(0,0,200,0,100,10,10),.5);
 assert.ok(rules.impactTime(0,0,200,0,30,0,10)<rules.impactTime(0,0,200,0,100,0,10));
});
test('every main production script still parses with the original game assets',()=>{
 const html=fs.readFileSync(new URL('../journey/index.html',import.meta.url),'utf8');
 const assets=JSON.parse(html.match(/const ASSETS = (\{[\s\S]*?\});/)[1]);
 const fingerprint=createHash('sha256');
 for(const name of Object.keys(assets).sort()){
   const file=assets[name];
   assert.match(file,/^assets_webp\/[\w.-]+\.webp$/);
   const bytes=fs.readFileSync(new URL('../journey/'+file,import.meta.url));
   assert.equal(bytes.toString('ascii',0,4),'RIFF',name);
   assert.equal(bytes.toString('ascii',8,12),'WEBP',name);
   fingerprint.update(name+':'+createHash('sha256').update(bytes).digest('hex')+'\n');
 }
 // Fingerprint of the shipped WebPs, including the lossless per-move Ruyi strips.
 assert.equal(fingerprint.digest('hex'),'d6f5162361ac53c69e4d780d84e9f19765526d76e3625d02522319b2387c43dc');
 const main=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('class Player'));
 assert.ok(main);new vm.Script(main);
 assert.ok(main.includes('journeyCombat.melee(this, enemy, finalDmg, pending)'));
 assert.ok(main.includes('combatArts: combatArtsState'));
 const sound=main.slice(main.indexOf('class SoundEngine'),main.indexOf('const sound = new SoundEngine'));
 assert.doesNotMatch(sound,/\.destination/);
 const mixer=fs.readFileSync(new URL('../journey/impact-audio.js',import.meta.url),'utf8');
 new vm.Script(mixer);
 assert.doesNotMatch(mixer,/\.destination|Math\.random/);
 assert.match(mixer,/shaper\.connect\(sound\.output\)/);
});
test('staff instruments render independently with bounded and distinct stereo variants',()=>{
 const synth=fs.readFileSync(new URL('../journey/staff-foley.js',import.meta.url),'utf8');
 const mix=fs.readFileSync(new URL('../journey/impact-audio.js',import.meta.url),'utf8');
 assert.doesNotMatch(synth+mix,/fetch\s*\(|decodeAudioData|Math\.random|data:audio|\.wav/i);
 const scope=vm.createContext({});
 vm.runInContext(synth,scope);
 const ctx={createBuffer(count,size,rate){
   assert.equal(count,2);assert.equal(rate,24000);
   const channels=Array.from({length:count},()=>new Float32Array(size));
   return {getChannelData:i=>channels[i],channels};
 }};
 const render=(id,n)=>{
   const {channels}=scope.JourneyStaffFoley(ctx,id,n);
   for(const samples of channels){
     assert(samples.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
     assert(samples.some(x=>Math.abs(x)>.2));
     assert(Math.abs(samples[0])+Math.abs(samples.at(-1))<.001);
   }
   return createHash('sha256').update(channels[0]).digest('hex');
 };
 for(const kind of ['swing','charge','hit','slam']){
   const clips=[0,1,2].map(n=>render(kind,n));
   assert.equal(new Set(clips).size,3);
   assert.equal(render(kind,0),clips[0]);
 }
});

for (const file of ['combat-beasts', 'combat-guardians']) {
  const url = new URL('../journey/' + file + '.js', import.meta.url);
  vm.runInContext(fs.readFileSync(url, 'utf8'), context);
}
const guardians = context.JourneyGuardians;
const beasts = context.JourneyBeasts;

test('legacy and malformed guardian saves have usable defaults and purchases enforce the order and cost', () => {
  const initial = guardians.sanitize({chosen:'missing', ranks:{dragon:-1, tiger:1.2, phoenix:'3'}});
  assert.deepEqual(plain(initial), {chosen:'dragon', ranks:{dragon:0, tiger:0, phoenix:0}});
  assert.deepEqual(plain(guardians.sanitize()), plain(initial));
  for (const {id} of guardians.paths) {
    let state = initial;
    for (const [rank, cost] of [24,48,80].entries()) {
      assert.equal(guardians.purchase(state,id,rank+1,500), null);
      assert.equal(guardians.purchase(state,id,rank,cost-1), null);
      assert.equal(guardians.purchase(state,id,rank,NaN), null);
      const bought = guardians.purchase(state,id,rank,cost);
      assert.equal(bought.merit, 0);
      assert.equal(bought.state.ranks[id], rank+1);
      assert.equal(state.ranks[id], rank);
      state = bought.state;
    }
    assert.equal(guardians.purchase(state,id,3,1000), null);
  }
});

test('new beasts use ordinary slots in Wukong’s campaign and respect the simultaneous encounter cap', () => {
  const game = {chamberIndex:1, chamberType:'normal', campaignRoute:'journey'};
  assert.equal(beasts.encounter(game,1,[]),'mist_fox');
  assert.equal(beasts.encounter(game,7,[]),'ember_boar');
  assert.equal(beasts.encounter(game,2,[]),undefined);
  assert.equal(beasts.encounter(game,1,Array(2).fill({typeKey:'mist_fox',alive:true})),undefined);
  for (const change of [{chamberType:'story'},{chamberType:'boss'},{isNewGamePlus:true},{campaignRoute:'fengshen'}]) {
    assert.equal(beasts.encounter({...game,...change},1,[]),undefined);
  }
});

test('the fox fires on the three advertised paths and the boar can be sidestepped or hit only once', () => {
  const make = behavior => ({x:0,y:0,behavior,animClock:0,attackCooldown:0,speed:100});
  let hits = 0;
  const target = {x:140,y:0,radius:20,takeDamage(){hits++;}};
  const shots = [];
  const tick = (e,dt) => beasts.advance(e,target,dt,1,(_,angle)=>shots.push(angle));
  const fox = make('foxfire');
  tick(fox,.05);
  target.y=180;
  tick(fox,.5);
  assert.equal(shots.length,0);
  tick(fox,.4);
  assert.deepEqual(shots,[-.31,0,.31]);
  for (const sidestep of [true,false]) {
    target.y=0;
    const boar=make('rush');
    tick(boar,.05);
    if (sidestep) target.y=155;
    for(let i=0;i<32;i++) tick(boar,.05);
    assert.equal(hits,sidestep ? 0 : 1);
    assert.equal(boar.intent,null);
  }
});

// The controller also installs event handlers. Give it inert UI elements for
// these tests, which drive the production combat methods directly.
function guardianArena(id, rank=3) {
  const element = {getContext(){return {};}, addEventListener(){}};
  context.document = {getElementById(){return element;},querySelectorAll(){return [];}};
  context.Image = class {};
  const profile = guardians.sanitize({chosen:id,ranks:{[id]:rank}});
  const player = {x:0,y:0,qi:56,maxQi:100,invulnTimer:0,isDashing:false,
    dashMaxDuration:.26,dashDuration:.26,dashCharges:1,maxDashCharges:2,
    specialCooldown:3,getActiveFormSkillRank(){return 0;}};
  const game = {hasStarted:true,language:'en',isPaused:false};
  const enemies = [];
  function foe(x,extra={}) {
    const e = {x,y:0,hp:800,maxHp:1000,alive:true,knockbackX:0,knockbackY:0,
      takeDamage(n){this.hp-=n;},applySlow(amount,seconds){this.slow=[amount,seconds];},
      applyBurn(dps,seconds){this.burnDmg=dps;this.burnTimer=seconds;},...extra};
    enemies.push(e);
    return e;
  }
  const control = guardians.create({game,player:()=>player,enemies:()=>enemies,
    profile:()=>profile,paused:()=>game.isPaused,chime(){},notice(){}});
  const hit=(enemy,swing={})=>control.strike(player,enemy,100,swing);
  function evade() {
    control.dashStart();
    player.isDashing=true;
    control.avoid(player);
    player.isDashing=false;
  }
  return {control,player,game,foe,hit,evade};
}

test('boss swings charge once and dragon lightning chains between live hostile targets once per swing', () => {
  const {control,foe,hit}=guardianArena('dragon');
  const boss=foe(0,{isBoss:true});
  const ally=foe(50,{isAlly:true}), subdued=foe(80,{isSubdued:true});
  const near=foe(180), far=foe(407), outside=foe(810);
  for (let i=1;i<=3;i++) {
    const swing={};
    hit(boss,swing);
    hit(boss,swing);
    hit(near,swing);
    assert.equal(control.state().charge,i);
  }
  const finisher={};
  hit(boss,finisher);
  hit(near,finisher);
  assert.equal(control.state().charge,0);
  for (const target of [near,far]) {
    assert.equal(target.hp,730);
    assert.deepEqual(target.slow,[.4,2]);
  }
  for (const target of [ally,subdued,outside]) assert.equal(target.hp,800);
});

test('tiger weak-target strike, cooldown, knockback and dodge credit activate together', () => {
  const {control,player,foe,hit,evade}=guardianArena('tiger');
  const wounded=foe(70,{hp:300});
  const boss=foe(110,{isBoss:true}), distant=foe(250), ally=foe(20,{isAlly:true});
  evade();
  assert.equal(control.state().charge,3);
  assert.equal(hit(wounded),300);
  assert.equal(hit(wounded),100);
  assert.equal(player.dashCharges,2);
  assert.equal(player.specialCooldown,1);
  assert.ok(wounded.knockbackX>0);
  for (const other of [boss,distant,ally]) assert.equal(other.knockbackX,0);
});

test('phoenix shield absorbs its stated strength and never stacks, and wildfire skips bosses', () => {
  const {control,player,foe,hit,evade}=guardianArena('phoenix');
  const target=foe(60),boss=foe(20,{isBoss:true});
  const strongerBurn=foe(40,{burnTimer:2,burnDmg:20});
  for (let i=0;i<3;i++) {evade();hit(target);}
  assert.equal(player.qi,100);
  assert.equal(control.state().shield,25);
  assert.equal(target.burnDmg,12);
  assert.equal(target.burnTimer,3);
  assert.equal(boss.burnTimer,undefined);
  assert.equal(strongerBurn.burnDmg,20);
  assert.equal(control.absorb(player,20),0);
  assert.equal(control.absorb(player,12),7);
  assert.equal(player.invulnTimer,1);
  assert.equal(control.state().shield,0);
});

test('a perfect dodge needs incoming contact inside the timing window and pickups freeze during pause', () => {
  const {control,foe,player,game,hit,evade}=guardianArena('dragon');
  const fox=foe(0,{behavior:'foxfire'});
  player.dashDuration=.05;
  evade();
  assert.equal(control.state().charge,0);
  control.defeated(fox);
  assert.equal(control.state().drops,1);
  game.isPaused=true;
  control.tick(20);
  assert.equal(control.state().drops,1);
  game.isPaused=false;
  control.tick(.05);
  assert.equal(control.state().charge,1);
  player.dashDuration=.23;
  evade();
  assert.equal(control.state().charge,3);
  assert.equal(hit(fox),160);
  player.isDashing=true;
  control.avoid(player);
  assert.equal(control.state().charge,0);
  control.reset();
  assert.deepEqual(plain(control.state()),{charge:0,shield:0,kills:0,drops:0,clock:0});
});
