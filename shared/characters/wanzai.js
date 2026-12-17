import * as THREE from '../../libs/three.module.js';
import {IP_COLORS as C,baseRig,face,hairCap,patch,conformHair,loft,limbs,ellipse,clayTube,compactRig} from './figure-art.js';

function ponytail(art,parent,sign){
  const g=new THREE.Group();g.name=sign<0?'left-short-ponytail':'right-short-ponytail';g.position.set(sign*.214,.112,-.028);parent.add(g);
  const path=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(sign*.065,-.013,-.015),new THREE.Vector3(sign*.093,-.073,-.031),new THREE.Vector3(sign*.082,-.126,-.014)]);
  const geo=art.geo(`ip-short-ponytail:${sign}`,()=>{const positions=[],indices=[],rings=18,sides=16;for(let i=0;i<=rings;i++){const t=i/rings,p=path.getPoint(t),d=path.getTangent(t),u=new THREE.Vector3(-d.y,d.x,0).normalize(),v=new THREE.Vector3().crossVectors(d,u).normalize(),r=.009+.049*Math.sin(Math.PI*Math.pow(t,.6))*(1-t*.34);for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2,q=p.clone().addScaledVector(u,Math.cos(a)*r).addScaledVector(v,Math.sin(a)*r*.75);positions.push(...q.toArray());if(i<rings&&j<sides){const k=i*(sides+1)+j,n=k+sides+1;indices.push(k,k+1,n,k+1,n+1,n);}}}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;});art.mesh(g,geo,art.mat(C.girlHair,{side:THREE.DoubleSide}));
  const tie=art.mesh(g,art.geo('ip-ponytail-tie',()=>new THREE.TorusGeometry(.038,.009,7,20)),C.red,sign*.012,-.004,.001);tie.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),path.getTangent(0));
  for(const offset of [-.022,.022])clayTube(art,g,[[sign*.045,-.015,.027+offset*.2],[sign*.075,-.06,.008+offset*.4],[sign*.079,-.10,-.009]],.003,C.girlHairLight,`ponytail-groove:${sign}:${offset}`);
}
export function createWanzai(art){
  const {root,torso,head}=baseRig('wanzai');root.userData.displayName='丸仔';root.userData.features={hair:'golden-brown-straight-bangs',ponytails:2,ponytailStyle:'short-left-and-right',top:'yellow',overall:'red-pinafore'};
  face(art,head,{girl:true});hairCap(art,head,'wanzai',C.girlHair);
  conformHair(art,patch(art,head,'girl-straight-bangs',[[-.204,.19],[-.171,.268],[-.085,.314],[.044,.325],[.163,.276],[.207,.196],[.194,.155],[.139,.155],[.13,.171],[.126,.155],[.075,.155],[.067,.169],[.061,.154],[.012,.154],[.003,.169],[-.003,.154],[-.052,.154],[-.061,.171],[-.069,.154],[-.12,.154],[-.13,.17],[-.137,.154],[-.19,.154]],.038,C.girlHair,.131),'wanzai',.038);
  for(const sign of [-1,1])ponytail(art,head,sign);
  loft(art,torso,'girl-yellow-top',[[-.044,.101,.068],[.01,.113,.077],[.157,.112,.074],[.228,.106,.066],[.263,.063,.051]],C.yellow);
  ellipse(art,torso,0,.289,0,.043,.037,.040,C.skin);
  loft(art,torso,'girl-overall-skirt',[[-.100,.151,.095],[-.085,.151,.095],[.022,.125,.083],[.070,.104,.076]],C.red);
  art.box(torso,0,.103,.075,.143,.161,.024,C.red);
  for(const sign of [-1,1]){clayTube(art,torso,[[sign*.063,.062,.095],[sign*.067,.181,.074],[sign*.073,.239,.030],[sign*.073,.20,-.060],[sign*.063,.065,-.080]],.013,C.red,`overall-strap:${sign}`);ellipse(art,torso,sign*.064,.159,.094,.010,.010,.004,'#E6C269');}
  art.box(torso,0,.059,.096,.079,.055,.009,'#AB4D49');clayTube(art,torso,[[-.033,.059,.103],[0,.044,.108],[.033,.059,.103]],.003,'#D98471','overall-pocket-stitch');
  limbs(art,root,torso,{girl:true});return compactRig(art,root);
}
