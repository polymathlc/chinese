// Surface treatment for the revised Sage. The color tiles keep the order
// of the source GLB (pack-sage.mjs). Read the tile at vertices, before mips.
import * as T from './three.min.js';

export function finishSage(shapes,map){
  const suit=new T.MeshPhongMaterial({map}),staff=suit.clone();
  for(const [part,g] of Object.entries(shapes)){
    const {uv,position:p}=g.attributes, values=new Float32Array(uv.count*4);
    for(let i=0;i<uv.count;i++){
      const id=Math.floor(5*uv.getX(i))+5*Math.floor(5*uv.getY(i));
      const gold=id===0||id===2||id===4||id===11, mail=id===6||id===9;
      const hair=id===23, silk=id===3||id===10;
      const y=p.getY(i);
      values[4*i]=gold?1:mail?.53:0;
      values[4*i+1]=hair?1:silk?-1:0;
      // Darken recesses under the gorget, the belt and inside the fur.
      values[4*i+2]=hair?.58+.8*(uv.getY(i)*5%1):
        part==='chest'&&y>5.73&&y<6.35?.7:part==='pelvis'&&y<3.76?.8:1;
      // Patina stays in bind space through turns. Preserve the painted
      // face and fur, and reserve the brightest glints for raised edges.
      if(gold||mail){
        const a=p.getX(i)*21+p.getZ(i)*27;
        const wear=.84+.095*Math.sin(a+4*y)+.075*Math.sin(41*y-2*a);
        values[4*i+2]*=wear;
      }
      values[4*i+3]=part==='silk'?Math.max(0,-.85-p.getX(i))*.32:part==='shaft'?-1:0;
    }
    g.setAttribute('finish',new T.BufferAttribute(values,4));
  }
  const wind={value:new T.Vector3()};
  suit.onBeforeCompile=staff.onBeforeCompile=shader=>{
    shader.uniforms.silkWind=wind;
    shader.vertexShader='attribute vec4 finish; varying vec4 vFinish; uniform vec3 silkWind;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vFinish = finish;
        if(finish.w>0.0){
          float wave = sin(silkWind.x - 6.0*finish.w);
          transformed.yz += finish.w*finish.w*vec2(wave*.36, .19*wave-silkWind.y)*silkWind.z;
        }`);
    shader.fragmentShader='varying vec4 vFinish;\n'+shader.fragmentShader
      .replace('#include <lights_phong_fragment>',`
        float metal=vFinish.x, hair=max(0.,vFinish.y), silk=max(0.,-vFinish.y);
        diffuseColor.rgb *= vFinish.z * mix(vec3(1.),vec3(1.18,.83,.47),silk);
        diffuseColor.rgb *= mix(vec3(1.),vec3(.42,.68,.86),metal*(1.-metal)*4.);
        diffuseColor.rgb *= mix(vec3(1.),vec3(.98,.91,.73),metal*metal);
        if(vFinish.w<0.) diffuseColor.rgb = vec3(.22,.014,.008);
        #include <lights_phong_fragment>
        material.specularColor=mix(vec3(.019),vec3(.54,.43,.25),metal)*vFinish.z;
        material.specularShininess=mix(9.,22.+15.*vFinish.z,metal);
      `).replace('#include <opaque_fragment>',`
        float grazing = pow(1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.), 3.);
        outgoingLight += grazing*(vec3(.22,.142,.07)*metal+vec3(.23,.12,.048)*hair);
        #include <opaque_fragment>
      `);
  };
  return {suit,staff,wind};
}

// A pair of barred pheasant feathers set into the circlet. The shaft,
// quills and split vanes are one indexed draw, bending more at the tips.
export function crown(head){
  const steps=30, v=[], indices=[],colors=[];
  const color=new T.Color();
  for(const side of [-1,1]){
    for(let j=0;j<=steps;j++){
      const base=v.length/3;
      for(let i=-2;i<=2;i++){
        v.push(0,0,0);
        color.setHex(!i?0xffdb7a:j<4?0xad722e:j>26?0x15918d:
          j%6===0?0xe8be66:j%6===1?0x9a431e:j%6===3?0x2e191a:0x7c1716);
        colors.push(color.r,color.g,color.b);
        if(j&&i<2){
          const a=base+i+2;
          indices.push(a-5,a,a+1,a-5,a+1,a-4);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  const position=new T.BufferAttribute(new Float32Array(v),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(colors),3));
  geometry.setIndex(indices);
  const feathers=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  feathers.frustumCulled=false;
  head.add(feathers);
  return (time,run,turn,lift,quiet)=>{
    let n=0;
    for(const s of [-1,1])for(let j=0;j<=steps;j++){
      const u=j/steps,wave=quiet?0:Math.sin(time*5-5*u+s*.42)*.16;
      const x=s*(.47+1.34*u)+u*u*(wave-turn*.8);
      const y=1.21+u*(5.75-(4.85+run*.62+lift*.5-wave)*u);
      const z=.56-u*(1.2+2.14*u+run*.52);
      const width=.014+.092*Math.sin(Math.PI*u)**.7*(j%3===0?.8:1);
      for(let i=-2;i<=2;i++){
        const w=i*width*(Math.abs(i)===1?.21:.9);
        position.setXYZ(n++,x+w,y-w*s*(.64-1.9*u),z-Math.abs(w)*(j%2?.78:.24));
      }
    }
    position.needsUpdate=true;
  };
}

// Split skirt ends secured behind the hip plates. The decorated edge and
// pleat share vertices across each fold. Only their positions stream.
export function skirt(pelvis){
  const rows=14, strips=7, data=[],indices=[],color=new T.Color();
  for(const side of [-1,1])for(let j=0;j<=rows;j++)for(let i=0;i<strips;i++){
    const n=data.length/3;
    if(j&&i)indices.push(n-8,n-7,n,n,n-1,n-8);
    const braid=i===0||i===6||j===rows-1;
    color.setHex(braid?0xbb8844:i===3?0x660e1d:i===2?0x972819:0x661719);
    data.push(color.r,color.g,color.b);
  }
  const geometry=new T.BufferGeometry();
  const position=new T.BufferAttribute(new Float32Array(data.length),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(data),3));
  geometry.setIndex(indices);
  const silk=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  silk.frustumCulled=false;
  pelvis.add(silk);
  const widths=[-.39,-.35,-.18,0,.18,.35,.39];
  return (time,run,turn,flare,quiet)=>{
    let index=0;
    for(const side of [-1,1])for(let j=0;j<=rows;j++){
      const u=j/rows,wind=quiet?0:Math.sin(4.7*time-6*u+side)*u*u;
      const x=side*(.79+.42*u+.26*Math.sin(3*u)+.62*flare*u)+u*u*(turn+.14*wind);
      const y=.11-2.94*u+(.67*run+flare+.12*wind)*u*u;
      const z=-.24-u*(.51+run*1.25)+.27*wind;
      for(const w of widths)position.setXYZ(index++,x+side*w*.69,y+w*u*.43,z-w*.68+.09*Math.cos(12*w));
    }
    position.needsUpdate=true;
  };
}
