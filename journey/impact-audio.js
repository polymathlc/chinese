// Local Web Audio instruments. Keep the combat clock, mixer and ambient
// instrument routing independent of the optional staff renderer.
(function(root){
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const cooldown={swing:.084,hit:.076,smash:.12,enemy:.13,bow:.14,hurt:.25,fall:.24,
    quake:.22,warning:.4,spin:.12,spinHit:.12,burst:.17,gong:.65,heal:.32,magic:.16,
    jade:.19,fire:.15,bolt:.15,guard:.18,awaken:.45,roar:.22,catch:.18};
  // Reserve room for the player when an entire group acts in the same frame.
  const background=new Set(['enemy','bow','fall','warning','fire','bolt','roar','magic','burst']);
  // Keep five slots open for new player contacts. Enemy and cosmetic
  // layers can otherwise fill the pool just before a Quake lands.
  const contacts=new Set(['quake','vortex','spinHit','hit','finish','slam']);
  const TAU=2*Math.PI;
  function create(sound){
    let ctx,input,seed=0x5a1d17,peak=0,started=0,dropped=0,used=0;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const buffers=new Map(),active=new Set(),last=new Map(),recent=new Map();
    // A short modal drum, suspended bronze, wound string and filtered noise.
    // Render each layer once at 24 kHz. A voice only allocates playback nodes.
    function foley(kind){
      if(buffers.has(kind))return buffers.get(kind);
      const rate=24000;
      const seconds={gong:1.85,stone:.87,jade:.85,ring:.52,draw:.56,wind:.38,
        tide:.68,drum:.45,smack:.25,flame:.58,crack:.32,howl:.62,arrow:.27,pluck:.41}[kind];
      const b=ctx.createBuffer(1,Math.ceil(rate*seconds),rate),data=b.getChannelData(0);
      const {exp,sin,cos,tanh}=Math;
      let slow=0,mid=0,max=0;
      for(let i=0;i<data.length;i++){
        const t=i/rate,u=t/seconds,w=t*TAU,n=rand()*2-1;
        slow+=.047*(n-slow);mid+=.34*(n-mid);
        const grit=mid-slow;
        const drum=sin(54*w+13*(1-exp(-t*48)))*exp(-t*10);
        let y=0;
        switch(kind){
          case 'stone':
            y=drum+slow*3*exp(-t*5)+grit*exp(-t*13)*(.7+.4*cos(167*w));
            break;
          case 'drum':y=drum+.45*sin(123*w)*exp(-t*26)+grit*.5*exp(-t*54);break;
          case 'smack':y=sin(182*w+6*(1-exp(-t*150)))*exp(-t*32)+grit*1.3*exp(-t*47);break;
          case 'ring':
            y=sin(604*w)*exp(-t*17)+.54*sin(1295*w)*exp(-t*11)+.34*sin(2190*w)*exp(-t*22)+grit*exp(-t*35);
            break;
          case 'jade':case 'gong':{
            const jade=kind==='jade',f=jade?587.33:109;
            const phase=w*f+(jade?0:2.1*(1-exp(-t*17)));
            y=(sin(phase)+.34*sin(phase*1.502)+.32*sin(phase*2.009)*cos(w*2.2)+
              .14*sin(phase*3.89)*exp(-u*8)+grit*.7*exp(-t*60))*exp(-u*4.7);
            break;
          }
          case 'pluck':y=(sin(293.66*w+.8*exp(-t*45))+.4*sin(588*w)+grit*1.6*exp(-t*59))*exp(-u*6);break;
          case 'arrow':y=(grit*exp(-u*11)+(.6*sin(424*w+6*sin(u*5))+.3*sin(853*w))*exp(-u*7));break;
          case 'wind':y=(slow*4+grit*(.19+.24*u))*sin(Math.PI*u)**2;break;
          case 'tide':{
            // A spiralling, falling resonance underneath the pull. Close in
            // on a lower fifth as enemies slide towards the player.
            const phase=w*73.42+51*(1-exp(-11*t));
            const swell=sin(Math.PI*u**.56)**1.35;
            y=(.54*sin(phase)+.32*sin(phase*1.5)+slow*3*(.68+.32*cos(w*6)))*swell;
            break;
          }
          case 'draw':y=(slow+grit*.3*u+.27*sin(w*(112+68*u))+.16*sin(w*(224+136*u)))*sin(u*2.04)**2;break;
          case 'flame':y=(slow*4+grit*(.3+rand()**18))*exp(-u*4);break;
          case 'crack':y=(grit+(.45*n+.3*sin(w*2137))*(.5+.5*cos(w*63))**6)*exp(-u*5);break;
          case 'howl':{
            const a=w*(122-59*u)+.51*sin(34*w);
            y=tanh(1.8*(sin(a)+.53*sin(2*a)+.41*sin(3.1*a)+.34*grit))*sin(Math.PI*u)**.62*exp(-2*u);
            break;
          }
        }
        // Damped early reflections give the transients a short stone-room tail.
        if(i>853)y+=.14*data[i-853];
        if(i>1391)y+=.085*data[i-1391];
        data[i]=y*Math.min(1,t/.0015,(seconds-t)/.02);
        max=Math.max(max,Math.abs(data[i]));
      }
      for(let i=0;i<data.length;i++)data[i]/=max||1;
      buffers.set(kind,b);
      return b;
    }
    function init(){
      if(!input&&sound.output){
        ctx=sound.ctx;
        // All game sound (including the quieter Nano atmosphere) passes the
        // same soft knee before the existing user gain. Leave peak headroom.
        const shaper=ctx.createWaveShaper();
        const curve=new Float32Array(2049);
        for(let i=0;i<curve.length;i++){
          const x=i/1024-1,a=Math.abs(x);
          curve[i]=Math.sign(x)*(a<.5?a:.5+.35*Math.tanh((a-.5)/.35));
        }
        shaper.curve=curve;
        shaper.connect(sound.output);
        input=shaper;
      }
    }
    function stop(group){
      for(const v of active){
        if(group&&v.group!==group)continue;
        if(group){
          const now=ctx.currentTime,g=v.gain.gain;
          if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(now);
          else g.cancelScheduledValues(now);
          g.setTargetAtTime(0,now,.004);
          v.source.stop(now+.02);
        }else{
          v.source.stop();
          v.dispose();
        }
      }
      if(!group)last.clear();
    }
    function play(id,opts={}){
      if(!input||sound.paused||sound.muted||!sound.volume||document.hidden||ctx.state!=='running')return false;
      const now=ctx.currentTime,low=background.has(id);
      const limit=contacts.has(id)?16:(id==='hurt'||id==='warning')?11:low?7:9;
      if(now-(last.get(id)??-1)<(cooldown[id]??.085)||active.size>=limit){
        dropped++;return false;
      }
      last.set(id,now);
      const pitch=opts.pitch||1,pan=clamp(opts.pan||0,-.72,.72);
      const level=(opts.level??1)*(low&&active.size>=5?.64:1);
      const group=opts.group||id;
      function voice(buffer,gain,rate=1,x=pan,start=0,length=buffer.duration,delay=0){
        if(active.size>=limit){dropped++;return}
        const src=ctx.createBufferSource(),amp=ctx.createGain();
        src.buffer=buffer;
        src.playbackRate.value=rate;
        const t=now+delay,d=length/rate;
        const volume=gain*level;
        amp.gain.setValueAtTime(0,t);
        amp.gain.linearRampToValueAtTime(volume,t+.0016);
        amp.gain.setValueAtTime(volume,t+d-Math.min(.041,d*.19));
        amp.gain.linearRampToValueAtTime(0,t+d);
        src.connect(amp);
        const panner=x&&ctx.createStereoPanner?ctx.createStereoPanner():null;
        if(panner){panner.pan.value=x;amp.connect(panner);panner.connect(input)}
        else amp.connect(input);
        const v={source:src,gain:amp,group,dispose(){
          active.delete(v);src.disconnect();amp.disconnect();panner?.disconnect();src.onended=null;
        }};
        src.onended=v.dispose;
        src.start(t,start,length);
        active.add(v);started++;peak=Math.max(peak,active.size);
      }
      function layer(name,volume,rate=1,x=pan,delay=0){
        const b=foley(name);
        voice(b,volume,rate,x,0,b.duration,delay);
      }
      function instrument(name,volume,rate,fallback){
        const lastIndex=recent.get(name);
        const index=lastIndex==null?Math.floor(rand()*3):(lastIndex+1+Math.floor(rand()*2))%3;
        const key=name+index;
        if(!buffers.has(key)&&root.JourneyStaffFoley){
          try{
            buffers.set(key,root.JourneyStaffFoley(ctx,name,index));
          }catch{ /* the base instruments remain playable */ }
        }
        const b=buffers.get(key);
        if(!b){layer(fallback,volume,rate);return}
        recent.set(name,index);
        voice(b,volume,rate);
        used++;
      }
      const p=pitch*(.945+.11*rand());
      switch(id){
        case 'swing':case 'spin':
          instrument('swing',id==='spin'?.23:.49,p,'wind');
          layer('wind',.22,p*1.24,-pan);break;
        case 'thrust':case 'throw':
          instrument('swing',.43,1.32*p,'wind');
          layer('arrow',.18,p*.79);break;
        case 'hit':case 'spinHit':case 'finish':{
          const heavy=id==='finish',soft=id==='spinHit';
          instrument('hit',soft?.27:.48,p*(heavy?.84:1),'smack');
          layer(heavy?'stone':'drum',soft?.2:.39,p);
          if(!soft)layer('ring',.093,p*(heavy?.76:1),pan,.006);
          break;
        }
        case 'quake':case 'slam':case 'smash':
          instrument('slam',.55,p,'stone');
          layer('drum',.5,p*.87);
          layer('crack',.21,p*.73,-.23,.018);
          if(id==='quake')layer('gong',.2,.77,.22,.04);
          break;
        case 'charge':{
          const wind=clamp(opts.duration||.38,.14,.85);
          instrument('charge',.36,.48/wind,'wind');
          layer('draw',.19,.56/wind);break;
        }
        case 'inhale':layer('draw',.22,2.25,-.26);layer('wind',.29,1.33,.26);break;
        case 'vortex':layer('tide',.49);layer('gong',.21,1.36);layer('ring',.07,.72);break;
        case 'dash':instrument('swing',.25,1.77*p,'wind');layer('wind',.215,1.42);break;
        case 'enemy':layer('wind',.28,1.82*p);layer('pluck',.085,.48*p);break;
        case 'bow':layer('arrow',.24,p);layer('wind',.14,1.91*p);layer('pluck',.12,1.52*p);break;
        case 'hurt':layer('smack',.36,.76*p);layer('howl',.23,p*.93);break;
        case 'fall':layer('flame',.2,.91*p);layer('pluck',.09,.48*p);break;
        case 'roar':layer('howl',.32,1.43*p);layer('flame',.18,p);break;
        case 'warning':layer('howl',.19,p);layer('gong',.125,.86*p);break;
        case 'burst':layer('wind',.27,p);layer('drum',.21,p);break;
        case 'bolt':layer('crack',.32,p);layer('ring',.095,1.42*p);break;
        case 'fire':layer('flame',.4,p);layer('crack',.13,p*.75);break;
        case 'gong':layer('gong',.22);layer('drum',.26);break;
        case 'awaken':layer('gong',.24);layer('wind',.26,.64);layer('jade',.13,.75,-.2,.09);break;
        case 'clear':layer('gong',.18,1.33);layer('pluck',.18);layer('pluck',.14,1.5,-.2,.135);layer('jade',.12,1,.23,.32);break;
        case 'guard':layer('ring',.22,p);layer('pluck',.18,1.5);break;
        case 'catch':layer('smack',.24,1.4*p);layer('ring',.086,1.2*p);break;
        case 'heal':layer('pluck',.18);layer('jade',.135,1.5,.12,.07);break;
        case 'magic':layer('pluck',.12,pitch);break;
        case 'jade':layer('jade',.16);layer('pluck',.14,1.5,-.1,.046);break;
        default:return false;
      }
      return true;
    }
    return {init,stop,play,get input(){return input},stats(){
      return {started,used,active:active.size,peak,dropped,generated:recent.size,cache:buffers.size,last:Object.fromEntries(last)};
    }};
  }
  root.JourneyImpact=create;
})(globalThis);
