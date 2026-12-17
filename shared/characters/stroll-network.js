import * as T from '../../libs/three.module.js';
import {distanceToBox} from '../town-landscape.js';
import {whaleProfile} from '../scene-surface.js';

const mod=(n,d)=>((n%d)+d)%d;
export function promenadeMargin(plan,x,z){
  const p=plan.plaza,plaza=p?(1-Math.hypot((x-p.x)/p.rx,(z-p.z)/p.rz))*Math.min(p.rx,p.rz):-Infinity;
  return Math.max(-plan.roadDistance(x,z),plaza);
}
export function obstacleMargin(plan,venues,x,z){
  let margin=Infinity;for(const v of venues)margin=Math.min(margin,distanceToBox(x,z,v.box));
  for(const d of plan.decor){const dx=x-d.x,dz=z-d.z,c=Math.cos(d.rotation),s=Math.sin(d.rotation),u=dx*c-dz*s,v=dx*s+dz*c;const gap=d.type==='bench'?Math.hypot(Math.max(0,Math.abs(u)-.33),Math.max(0,Math.abs(v)-.14)):Math.hypot(dx,dz)-d.r;margin=Math.min(margin,gap);}return margin;
}

// A ten-node pedestrian graph over existing stone paths and the public plaza.
// It changes no landscape geometry and requires no navigation/physics package.
export function makeStrollNetwork(plan,venues=[],radius=.20){
  const nodes=new Map(),edges=[],adjacency=new Map();if(!plan?.loop?.closed)return {nodes,edges,adjacency,safe:false};
  const length=plan.loop.curve.getLength(),targets=[['park','遊樂園前',.1,1.42],['west','西側步道',-2.6,1.29],['school','學校前',-3.3,-1.35],['library','圖書館前',-.9,-1.34],['exam','考試院前',3.25,-1.13],['east','東側步道',4.15,.62],['front','東側公共區',2.4,1.35]];
  for(const [id,name,x,z]of targets){let distance=0,best=Infinity;for(let i=0;i<1400;i++){const d=i/1400*length,p=plan.loop.curve.getPointAt(d/length),error=Math.hypot(p.x-x,p.z-z);if(error<best){best=error;distance=d;}}nodes.set(id,{id,name,distance,position:plan.loop.curve.getPointAt(distance/length)});}
  const sorted=[...nodes.values()].sort((a,b)=>a.distance-b.distance);
  const add=(id,a,b,span,sampler)=>{
    const edge={id,a,b,length:span,sample(distance){const d=T.MathUtils.clamp(distance,0,span),s=sampler(d);s.position.y=0;s.tangent.y=0;s.tangent.normalize();s.position.addScaledVector(s.tangent,distance-d);return s;}};
    let clearance=Infinity;for(let i=0;i<=Math.ceil(span/.055);i++){const p=edge.sample(span*i/Math.ceil(span/.055)).position;clearance=Math.min(clearance,promenadeMargin(plan,p.x,p.z)-radius,obstacleMargin(plan,venues,p.x,p.z)-radius,whaleProfile(p.x).width-Math.abs(p.z)-radius);}
    if(clearance<.025)return;edge.clearance=clearance;edges.push(edge);for(const key of [a,b]){if(!adjacency.has(key))adjacency.set(key,[]);adjacency.get(key).push(edge);}
  };
  for(let i=0;i<sorted.length;i++){const a=sorted[i],b=sorted[(i+1)%sorted.length],span=mod(b.distance-a.distance,length);add(`loop:${a.id}:${b.id}`,a.id,b.id,span,d=>{const u=mod(a.distance+d,length)/length;return {position:plan.loop.curve.getPointAt(u),tangent:plan.loop.curve.getTangentAt(u)};});}
  const p=plan.plaza,connector=plan.paths.find(p=>p.id==='plaza-connection');
  if(p&&connector){
    nodes.set('plaza',{id:'plaza',name:'中央廣場',position:new T.Vector3(p.x,0,p.z)});
    const points=[nodes.get('park').position.clone(),connector.curve.getPointAt(.25),connector.curve.getPointAt(.65),nodes.get('plaza').position.clone()],curve=new T.CatmullRomCurve3(points);add('plaza-entry','park','plaza',curve.getLength(),d=>({position:curve.getPointAt(d/curve.getLength()),tangent:curve.getTangentAt(d/curve.getLength())}));
    for(const [id,name,sign]of [['plaza-west','廣場西側',-1],['plaza-east','廣場東側',1]]){const position=new T.Vector3(p.x+sign*.60,0,p.z);nodes.set(id,{id,name,position});const line=new T.LineCurve3(nodes.get('plaza').position.clone(),position);add(id,'plaza',id,line.getLength(),d=>({position:line.getPointAt(d/line.getLength()),tangent:line.getTangentAt(0)}));}
  }
  return {nodes,edges,adjacency,safe:edges.filter(e=>e.id.startsWith('loop:')).length===sorted.length&&adjacency.has('plaza'),clearance:Math.min(...edges.map(e=>e.clearance))};
}

