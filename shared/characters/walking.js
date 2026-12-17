import * as T from '../../libs/three.module.js';
import {distanceToBox} from '../town-landscape.js';
import {makeStrollNetwork,makeContinuousRoutes} from './stroll-network.js';
const DOWN=new T.Vector3(0,-1,0),FORWARD=new T.Vector3(0,0,1);
const TAU=Math.PI*2,STRIDE=.14,SUPPORT=.60,SPEED=.18,LEG_DISTANCE=4.2,RAMP=.65,REST=3.2,STEP=1/60;
const clamp=T.MathUtils.clamp,mod=(n,d)=>((n%d)+d)%d,smooth=t=>{t=clamp(t,0,1);return t*t*t*(10+t*(-15+6*t));},angle=n=>mod(n+Math.PI,TAU)-Math.PI;
const integral=t=>t*t*t-.5*t*t*t*t;
export const WALK_SETTINGS=Object.freeze({speed:SPEED,minSpeed:.15,maxSpeed:.205,stride:STRIDE,support:SUPPORT,restMin:0,restMax:0,radius:.20,personalSpace:.44});

export function routeClearance(plan,venues=[],radius=WALK_SETTINGS.radius){
  if(!plan?.loop?.closed)return {safe:false,reason:'no-loop'};
  let clearance=Infinity;
  for(const p of plan.loop.curve.getSpacedPoints(900)){
    for(const v of venues)clearance=Math.min(clearance,distanceToBox(p.x,p.z,v.box)-radius);
    for(const d of plan.decor){const dx=p.x-d.x,dz=p.z-d.z,c=Math.cos(d.rotation),s=Math.sin(d.rotation),x=dx*c-dz*s,z=dx*s+dz*c;const gap=d.type==='bench'?Math.hypot(Math.max(0,Math.abs(x)-.33),Math.max(0,Math.abs(z)-.14)):Math.hypot(dx,dz)-d.r;clearance=Math.min(clearance,gap-radius);}
  }
  return {safe:clearance>.025&&plan.loop.width>radius*2+.1,clearance};
}


// Same smooth acceleration integral; each resident supplies its own edge length,
// speed and clock. Defaults retain the previous exported helper contract.
export function travelAt(time,{length=LEG_DISTANCE,speed=SPEED,rest=REST}={}){
  const moving=length/speed+RAMP,period=moving+rest,lap=Math.floor(time/period),t=mod(time,period);let distance,velocity;
  if(t>=moving){distance=length;velocity=0;}
  else if(t<RAMP){const u=t/RAMP;distance=speed*RAMP*integral(u);velocity=speed*(3*u*u-2*u*u*u);}
  else if(t>moving-RAMP){const u=(moving-t)/RAMP;distance=length-speed*RAMP*integral(u);velocity=speed*(3*u*u-2*u*u*u);}
  else{distance=speed*(t-RAMP/2);velocity=speed;}
  return {distance:lap*length+distance,speed:velocity,state:t>=moving?'idle':'walking'};
}

function makeRig(anchor,index){
  const model=anchor.children[0];if(!model?.userData.proceduralCharacter)return null;
  const part=name=>model.getObjectByName(name),legs=['left','right'].map(side=>({hip:part(`${side}-hip`),knee:part(`${side}-knee`),ankle:part(`${side}-ankle`),sole:part(`${side}-sole`)}));
  if(legs.some(l=>!l.hip||!l.knee||!l.ankle||!l.sole))return null;
  return {anchor,model,index,base:model.position.clone(),head:part('head'),torso:part('torso'),arms:['left','right'].map(side=>part(`${side}-shoulder`)),elbows:['left','right'].map(side=>part(`${side}-elbow`)),legs,feet:[],reachClamps:0};
}


