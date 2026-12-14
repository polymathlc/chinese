/* Guardians are separate from transformations. Only the chosen guardian and
   its learned nodes persist. No battle state belongs in the Merit save. */
(function (root) {
  'use strict';
  const paths = [
    {id:'dragon', color:'#60e7dc', name:['青龙','Dragon'], style:['连锁雷击','Chain lightning'],
      ability:['雷击再传至附近 3 名敌人，每次造成 45% 伤害。','Lightning jumps to 3 nearby foes for 45% damage each.'],
      skills:[
        ['雷网','Storm net','再传至 2 名敌人。','Strike up to 2 more foes.'],
        ['凝霜','Frost','被连锁击中的敌人减速 40%，持续 2 秒。','Slow chained targets by 40% for 2 seconds.'],
        ['天雷','Thunderclap','连锁伤害升至 70%。没有其他目标时，主目标多受 60% 伤害。','Chain damage rises to 70%. Against a lone foe deal 60% bonus damage.']
      ]},
    {id:'tiger', color:'#ffcf64', name:['白虎','Tiger'], style:['破阵重击','Double strike'],
      ability:['对首个目标造成双倍伤害，回复 1 次闪避。','Double damage on the first target and recover one dodge.'],
      skills:[
        ['追风','Tailwind','重击后，飞棒或天眼冷却减少 2 秒。','Cut the special attack cooldown by 2 seconds.'],
        ['虎啸','Roar','震退周围 150 范围内的普通敌人。','Knock back nearby non-boss enemies within 150 units.'],
        ['破军','Sunder','目标气血不足一半时，造成三倍伤害。','Deal triple damage against a target below half health.']
      ]},
    {id:'phoenix', color:'#ff9478', name:['朱雀','Phoenix'], style:['护盾回气','Shield & Qi'],
      ability:['获得 15 点护盾并回复 20 点真气，护盾不叠加。','Gain a 15-point shield and 20 Qi. Shields do not stack.'],
      skills:[
        ['赤羽','Embers','护盾上限提升至 25 点。','Raise shield strength to 25.'],
        ['流火','Wildfire','灼烧附近的普通敌人，每秒造成 12 点伤害，持续 3 秒。','Burn nearby non-boss enemies for 12 damage per second for 3 seconds.'],
        ['涅槃','Rebirth','护盾破碎时，获得 1 秒无敌。','Become invulnerable for 1 second when your shield breaks.']
      ]}
  ];
  const costs = [24,48,80];
  const find = id => paths.find(g => g.id === id);
  function sanitize(save) {
    const ranks = {};
    for (const {id} of paths) {
      const r = save?.ranks?.[id];
      ranks[id] = Number.isInteger(r) ? Math.max(0,Math.min(3,r)) : 0;
    }
    return { chosen:find(save?.chosen)?.id || 'dragon', ranks };
  }
  function purchase(save,id,index,merit) {
    const state=sanitize(save);
    if (!find(id) || index !== state.ranks[id] || index>=costs.length ||
        !Number.isFinite(merit) || merit<costs[index]) return null;
    state.ranks[id]++;
    return {state,merit:merit-costs[index]};
  }
  const hostile = e => e.alive && !e.isAlly && !e.isDying && !e.isSubdued;
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  function chain(start,enemies,count) {
    const result=[];
    let last=start;
    while (result.length<count) {
      let best=null, range=265;
      for (const e of enemies) {
        if (e===start || result.includes(e) || !hostile(e)) continue;
        const d=distance(e,last);
        if (d<range) { range=d; best=e; }
      }
      if (!best) break;
      result.push(best);
      last=best;
    }
    return result;
  }
  function create(env) {
    const { game, player, enemies, save, profile, setProfile } = env;
    const path = () => find(profile().chosen);
    const rank = () => profile().ranks[profile().chosen];
    const text = (zh,en) => game.language==='en' ? en : zh;
    const label = pair => text(...pair);
    let charge, shield, kills, drops, clock, burst, dodged, flashes;
    function reset() {
      charge=shield=kills=clock=0;
      drops=[]; flashes=[]; burst=null; dodged=false;
    }
    reset();
    const active = () => game.hasStarted && !game.chamberCleared && !game.isStoryChamber && !env.paused();
    function add(n) {
      if (charge===3) return;
      charge=Math.min(3,charge+n);
      if (charge===3) env.chime();
    }
    function defeated(enemy) {
      if (!active() || enemy.isAlly || enemy.isBoss) return;
      kills++;
      if (kills%2 && !root.JourneyBeasts.isBeast(enemy)) return;
      // Pickups wait on the floor while the player already has a strike.
      if (drops.length<12) drops.push({x:enemy.x,y:enemy.y,age:0});
    }
    function dashStart() { dodged=false; }
    function avoid(p) {
      if (!active() || dodged || !p.isDashing || p.dashMaxDuration-p.dashDuration>.15) return;
      dodged=true;
      add(3);
      env.notice(p,text('完美闪避','Perfect dodge'),path().color);
    }
    function absorb(p,damage) {
      if (!shield || damage<=0) return damage;
      const blocked=Math.min(shield,damage);
      shield-=blocked;
      if (!shield && rank()>=3) p.invulnTimer=Math.max(p.invulnTimer,1);
      return damage-blocked;
    }
    function strike(p,target,damage,swing) {
      if (!active() || !hostile(target) || swing.guardianUsed) return damage;
      if (charge<3) {
        if (target.isBoss && !swing.guardianBossHit) {
          swing.guardianBossHit=true;
          add(1);
        }
        return damage;
      }
      // A wide sweep that charged off a boss must wait for the NEXT swing.
      if (swing.guardianBossHit) return damage;
      swing.guardianUsed=true;
      charge=0;
      const g=path(), r=rank();
      burst={x:target.x,y:target.y,time:.52};
      env.notice(p,label(g.name)+' · '+label(g.style),g.color);
      if (g.id==='tiger') {
        const limit=p.maxDashCharges+p.getActiveFormSkillRank('roc_fly');
        p.dashCharges=Math.min(limit,p.dashCharges+1);
        if (r>=1) p.specialCooldown=Math.max(0,p.specialCooldown-2);
        if (r>=2) for (const e of enemies()) {
          const d=distance(e,p);
          if (hostile(e) && !e.isBoss && d>0 && d<150) {
            e.knockbackX+=(e.x-p.x)*530/d;
            e.knockbackY+=(e.y-p.y)*530/d;
          }
        }
        return damage*(r>=3 && target.hp<target.maxHp*.5 ? 3 : 2);
      }
      if (g.id==='phoenix') {
        shield=r>=1 ? 25 : 15;
        p.qi=Math.min(p.maxQi,p.qi+20);
        if (r>=2) for (const e of enemies()) {
          if (hostile(e) && !e.isBoss && distance(p,e)<=185 && (!e.burnTimer || e.burnDmg<=12)) e.applyBurn(12,3);
        }
        return damage;
      }
      const targets=chain(target,enemies(),r>=1 ? 5 : 3);
      let last=target;
      for (const e of targets) {
        if (!active()) break;
        flashes.push({x:last.x,y:last.y,tx:e.x,ty:e.y,time:.34});
        if (r>=2) e.applySlow(.4,2);
        e.takeDamage(damage*(r>=3?.70:.45),false,false);
        last=e;
      }
      return damage*(targets.length ? 1 : r>=3 ? 1.6 : 1.25);
    }
    function tick(dt) {
      if (!active()) return;
      clock+=dt;
      if (burst && (burst.time-=dt)<=0) burst=null;
      flashes=flashes.filter(f=>(f.time-=dt)>0);
      const p=player();
      drops=drops.filter(d=>{
        d.age+=dt;
        if (d.age>14) return false;
        if (charge===3) return true;
        const dist=distance(p,d);
        if (dist<34) { add(1); return false; }
        if (dist<(p.isDashing?240:128)) {
          const k=Math.min(1,dt*590/dist);
          d.x+=(p.x-d.x)*k; d.y+=(p.y-d.y)*k;
        }
        return true;
      });
    }
    function draw(ctx) {
      if (game.chamberCleared || !game.hasStarted || game.isStoryChamber) return;
      const p=player(), g=path(), reduced=game.reducedMotion;
      const img=icons[g.id];
      ctx.save();
      ctx.imageSmoothingEnabled=true;
      ctx.lineWidth=2;
      ctx.strokeStyle=g.color;
      ctx.fillStyle=g.color;
      function medal(x,y,size) {
        if (img.complete && img.naturalWidth) ctx.drawImage(img,x-size/2,y-size/2,size,size);
        else {ctx.beginPath();ctx.arc(x,y,size*.4,0,Math.PI*2);ctx.fill();}
      }
      for (const d of drops) {
        const lift=reduced?0:Math.sin(d.age*4)*3;
        ctx.globalAlpha=Math.min(1,14-d.age);
        ctx.beginPath();ctx.ellipse(d.x,d.y+12,16,5,0,0,Math.PI*2);ctx.stroke();
        medal(d.x,d.y+lift-4,30);
      }
      ctx.globalAlpha=1;
      if (shield>0 || charge===3) {
        ctx.beginPath();ctx.ellipse(p.x,p.y+30,43,13,0,0,Math.PI*2);ctx.stroke();
        if (shield>0) {
          ctx.globalAlpha=.16;
          ctx.beginPath();ctx.arc(p.x,p.y,50,0,Math.PI*2);ctx.fill();
          ctx.globalAlpha=.72;ctx.stroke();
        }
        if (charge===3) medal(p.x+38,p.y-49+(reduced?0:Math.sin(clock*5)*3),31);
      }
      for (const f of flashes) {
        ctx.globalAlpha=Math.min(1,f.time*6);
        ctx.beginPath();ctx.moveTo(f.x,f.y);
        for(let i=1;i<8;i++) ctx.lineTo(f.x+(f.tx-f.x)*i/8+(i%2?7:-7),f.y+(f.ty-f.y)*i/8+(i%2?-7:7));
        ctx.lineTo(f.tx,f.ty);ctx.lineWidth=6;ctx.stroke();
        ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke();ctx.strokeStyle=g.color;
      }
      if (burst) {
        const t=reduced?.5:1-burst.time/.52;
        ctx.globalAlpha=Math.min(1,burst.time*4);
        medal(burst.x,burst.y-68-t*35,54);
        ctx.lineWidth=3;
        if (g.id==='tiger') {
          for (let i=-1;i<=1;i++) {
            ctx.beginPath();ctx.moveTo(burst.x-34+i*15,burst.y+48);
            ctx.lineTo(burst.x+30+i*15,burst.y-48);ctx.stroke();
          }
        } else {
          ctx.beginPath();ctx.arc(burst.x,burst.y,40+t*76,0,Math.PI*2);ctx.stroke();
        }
      }
      ctx.restore();
    }

    const el = id => document.getElementById(id);
    const icons = {};
    const picker=el('guardian-picker'), tree=el('guardian-tree'), meter=el('guardian-meter');
    const radar=el('journey-radar').getContext('2d');
    const art = g => '<img alt="" src="guardians/'+g.id+'.webp">';
    for (const g of paths) {
      const img=new Image();
      img.src='guardians/'+g.id+'.webp';
      icons[g.id]=img;
    }
    function choose(id) {
      if (!find(id) || path().id===id || !game.isPaused) return;
      setProfile({...profile(),chosen:id});
      reset();
      save();
      menu();
      hud();
    }
    function menu() {
      picker.innerHTML=paths.map(g=>`
        <button type="button" data-guardian="${g.id}" style="--accent:${g.color}" aria-pressed="${g===path()}" title="${label(g.ability)}">
          ${art(g)}<span>${label(g.name)}<small>${label(g.style)}</small></span>
        </button>`).join('');
      el('guardian-detail').textContent=label(path().ability);
      document.querySelectorAll('[data-guardian-open]').forEach(b=>{
        b.textContent=text('守护灵修行','Guardian tree')+'  ›';
      });
    }
    function renderTree(focus) {
      const merit=text('功德','Merit');
      tree.innerHTML=`
        <header><h2 id="guardian-heading">${text('守护灵修行','Guardian tree')}</h2>
        <span>${merit} · ${Math.floor(game.ashes)}</span>
        <button type="button" data-back>${text('返回','Back')}</button></header>
        <p>${text('拾取 3 枚灵印或命中首领 3 次，下次近战触发守护灵。迎击闪避可立即充满。切换守护灵会清空灵印和护盾。','Collect 3 seals or land 3 melee hits on a boss to empower your next strike. A perfect dodge fills all 3. Switching clears seals and shields.')}</p>
        <div class="guardian-branches">${paths.map(g=>`
          <section style="--accent:${g.color}">
            <button type="button" data-guardian="${g.id}" aria-pressed="${g===path()}">
              ${art(g)}<span>${label(g.name)}<small>${g===path()?text('已出战','Equipped'):text('选择出战','Equip')}</small></span>
            </button>
            <p>${label(g.ability)}</p>
            ${g.skills.map(([zh,en,zhDesc,enDesc],i)=>{
              const level=profile().ranks[g.id], learned=i<level, locked=i>level;
              const action = learned ? text('已习得','Learned') : locked ? text('先学上一级','Requires previous')
                : game.ashes<costs[i] ? text('还需 '+(costs[i]-game.ashes)+' 功德','Need '+(costs[i]-game.ashes)+' more Merit')
                : text('修习','Learn');
              return `<button type="button" class="guardian-node ${learned?'learned':''}" data-node="${g.id}-${i}"
                ${i!==level || game.ashes<costs[i]?'disabled':''}>
                <span>${i+1} · ${text(zh,en)}</span>
                <small>${text(zhDesc,enDesc)}</small><em>${action}${learned?'':' · '+costs[i]+' '+merit}</em>
              </button>`;
            }).join('')}
          </section>`).join('')}</div>`;
      tree.querySelector(focus || '[data-back]')?.focus({preventScroll:true});
    }
    picker.onclick=e=>{
      const id=e.target.closest('[data-guardian]')?.dataset.guardian;
      if (id) {choose(id);picker.querySelector('[data-guardian="'+id+'"]').focus();}
    };
    for (const btn of document.querySelectorAll('[data-guardian-open]')) {
      btn.onclick=()=>{
        if (!game.isPaused) return;
        renderTree();
        tree.showModal();
        tree.scrollTop=0;
      };
    }
    tree.addEventListener('keydown',e=>e.stopPropagation());
    tree.onclick=e=>{
      const b=e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.hasAttribute('data-back')) { tree.close();return; }
      const id=b.dataset.guardian || b.dataset.node.split('-')[0];
      if (b.dataset.guardian) choose(id);
      else {
        const result=purchase(profile(),id,Number(b.dataset.node.split('-')[1]),game.ashes);
        if (!result) return;
        setProfile(result.state);
        game.ashes=result.merit;
        save();
        env.refresh();
      }
      renderTree('[data-guardian="'+id+'"]');
    };
    function drawRadar() {
      const p=player();
      radar.clearRect(0,0,144,108);
      function dot(obj,r,color) {
        radar.beginPath();radar.arc(72+obj.x*.058,54+obj.y*.058,r,0,Math.PI*2);
        radar.fillStyle=color;radar.fill();
      }
      if (game.chamberCleared) {
        for (const gate of env.gates()) dot(gate,5,'#ffda65');
      } else {
        for (const d of drops) dot(d,2.3,path().color);
        for (const e of enemies()) if (hostile(e)) dot(e,e.isBoss?5:2.6,e.isBoss?'#ffad49':'#ff7474');
      }
      dot(p,6,'#092c3b');dot(p,4,'#fff');
    }
    let lastLanguage, previous;
    function hud() {
      if (lastLanguage!==game.language) { menu();lastLanguage=game.language; }
      if (!game.hasStarted) return;
      el('guardian-tracker').hidden=game.isStoryChamber;
      if (game.isStoryChamber) return;
      const g=path();
      const remaining=game.isBossChamber ? enemies().filter(e=>e.isBoss && hostile(e)).length
        : Math.max(0,game.chamberTotalQuota-game.chamberSpawned)+enemies().filter(hostile).length;
      const current=[g.id,charge,shield,remaining,game.chamberCleared,game.language,game.isBossChamber].join();
      if (previous!==current) {
        previous=current;
        const message=charge===3 ? text('近战就绪','Strike ready') : label(g.name)+' '+charge+'/3';
        meter.style.setProperty('--accent',g.color);
        meter.innerHTML=art(g)+'<span>'+message+(shield?' · ◇'+Math.ceil(shield):'')+
          '<small>'+ (game.chamberCleared ? text('选择阵门','Pick a gate') :
          (game.isBossChamber ? text('首领','Boss') : text('剩余敌人','Foes left'))+' · '+remaining)+'</small></span>';
      }
      drawRadar();
    }
    return { tick, draw, strike, defeated, avoid, absorb, dashStart, reset, hud,
      state:()=>({charge,shield,kills,drops:drops.length,clock}) };
  }
  root.JourneyGuardians={paths,sanitize,purchase,chain,create};
})(globalThis);
