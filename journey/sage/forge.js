// Indexed surfaces swept from the lower rim to the crown. These are unit
// meshes shared by every enemy, with relief and cavity tones baked once.
import * as T from './three.min.js';
const {sin,cos,PI,pow,abs}=Math;
function sweep(profile,slices,deform){
  const points=[],uv=[],triangles=[],colors=[];
  profile.forEach(([y,r,shade],j)=>{
    for(let i=0;i<=slices;i++){
      const a=i*2*PI/slices, idx=points.length/3;
      const [x,h,z,c=1]=deform(a,y,r,j);
      points.push(x,h,z);
      uv.push(i/slices,(y+1)*.5);
      colors.push(shade*c,shade*c,shade*c);
      if(i&&j){
        const b=idx-slices-1;
        triangles.push(b-1,b,idx,idx,idx-1,b-1);
      }
    }
  });
  const geometry=new T.BufferGeometry();
  for(const [key,data,size] of [['position',points,3],['color',colors,3],['uv',uv,2]])
    geometry.setAttribute(key,new T.BufferAttribute(new Float32Array(data),size));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  // Weld the lighting at the UV seam.
  const normal=geometry.attributes.normal;
  const n=new T.Vector3(),m=new T.Vector3();
  for(let i=0;i<normal.count;i+=slices+1){
    n.fromBufferAttribute(normal,i).add(m.fromBufferAttribute(normal,i+slices)).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
    normal.setXYZ(i+slices,n.x,n.y,n.z);
  }
  return geometry;
}
export function forgedShapes(){
  // A broad gorget tapering into overlapping rows of lacquered scales.
  const rows=[[-1,.02,.3],[-.98,.7,.45]];
  for(let i=0;i<4;i++){
    const y=i*.4-.96,r=.69+.097*i;
    rows.push([y,r,1.2],[y+.08,r+.012,1],[y+.32,r-.052,.45]);
  }
  rows.push([.66,1,.72],[.86,.87,1.1],[1,.47,.54],[1,.01,.4]);
  const mail=sweep(rows,32,(a,y,r)=>{
    const ridge=cos(16*a);
    return [sin(a)*r,y+.06*ridge-.17*abs(cos(a)),cos(a)*r,.9+.22*ridge];
  });
  const shell=sweep([[-1,.04,.34],[-.97,.95,.3],[-.82,1,1.22],[-.63,1,.8],[-.51,.94,.4],
    [-.41,.97,1.15],[.24,.82,.78],[.74,.51,1.2],[1,.02,.83]],20,(a,y,r)=>{
    const rib=cos(10*a);
    return [sin(a)*r,y+.17*abs(sin(a)),r*cos(a),.91+.15*rib];
  });
  const helm=sweep([[-1,.06,.22],[-.84,.93,.55],[-.64,1,1.21],[-.46,.98,.46],
    [-.37,.96,1],[.26,.77,.8],[.65,.49,1],[1,.04,.6]],24,(a,y,r)=>{
    const brim=pow(Math.max(0,cos(a)),5),groove=cos(a*12);
    return [r*sin(a),y-.21*brim,cos(a)*r*(1+.22*brim)-.21*y,.87+.18*groove];
  });
  const horn=sweep([[-1,.83,.32],[-.84,1,.53],[-.5,.89,.8],[-.4,.82,.55],[-.29,.85,.89],
    [.15,.62,.98],[.54,.34,1.1],[1,.012,.8]],9,(a,y,r)=>
    [r*sin(a),y,r*cos(a)+1.16*y*y]);
  // A swept tuft with three tonal ridges. No alpha sorting.
  const lock=sweep([[-1,.05,.28],[-.68,.84,.44],[-.18,1,.84],[.51,.62,1.23],[1,.014,.92]],9,(a,y,r)=>{
    const ridge=cos(3*a);
    return [r*sin(a),y,r*cos(a)+.7*y*y,.88+.25*ridge];
  });
  // Sleeves narrow at the wrist. The last ridges form the cuff.
  const sleeve=sweep([[-1,.58,.44],[-.86,.91,.73],[-.32,1,1.04],[.05,.95,.88],
    [.57,.71,.65],[.61,.83,1.32],[.73,.83,1],[.8,.66,.42],[1,.54,.8]],10,(a,y,r)=>
    [r*sin(a),y,r*cos(a),.9+.12*cos(5*a+.8*y)]);
  // Flat outsole, lifted toe, low vamp and an inset ankle.
  const shoe=sweep([[-1,.88,.3],[-.78,1,.55],[-.61,1,1.21],[-.48,.96,.69],
    [.1,.92,.97],[.58,.75,.74],[1,.66,.5]],12,(a,y,r)=>{
    const toe=Math.max(0,cos(a)),upper=Math.max(0,y+.39);
    return [r*sin(a)*(1+.13*toe),y+.24*toe**4,
      r*cos(a)*(1-.4*upper)-.21*upper,.8+.16*cos(a*2)];
  });
  return {mail,shell,helm,horn,lock,sleeve,shoe};
}
