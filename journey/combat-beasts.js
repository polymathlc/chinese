/* Flower-Fruit Mountain. Enemy movement, warnings and sprite animation use
   simulation time. The main loop owns pause, hit stop and actor depth order. */
(function (root) {
  'use strict';
  const types = {
    mist_fox: { name:'紫焰灵狐', nameEn:'Mist Fox', maxHp:128, speed:148, radius:26, behavior:'foxfire' },
    ember_boar: { name:'赤甲山猪', nameEn:'Ember Boar', maxHp:210, speed:133, radius:32, behavior:'rush' }
  };
  const isBeast = e => e.behavior === 'foxfire' || e.behavior === 'rush';
  // Replace slots in normal waves only. Stagger introductions, limit
  // simultaneous rushes and never change a chapter's total or boss summons.
  function encounter(game, slot, enemies) {
    if (game.campaignRoute !== 'journey' || game.isNewGamePlus || game.chamberType !== 'normal') return;
    const index = game.chamberIndex;
    if (slot % (index <= 2 ? 6 : 5) !== 1) return;
    const type = index <= 2
      ? (slot % 12 === 1 ? 'mist_fox' : 'ember_boar')
      : (slot % 2 ? 'ember_boar' : 'mist_fox');
    if (enemies.filter(e => e.typeKey === type && e.alive).length < 2) return type;
  }

  const spread = [-.31, 0, .31];
  const chargeSpeed = 615;
  const rushDistance = 365;
  const laneRadius = 25;
  const clamp = (n,lo,hi) => Math.max(lo, Math.min(hi,n));
  function reset(e) {
    e.intent = null;
    e.vx = e.vy = 0;
    e.attackCooldown = e.behavior === 'rush' ? 2.3 : 2.8;
  }
  function advance(e, target, dt, speedMod, fire) {
    const fox = e.behavior === 'foxfire';
    const dx = target.x - e.x, dy = target.y - e.y;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    e.facing = Math.cos(e.intent?.angle ?? angle) < 0 ? -1 : 1;
    if (e.intent) {
      const intent = e.intent;
      e.vx = e.vy = 0;
      if (intent.windup > 0) {
        intent.windup = Math.max(0, intent.windup - dt);
        if (!intent.windup && fox) {
          for (const offset of spread) fire(e, intent.angle + offset);
          reset(e);
        }
        return;
      }
      // Rush along the advertised line. Sweep the whole step for contact
      // so changing frame rate cannot dodge it or cause multiple hits.
      const travel = Math.min(chargeSpeed * dt * speedMod, intent.left);
      const x = e.x, y = e.y;
      e.x += travel * Math.cos(intent.angle);
      e.y += travel * Math.sin(intent.angle);
      intent.left -= travel;
      if (!intent.hit && root.JourneyCombat.impactTime(x,y,e.x,e.y,target.x,target.y,laneRadius+target.radius) !== null) {
        intent.hit = true;
        target.takeDamage(18);
      }
      if (intent.left <= .001 || Math.abs(e.x) >= 1160 || Math.abs(e.y) >= 860) reset(e);
      return;
    }
    if (dist <= (fox ? 390 : 310) && e.attackCooldown <= 0) {
      const time = fox ? .86 : .78;
      e.vx = e.vy = 0;
      e.intent = { angle, time, windup:time, left:rushDistance, hit:false };
      return;
    }
    // Foxes strafe but don't kite indefinitely. Boars coast to a halt
    // after a miss, leaving a safe opening for a counter.
    const speed = e.speed * speedMod;
    const circling = fox && dist < 270;
    const heading = angle + (circling ? (Math.sin(e.animClock*.8) > 0 ? 1.4 : -1.4) : 0);
    const pace = !fox && (e.attackCooldown > 1.52 || dist < 92) ? 0 : (circling ? .46 : 1);
    e.vx = Math.cos(heading)*speed*pace;
    e.vy = Math.sin(heading)*speed*pace;
  }

  function warning(ctx,e) {
    const w = e.intent;
    if (!w?.windup || e.isDying || e.isKnockedDown) return;
    const progress = 1-w.windup/w.time;
    const fox = e.behavior === 'foxfire';
    ctx.save();
    ctx.translate(e.x,e.y);
    ctx.rotate(w.angle);
    ctx.lineCap = 'round';
    if (fox) {
      for (const offset of spread) {
        ctx.save();
        ctx.rotate(offset);
        ctx.setLineDash([9,7]);
        ctx.beginPath();ctx.moveTo(24,0);ctx.lineTo(440,0);
        ctx.lineWidth=5;ctx.strokeStyle='#370b50c9';ctx.stroke();
        ctx.lineWidth=2;ctx.strokeStyle='#ffc6ff';ctx.stroke();
        ctx.restore();
      }
    } else {
      ctx.beginPath();
      ctx.roundRect(-laneRadius,-laneRadius,rushDistance+2*laneRadius,laneRadius*2,laneRadius);
      ctx.fillStyle='rgba(190,25,20,.32)';ctx.fill();
      ctx.strokeStyle='#ffb892';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='rgba(255,76,32,.47)';
      ctx.fillRect(0,-laneRadius,rushDistance*progress,laneRadius*2);
      ctx.strokeStyle='#ffe5ac';ctx.lineWidth=3;
      for (let i=60;i<rushDistance;i+=55) {
        ctx.beginPath();ctx.moveTo(i,-10);ctx.lineTo(i+10,0);ctx.lineTo(i,10);ctx.stroke();
      }
    }
    ctx.beginPath();ctx.arc(0,0,e.radius+15,-Math.PI/2,progress*2*Math.PI-Math.PI/2);
    ctx.strokeStyle=fox?'#ffa1ff':'#ffe27a';ctx.lineWidth=4;ctx.stroke();
    ctx.restore();
  }

  function load() {
    const images = {};
    for (const key of ['beasts','somersault','foxfire','mountain']) {
      const img = new Image();
      img.src = 'guardians/'+key+'.webp';
      images[key] = img;
    }
    const ready = key => images[key].complete && images[key].naturalWidth;
    function draw(ctx, e, reduced) {
      const fox = e.behavior === 'foxfire';
      const moving = Math.hypot(e.vx,e.vy)>10 || (e.intent && !e.intent.windup);
      const cycle = [0,1,2,1];
      const frame = e.intent?.windup ? 3 : moving && !reduced ? cycle[Math.floor(e.animClock*(e.intent?19:11))%4] : 0;
      const size = fox ? 95 : 110;
      ctx.save();
      ctx.scale(e.facing,1);
      ctx.beginPath();ctx.ellipse(4,25,e.radius+6,9,0,0,Math.PI*2);
      ctx.fillStyle='#05162477';ctx.fill();
      if (ready('beasts')) {
        ctx.drawImage(images.beasts,frame*192,fox?0:192,192,192,-size/2,-size*.59,size,size);
      } else {
        ctx.fillStyle=fox?'#e5baff':'#e97738';ctx.beginPath();ctx.arc(0,0,e.radius,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    }
    function dash(ctx,p) {
      if (!ready('somersault')) return false;
      const t = clamp(1-p.dashDuration/p.dashMaxDuration,0,.999);
      const frame = Math.floor(t*6);
      ctx.save();
      if (p.dashTargetX < p.dashStartX) ctx.scale(-1,1);
      ctx.drawImage(images.somersault,frame%3*192,Math.floor(frame/3)*192,192,192,
        -61,-70-Math.sin(Math.PI*t)*20,122,122);
      ctx.restore();
      return true;
    }
    function projectile(ctx,shot,reduced) {
      if (!ready('foxfire')) return false;
      const frame = reduced ? 0 : Math.floor((4-shot.life)*14)%3;
      ctx.save();ctx.translate(shot.x,shot.y);ctx.rotate(Math.atan2(shot.vy,shot.vx));
      // Align the bright core, not the centre of the trail, to the hit circle.
      ctx.drawImage(images.foxfire,frame*128,shot.isEnemy?0:128,128,128,
        -48,shot.isEnemy?-36:-32,64,64);
      ctx.restore();
      return true;
    }
    return { draw, dash, projectile, floor:() => ready('mountain') ? images.mountain : null };
  }
  root.JourneyBeasts = {types, isBeast, encounter, advance, warning, load, reset};
})(globalThis);
