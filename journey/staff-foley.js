// Jingubang instruments. Generated from impulses, filtered noise and oscillators.
// No recordings, decoded files or game random numbers. Each variant is rendered
// only once. Mono bass stays centered, the short reflections spread in stereo.
(function(root){
  'use strict';
  const rate=24000, tau=2*Math.PI;
  const lengths={swing:.31,hit:.39,slam:.94,charge:.48};
  const {sin,cos,exp,tanh}=Math;

  function render(ctx,kind,variant){
    const duration=lengths[kind];
    let seed=0xc2310+variant*7907+kind.charCodeAt(1)*101;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const noise=()=>random()*2-1;
    const out=ctx.createBuffer(2,Math.ceil(rate*duration),rate);
    const data=out.getChannelData(0),right=out.getChannelData(1);
    const tune=[1,.88,1.13][variant];

    // A moving, damped band of air. The falling pitch at the end of a swing
    // follows the staff passing the listener. The charge narrows as it rises.
    if(kind==='swing'||kind==='charge'){
      const rise=kind==='charge',cross=[.29,.38,.24][variant];
      let low=0,band=0,rumble=0,phase=0;
      for(let i=0;i<data.length;i++){
        const u=i/data.length,t=i/rate;
        const pass=u<cross?u/cross:exp(-5*(u-cross));
        const center=rise?230+u*u*1520:140+880*pass;
        const f=2*sin(Math.PI*center*tune/rate);
        const n=noise();
        low+=band*f;
        band+=f*(n-low-(rise?.49:.85)*band);
        rumble+=.039*(n-rumble);
        if(rise){
          phase+=tau*97.999*(1+2*u*u)*tune/rate;
          const shimmer=sin(phase*3+.55*sin(phase*2))+sin(phase*4.01+.36*sin(t*38));
          const cloud=band*.86+rumble*2.7;
          data[i]=(.45+u)*Math.sqrt(u)*(.51*sin(phase)+.18*shimmer+cloud);
        }else{
          phase+=tau*tune*(89+114*pass)/rate;
          const snap=exp(-((u-cross)**2)*170);
          data[i]=tanh((3.6*rumble+band*1.9+.38*sin(phase))*pass+.28*n*snap);
        }
      }
    }else{
      const stone=kind==='slam';
      // Short fractured attacks followed by smaller chips and rolling debris.
      // Scatter the contacts instead of launching one Web Audio node per chip.
      const count=stone?44:34;
      for(let j=0;j<count;j++){
        const start=j===0?0:.004+(stone?.7:.127)*random()**2.4;
        const span=.009+random()*(stone?.053:.042);
        const freq=tune*(stone?125+random()**2*860:540+random()*3070);
        const amp=(j===0?1:.25+.63*random())*exp(-start*(stone?2.75:12));
        const offset=Math.floor(start*rate);
        let grit=0;
        for(let k=0;k<span*rate;k++){
          const t=k/rate;
          grit+=.54*(noise()-grit);
          data[offset+k]+=amp*exp(-4*t/span)*((stone?.52:.34)*sin(tau*t*freq)+(stone?1.05:1.65)*grit);
        }
      }
      let body=0,mid=0;
      for(let i=0;i<data.length;i++){
        const t=i/rate,w=t*tau*tune,n=noise();
        body+=.032*(n-body);mid+=.48*(n-mid);
        const punch=sin((stone?49:92)*w+17*(1-exp(-76*t)))*exp(-(stone?8:23)*t);
        const grain=body*(stone?5.4:3.1)*exp(-(stone?4.8:19)*t);
        const fracture=(mid-body)*1.75*exp(-(stone?20:25)*t);
        const ring=stone?.28*sin(128*w)*exp(-10*t):
          (.21*sin(734*w)+.16*sin(1139*w)+.1*sin(2384*w))*exp(-27*t);
        data[i]=tanh((stone?1.42:1.09)*punch+grain+fracture+ring+data[i]);
      }
    }

    const leftDelay=313+variant*42,rightDelay=538-variant*38;
    let peak=.01;
    for(let i=0;i<data.length;i++){
      const x=data[i],end=Math.min(1,(data.length-1-i)/(rate*.023));
      data[i]=end*(x+(i>=leftDelay?.16*data[i-leftDelay]:0));
      right[i]=end*(x+(i>=rightDelay?.17*right[i-rightDelay]:0));
      peak=Math.max(peak,Math.abs(data[i]),Math.abs(right[i]));
    }
    for(let i=0;i<data.length;i++){
      const gain=Math.min(1,i/24)/peak;
      data[i]*=gain;
      right[i]*=gain;
    }
    return out;
  }
  root.JourneyStaffFoley=render;
})(globalThis);
