import * as THREE from '../../libs/three.module.js';
import {createDouzai} from './douzai.js';
import {createWanzai} from './wanzai.js';

// Formal GLB/GLTF can replace either source without changing venues or schema.
// Assets must be local assets/... paths handled by the existing ModelLoader.
export const CHARACTER_CONFIG=Object.freeze([
  Object.freeze({id:'douzai',name:'豆仔',model:'',height:.44,x:-.18,z:2.18,yaw:.20}),
  Object.freeze({id:'wanzai',name:'丸仔',model:'',height:.44,x:.38,z:2.18,yaw:.10})
]);
export {createDouzai,createWanzai};

export function fitFigureFeet(anchor,height,offset=.086){
  anchor.updateMatrixWorld(true);const model=anchor.children[0],base=height(anchor.position.x,anchor.position.z)+offset;anchor.position.y=base;anchor.updateMatrixWorld(true);
  if(model.userData.proceduralCharacter){
    for(const side of ['left','right']){const sole=model.getObjectByName(`${side}-sole`),hip=model.getObjectByName(`${side}-hip`);const box=new THREE.Box3().setFromObject(sole),samples=[];for(const x of [box.min.x,box.max.x])for(const z of [box.min.z,box.max.z])samples.push(height(x,z)+offset);const delta=Math.max(...samples)-box.min.y;hip.position.y+=delta/anchor.scale.y;}
  }else{
    const box=new THREE.Box3().setFromObject(model),samples=[];for(const x of [box.min.x,box.max.x])for(const z of [box.min.z,box.max.z])samples.push(height(x,z)+offset);anchor.position.y+=Math.max(...samples)-box.min.y;
  }
  anchor.updateMatrixWorld(true);
}
export async function createCharacterDisplay({art,loader,height,config=CHARACTER_CONFIG}={}){
  const display=new THREE.Group();display.name='brand-IP-static-display';display.userData.staticDisplay=true;
  for(const c of config){
    const fallback=()=>c.id==='douzai'?createDouzai(art):createWanzai(art),model=c.model?await loader.load(c.model,fallback):fallback();model.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
    const anchor=new THREE.Group();anchor.name=`character:${c.id}`;anchor.userData.characterId=c.id;anchor.userData.targetHeight=c.height;anchor.userData.sourceModel=c.model;anchor.position.set(c.x,0,c.z);anchor.rotation.y=c.yaw;
    const scale=c.height/Math.max(.01,size.y);anchor.scale.setScalar(scale);model.position.sub(new THREE.Vector3((bounds.min.x+bounds.max.x)/2,bounds.min.y,(bounds.min.z+bounds.max.z)/2));anchor.add(model);display.add(anchor);fitFigureFeet(anchor,height);
  }
  return display;
}