function random(seed){let state=(seed>>>0)||1;return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};}
function cloneFoot(f){return {...f,position:f.position.clone(),quaternion:f.quaternion.clone()};}
function groundFoot(position,tangent,height,scale,lift=0){
  const p=position.clone(),eps=.002,gx=(height(p.x+eps,p.z)-height(p.x-eps,p.z))/(2*eps),gz=(height(p.x,p.z+eps)-height(p.x,p.z-eps))/(2*eps),up=new T.Vector3(-gx,1,-gz).normalize(),right=new T.Vector3().crossVectors(up,tangent).normalize(),forward=new T.Vector3().crossVectors(right,up).normalize(),q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,forward));p.y=height(p.x,p.z)+.086;
  let correction=0;for(const x of [-.0455,.0455])for(const z of [-.0725,.0725]){const corner=new T.Vector3(x*scale,0,z*scale).applyQuaternion(q).add(p);correction=Math.max(correction,height(corner.x,corner.z)+.086-corner.y);}p.y+=correction+.00015+lift;return {position:p,quaternion:q,support:lift===0,lift,phase:0,distance:0};
}
const yawOf=f=>{const v=FORWARD.clone().applyQuaternion(f.quaternion);return Math.atan2(v.x,v.z);};
function blendFoot(from,to,u,height,scale,lift){const t=smooth(u),p=from.position.clone().lerp(to.position,t),yaw=yawOf(from)+angle(yawOf(to)-yawOf(from))*t;return groundFoot(p,new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),height,scale,lift*Math.sin(Math.PI*u)**2);}
function neutralFoot(r,side,yaw,height,ahead=.028*r.anchor.scale.x){const s=r.anchor.scale.x,p=r.anchor.position.clone();p.x+=Math.cos(yaw)*side*.055*s+Math.sin(yaw)*ahead;p.z-=Math.sin(yaw)*side*.055*s-Math.cos(yaw)*ahead;return groundFoot(p,new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),height,s);}
function resetGait(r){r.gait=r.feet.map(f=>({planted:cloneFoot(f),swing:false,from:null,to:null}));}
function gaitFoot(r,i,height){
  // Preserve the actual planted sole across pauses and changes of route; only
  // a lifted foot interpolates toward a new footprint.
  const offset=r.index*.5+i*.5,cycle=r.distance/r.stride+offset,raw=mod(cycle,1),phase=raw>1-1e-8?0:raw,step=phase===0?Math.round(cycle):Math.floor(cycle),state=r.gait[i],side=i===0?-1:1;
  if(phase<SUPPORT){if(state.swing){state.planted=cloneFoot(state.to);state.swing=false;}const f=cloneFoot(state.planted);f.support=true;f.phase=phase;return f;}
  if(!state.swing){const d=(step+1-offset)*r.stride+r.stride*SUPPORT/2,s=r.route.sampleLoop(d);s.position.x+=s.tangent.z*side*.055*r.anchor.scale.x;s.position.z-=s.tangent.x*side*.055*r.anchor.scale.x;state.from=cloneFoot(state.planted);state.to=groundFoot(s.position,s.tangent,height,r.anchor.scale.x);state.to.distance=++r.plantSerial;state.swing=true;}
  const u=(phase-SUPPORT)/(1-SUPPORT),f=blendFoot(state.from,state.to,u,height,r.anchor.scale.x,.013);f.support=false;f.phase=phase;f.distance=state.to.distance;return f;
}

function solveLeg(rig,leg,foot){
  const {anchor,model}=rig,scale=anchor.scale.x,inv=anchor.quaternion.clone().invert();
  const target=foot.position.clone().sub(new T.Vector3(0,-.064,.028).multiplyScalar(scale).applyQuaternion(foot.quaternion)).sub(anchor.position).applyQuaternion(inv).divideScalar(scale).sub(model.position);
  const delta=target.sub(leg.hip.position),l1=.119,l2=.103,d=delta.length(),length=clamp(d,.018,l1+l2-.00001);if(d>l1+l2+.0001)rig.reachClamps++;
  const direction=delta.normalize(),hint=FORWARD.clone().addScaledVector(direction,-FORWARD.dot(direction)).normalize();
  const a=(l1*l1-l2*l2+length*length)/(2*length),bend=Math.sqrt(Math.max(0,l1*l1-a*a)),knee=direction.clone().multiplyScalar(a).addScaledVector(hint,bend),end=direction.clone().multiplyScalar(length);
  const upper=new T.Quaternion().setFromUnitVectors(DOWN,knee.clone().normalize()),lower=new T.Quaternion().setFromUnitVectors(DOWN,end.sub(knee).normalize());
  leg.hip.quaternion.copy(upper);leg.knee.quaternion.copy(upper).invert().multiply(lower);
  leg.ankle.quaternion.copy(lower).invert().multiply(inv.multiply(foot.quaternion));
}


