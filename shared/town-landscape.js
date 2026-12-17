import * as THREE from '../libs/three.module.js';
import {backHeight,buildingSeat,VENUE_LAYOUT} from './scene-surface.js';

const curve=(points,closed=false)=>new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),closed,'centripetal',.5);
export const distanceToBox=(x,z,b)=>Math.hypot(Math.max(b.min.x-x,0,x-b.max.x),Math.max(b.min.z-z,0,z-b.max.z));
export function defaultFootprints(){return Object.entries(VENUE_LAYOUT).map(([id,v])=>{const p=buildingSeat([v.legacy[0],1.55,v.legacy[1]],1,backHeight,0,id);return {id,position:p,rotation:0,scale:1,box:new THREE.Box3(new THREE.Vector3(p.x-.96,0,p.z-.72),new THREE.Vector3(p.x+.96,5,p.z+.72))};});}
export function makeTownPlan(venues=defaultFootprints(),height=backHeight){
  const loop={id:'town-loop',closed:true,width:.96,curve:curve([[-3.3,-1.35],[-.9,-1.34],[1.3,-1.34],[2.3,-1.17],[3.55,-1.13],[4.10,-.55],[4.15,.62],[3.8,1.25],[1.8,1.35],[.6,1.42],[-.6,1.40],[-1.65,1.29],[-2.6,1.29],[-3.55,.90],[-3.70,-.30]],true)};
  const paths=[loop],plaza={x:.10,z:2.65,rx:1.28,rz:.82};
  paths.push({id:'plaza-connection',width:1.16,closed:false,curve:curve([[.1,1.34],[.1,1.9],[.1,2.65]])});
  const approaches={
    school:[[-3.3,-1.37],[-3.7,-1.7]],library:[[-.9,-1.4]],exam:[[3.15,-1.32]],
    cinema:[[-3.65,.45],[-4.3,1.4],[-5.4,1.52]],
    cloud:[[-3.55,.9],[-3.96,1.8],[-3.94,3.05],[-3.5,3.58],[-2.65,3.62]],
    news:[[4.22,.62],[4.6,1.8],[4.58,3.05],[4.0,3.40],[3.1,3.62]],
    music:[[4.22,.62],[4.7,1.30],[5.65,1.47]],park:[[.15,1.35]]
  };
  for(const v of venues){const local=new THREE.Vector3(0,0,v.id==='music'?1.17:v.id==='park'?.83:.79).multiplyScalar(v.scale||1);local.applyAxisAngle(new THREE.Vector3(0,1,0),v.rotation||0).add(v.position);const points=[...(approaches[v.id]||[[v.position.x,1.35]])];if(points.length>1&&Math.hypot(points.at(-1)[0]-local.x,points.at(-1)[1]-local.z)<.35)points.pop();points.push([local.x,local.z]);paths.push({id:`entrance:${v.id}`,venueId:v.id,width:v.id==='park'?1.02:.82,closed:false,curve:curve(points)});}
  const samples=paths.map(p=>({path:p,points:p.curve.getSpacedPoints(Math.ceil(p.curve.getLength()/.07))}));
  const roadDistance=(x,z)=>Math.min(...samples.map(({path,points})=>Math.min(...points.map(p=>Math.hypot(p.x-x,p.z-z)))-path.width/2));
  const decor=[];
  const add=(type,x,z,r,scale=1,rotation=0)=>{if(roadDistance(x,z)<r+.10||venues.some(v=>distanceToBox(x,z,v.box)<r+.10)||((x-plaza.x)/(plaza.rx+r))**2+((z-plaza.z)/(plaza.rz+r))**2<1)return false;decor.push({type,x,z,r,scale,rotation});return true;};
  for(const [x,z,s]of [[-6.1,-1.5,.72],[-6,2.4,.64],[-5.6,-2.4,.67],[-2.35,-3.5,.65],[.95,-3.62,.66],[5.15,-2.30,.64],[6.25,-.8,.59],[-4.8,2.5,.55],[1.75,3.50,.57],[5.1,2.65,.56]])add('tree',x,z,.38*s,s);
  for(const [x,z,r]of [[-1.52,2.75,Math.PI/2],[1.72,2.80,-Math.PI/2],[-2.2,-2.3,0],[1.5,-2.30,0]])add('bench',x,z,r===0?.34:.18,1,r);
  for(const [x,z]of [[-4.4,-1.25],[-2.3,-2.2],[1.7,-2.15],[4.85,2.35],[-1.5,3.70]])add('lamp',x,z,.13);
  for(const [x,z]of [[-5.9,-.65],[-4.85,-2.2],[-2.2,-2.8],[1.15,-3.35],[4.5,-2.4],[-4.75,2.1],[-1.5,3.65],[1.55,3.6],[5.1,2.1]])add('flowers',x,z,.25);
  for(const [x,z]of [[-4.6,-1.15],[1.8,2.25]])add('sign',x,z,.20);
  const sampleLoop=distance=>{const length=loop.curve.getLength(),u=((distance%length)+length)%length,p=loop.curve.getPointAt(u/length),t=loop.curve.getTangentAt(u/length);p.y=height(p.x,p.z)+.10;return {position:p,tangent:t,width:loop.width};};
  return {paths,loop,plaza,decor,samples,roadDistance,sampleLoop};
}

