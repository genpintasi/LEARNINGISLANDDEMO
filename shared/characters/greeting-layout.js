import * as T from '../../libs/three.module.js';
export const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
export function placeGreeting({x,y,width,height,viewport,blocked=[],symbols=[]}){
  const margin=10,gap=18,candidates=[[x-width/2,y-height-gap],[x-width-20,y-height-gap],[x+20,y-height-gap],[x-width-22,y-height/2],[x+22,y-height/2]];
  let best=null,score=Infinity;for(const [cx,cy]of candidates){const left=Math.max(margin,Math.min(viewport.width-width-margin,cx)),top=Math.max(margin,Math.min(viewport.height-height-margin,cy)),box={left,top,right:left+width,bottom:top+height};if(box.right>viewport.width-margin||box.bottom>viewport.height-margin||blocked.some(b=>overlaps(box,b)))continue;const cost=symbols.reduce((sum,b)=>sum+Math.max(0,Math.min(box.right,b.right)-Math.max(box.left,b.left))*Math.max(0,Math.min(box.bottom,b.bottom)-Math.max(box.top,b.top)),0);if(cost<score){best=box;score=cost;}if(!cost)break;}
  return best;
}
export function characterPoint(anchor,height=.23){return anchor.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,height,0));}
export function characterVisible(anchor,camera,occluders){
  const origin=camera.getWorldPosition(new T.Vector3()),point=characterPoint(anchor,.30),direction=point.sub(origin),distance=direction.length(),ray=new T.Raycaster(origin,direction.normalize(),.01,distance-.035);return !ray.intersectObjects(occluders,true).length;
}
// The small proxy stays independent of skinning and future formal model meshes.
// Touch may use a 44 CSS px target, but never steals an occluding venue tap.
export function pickCharacter({anchors,camera,occluders=[],rect,clientX,clientY,touch=false}){
  camera.updateMatrixWorld();const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2),camera);
  const obstruction=ray.intersectObjects(occluders,true)[0];let best=null;
  for(const anchor of anchors){const p=characterPoint(anchor,0),h=anchor.userData.targetHeight||.44,box=new T.Box3(new T.Vector3(p.x-.13,p.y-.01,p.z-.13),new T.Vector3(p.x+.13,p.y+h,p.z+.13)),hit=ray.ray.intersectBox(box,new T.Vector3()),distance=hit?ray.ray.origin.distanceTo(hit):Infinity;
    if(!characterVisible(anchor,camera,occluders))continue;
    if(hit&&(!obstruction||obstruction.distance>distance-.01)){if(!best||distance<best.distance)best={anchor,distance};continue;}
    if(touch&&!obstruction?.object.userData.buildingId){const v=characterPoint(anchor,h*.5).project(camera),x=rect.left+(v.x*.5+.5)*rect.width,y=rect.top+(-v.y*.5+.5)*rect.height;if(v.z>-1&&v.z<1&&Math.hypot(x-clientX,y-clientY)<=22){const d=camera.position.distanceTo(p);if(!best||d<best.distance)best={anchor,distance:d};}}
  }
  return best?.anchor||null;
}
