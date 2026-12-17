import * as THREE from '../../libs/three.module.js';
import {IP_COLORS as C,baseRig,face,hairCap,patch,conformHair,loft,limbs,ellipse,clayTube,compactRig} from './figure-art.js';

export function createDouzai(art){
  const {root,torso,head}=baseRig('douzai');root.userData.displayName='豆仔';root.userData.features={hair:'deep-green-short-zigzag',outfit:'blue-sports-jersey',jerseyNumber:'15',numberGeometry:'beveled-extrusion',hat:false};
  face(art,head);hairCap(art,head,'douzai',C.boyHair);
  conformHair(art,patch(art,head,'boy-zigzag-hair',[[-.212,.157],[-.226,.248],[-.177,.244],[-.160,.326],[-.110,.287],[-.065,.365],[-.020,.310],[.035,.355],[.071,.298],[.130,.337],[.157,.274],[.205,.285],[.218,.178],[.174,.169],[.128,.132],[.082,.175],[.028,.137],[-.029,.176],[-.088,.141],[-.14,.185],[-.18,.153]],.052,C.boyHair,.122),'douzai',.052);
  for(const x of [-.13,-.035,.07])clayTube(art,head,[[x,.248,.167],[x+.015,.273,.155],[x+.024,.284,.14]],.0035,C.boyHairLight,`boy-hair-ridge:${x}`);
  loft(art,torso,'boy-jersey',[[-.029,.102,.068],[-.012,.114,.076],[.145,.117,.076],[.228,.110,.070],[.262,.068,.056]],C.blue);
  ellipse(art,torso,0,.292,0,.043,.039,.041,C.skin);
  const collar=art.mesh(torso,art.geo('ip-jersey-collar',()=>new THREE.TorusGeometry(.064,.008,7,32)),C.blueDark,0,.263,0,1,1,.83);collar.rotation.x=Math.PI/2;
  for(const sign of [-1,1])clayTube(art,torso,[[sign*.098,.223,.052],[sign*.11,.17,.069],[sign*.11,.12,.071]],.006,C.cream,`jersey-piping:${sign}`);
  const numbers=new THREE.Group();numbers.name='jersey-number-15';numbers.userData.keepPart=true;numbers.userData.text='15';torso.add(numbers);
  const one=patch(art,numbers,'digit-1',[[-.078,.173],[-.057,.194],[-.037,.194],[-.037,.071],[-.016,.071],[-.016,.052],[-.084,.052],[-.084,.071],[-.059,.071],[-.059,.162],[-.078,.147]],.007,'#FFFFFF',.077);one.name='digit-1';
  const five=patch(art,numbers,'digit-5',[[.003,.194],[.079,.194],[.079,.173],[.025,.173],[.023,.139],[.058,.141],[.083,.125],[.088,.092],[.075,.062],[.055,.052],[.001,.052],[.001,.074],[.049,.074],[.062,.085],[.063,.108],[.052,.119],[.003,.119]],.007,'#FFFFFF',.077);five.name='digit-5';
  limbs(art,root,torso);return compactRig(art,root);
}