// Continuous mortar bed plus individual, subtly varied stone faces. Every
// vertex samples the whale surface; the gap is visual, never a navigation gap.
export function pathGeometry(path,height=backHeight,tiles=false){
  const positions=[],colors=[],indices=[],length=path.curve.getLength(),steps=Math.ceil(length/(tiles?.34:.12)),cols=tiles?3:1;
  const palette=['#DCD9CD','#E2DFD3','#D5D4C8','#E7E2D6'].map(c=>new THREE.Color(c));
  const point=(u,lift,offset)=>{const p=path.curve.getPointAt(THREE.MathUtils.clamp(u,0,1)),t=path.curve.getTangentAt(THREE.MathUtils.clamp(u,0,1));p.x+=t.z*offset;p.z-=t.x*offset;p.y=height(p.x,p.z)+lift;return p;};
  for(let i=0;i<steps;i++)for(let j=0;j<cols;j++){
    const gap=tiles?.012:0,u0=i/steps+gap/length,u1=(i+1)/steps-gap/length,left=-path.width/2+j*path.width/cols+gap,right=-path.width/2+(j+1)*path.width/cols-gap;
    const vertices=[point(u0,tiles?.086:.075,left),point(u0,tiles?.086:.075,right),point(u1,tiles?.086:.075,left),point(u1,tiles?.086:.075,right)],start=positions.length/3,c=palette[(i*7+j*3)%palette.length];
    for(const p of vertices){positions.push(...p.toArray());colors.push(c.r,c.g,c.b);}indices.push(start,start+2,start+1,start+1,start+2,start+3);
  }
  if(!tiles)for(const sign of [-1,1])for(let i=0;i<steps;i++){
    const start=positions.length/3,offset=path.width/2*sign,vertices=[point(i/steps,.075,offset),point((i+1)/steps,.075,offset),point(i/steps,.042,offset),point((i+1)/steps,.042,offset)];
    for(const p of vertices){positions.push(...p.toArray());colors.push(.65,.64,.59);}if(sign>0)indices.push(start,start+1,start+2,start+1,start+3,start+2);else indices.push(start,start+2,start+1,start+1,start+2,start+3);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.userData.terrainOffset=tiles?.086:.075;return g;
}
export function plazaGeometry(plaza,height=backHeight){
  const positions=[],colors=[],indices=[],c=new THREE.Color('#DFDCCF'),rings=12,sides=80;
  for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2,x=plaza.x+Math.cos(a)*plaza.rx*i/rings,z=plaza.z+Math.sin(a)*plaza.rz*i/rings;positions.push(x,height(x,z)+.081,z);const tint=1-.018*((i+Math.floor(j/4))%3);colors.push(c.r*tint,c.g*tint,c.b*tint);if(i<rings&&j<sides){const k=i*(sides+1)+j,n=k+sides+1;indices.push(k,k+1,n,k+1,n+1,n);}}
  for(let j=0;j<sides;j++){const k=positions.length/3;for(const [index,lift]of [[j,.081],[j+1,.081],[j,.042],[j+1,.042]]){const a=index/sides*Math.PI*2,x=plaza.x+Math.cos(a)*plaza.rx,z=plaza.z+Math.sin(a)*plaza.rz;positions.push(x,height(x,z)+lift,z);colors.push(c.r*.92,c.g*.92,c.b*.92);}indices.push(k,k+1,k+2,k+1,k+3,k+2);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
