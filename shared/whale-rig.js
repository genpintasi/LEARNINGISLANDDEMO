import * as T from '../libs/three.module.js';
// Internal joints deform one body-to-fluke surface. The town is outside their
// influence (x >= -7.4 has root-only weights) and keeps its original ground.
export function createWhaleSkin(geometry,material){
  const mesh=new T.SkinnedMesh(geometry,material),root=new T.Bone(),base=new T.Bone(),middle=new T.Bone(),tip=new T.Bone();root.name='whale-stable-town-root';base.name='flexible-peduncle';middle.name='double-fluke-tail';tip.name='fluke-tip-wave';base.position.x=-7.4;middle.position.x=-3.4;tip.position.x=-2.2;root.add(base);base.add(middle);middle.add(tip);mesh.add(root);mesh.bind(new T.Skeleton([root,base,middle,tip]));
  for(const [bone,amplitude,phase]of [[base,.014,.35],[middle,.022,.70],[tip,.018,1.1]])bone.userData.motion={axis:'z',amplitude,speed:.54,phase};mesh.castShadow=true;mesh.receiveShadow=false;mesh.frustumCulled=false;return mesh;
}
