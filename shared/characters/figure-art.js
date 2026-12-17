import * as THREE from '../../libs/three.module.js';
import {addSoftLimbs} from './soft-limbs.js';

export const IP_COLORS=Object.freeze({skin:'#F6DDC8',skinLight:'#FBE9D9',skinShade:'#DFC0AB',cheek:'#E9A6A0',boyHair:'#345F49',boyHairLight:'#47705A',blue:'#438BB9',blueDark:'#315F7C',girlHair:'#A78532',girlHairLight:'#BE9A48',yellow:'#EAC84F',red:'#BE5650',cream:'#F7F0DE',ink:'#493E32'});
export function joint(parent,name,x=0,y=0,z=0){const g=new THREE.Group();g.name=name;g.position.set(x,y,z);g.userData.characterJoint=true;parent.add(g);return g;}
export function ellipse(art,parent,x,y,z,rx,ry,rz,color){const radius=Math.max(rx,ry,rz),segments=radius>.17?[32,24]:radius>.055?[16,12]:radius>.012?[12,8]:[8,6];return art.mesh(parent,art.geo(`ip-ellipsoid:${segments}`,()=>new THREE.SphereGeometry(1,...segments)),color===IP_COLORS.skin?art.mat(color,{roughness:.88,emissive:IP_COLORS.skinShade,emissiveIntensity:.045}):color,x,y,z,rx,ry,rz);}
export function clayTube(art,parent,points,r,color,key){return art.mesh(parent,art.geo(`ip-tube:${key}`,()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),24,r,7,false)),color);}
export function patch(art,parent,key,points,depth,color,z=0){const s=new THREE.Shape();s.moveTo(...points[0]);for(const p of points.slice(1))s.lineTo(...p);s.closePath();return art.extrude(parent,`ip-patch:${key}`,s,depth,color,0,0,z,/hair|bangs/.test(key)?.006:.004);}
export function conformHair(art,mesh,key,depth){
  mesh.geometry=art.geo(`ip-curved-hair:${key}`,()=>{
    const source=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone(),a=source.getAttribute('position');let triangles=[];
    for(let i=0;i<a.count;i+=3)triangles.push([0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(a,i+j)));
    for(let pass=0;pass<2;pass++){const out=[];for(const [p,q,r]of triangles){const pq=p.clone().lerp(q,.5),qr=q.clone().lerp(r,.5),rp=r.clone().lerp(p,.5);out.push([p,pq,rp],[pq,q,qr],[rp,qr,r],[pq,qr,rp]);}triangles=out;}
    const positions=[],indices=[],vertices=new Map();for(const triangle of triangles)for(const raw of triangle){const p=raw.clone(),surface=.190*Math.sqrt(Math.max(0,1-(p.x/.235)**2-((p.y-.081)/.267)**2));p.z=(p.z-depth/2)*.8+surface+.002-mesh.position.z;const key=p.toArray().map(x=>x.toFixed(6)).join(',');if(!vertices.has(key)){vertices.set(key,positions.length/3);positions.push(...p.toArray());}indices.push(vertices.get(key));}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();source.dispose();return geometry;
  });return mesh;
}
export function loft(art,parent,key,rows,color){
  const geometry=art.geo(`ip-loft:${key}`,()=>{const positions=[],indices=[],sides=32;for(let i=0;i<rows.length;i++){const [y,rx,rz]=rows[i];for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2;positions.push(rx*Math.cos(a),y,rz*Math.sin(a));if(i<rows.length-1&&j<sides){const k=i*(sides+1)+j,n=k+sides+1;indices.push(k,n,k+1,k+1,n,n+1);}}}for(const [row,flip]of [[0,true],[rows.length-1,false]]){const center=positions.length/3;positions.push(0,rows[row][0],0);for(let j=0;j<sides;j++){const k=row*(sides+1)+j;indices.push(center,flip?k:k+1,flip?k+1:k);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;});return art.mesh(parent,geometry,color);
}
export function hairCap(art,parent,kind,color){
  const geometry=art.geo(`ip-hair-cap:${kind}`,()=>{const positions=[],indices=[],rings=16,sides=48;for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2,front=Math.max(0,Math.sin(a)),edge=1.83-.64*front,theta=i/rings*edge,crest=kind==='douzai'?.012*Math.pow(Math.sin(theta),2)*(1+Math.cos(a*8)):0;positions.push((.224+crest)*Math.sin(theta)*Math.cos(a),.081+(.249+crest)*Math.cos(theta),(.189+crest)*Math.sin(theta)*Math.sin(a));if(i<rings&&j<sides){const k=i*(sides+1)+j,n=k+sides+1;indices.push(k,k+1,n,k+1,n+1,n);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;});return art.mesh(parent,geometry,color);
}
export function face(art,head,{girl=false}={}){
  const C=IP_COLORS;
  ellipse(art,head,0,.08,0,.217,.225,.180,C.skin);
  for(const sign of [-1,1]){
    ellipse(art,head,sign*.210,.067,-.003,.039,.047,.037,C.skin);ellipse(art,head,sign*.230,.066,.020,.012,.023,.006,C.skinShade);
    ellipse(art,head,sign*.077,.108,.169,girl?.043:.036,girl?.052:.043,.012,C.cream);
    ellipse(art,head,sign*.072,.107,.181,girl?.023:.020,girl?.034:.029,.009,C.ink);
    ellipse(art,head,sign*.072-.007,.123,.189,.007,.009,.003,'#FFFFFF');
    const blush=art.geo(`ip-soft-blush:${sign}`,()=>{const positions=[],colors=[],indices=[],skin=new THREE.Color(C.skin),pink=new THREE.Color(C.cheek),rings=7,sides=28;for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){const r=i/rings,a=j/sides*Math.PI*2,x=sign*.133+Math.cos(a)*.036*r,y=.046+Math.sin(a)*.023*r,z=.180*Math.sqrt(Math.max(0,1-(x/.217)**2-((y-.08)/.225)**2))+.0008,c=skin.clone().lerp(pink,.70*(1-r*r)**2);positions.push(x,y,z);colors.push(c.r,c.g,c.b);if(i<rings&&j<sides){const k=i*(sides+1)+j,n=k+sides+1;indices.push(k,n,k+1,k+1,n,n+1);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;});const cheek=art.mesh(head,blush,art.mat('#FFFFFF',{vertexColors:true,roughness:.88,emissive:C.skinShade,emissiveIntensity:.045}));cheek.name='feathered-blush';
    clayTube(art,head,[[sign*.048,.173,.158],[sign*.078,.182,.154],[sign*.106,.173,.147]],.005,girl?C.girlHair:C.boyHair,`${girl?'girl':'boy'}-brow:${sign}`);
    if(girl)for(let i=0;i<2;i++)clayTube(art,head,[[sign*(.101+i*.012),.134,.178],[sign*(.114+i*.012),.146,.173]],.0035,C.ink,`girl-lash:${sign}:${i}`);
  }
  ellipse(art,head,0,.064,.178,.018,.024,.019,C.skin);
  if(girl)clayTube(art,head,[[-.038,.017,.174],[0,.002,.181],[.039,.019,.174]],.0055,'#9B7651','girl-smile');
  else{
    const smile=new THREE.Shape();smile.moveTo(-.047,.024);smile.quadraticCurveTo(0,.006,.047,.024);smile.quadraticCurveTo(.030,-.024,0,-.026);smile.quadraticCurveTo(-.030,-.024,-.047,.024);art.extrude(head,'ip-boy-smile',smile,.006,'#9B674D',0,0,.173,.002);
    const tooth=new THREE.Shape();tooth.moveTo(-.036,.018);tooth.quadraticCurveTo(0,.006,.036,.018);tooth.lineTo(.028,.004);tooth.quadraticCurveTo(0,-.002,-.028,.004);tooth.closePath();art.extrude(head,'ip-boy-teeth',tooth,.003,C.cream,0,0,.181,.001);
  }
}
export function limbs(art,root,torso,{girl=false}={}){
  const C=IP_COLORS;
  for(const [side,sign]of [['left',-1],['right',1]]){
    const shoulder=joint(torso,`${side}-shoulder`,sign*.119,.221,0);shoulder.rotation.z=sign*.12;
    if(girl)ellipse(art,shoulder,sign*.002,-.022,-.002,.046,.057,.047,C.yellow);
    const elbow=joint(shoulder,`${side}-elbow`,sign*.01,-.139,0);elbow.rotation.x=-.08;
    joint(elbow,`${side}-hand`,0,-.103,.004);
    const hip=joint(root,`${side}-hip`,sign*.055,.286,0);
    if(!girl)loft(art,hip,`${side}-shorts`,[[-.105,.055,.058],[-.092,.058,.060],[-.004,.058,.062],[.012,.053,.057]],C.blueDark);
    const knee=joint(hip,`${side}-knee`,0,-.119,0);
    const ankle=joint(knee,`${side}-ankle`,0,-.103,0);
    const sole=art.box(ankle,0,-.052,.028,.091,.024,.145,C.cream);sole.name=`${side}-sole`;sole.userData.keepPart=true;
    ellipse(art,ankle,0,-.030,.032,.044,.034,.068,girl?C.red:C.blue);art.box(ankle,0,-.033,.088,.069,.025,.033,C.cream);
    for(const z of [.028,.053])art.box(ankle,0,-.006,z,.047,.006,.011,C.cream);
  }
}
export function baseRig(id){
  const root=new THREE.Group();root.name=id;root.userData.characterId=id;root.userData.proceduralCharacter=true;root.userData.rig={head:'head',body:'torso',leftArm:'left-shoulder',rightArm:'right-shoulder',leftLeg:'left-hip',rightLeg:'right-hip',leftFoot:'left-sole',rightFoot:'right-sole'};
  const torso=joint(root,'torso',0,.32,0),head=joint(root,'head',0,.60,0),sculpt=new THREE.Group();sculpt.position.y=.12;head.add(sculpt);return {root,torso,head:sculpt};
}
export function compactRig(art,root){
  const joints=[];root.traverse(n=>{if(n.userData.characterJoint)joints.push(n);});
  for(const node of joints){const keep=node.children.filter(n=>n.userData.characterJoint||n.userData.keepPart);for(const n of keep)node.remove(n);art.batchStatic(node);for(const n of keep)node.add(n);}return addSoftLimbs(art,root,IP_COLORS);
}
