// Wukong's staff arts use the same simulation clock, enemies and gate session
// as the campaign. Only the seed and learned scrolls survive a chapter save.
function createStaffArts() {
  'use strict';
  const {min,max,PI,hypot,cos,sin}=Math;
  const definitions=[
    {id:'spin',name:['旋风棍','Whirlwind'],color:'#ffbc56',cost:30,cd:4.5,wind:.17,duration:1.52,
      detail:['移动中旋转三圈，连续打击六次。闪避可中断。','Three moving revolutions, six hits. Dodge to cancel.']},
    {id:'pull',name:['摄妖诀','Vortex'],color:'#55e3e3',cost:15,cd:7,wind:.22,duration:.69,
      detail:['聚拢周围最多十二个敌人，打断蓄力。','Drag up to twelve nearby enemies into staff range and interrupt windups.']},
    {id:'stun',name:['震山击','Quake'],color:'#d398ff',cost:20,cd:8,wind:.38,duration:.68,
      detail:['砸地震晕周围敌人两秒。精英眩晕时间减半。','Slam the ground to stun nearby enemies for 2s. Half duration on elites.']}
  ];
  const scrolls={
    gale:['风火轮','Wildfire','旋风棍伤害 +20%','Whirlwind damage +20%'],
    reach:['如意随心','Boundless','旋风棍及震山击范围 +12%','Whirlwind and Quake radius +12%'],
    tide:['四海归一','Undertow','摄妖范围 +12%，冷却 −0.7 秒','Pull radius +12%, cooldown −0.7s'],
    echo:['碎石','Aftershock','震山击眩晕 +0.3 秒，冷却 −0.6 秒','Stun +0.3s, cooldown −0.6s'],
    break:['破甲','Shatter','对眩晕或破防目标伤害 +15%','Damage to stunned or exposed enemies +15%'],
    breath:['吐纳','Deep breath','每招命中额外回复 3 真气','First melee hit per swing restores 3 extra Qi'],
    iron:['金刚身','Iron body','施展棍技时减伤 15%','Take 15% less damage during staff arts'],
    cloud:['踏云','Cloudstep','完美闪避使三项棍技冷却减少 1 秒','Perfect dodges shorten all three cooldowns by 1s'],
    peach:['仙桃','Peach balm','精英掉落的灵桃额外恢复 5% 气血，葫芦 +3%','Elite peaches heal +5%, gourd +3%'],
    fury:['战意','Fervor','近战命中延长首领破防 0.15 秒，最多延长 1 秒','Melee extends boss exposure by 0.15s per swing, up to 1s'],
    thunder:['雷公','Thunderclap','震山击伤害 +25%','Quake damage +25%'],
    harvest:['聚气','Gathering winds','摄妖命中三个目标时回复 4 真气','Vortex on 3+ enemies refunds 4 Qi'],
    ember:['余烬','Last ember','对气血低于四分之一的敌人伤害 +10%','Deal +10% to enemies below 25% health'],
    mist:['仙露','Morning dew','葫芦冷却 −0.5 秒','Gourd cooldown −0.5s'],
    shift:['通灵','Wild heart','真身近战伤害 +12%','Beast-form melee damage +12%']
  };
  const elites=[
    {id:'fire',color:'#ff623a',name:['焚地','Scorcher']},
    {id:'storm',color:'#bc86ff',name:['雷阵','Stormcaller']},
    {id:'armor',color:'#6deec3',name:['铁壁','Bulwark']}
  ];
  const ui=document.getElementById('staff-arts'),guide=document.getElementById('staff-guide');
  const buttons=[...ui.querySelectorAll('[data-art]')];
  let seed,ranks,queued,loot=[],cooldowns=[0,0,0];
  const eliteSchedule=[];
  const gourd={};
  const rank=id=>ranks[id]||0;
  const wukong=()=>gameState.playableHero==='wukong';
  const available=()=>wukong()&&gameState.hasStarted&&!gameState.chamberCleared&&!gameState.isStoryChamber;
  const target=e=>e.alive&&!e.isDying&&!e.isAlly&&!e.isSubdued;
  function chamber(){
    queued=null;
    player.staffArt=null;player.order=null;
    Object.assign(gourd,{charges:1,cd:0,kills:0,glow:0,bossRefill:false});
    cooldowns.fill(0);
    loot.length=0;
  }
  function reset(saved){
    chamber();
    ranks={};
    seed=Number.isInteger(saved?.seed)?saved.seed>>>0:Math.floor(Math.random()*4294967296);
    // Draw without replacement in groups of three actual encounters.
    // Chapter numbers include long stretches of bosses and story scenes.
    const roll=randomStream(-1);
    let bag=[],last;
    for(let ch=2;ch<100;ch++){
      if(CAMPAIGN_BOSSES[ch]||STORY_ONLY_CHAPTERS.has(ch))continue;
      if(!bag.length)bag=elites.slice();
      const pool=bag.filter(e=>e!==last);
      last=pool[Math.floor(roll()*pool.length)];
      bag.splice(bag.indexOf(last),1);
      eliteSchedule[ch]={variant:last,slot:Math.floor(roll()*10)};
    }
    for(const id of Object.keys(scrolls)){
      const value=saved?.ranks?.[id];
      if(Number.isInteger(value)&&value>0)ranks[id]=min(3,value);
    }
  }
  // Deterministic on reload. No consumption of the question bank's shuffle.
  function randomStream(index){
    let x=(seed+Math.imul(index,2654435761))>>>0;
    // Diffuse nearby indices before the first draw.
    x=Math.imul(x^(x>>>16),0x7feb352d);
    x=Math.imul(x^(x>>>15),0x846ca68b);
    x^=x>>>16;
    return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296};
  }
  function offer(root,score){
    const ch=gameState.chamberIndex;
    if(!wukong()||ch>=gameState.totalChambers||(ch-1)%3!==0)return;
    const choices=Object.keys(scrolls).filter(id=>rank(id)<3&&(id!=='shift'||ch>=13)&&(id!=='fury'||ch>=4));
    if(!choices.length)return;
    const roll=randomStream(ch);
    const cards=jqEl('div','scroll-choices');
    cards.setAttribute('role','group');
    cards.setAttribute('aria-label',uiText('选择一卷，再领取赏赐','Select one scroll, then claim the reward'));
    let picked,claimed=false;
    root.appendChild(jqEl('div','qz-eyebrow',uiText('本局秘卷 · 选一卷随赏赐领取','Run scroll · choose one with your reward')));
    for(let i=0;i<(score===3?4:3)&&choices.length;i++){
      // A focused upgrade and a fresh discovery when both remain.
      // Extra credit draws last so a perfect score never removes a pick.
      const pool=i===0 ? choices.filter(id=>ch===1 ? ['gale','thunder','reach','break'].includes(id) : rank(id)>0)
        : i===1 ? choices.filter(id=>!rank(id)&& (ch!==1||['iron','peach','breath'].includes(id)))
        : choices;
      const draw=pool.length?pool:choices;
      const id=draw[Math.floor(roll()*draw.length)];
      choices.splice(choices.indexOf(id),1);
      const [zh,en,z,e]=scrolls[id];
      const card=jqEl('button','scroll-choice');
      card.type='button';card.dataset.scroll=id;
      card.append(jqEl('strong','',uiText(zh,en)+'  '+(rank(id)+1)+'/3'),jqEl('span','',uiText(z,e)));
      card.onclick=()=>{
        picked=id;
        for(const item of cards.children)item.setAttribute('aria-pressed',String(card===item));
      };
      cards.appendChild(card);
      if(i===0)card.onclick();
    }
    root.appendChild(cards);
    return ()=>{
      if(!picked||claimed)return;
      claimed=true;
      ranks[picked]=min(3,rank(picked)+1);
      picked=null;
    };
  }
  // A point order lives in world space. A moving enemy remains the target
  // until the next manual movement, attack, dodge, pause or chamber change.
  function order(event){
    if(!wukong()||event.button!==0||!event.altKey)return false;
    const stage=window.sageStage?.active?window.sageStage:null;
    const zoom=arenaZoom(),depth=stage?.depth||1;
    const x=player.x+(event.clientX-viewWidth/2)/zoom;
    const y=player.y+((event.clientY-viewHeight/2)/zoom-(stage?.focus||0))/depth;
    let foe=null,near=Infinity;
    for(const e of enemies){
      if(!target(e))continue;
      const h=(e.isBoss?1.1:.9)*e.radius/depth;
      const d=hypot(e.x-x,(e.y-y)*depth*.8-h*.34);
      if(d<near&&d<e.radius+20){foe=e;near=d}
    }
    player.order={foe,x:min(1160,max(-1160,x)),y:min(860,max(-860,y))};
    gameState.mouse.isDown=false;
    return true;
  }
  function navigate(){
    const o=player.order;
    if(!o)return;
    if(o.foe){
      if(!target(o.foe)){player.order=null;return}
      o.x=o.foe.x;o.y=o.foe.y;
    }
    const dx=o.x-player.x,dy=o.y-player.y,d=hypot(dx,dy);
    gameState.mouse.x=viewWidth/2+dx;gameState.mouse.y=viewHeight/2+dy;
    if(o.foe&&d<o.foe.radius+77){
      if(!player.isAttacking&&!player.staffArt&&!player.isDashing&&!player.isCastingSpell&&!player.isSpecialActive&&player.attackCooldown<=0&&!queued)player.handleCombatInput('L');
      return;
    }
    if(d<10){player.order=null;return}
    return {x:dx/d,y:dy/d,d};
  }
  function config(i){
    const d=definitions[i],full=player.hasRuyiStaff;
    const radius=[full?188:154,365,full?207:174][i]*(1+.12*rank(i===1?'tide':'reach'));
    return {...d,radius,cd:d.cd-[0,.7*rank('tide'),.6*rank('echo')][i]};
  }
  function restoreQi(amount){player.qi=min(player.maxQi,player.qi+amount)}
  function melee(e,pending,damage){
    if(!wukong())return damage;
    if(!pending.qiRestored){
      pending.qiRestored=true;
      restoreQi(8+3*rank('breath'));
    }
    if(e.exposed>0&&rank('fury')){
      const add=min(e.exposureBudget,.15*rank('fury'));
      e.exposed+=add;e.exposureBudget-=add;
    }
    return player.isTransformed?damage*(1+.12*rank('shift')):damage;
  }
  function perfect(){
    if(!wukong())return;
    restoreQi(12);
    for(let i=0;i<3;i++)cooldowns[i]=max(0,cooldowns[i]-rank('cloud'));
  }
  function modifyDamage(e,damage){
    if(e.elite?.id==='armor'&&!e.stunTime&&!e.pullTime&&!e.isKnockedDown)damage*=.5;
    if(e.hp<e.maxHp*.25)damage*=1+.10*rank('ember');
    if(e.exposed>0||e.stunTime>0)damage*=1.30+.15*rank('break');
    return damage;
  }
  function request(i){
    if(!available()||isGameplayPaused()||player.isTransformed||cooldowns[i]>0)return;
    if(player.qi<definitions[i].cost){
      floatingTexts.push(new FloatingText(player.x,player.y-65,uiText('真气不足 · 攻击回气','Low Qi · strike to refill'),'#7ee8ff'));
      return;
    }
    if(player.isAttacking||player.isDashing||player.isCastingSpell||player.isSpecialActive||player.staffArt){
      queued={i,time:.55};
      return;
    }
    const d=config(i);
    player.qi-=d.cost;
    player.combatInputQueue.length=0;
    player.bufferedThrust=0;
    player.clearCombatComboSequence();
    player.staffArt={...d,time:0,hits:0,angle:Math.atan2(gameState.mouse.y-viewHeight/2,gameState.mouse.x-viewWidth/2)};
    cooldowns[i]=d.cd;queued=null;
    if(i===1)sound.playJadeChime();else sound.playStaffSwing(2,i===2);
    hud();
  }
  function disrupt(e,a){
    if(e.isBoss){
      // Control skills create a punish window without cancelling
      // movement, boss dialogue, telegraphed hits or surrender thresholds.
      const combo=e.exposed>0&&e.exposedBy!==a.id;
      e.exposed=e.exposureDuration=combo?4:3;
      e.exposedBy=a.id;e.exposureBudget=rank('fury');
      if(combo)floatingTexts.push(new FloatingText(e.x,e.y-e.radius,uiText('连击 · 破防 4秒','Combo · Exposed 4s'),'#ffdb72',17));
      return;
    }
    if(e.intent)JourneyBeasts.reset(e);
    if(e.elite){e.elite.warning=null;e.elite.timer=3}
    e.isAttacking=false;e.pendingBossAttack=null;e.attackCooldown=max(e.attackCooldown,.55);
    e.knockbackX=e.knockbackY=e.vx=e.vy=0;
    e.isKnockedDown=false;e.knockdownTimer=0;
    if(a.id==='pull'){
      e.pullTime=.41;
      const angle=Math.atan2(e.y-player.y,e.x-player.x);
      const r=min(hypot(e.y-player.y,e.x-player.x),player.radius+e.radius+32);
      e.pullX=player.x+cos(angle)*r;e.pullY=player.y+sin(angle)*r;
    }else e.stunTime=(2+.3*rank('echo'))*(e.elite?.5:1);
  }
  function impact(a){
    const spin=a.id==='spin',pull=a.id==='pull';
    const power=(player.metaDamageMultiplier||1)*(player.hasRuyiStaff?1:.68)*(player.isAwakened?2.2:1)*
      staffPower(player.boons.attack?.level)*(1+.015*(player.absorbedBossQi||0));
    const amount=(spin?40*(1+.20*rank('gale')):pull?18:88*(1+.25*rank('thunder')))*power;
    const victims=enemies.filter(e=>target(e)&&hypot(e.x-player.x,e.y-player.y)<=a.radius+e.radius);
    if(pull&&victims.length>=3)restoreQi(4*rank('harvest'));
    if(pull)victims.sort((a,b)=>hypot(a.x-player.x,a.y-player.y)-hypot(b.x-player.x,b.y-player.y));
    for(const e of pull?victims.slice(0,12):victims){
      if(isGameplayPaused())break;
      if(!target(e))continue;
      e.takeDamage(amount,false,false,true);
      if(!spin&&target(e))disrupt(e,a);
    }
    a.hits++;
    if(a.id==='stun'){sound.playStaffSmash(true);createScreenShake(7)}
    if(spin&&a.hits%2===1)sound.playStaffSwing(1,false);
  }
  function spawn(e){
    if(!wukong()||gameState.chamberType!=='normal'||gameState.chamberIndex<2)return;
    const ch=gameState.chamberIndex,entry=eliteSchedule[ch];
    if(!entry||gameState.chamberSpawned!==entry.slot)return;
    e.elite={...entry.variant,timer:3.5};
    // Frail archers and spiders still need time to telegraph their affix.
    e.hp=e.maxHp=Math.round(max(e.maxHp*1.65,200+18*ch+.42*ch*ch));
  }
  function bossHit(e){
    if(!wukong()||gourd.bossRefill||e.hp<=0)return;
    // One refill for the entire group, even when three kings are hit together.
    let life=0,total=0;
    for(const boss of enemies){
      if(!boss.isBoss||boss.isAlly)continue;
      total+=boss.maxHp;
      if(!boss.isSubdued)life+=boss.hp;
    }
    if(!total||life>total*(e.isBuddhaBoss ? .75 : .5))return;
    gourd.bossRefill=true;
    if(gourd.charges>=2)return;
    gourd.charges++;
    floatingTexts.push(new FloatingText(player.x,player.y-90,uiText('葫芦 +1','Gourd +1'),'#83ffc8',19));
  }
  function defeated(e){
    if(wukong()&&!e.isBoss&&++gourd.kills%6===0)gourd.charges=min(2,gourd.charges+1);
    if(e.elite)loot.push({x:e.x,y:e.y});
  }
  function drink(){
    if(!wukong()||!gameState.hasStarted||gameState.isStoryChamber||isGameplayPaused()||!gourd.charges||gourd.cd>0||player.hp>=player.maxHp||player.hp<=0)return;
    const amount=min(player.maxHp-player.hp,Math.ceil(player.maxHp*(.25+.03*rank('peach'))));
    player.hp+=amount;
    gourd.charges--;gourd.cd=5-.5*rank('mist');gourd.glow=.7;
    sound.playJadeChime();
    floatingTexts.push(new FloatingText(player.x,player.y-76,'+'+Math.ceil(amount),'#6dfbb8',22));
    hud();
  }
  function eliteTick(e,dt){
    const k=e.elite;
    if(k.id==='armor'||e.isKnockedDown||e.freezeTimer>0||e.stunTime>0||e.pullTime>0){
      k.warning=null;k.timer=max(k.timer,1.8);return;
    }
    if(k.warning){
      const w=k.warning;
      if((w.left-=dt)>0)return;
      k.warning=null;k.timer=5;
      if(k.id==='fire'){
        if(hypot(player.x-w.x,player.y-w.y)<=w.r)player.takeDamage(16+gameState.chamberIndex*.32);
        fxList.push(new AnimatedFireExplosion(w.x,w.y,w.r));
      }else{
        for(let j=0;j<8;j++){
          const a=j*PI/4;
          projectiles.push(new Projectile(w.x,w.y,cos(a)*225,sin(a)*225,10+gameState.chamberIndex*.19,k.color));
        }
      }
    }else if((k.timer-=dt)<=0&&hypot(e.x-player.x,e.y-player.y)<510){
      const origin=k.id==='fire'?player:e;
      k.warning={x:origin.x,y:origin.y,r:k.id==='fire'?98:64,left:1.25};
    }
  }
  function tick(dt){
    if(!wukong())return;
    for(let i=0;i<3;i++)cooldowns[i]=max(0,cooldowns[i]-dt);
    gourd.cd=max(0,gourd.cd-dt);gourd.glow=max(0,gourd.glow-dt);
    for(let i=loot.length-1;i>=0;i--){
      const q=loot[i];
      if(hypot(q.x-player.x,q.y-player.y)>64)continue;
      loot.splice(i,1);
      player.hp=min(player.maxHp,player.hp+player.maxHp*(.08+.05*rank('peach')));
      restoreQi(20);sound.playJadeChime();
      floatingTexts.push(new FloatingText(player.x,player.y-55,uiText('灵桃 · 气血回复，真气 +20','Peach · Heal and +20 Qi'),'#92ffc5'));
    }
    if(!available()){player.staffArt=null;queued=null;return}
    if(queued){
      if((queued.time-=dt)<=0||player.isTransformed)queued=null;
      else if(!player.isAttacking&&!player.isDashing&&!player.isCastingSpell&&!player.isSpecialActive&&!player.staffArt){
        const i=queued.i;queued=null;request(i);
      }
    }
    const a=player.staffArt;
    if(a){
      a.time+=dt;
      const spin=a.id==='spin';
      if(a.hits<(spin?6:1)&&a.time>=a.wind+a.hits*.20)impact(a);
      if(a.time>=a.duration)player.staffArt=null;
    }
    for(const e of enemies){
      if(!target(e))continue;
      if(e.exposed>0)e.exposed=max(0,e.exposed-dt);
      if(e.elite)eliteTick(e,dt);
    }
  }
  function controlled(e,dt){
    if(!e.stunTime&&!e.pullTime)return false;
    e.vx=e.vy=e.knockbackX=e.knockbackY=0;
    if(e.pullTime>0){
      const t=min(1,dt/e.pullTime);
      const k=1-(1-t)**2;
      e.x+=(e.pullX-e.x)*k;e.y+=(e.pullY-e.y)*k;
      e.pullTime=max(0,e.pullTime-dt);
      e.clampBoundary();
    }
    if(e.stunTime>0)e.stunTime=max(0,e.stunTime-dt);
    return true;
  }
  const label=pair=>uiText(...pair);
  const book=ui.querySelector('[data-book]');
  function setText(el,value){if(el.textContent!==value)el.textContent=value}
  function hud(){
    const hide=!gameState.hasStarted||!wukong();
    if(ui.hidden!==hide)ui.hidden=hide;
    if(ui.hidden)document.getElementById('elite-label').hidden=true;
    if(ui.hidden)return;
    const elite=enemies.find(e=>e.elite&&target(e));
    const mark=document.getElementById('elite-label');
    if(mark.hidden===!!elite)mark.hidden=!elite;
    if(elite){
      setText(mark,'♛ '+label(elite.elite.name)+' · '+Math.ceil(100*elite.hp/elite.maxHp)+'%');
      mark.style.color=elite.elite.color;
    }
    for(const [i,b] of buttons.entries()){
      const d=definitions[i],cd=cooldowns[i];
      const info=player.isTransformed?uiText('化身','Form'):cd>0?(Math.ceil(cd*10)/10)+'s':d.cost+uiText(' 气',' Qi');
      const name=label(d.name);
      if(b.querySelector('b').textContent!==name){
        setText(b.querySelector('b'),name);
        b.title=name+' · '+label(d.detail);
      }
      setText(b.querySelector('small'),info);
      b.classList.toggle('lit',player.staffArt?.id===d.id||queued?.i===i);
      const low=player.qi<d.cost||cd>0||player.isTransformed||!available();
      b.classList.toggle('low',low);
      if(b.getAttribute('aria-disabled')!==String(low))b.setAttribute('aria-disabled',String(low));
      b.style.setProperty('--cd',Math.ceil(cd/config(i).cd*100)+'%');
    }
    const heal=ui.querySelector('[data-heal]');
    setText(heal.querySelector('b'),uiText('葫芦','Gourd'));
    setText(heal.querySelector('small'),gourd.cd>0?Math.ceil(gourd.cd)+'s':'× '+gourd.charges);
    const blocked=!gourd.charges||gourd.cd>0||player.hp>=player.maxHp||gameState.isStoryChamber;
    heal.classList.toggle('low',blocked);
    if(heal.getAttribute('aria-disabled')!==String(blocked))heal.setAttribute('aria-disabled',String(blocked));
    heal.classList.toggle('lit',!blocked&&player.hp<=player.maxHp*.5);
    setText(book.querySelector('b'),uiText('秘卷','Scrolls'));
    setText(book.querySelector('small'),'× '+Object.values(ranks).reduce((s,n)=>s+n,0));
  }
  function toggleGuide(){
    if(guide.style.display==='flex'){
      guide.style.display='none';
      gameState.isPaused=false;
      clearHeldCombatInputs();canvas.focus();return;
    }
    if(!wukong()||!gameState.hasStarted||isGameplayPaused())return;
    clearHeldCombatInputs();gameState.isPaused=true;
    const body=guide.querySelector('section');
    body.replaceChildren();
    const line=(tag,text)=>body.appendChild(jqEl(tag,'',text));
    line('h2',uiText('齐天棍法 · 本局秘卷','Staff arts · Run scrolls'));
    line('p',uiText('每招近战首次命中回复 '+(8+3*rank('breath'))+' 真气，完美闪避回复 12。真身期间改用神兽法术。',
      'Gain '+(8+3*rank('breath'))+' Qi on the first hit of a melee swing and 12 on a perfect dodge. Transforming swaps staff arts for beast abilities.'));
    for(let i=0;i<3;i++){
      const d=config(i);
      line('h3',(i+1)+'  '+label(d.name)+'   ·   '+d.cost+uiText(' 真气',' Qi')+'   ·   '+d.cd.toFixed(1)+'s').style.color=d.color;
      line('p',label(d.detail)+(i===2&&rank('echo')?uiText(' 每重碎石额外眩晕 0.3 秒。',' Add 0.3s per Aftershock rank.'):''));
    }
    line('p',uiText('首领免疫摄妖与眩晕，但会破防 3 秒。对眩晕或破防目标伤害 +','Bosses resist pull and stun. Either exposes them for 3s. Damage against stunned or exposed targets +')+(30+15*rank('break'))+'%.');
    if(standardJourney()){
      const power=Math.round(100*staffPower(player.boons.attack?.level));
      line('p',uiText('棍法威力 '+power+'%。第十三章起修行可弥补部分普攻重数差距。攻击类赐福十六重后增幅递减，保留全部重数。','Staff power '+power+'%. From chapter 13, practice helps when attack ranks lag behind. Offensive gains taper above rank 16. You keep every rank.'));
      line('p',uiText('首领能抵御单次重击，交替施展棍技可持续输出。','Bosses soften oversized hits. Chain your arts to keep pressure on them.'));
    }
    line('p',uiText('在破防期间交替施展摄妖与震山击，可重置破防至四秒。','Alternate Vortex and Quake during exposure to refresh it to 4s.'));
    line('p',uiText('4 · 葫芦恢复 '+(25+rank('peach')*3)+'% 气血。每章初始一口，每击败六个小妖或首领战过半补一口，上限两口。冷却 '+(5-.5*rank('mist'))+' 秒。','4 · Heal '+(25+rank('peach')*3)+'% of max health. Start with one drink. Earn one per six kills and one halfway through a boss fight. Hold two. Cooldown '+(5-.5*rank('mist'))+'s.'));
    line('p',uiText('按住 Alt 点击地面可移动，点击敌人可追击。用方向键、普通攻击或闪避取消。','Alt-click the ground to move or an enemy to pursue and attack. Move manually, attack or dodge to cancel.'));
    line('p',uiText('第二章起，普通战斗中击败精英可拾取灵桃，回复 '+(8+5*rank('peach'))+'% 气血和 20 真气。躲避焚地、雷阵。用摄妖或眩晕打破铁壁的半伤护甲。',
      'From chapter 2, hunt the crowned elite in normal fights. Collect its peach for '+(8+5*rank('peach'))+'% health and 20 Qi. Dodge Scorcher circles and Stormcaller bolts. Pull or stun a Bulwark to bypass its half-damage armor.'));
    line('h3',uiText('本局有效 · 重新启程时清空','Active this run · Resets on a new journey'));
    line('p',uiText('从第 1 章起每隔三章，在问答结果中三选一。全对可四选一。','Choose a scroll on the quiz result every third chapter starting at 1. A perfect score offers four choices instead of three.'));
    for(const [id,r] of Object.entries(ranks)){
      const [zh,en,z,e]=scrolls[id];
      line('div',uiText(zh,en)+' × '+r+'  ·  '+uiText(z,e));
    }
    const close=guide.querySelector('button');
    close.textContent=uiText('返回战斗','Back to battle');
    guide.style.display='flex';close.focus({preventScroll:true});
    guide.querySelector('article').scrollTop=0;
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>request(i)));
  ui.querySelector('[data-heal]').onclick=drink;
  book.onclick=guide.querySelector('button').onclick=toggleGuide;
  function classic(ctx){
    ctx.save();
    function ring(x,y,r,c){
      ctx.strokeStyle=c;ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.stroke();
    }
    if(player.order)ring(player.order.x,player.order.y,20,'#ffecaf');
    const a=player.staffArt;
    if(a){
      ring(player.x,player.y,a.radius,a.color);
      const phase=a.id==='spin'?a.time*5*PI:a.time/a.duration;
      for(let j=0;j<5;j++){
        const t=phase+2*PI*j/5;
        ring(player.x+cos(t)*a.radius,player.y+sin(t)*a.radius,7,a.color);
      }
    }
    for(const e of enemies){
      if(!target(e))continue;
      if(e.stunTime>0||e.exposed>0)ring(e.x,e.y-68,16,'#ffbc56');
      if(e.elite){
        ring(e.x,e.y,e.radius+8,e.elite.color);
        const w=e.elite.warning;
        if(w)ring(w.x,w.y,w.r,e.elite.color);
      }
    }
    for(const d of loot){ring(d.x,d.y,16,'#ff7272');ctx.fillStyle='#ff9696';ctx.fill()}
    ctx.restore();
  }
  return {order,navigate,drink,gourd,request,spawn,bossHit,defeated,tick,controlled,melee,perfect,modifyDamage,hud,toggleGuide,reset,chamber,
    classic,offer,loot,rank,cancelQueue:()=>{queued=null},snapshot:()=>({seed,ranks:{...ranks}})};
}