export function directedRoute(edge,from){
  const reverse=from===edge.b;
  return {edge,from,to:reverse?edge.a:edge.b,length:edge.length,sampleLoop(distance){const s=edge.sample(reverse?edge.length-distance:distance);if(reverse)s.tangent.negate();return s;}};
}

// Arc-length tables are built once. These are navigation curves on the existing
// paving, not new roads. Two right-hand lanes allow uninterrupted passing.
export function makeContinuousRoutes(plan,venues,network,radius=.20){
  const lane=.238,loop=plan.loop.curve,total=loop.getLength(),park=network.nodes.get('park').distance;
  const clear=p=>Math.min(promenadeMargin(plan,p.x,p.z),obstacleMargin(plan,venues,p.x,p.z),whaleProfile(p.x).width-Math.abs(p.z))-radius;
  function table(points){
    const distances=[0];for(let i=1;i<points.length;i++)distances.push(distances.at(-1)+points[i].distanceTo(points[i-1]));
    return {length:distances.at(-1),points,sample(d){d=T.MathUtils.clamp(d,0,distances.at(-1));let lo=0,hi=distances.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(distances[mid]>d)hi=mid;else lo=mid;}const u=(d-distances[lo])/Math.max(1e-9,distances[hi]-distances[lo]),position=points[lo].clone().lerp(points[hi],u),tangent=points[Math.min(points.length-1,hi+1)].clone().sub(points[Math.max(0,lo-1)]).normalize();return {position,tangent};}};
  }
  const at=(d,sign)=>{const u=mod(d,total)/total,p=loop.getPointAt(u),t=loop.getTangentAt(u).multiplyScalar(sign);p.y=0;p.x+=t.z*lane;p.z-=t.x*lane;return p;};
  const result=[];
  for(const sign of [1,-1]){
    const marks=[...network.nodes.values()].filter(n=>n.distance!==undefined&&n.id!=='park').map(n=>({id:n.id,d:n.distance}));
    marks.push({id:'park-in',d:mod(park-sign*.72,total)},{id:'park-out',d:mod(park+sign*.72,total)});marks.sort((a,b)=>sign*(a.d-b.d));
    const segments=marks.map((from,i)=>{const to=marks[(i+1)%marks.length],span=mod(sign*(to.d-from.d),total),steps=Math.ceil(span/.018),points=Array.from({length:steps+1},(_,j)=>at(from.d+sign*span*j/steps,sign));return {...table(points),id:`lane:${sign}:${from.id}:${to.id}`,from:from.id,to:to.id};});
    const index=marks.findIndex(n=>n.id==='park-in'),straight=segments[index],start=straight.sample(0),end=straight.sample(straight.length),p=plan.plaza;
    // Broad, rounded plaza visit; no dead-end reversal or stationary pivot.
    const a=new T.Vector3(p.x+.238,0,p.z-.32),b=new T.Vector3(p.x-.238,0,p.z-.32),east=new T.Vector3(p.x+.56,0,p.z),bottom=new T.Vector3(p.x,0,p.z+.35),west=new T.Vector3(p.x-.56,0,p.z);
    const first=sign===1?a:b,last=sign===1?b:a,side=sign===1?east:west,other=sign===1?west:east;
    const curves=[new T.CubicBezierCurve3(start.position,start.position.clone().addScaledVector(start.tangent,.58),first.clone().add(new T.Vector3(0,0,-.75)),first),new T.CubicBezierCurve3(first,first.clone().add(new T.Vector3(0,0,.17)),side.clone().add(new T.Vector3(0,0,-.24)),side),new T.CubicBezierCurve3(side,side.clone().add(new T.Vector3(0,0,.24)),bottom.clone().add(new T.Vector3(sign*.32,0,0)),bottom),new T.CubicBezierCurve3(bottom,bottom.clone().add(new T.Vector3(-sign*.32,0,0)),other.clone().add(new T.Vector3(0,0,.24)),other),new T.CubicBezierCurve3(other,other.clone().add(new T.Vector3(0,0,-.24)),last.clone().add(new T.Vector3(0,0,.17)),last),new T.CubicBezierCurve3(last,last.clone().add(new T.Vector3(0,0,-.75)),end.position.clone().addScaledVector(end.tangent,-.58),end.position)];
    const points=[];for(const c of curves){const count=Math.ceil(c.getLength()/.012);for(let j=points.length?1:0;j<=count;j++)points.push(c.getPoint(j/count));}
    const detour={...table(points),id:`plaza:${sign}`,from:'park-in',to:'park-out',plaza:true};
    detour.safe=points.every(p=>clear(p)>.025);const safe=segments.every(s=>s.points.every(p=>clear(p)>.025));
    result.push({sign,segments,detour,index,safe,lane});
  }
  return result;
}