function poseRig(r,height,elapsed,partner,shadow){
  const {anchor,model,index}=r,phase=(r.distance/(r.stride||STRIDE)+index*.5)*TAU,weight=clamp(r.speed/SPEED,0,1.15);
  model.position.copy(r.base);model.position.y-=.013/anchor.scale.x+.003/anchor.scale.x*(.5-.5*Math.cos(phase*2))*weight;
  for(let i=0;i<2;i++){const f=r.feet[i],local=f.position.clone().sub(new T.Vector3(0,-.064,.028).multiplyScalar(anchor.scale.x).applyQuaternion(f.quaternion)).sub(anchor.position).applyQuaternion(anchor.quaternion.clone().invert()).divideScalar(anchor.scale.x),hip=r.legs[i].hip.position,dx=local.x-model.position.x-hip.x,dz=local.z-model.position.z-hip.z,reach=.220;model.position.y=Math.min(model.position.y,local.y-hip.y+Math.sqrt(Math.max(.0001,reach*reach-dx*dx-dz*dz)));}
  r.legs.forEach((leg,i)=>solveLeg(r,leg,r.feet[i]));
  r.arms.forEach((arm,i)=>{const opposite=i===0?1:-1;arm.rotation.x=opposite*Math.cos(phase)*.30*weight+.025*Math.sin(elapsed*1.5+index)*(1-weight);arm.rotation.z=opposite*-.12+.014*Math.sin(phase+Math.PI*i)*weight;r.elbows[i].rotation.x=-.16-.075*(.5+.5*Math.sin(phase+Math.PI*i))*weight;});
  r.torso.rotation.z=.018*Math.sin(phase)*weight;r.torso.position.y=.32+.0015*Math.sin(elapsed*2+r.idlePhase)*(1-weight);
  const stationary=!['walking','stopping','turning'].includes(r.state),near=partner&&Math.hypot(partner.anchor.position.x-anchor.position.x,partner.anchor.position.z-anchor.position.z)<1.65;
  const gaze=stationary&&near&&!r.greeting?clamp(angle(Math.atan2(partner.anchor.position.x-anchor.position.x,partner.anchor.position.z-anchor.position.z)-anchor.rotation.y),-.36,.36):0;
  const headTarget=r.greeting&&!r.greeting.textOnly?0:gaze+.045*Math.sin(elapsed*.75+r.idlePhase)*(.3+.7*(1-weight))+(r.state==='looking'?.13*Math.sin(elapsed*.65+r.idlePhase):0),poseDelta=Math.max(0,elapsed-(r.lastPoseTime??elapsed));r.lastPoseTime=elapsed;r.head.rotation.y=T.MathUtils.damp(r.head.rotation.y,headTarget,6,poseDelta);r.head.rotation.z=.018*Math.sin(elapsed*1.1+r.idlePhase);
  const nod=!r.greeting?.textOnly&&r.greeting?.phase==='hold'&&r.greeting.holdElapsed<1.8?.13*Math.sin(Math.PI*r.greeting.holdElapsed/.6)**2*Math.min(1,(1.8-r.greeting.holdElapsed)/.3):0;r.head.rotation.x=T.MathUtils.damp(r.head.rotation.x,nod,9,poseDelta);
  if(shadow)shadow.position.set(anchor.position.x,height(anchor.position.x,anchor.position.z)+.022,anchor.position.z);
}
// Only a short queue is retained. Gait distance never resets at a junction:
// planted feet and their next footprints use the same continuous path sampler.
function sampleJourney(r,distance){
  let segment=r.queue.find(s=>distance<=s.end+1e-9)||r.queue.at(-1);
  if(distance>segment.end){let start=segment.end,index=(segment.index+1)%r.atlas.segments.length;for(let guard=0;guard<64;guard++){const path=r.atlas.segments[index];if(distance<=start+path.length)return path.sample(distance-start);start+=path.length;index=(index+1)%r.atlas.segments.length;}}
  return segment.path.sample(distance-segment.start);
}
function plazaAvailable(r,actors,start){
  const detour=r.atlas.detour;if(!detour.safe||actors.some(o=>o!==r&&o.reservation!==undefined&&o.distance<o.reservation+.65))return false;
  // Conservatively reserve the entire visit, including its approach/exit. The
  // other resident may move anywhere up to maxSpeed over this interval. If its
  // committed route could enter the visit's envelope, take the ring instead.
  const horizon=(Math.max(0,start-r.distance)+detour.length+.75)/WALK_SETTINGS.minSpeed;
  for(const other of actors){if(other===r||!other.queue.length)continue;for(let d=0;d<=horizon*WALK_SETTINGS.maxSpeed+.06;d+=.055){const p=sampleJourney(other,other.distance+d).position;if(detour.points.some((q,i)=>i%4===0&&p.distanceTo(q)<.62))return false;}}
  return true;
}
function appendJourney(r,actors,allowVisit=true){
  const last=r.queue.at(-1),index=last?(last.index+1)%r.atlas.segments.length:r.initialIndex,start=last?.end||0;let path=r.atlas.segments[index];
  if(index===r.atlas.index&&allowVisit&&r.rng()<.68&&plazaAvailable(r,actors,start)){path=r.atlas.detour;r.reservation=start+path.length;}
  r.queue.push({path,index,start,end:start+path.length});
}
function advance(r,dt,actors,height){
  while(r.queue.at(-1).end-r.distance<.9)appendJourney(r,actors);
  r.speed=T.MathUtils.damp(r.speed,r.wantedSpeed,1.4,dt);r.state='walking';r.distance+=r.speed*dt;r.totalDistance=r.distance;
  while(r.queue.length>1&&r.queue[0].end<r.distance-.35)r.queue.shift();
  const segment=r.queue.find(s=>r.distance<s.end)||r.queue.at(-1);
  if(segment!==r.current){r.current=segment;r.node=segment.path.from;r.destination=segment.path.to;r.journeys++;r.visits[r.node]=(r.visits[r.node]||0)+1;r.wantedSpeed=.15+r.rng()*.055;}
  const s=sampleJourney(r,r.distance);r.anchor.position.set(s.position.x,height(s.position.x,s.position.z)+.086,s.position.z);r.anchor.rotation.y+=angle(Math.atan2(s.tangent.x,s.tangent.z)-r.anchor.rotation.y)*(1-Math.exp(-12*dt));r.feet=r.legs.map((_,i)=>gaitFoot(r,i,height));
}
function tickGreeting(r,dt){const g=r.greeting;if(g&&(g.cancelled||(g.holdElapsed+=dt)>=g.duration))r.greeting=null;}
export function createTownWalkers({display,plan,height,venues=[],shadows=[],seed=Math.floor(Math.random()*4294967296)}){
  const clearance=routeClearance(plan,venues),network=clearance.safe?makeStrollNetwork(plan,venues,WALK_SETTINGS.radius):null,atlases=network?.safe?makeContinuousRoutes(plan,venues,network,WALK_SETTINGS.radius):[],rigs=display.children.map(makeRig).filter(Boolean),enabled=clearance.safe&&network?.safe&&atlases.length===2&&atlases.every(a=>a.safe)&&rigs.length===display.children.length&&rigs.length===2;
  let elapsed=0,accumulator=0;const controller={enabled:!!enabled,clearance,network,rigs,actors:rigs,elapsed:0,state:enabled?'walking':'static',distance:0,speed:0,seed,
    get greeting(){return rigs.find(r=>r.greeting)?.greeting||null;},
    requestGreeting(id,{duration=5}={}){const r=rigs.find(r=>r.anchor.userData.characterId===id);if(!enabled||!r||controller.greeting)return false;r.greeting={id,phase:'hold',duration:clamp(duration,4,6),holdElapsed:0,textOnly:true,cancelled:false};return true;},
    cancelGreeting(){for(const r of rigs)r.greeting=null;},
    parkGreeting(){controller.cancelGreeting();},
    update(dt,{reduced=false}={}){
      if(!enabled)return;const delta=clamp(Number.isFinite(dt)?dt:0,0,.1);
      if(reduced){for(const r of rigs)tickGreeting(r,delta);controller.state='reduced';return;}accumulator+=delta;
      while(accumulator+1e-10>=STEP){accumulator-=STEP;elapsed+=STEP;for(const r of rigs){advance(r,STEP,rigs,height);tickGreeting(r,STEP);}}
      for(const r of rigs)poseRig(r,height,elapsed,rigs.find(other=>other!==r),shadows[r.index]);display.updateMatrixWorld(true);
      controller.elapsed=elapsed;controller.distance=rigs.reduce((n,r)=>n+r.totalDistance,0)/rigs.length;controller.speed=rigs.reduce((n,r)=>n+r.speed,0)/rigs.length;controller.state='walking';
    }
  };
  if(enabled){rigs.forEach((r,i)=>{r.rng=random((seed^(i?0x9E3779B9:0x85EBCA6B))>>>0);r.atlas=atlases[i];r.initialIndex=r.atlas.segments.findIndex(s=>s.from===(i?'front':'park-out'));r.queue=[];r.distance=0;r.stride=STRIDE;r.plantSerial=0;r.totalDistance=0;r.journeys=0;r.visits={};r.rests=[];r.idlePhase=r.rng()*TAU;r.speed=r.wantedSpeed=.15+r.rng()*.055;appendJourney(r,rigs,false);r.route={sampleLoop:d=>sampleJourney(r,d),get edge(){return {id:r.current?.path.id||r.queue[0].path.id};}};const s=sampleJourney(r,0),yaw=Math.atan2(s.tangent.x,s.tangent.z);r.anchor.position.set(s.position.x,height(s.position.x,s.position.z)+.086,s.position.z);r.anchor.rotation.y=yaw;r.feet=[-1,1].map((side,j)=>neutralFoot(r,side,yaw,height,(SUPPORT/2-mod(i*.5+j*.5,1))*STRIDE));resetGait(r);r.state='walking';});controller.update(0);}
  return controller;
}
