import * as THREE from '../libs/three.module.js';

export function islandFramingPoints(island,whaleModel,nodes){
  island.updateMatrixWorld(true);const inverse=island.matrixWorld.clone().invert(),points=[];
  whaleModel?.traverse(n=>{if(!n.isMesh)return;const a=n.geometry.getAttribute('position'),matrix=inverse.clone().multiply(n.matrixWorld);for(let i=0;i<a.count;i+=2){const p=new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(matrix);points.push(p.clone().add(new THREE.Vector3(0,.32,0)),p.clone().add(new THREE.Vector3(0,-.32,0)));}});
  for(const node of nodes.values()){const box=new THREE.Box3().setFromObject(node).applyMatrix4(inverse);for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y+.35])for(const z of [box.min.z,box.max.z])points.push(new THREE.Vector3(x,y,z));}
  return points;
}

// Fit the actual silhouette into an art-directed safe area. No fixed minimum
// distance: a wide canvas can bring the town forward instead of leaving it tiny.
export function fitIslandView(points,aspect=1,fov=38,viewDirection){
  const direction=(viewDirection?.clone()||new THREE.Vector3(.55,1.1,2.05)).normalize();
  if(Math.hypot(direction.x,direction.z)<1e-4){direction.z=1e-4;direction.normalize();}
  const right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),direction).normalize();
  const up=new THREE.Vector3().crossVectors(direction,right).normalize();
  const box=new THREE.Box3().setFromPoints(points),center=box.getCenter(new THREE.Vector3());
  const bounds=aspect>=1.6?{left:.14,right:.96,top:.16,bottom:.94}:{left:.04,right:.96,top:.25,bottom:.87};
  const tanV=Math.tan(THREE.MathUtils.degToRad(fov/2)),tanH=tanV*Math.max(.2,aspect);
  const cloud=points.map(p=>{const v=p.clone().sub(center);return [v.dot(right),v.dot(up),v.dot(direction)];});
  const left=2*bounds.left-1,rightEdge=2*bounds.right-1,top=1-2*bounds.top,bottom=1-2*bounds.bottom;
  const range=distance=>{
    let minR=-Infinity,maxR=Infinity,minU=-Infinity,maxU=Infinity;
    for(const [x,y,z]of cloud){const depth=distance-z;if(depth<=.1)return null;minR=Math.max(minR,x-rightEdge*tanH*depth);maxR=Math.min(maxR,x-left*tanH*depth);minU=Math.max(minU,y-top*tanV*depth);maxU=Math.min(maxU,y-bottom*tanV*depth);}
    return minR<=maxR&&minU<=maxU?{r:(minR+maxR)/2,u:(minU+maxU)/2}:null;
  };
  let low=0,high=Math.max(10,box.getSize(new THREE.Vector3()).length()*2);
  while(!range(high))high*=2;
  for(let i=0;i<40;i++){const middle=(low+high)/2;if(range(middle))high=middle;else low=middle;}
  const distance=high*1.006,offset=range(distance),target=center.clone().addScaledVector(right,offset.r).addScaledVector(up,offset.u);
  return {target,position:target.clone().addScaledVector(direction,distance),distance,bounds};
}

export function zoomLimits(homeDistance){
  return {minDistance:Math.max(7.5,Math.min(12,homeDistance*.38)),maxDistance:homeDistance*1.18};
}
