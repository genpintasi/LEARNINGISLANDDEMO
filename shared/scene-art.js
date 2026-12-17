import * as THREE from '../libs/three.module.js';
import {createWhaleSkin} from './whale-rig.js';
import {BODY,backHeight,whaleProfile,whalePoint,makeWhaleGeometry,makeFinGeometry,makeCloudGeometry,makeMeadowGeometry,makeFootingGeometry} from './scene-surface.js';
import {makeTownPlan,pathGeometry,plazaGeometry} from './town-landscape.js';

const C={cream:'#F3EDDD',stone:'#D4CFBA',ink:'#3E5965',glass:'#81AEB9',sage:'#9EBA9D',leaf:'#8DA98A',wood:'#A48E73',gold:'#DDBD78',coral:'#D6897B',lavender:'#A4ADC8',mint:'#A8C4B1'};
const shapeRect=(w,h,r=.08)=>{const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;};

export class IslandArt {
  constructor(){this.geometries=new Map();this.materials=new Map();this.textures=[];}
  geo(key,create){if(!this.geometries.has(key))this.geometries.set(key,create());return this.geometries.get(key);}
  batchStatic(root){
    // Batch only within one venue/landscape root: its picking ID stays independent.
    // Articulated fins, tail, wheel and carousel remain separate transforms.
    root.updateMatrixWorld(true);const inverse=root.matrixWorld.clone().invert(),groups=new Map();
    root.traverse(n=>{
      if(!n.isMesh||n.isSkinnedMesh||Array.isArray(n.material))return;
      for(let p=n;p&&p!==root;p=p.parent)if(p.userData.motion||p.userData.cloud)return;
      const key=`${n.material.uuid}:${n.castShadow}:${n.receiveShadow}`,list=groups.get(key)||[];list.push(n);groups.set(key,list);
    });
    for(const meshes of groups.values()){
      if(meshes.length<2)continue;const position=[],normal=[],uv=[],color=[],index=[];let offset=0;
      for(const mesh of meshes){const matrix=inverse.clone().multiply(mesh.matrixWorld),g=mesh.geometry.clone().applyMatrix4(matrix),p=g.getAttribute('position'),n=g.getAttribute('normal'),u=g.getAttribute('uv'),c=g.getAttribute('color');
        for(let i=0;i<p.count;i++){position.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n?n.getX(i):0,n?n.getY(i):1,n?n.getZ(i):0);uv.push(u?u.getX(i):0,u?u.getY(i):0);if(mesh.material.vertexColors)color.push(c?c.getX(i):1,c?c.getY(i):1,c?c.getZ(i):1);}
        if(g.index)for(let i=0;i<g.index.count;i++)index.push(g.index.getX(i)+offset);else for(let i=0;i<p.count;i++)index.push(i+offset);offset+=p.count;g.dispose();mesh.removeFromParent();
      }
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));if(color.length)geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));geometry.setIndex(index);geometry.computeBoundingSphere();
      const merged=new THREE.Mesh(geometry,meshes[0].material);merged.name='static-clay-batch';merged.castShadow=meshes[0].castShadow;merged.receiveShadow=meshes[0].receiveShadow;root.add(merged);
    }
    return root;
  }
  mat(color,extra={}){const key=color+JSON.stringify(extra);if(!this.materials.has(key))this.materials.set(key,new THREE.MeshStandardMaterial({color,roughness:.94,metalness:0,...extra}));return this.materials.get(key);}
  mesh(parent,geometry,material,x=0,y=0,z=0,sx=1,sy=1,sz=1){const m=new THREE.Mesh(geometry,typeof material==='string'?this.mat(material):material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  box(g,x,y,z,w,h,d,color=C.cream){const geometry=this.geo('rounded-box',()=>{const s=shapeRect(.84,.84,.06),v=new THREE.ExtrudeGeometry(s,{depth:.84,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:2,curveSegments:3,steps:1});v.center();return v;});return this.mesh(g,geometry,color,x,y,z,w,h,d);}
  sphere(g,x,y,z,rx,ry,rz,color){return this.mesh(g,this.geo('smooth-sphere',()=>new THREE.SphereGeometry(1,16,12)),color,x,y,z,rx,ry,rz);}
  cylinder(g,x,y,z,r,h,color,segments=20,top=r){const key=`cyl:${segments}:${top/r}`;return this.mesh(g,this.geo(key,()=>new THREE.CylinderGeometry(top/r,1,1,segments)),color,x,y,z,r,h,r);}
  disc(g,x,y,z,r,d,color){const m=this.cylinder(g,x,y,z,r,d,color,32);m.rotation.x=Math.PI/2;return m;}
  tube(g,points,r,color,key=''){const vector=points.map(p=>p.isVector3?p:new THREE.Vector3(...p));return this.mesh(g,this.geo(`tube:${key||JSON.stringify(points)}:${r}`,()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vector),Math.max(12,vector.length*3),r,6,false)),color);}
  line(g,a,b,r,color){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),m=this.cylinder(g,...start.clone().add(end).multiplyScalar(.5).toArray(),r,start.distanceTo(end),color,8);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());return m;}
  extrude(g,key,shape,depth,color,x=0,y=0,z=0,bevel=.035){const geometry=this.geo(key,()=>new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,steps:1,curveSegments:12}));return this.mesh(g,geometry,color,x,y,z);}
  gable(g,x,y,z,w,d,color){const shape=new THREE.Shape();shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(0,w*.34);shape.closePath();const m=this.extrude(g,`gable:${w}:${d}`,shape,d,color,x,y,z-d/2);return m;}
  roof(g,w=1.6,d=1.25,y=1.07,color=C.coral){this.gable(g,0,y,0,w,d,color);for(const sign of [-1,1])for(let i=1;i<=4;i++){const x=sign*i*w/10;this.tube(g,[[x,y+w*.34-Math.abs(x)*.68+.035,-d/2],[x,y+w*.34-Math.abs(x)*.68+.035,d/2]],.018,color,`tile:${x}:${y}:${d}`);}this.box(g,0,y+w*.34+.025,0,.10,.07,d+.08,color);}
  arch(g,x,y,z,w,h,color=C.glass){const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h-w/2);s.absarc(0,h-w/2,w/2,0,Math.PI,false);s.lineTo(-w/2,0);return this.extrude(g,`arch:${w}:${h}`,s,.025,color,x,y,z,.012);}
  window(g,x,y,z,w=.23,h=.3){this.box(g,x,y,z,w+.055,h+.055,.045,'#E9E4D6');this.box(g,x,y,z+.028,w,h,.025,C.glass);this.box(g,x,y,z+.047,.018,h,.02,C.cream);this.box(g,x,y,z+.047,w,.018,.02,C.cream);}
  flowers(g,x,y,z){const colors=['#D79A9D','#E3C27E','#E7DCD0'];for(let i=0;i<5;i++){const a=i*2.4,r=.09+((i*13)%4)*.025,dx=Math.cos(a)*r,dz=Math.sin(a)*r;this.cylinder(g,x+dx,y+.08,z+dz,.012,.15,C.leaf,6);this.sphere(g,x+dx,y+.17,z+dz,.045,.033,.045,colors[i%3]);}}
  tree(g,x,y,z,s=.7){const tree=new THREE.Group();tree.position.set(x,y,z);tree.scale.setScalar(s);g.add(tree);this.cylinder(tree,0,.33,0,.06,.65,C.wood,10);this.line(tree,[0,.42,0],[.2,.7,.07],.025,C.wood);const crown=this.sphere(tree,0,.91,0,.37,.59,.35,C.leaf);crown.rotation.z=.12;this.sphere(tree,.18,.97,.03,.22,.39,.24,'#A6BA94');return tree;}
  cloud(g,x,y,z,s=1,seed=0){const cloud=this.mesh(g,this.geo(`cloud:${seed%2}`,()=>makeCloudGeometry(seed%2)),this.mat('#F9F6ED',{roughness:1}),x,y,z,s,s,s);cloud.castShadow=false;cloud.userData.cloud={x,y,z,s,seed};return cloud;}
  whale(){
    const g=new THREE.Group();g.name='V3.9 sculpted continuous flying whale';g.userData.proceduralWhale=true;
    const bodyMat=this.mat('#FFFFFF',{vertexColors:true,roughness:.89});
    const body=createWhaleSkin(this.geo('whale-body',makeWhaleGeometry),bodyMat);g.add(body);body.name='continuous-body';body.receiveShadow=false;
    for(const sign of [-1,1]){
      const fin=new THREE.Group();fin.position.set(1.5*BODY.length,-.37*BODY.height,sign*3.42*BODY.width);fin.name=sign>0?'right-pectoral':'left-pectoral';fin.userData.motion={axis:'x',amplitude:.045*sign,speed:.67,phase:sign*.5};g.add(fin);
      this.mesh(fin,this.geo(`whale-fin:${sign}`,()=>makeFinGeometry(sign)),this.mat('#FFFFFF',{vertexColors:true,side:THREE.DoubleSide,roughness:.91})).receiveShadow=false;
      // V3.12: small inset eyes and short smiles follow the actual head surface.
      const skinSurface=new THREE.Mesh(body.geometry,body.material);
      const surface=(x,a)=>{const p=whalePoint(x,a),dx=whalePoint(x+.001,a).sub(whalePoint(x-.001,a)),da=whalePoint(x,a+.001).sub(whalePoint(x,a-.001)),normal=da.cross(dx).normalize();p.z*=sign;normal.z*=sign;const hit=new THREE.Raycaster(p.clone().addScaledVector(normal,.25),normal.clone().negate(),0,.5).intersectObject(skinSurface,false)[0];if(hit)p.copy(hit.point);return {point:p,normal};};
      const eye=surface(6.92,Math.PI/2-.035),frame=new THREE.Group();frame.position.copy(eye.point).addScaledVector(eye.normal,.012);frame.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),eye.normal);g.add(frame);
      this.sphere(frame,0,0,0,.12,.105,.042,'#476774');this.sphere(frame,.008,.008,.034,.063,.068,.02,'#213D4D');this.sphere(frame,-.016,.035,.051,.017,.019,.009,'#EFF0DE');
      const mouth=[];for(let i=0;i<=14;i++){const t=i/14,x=THREE.MathUtils.lerp(6.85,9.0,t),a=Math.acos(-.055-.10*Math.pow(Math.sin(Math.PI*t),1.3)),s=surface(x,a);mouth.push(s.point.addScaledVector(s.normal,.016));}this.tube(g,mouth,.018,'#527D91',`mouth:${sign}`);
    }
    const dorsalShape=new THREE.Shape();dorsalShape.moveTo(-.8,0);dorsalShape.bezierCurveTo(-.4,.08,-.32,.65,.03,.82);dorsalShape.bezierCurveTo(.02,.45,.45,.12,.74,0);dorsalShape.closePath();
    this.extrude(g,'humpback-dorsal',dorsalShape,.10,'#5E96B2',-5.8*BODY.length,backHeight(-5.8*BODY.length,0)-.1,-.05,.04);
    for(let i=0;i<9;i++){
      const fraction=(i-4)*.15,points=[];for(let j=0;j<=28;j++){const x=(6.95-j/28*6.8)*BODY.length,surface=whalePoint(x,Math.PI-Math.asin(fraction));points.push([surface.x,surface.y-.018+.065*THREE.MathUtils.smoothstep(x,7.05,7.50),surface.z]);}
      this.tube(g,points,.016,'#BCCED0',`belly-pleat:${i}`);
    }
    for(const sign of [-1,1]){const x=5.48*BODY.length,z=sign*.16*BODY.width;this.sphere(g,x,backHeight(x,z)+.014,z,.17,.025,.055,'#527F95');}
    return this.batchStatic(g);
  }
  book(g){
    const book=new THREE.Group();book.position.y=1.53;book.rotation.y=-.12;g.add(book);
    for(const sign of [-1,1])for(let layer=0;layer<3;layer++){
      const pos=[],index=[],nx=20,nz=5;
      for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const t=i/nx,x=sign*(.02+t*.67),y=.02+.31*Math.pow(t,1.6)-layer*.025,z=-.37+j/nz*.74;pos.push(x,y,z);if(i<nx&&j<nz){const a=i*(nz+1)+j,b=a+nz+1;if(sign>0)index.push(a,a+1,b,a+1,b+1,b);else index.push(a,b,a+1,a+1,b,b+1);}}
      const geometry=this.geo(`book-leaf:${sign}:${layer}`,()=>{const v=new THREE.BufferGeometry();v.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));v.setIndex(index);v.computeVertexNormals();return v;});
      this.mesh(book,geometry,this.mat(layer===2?'#728D79':'#F7F0DC',{side:THREE.DoubleSide}));
      if(layer===0)for(let row=0;row<4;row++){const points=[];for(let j=0;j<8;j++){const t=.18+j/7*.64;points.push([sign*(.02+t*.67),.028+.31*Math.pow(t,1.6),-.23+row*.14]);}this.tube(book,points,.006,'#C5BCA3',`book-text:${sign}:${row}`);}
    }
    this.cylinder(book,0,.02,0,.035,.79,C.gold,12).rotation.x=Math.PI/2;
  }
  school(g,color){
    this.box(g,0,.52,0,1.38,1.02,.95);this.roof(g,1.65,1.2,1.04,color);
    for(const x of [-.45,0,.45])this.window(g,x,.62,.5,.24,.33);
    this.arch(g,0,.04,.526,.27,.38,'#8FADAB');
    const tower=new THREE.Group();tower.position.set(.47,.98,-.12);g.add(tower);this.box(tower,0,.42,0,.43,.83,.43);this.gable(tower,0,.85,0,.58,.58,color);this.disc(tower,0,.58,.242,.14,.035,C.cream);this.box(tower,0,.62,.267,.018,.09,.02,C.ink);this.box(tower,.035,.58,.267,.09,.016,.02,C.ink);
    const pencil=new THREE.Group();pencil.position.set(-.83,.2,.12);pencil.rotation.z=-.20;g.add(pencil);this.cylinder(pencil,0,.63,0,.10,1.04,'#DEC078',6);this.cylinder(pencil,0,1.24,0,.10,.19,'#CBB08A',6,0);this.cylinder(pencil,0,1.34,0,.035,.09,C.ink,6,0);this.cylinder(pencil,0,.05,0,.105,.13,color,12);this.cylinder(pencil,0,.16,0,.107,.07,'#B3BBB5',12);
    this.box(g,-.61,.29,.62,.49,.33,.065,'#637F70');this.box(g,-.61,.29,.66,.41,.25,.014,'#3E655B');this.box(g,-.67,.32,.675,.22,.012,.01,'#DDE1C9');
  }
  library(g,color){
    this.box(g,0,.56,0,1.45,1.10,1.02);this.roof(g,1.63,1.25,1.08,color);
    for(const x of [-.46,0,.46]){this.arch(g,x,.35,.535,.3,.53,'#D5D6BF');this.arch(g,x,.39,.57,.235,.44,C.glass);this.box(g,x,.59,.607,.02,.34,.015,C.cream);}
    this.box(g,0,.16,.56,1.53,.12,.18,C.stone);
    for(let i=0;i<5;i++){const z=-.38+i*.19;this.box(g,.751,.58,z,.065,.76,.155,[color,'#D6B58F','#B3B6C6','#9CB5B3','#D8C79E'][i]);this.box(g,.79,.8,z,.02,.035,.12,C.cream);this.box(g,.79,.33,z,.02,.025,.12,C.cream);}
    this.book(g);
  }
  exam(g,color){
    this.box(g,0,.53,-.08,1.42,.98,.90);this.box(g,0,.09,.25,1.72,.16,1.19,C.stone);this.box(g,0,.20,.54,1.63,.08,.35,C.cream);
    for(const x of [-.59,-.2,.2,.59]){this.cylinder(g,x,.66,.51,.075,.84,C.cream,16);this.cylinder(g,x,.28,.51,.10,.09,'#E1D5BB',16);this.cylinder(g,x,1.05,.51,.11,.1,'#E1D5BB',16);}
    this.gable(g,0,1.13,.03,1.79,1.22,color);this.box(g,0,1.12,.08,1.79,.11,1.22,C.cream);
    const cert=new THREE.Group();cert.position.set(0,1.47,-.16);cert.rotation.y=.08;g.add(cert);this.box(cert,0,.27,0,.86,.69,.075,C.gold);this.box(cert,0,.27,.05,.74,.57,.025,'#F5EFDB');
    this.line(cert,[-.23,.30,.09],[-.10,.18,.09],.026,'#74998A');this.line(cert,[-.10,.18,.09],[.20,.47,.09],.026,'#74998A');
    for(let i=0;i<2;i++)this.box(cert,.03,.09-i*.065,.075,.4,.017,.02,'#C3B9A5');this.disc(cert,.27,.06,.09,.105,.04,'#D59A83');
  }
  cinema(g,color){
    this.box(g,0,.63,-.04,1.40,1.25,.95,'#D9C3BC');this.box(g,0,.68,.45,1.42,1.25,.14,color);this.box(g,0,1.27,.44,1.58,.19,.25,'#E7D7C4');
    this.box(g,0,.40,.56,.58,.70,.035,'#55727B');for(const x of [-.17,.17])this.box(g,x,.39,.59,.21,.51,.035,C.glass);
    this.box(g,0,.95,.64,1.57,.32,.27,C.cream);this.box(g,0,.96,.786,1.34,.17,.02,'#A96E69');
    for(let i=0;i<10;i++)for(const y of [.83,1.08])this.sphere(g,-.66+i*.147,y,.80,.025,.025,.023,this.mat('#EED49A',{emissive:'#C8A668',emissiveIntensity:.3}));
    const ticket=new THREE.Group();ticket.position.set(.76,0,.35);g.add(ticket);this.box(ticket,0,.35,0,.34,.62,.43,color);this.box(ticket,0,.50,.23,.24,.23,.025,C.glass);this.box(ticket,0,.34,.27,.40,.06,.18,C.gold);this.box(ticket,0,.72,0,.47,.12,.53,C.cream);
    const reel=new THREE.Group();reel.position.set(-.32,1.69,0);reel.rotation.y=-.1;g.add(reel);this.disc(reel,0,0,0,.43,.12,'#B2B8B1');this.disc(reel,0,0,.075,.38,.03,'#D8D8C9');this.disc(reel,0,0,.10,.07,.025,C.ink);
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5;this.disc(reel,Math.cos(a)*.235,Math.sin(a)*.235,.103,.085,.022,'#526B74');}
    const board=new THREE.Group();board.position.set(.46,1.53,.01);board.rotation.z=-.14;g.add(board);this.box(board,0,.15,0,.58,.42,.08,C.ink);this.box(board,0,.43,0,.63,.13,.09,C.cream);for(let i=0;i<5;i++){const stripe=this.box(board,-.24+i*.12,.43,.05,.06,.13,.015,C.ink);stripe.rotation.z=-.34;}for(let i=0;i<3;i++)this.box(board,0,.22-i*.08,.047,.40,.012,.02,'#D5D8CE');
  }
  cloudAcademy(g,color){
    this.box(g,-.25,.57,-.02,.91,1.10,.96,'#CCD2E2');this.box(g,.44,.73,-.16,.55,1.43,.79,color);this.box(g,-.25,1.17,-.02,1.02,.13,1.08,C.cream);this.box(g,.44,1.49,-.16,.66,.12,.91,C.cream);
    for(const x of [-.5,-.22,.06])for(const y of [.40,.70,.98])this.box(g,x,y,.49,.17,.20,.03,'#7FA4B4');
    for(const y of [.4,.75,1.1])this.box(g,.45,y,.253,.36,.18,.035,'#91AABC');
    const cloud=this.cloud(g,-.12,1.93,-.06,.30,1);cloud.castShadow=true;
    const pc=new THREE.Group();pc.position.set(.07,.18,.67);pc.rotation.y=.10;g.add(pc);this.box(pc,0,.36,0,.72,.49,.09,C.cream);this.box(pc,0,.37,.056,.61,.38,.02,'#4F7789');this.box(pc,0,.08,0,.06,.20,.07,C.ink);this.box(pc,0,.015,.03,.38,.045,.23,C.ink);this.box(pc,.03,.39,.075,.22,.035,.01,'#A6CEC9');this.box(pc,-.10,.48,.075,.22,.025,.01,'#D8E4DB');
  }
  music(g,color){
    this.cylinder(g,0,.55,-.05,.69,1.04,C.cream,40);this.cylinder(g,0,1.08,-.05,.79,.12,'#91B2AE',40);
    this.mesh(g,this.geo('music-dome',()=>new THREE.SphereGeometry(1,32,18,0,Math.PI*2,0,Math.PI/2)),color,0,1.13,-.05,.79,.62,.79);
    this.arch(g,0,.08,.652,.32,.61,C.glass);for(const x of [-.44,.44])this.arch(g,x,.35,.50,.2,.42,'#85A8AF');
    this.box(g,0,.055,.86,1.28,.10,.54,C.stone);
    for(let i=0;i<9;i++){const x=-.54+i*.135;this.box(g,x,.13,.88,.125,.075,.39,C.cream);if(![2,6].includes(i)&&i<8)this.box(g,x+.06,.18,.76,.065,.04,.23,C.ink);}
    const note=new THREE.Group();note.position.set(.08,1.65,-.04);note.rotation.z=-.12;g.add(note);this.cylinder(note,.02,.42,0,.035,.85,'#3F747C',10);this.sphere(note,-.12,.025,0,.19,.12,.08,'#3F747C');this.tube(note,[[.02,.81,0],[.28,.71,0],[.31,.50,0],[.18,.40,0]],.058,'#3F747C','music-note-flag');
  }
  park(g,color){
    // An open plaza with a real rotating ferris wheel and a separate carousel.
    const wheel=new THREE.Group();wheel.position.set(-.28,1.12,-.17);wheel.userData.motion={axis:'z',spin:.045};g.add(wheel);
    const torus=this.geo('ferris-rim',()=>new THREE.TorusGeometry(.69,.032,8,48));this.mesh(wheel,torus,C.cream);this.mesh(wheel,this.geo('ferris-inner',()=>new THREE.TorusGeometry(.63,.018,6,40)),color);
    for(let i=0;i<10;i++){const a=i*Math.PI/5,x=Math.cos(a)*.69,y=Math.sin(a)*.69;this.line(wheel,[0,0,0],[x,y,0],.014,'#B8A786');const gondola=this.box(wheel,x,y,-.015,.18,.20,.18,[C.coral,C.gold,'#8DADB4',C.sage][i%4]);gondola.userData.motion={axis:'z',counterSpin:-.045};}
    this.disc(wheel,0,0,.04,.075,.05,C.gold);
    for(const z of [-.32,.02])for(const x of [-.71,.14])this.line(g,[x,.05,z],[-.28,1.12,z],.045,C.cream);
    const carousel=new THREE.Group();carousel.position.set(.56,0,.36);g.add(carousel);this.cylinder(carousel,0,.08,0,.43,.14,C.cream,32);this.cylinder(carousel,0,.59,0,.035,1.02,C.gold,12);
    const tent=this.cylinder(carousel,0,1.04,0,.53,.40,color,12,0);this.cylinder(carousel,0,.85,0,.53,.08,C.cream,24);
    const seats=new THREE.Group();seats.userData.motion={axis:'y',spin:.09};carousel.add(seats);
    for(let i=0;i<4;i++){const a=i*Math.PI/2,x=Math.cos(a)*.29,z=Math.sin(a)*.29;this.cylinder(seats,x,.48,z,.016,.70,C.gold,8);this.sphere(seats,x,.33,z,.14,.07,.08,[C.sage,C.coral,'#98B2C4',C.gold][i]);this.sphere(seats,x+.075,.41,z,.055,.11,.05,C.cream);}
    this.sphere(carousel,0,1.27,0,.055,.055,.055,C.gold);
    this.box(g,-.76,.05,.52,.37,.08,.28,C.stone);this.flowers(g,-.77,.10,.52);
  }
  news(g,color){
    this.box(g,0,.58,-.02,1.42,1.14,.99,'#DCE3D3');this.roof(g,1.65,1.24,1.15,color);this.box(g,0,.89,.53,1.45,.20,.18,color);
    for(const x of [-.46,.46])this.window(g,x,.55,.50,.28,.38);this.arch(g,0,.04,.535,.30,.65,'#86A7A1');
    const paper=new THREE.Group();paper.position.set(-.18,1.51,-.02);paper.rotation.z=-.10;g.add(paper);this.box(paper,0,.28,0,.77,.73,.07,'#F1E9D6');this.box(paper,0,.56,.045,.63,.07,.02,C.ink);this.box(paper,-.16,.31,.045,.25,.26,.02,color);for(let i=0;i<4;i++)this.box(paper,.15,.43-i*.08,.047,.23,.018,.02,'#9AA69A');for(let i=0;i<2;i++)this.box(paper,0,.12-i*.065,.047,.60,.017,.02,'#A8AF9E');
    const mic=new THREE.Group();mic.position.set(.72,.25,.30);mic.rotation.z=-.15;g.add(mic);this.cylinder(mic,0,.45,0,.025,.87,C.ink,10);this.sphere(mic,0,.92,0,.13,.21,.13,'#6E8C90');for(let i=0;i<5;i++)this.mesh(mic,this.geo(`mic-ring:${i}`,()=>new THREE.TorusGeometry(.115,.008,5,16)),C.ink,0,.81+i*.045,0).rotation.x=Math.PI/2;this.box(mic,0,.01,0,.32,.04,.22,C.ink);
  }
  building(b){
    const g=new THREE.Group();g.name=`V2 venue ${b.id}`;g.userData.artKind=b.kind;const color=/^#[\da-f]{6}$/i.test(b.color||'')?b.color:C.coral;
    const symbols={school:['pencil','blackboard','clock'],library:['open-book','book-spines'],exam:['certificate','checkmark','columns'],cinema:['film-reel','clapperboard','ticket-booth'],cloud:['cloud','computer'],music:['music-note','piano-keys'],park:['ferris-wheel','carousel'],news:['newspaper','microphone']};
    g.userData.symbols=symbols[b.kind]||symbols.school;
    if(b.kind==='library')this.library(g,color);else if(b.kind==='exam')this.exam(g,color);else if(b.kind==='cinema')this.cinema(g,color);else if(b.kind==='cloud')this.cloudAcademy(g,color);else if(b.kind==='music')this.music(g,color.toLowerCase()==='#87c6e5'?'#7AA8AC':color);else if(b.kind==='park')this.park(g,color);else if(b.kind==='news')this.news(g,color);else this.school(g,color);
    this.batchStatic(g);this.refineBuilding(g,b,color);
    g.userData.symbolBounds={school:[-.99,.98,-.40,.77,2.06,.45],library:[-.77,1.47,-.46,.77,1.88,.46],exam:[-.51,1.44,-.30,.51,2.08,.12],cinema:[-.78,1.34,-.16,.79,2.12,.20],cloud:[-.79,1.58,-.42,.68,2.26,.31],music:[-.20,1.65,-.15,.43,2.49,.12],park:[-1.07,.90,-.34,1.10,1.88,.90],news:[-.64,1.45,-.12,.30,2.18,.12]}[b.kind];
    g.userData.symbolBoundsList=[g.userData.symbolBounds].filter(Boolean);
    if(b.kind==='cloud'){g.userData.symbolBoundsList.push([-.32,.20,.61,.47,.79,.83]);g.userData.labelAnchor=[.07,.89,.72];}
    if(b.kind==='music')g.userData.symbolBoundsList.push([-.64,.09,.64,.64,.21,1.13]);
    if(b.kind==='news')g.userData.symbolBoundsList.push([.54,.25,.10,.94,1.46,.45]);
    return g;
  }
  refineBuilding(root,b,color){
    const g=new THREE.Group();g.name='V3.2 local clay details';g.userData.v32Detail=true;root.add(g);const trim='#E5DCC7',seam=new THREE.Color(color).lerp(new THREE.Color(C.cream),.23).getStyle();
    if(['school','library','news'].includes(b.kind)){
      const y=b.kind==='school'?1.04:b.kind==='library'?1.08:1.15,w=b.kind==='library'?1.63:1.65,d=b.kind==='school'?1.2:b.kind==='library'?1.25:1.24;
      for(const z of [-.38,-.12,.14,.40])for(const sign of [-1,1])this.line(g,[sign*w*.45,y+w*.34-w*.45*.68+.018,z],[sign*.04,y+w*.34-.01,z],.009,seam);
      for(const x of b.kind==='school'?[-.45,0,.45]:[-.46,.46])this.box(g,x,.39,.55,.30,.035,.08,trim);
      if(b.kind==='library')for(const x of [-.46,0,.46])this.box(g,x,.90,.61,.075,.065,.045,trim);
      else{this.box(g,0,.055,.58,.38,.045,.15,trim);for(const x of [-.18,.18])this.box(g,x,.25,.57,.035,.42,.04,trim);}
    }
    if(b.kind==='cinema'){
      for(const x of [-.56,.56]){this.box(g,x,.40,.61,.04,.65,.035,trim);this.box(g,x,.095,.61,.12,.06,.10,trim);}
      for(let i=0;i<5;i++)this.sphere(g,-.54+i*.12,1.69+.235*Math.sin(i*1.256),.115,.018,.018,.014,C.gold);
      this.box(g,.76,.38,.60,.22,.025,.018,trim);
    }
    if(b.kind==='exam'){
      for(const x of [-.59,-.2,.2,.59])for(const dx of [-.033,.033])this.line(g,[x+dx,.34,.578],[x+dx,.99,.578],.007,'#D8D1BF');
      for(const x of [.20,.29]){const ribbon=this.box(g,x,1.48,-.045,.047,.14,.018,'#D6A48D');ribbon.rotation.z=x<.25?-.15:.15;}
    }
    if(b.kind==='cloud'){
      for(const x of [-.5,-.22,.06])this.box(g,x,.27,.52,.21,.025,.045,trim);
      for(let i=0;i<5;i++)this.box(g,-.16+i*.08,.203,.80,.052,.014,.035,'#AABDC2');
      this.box(g,.07,.77,.72,.77,.024,.035,trim);
    }
    if(b.kind==='music'){
      for(const x of [-.18,.18])this.box(g,x,.32,.66,.032,.48,.035,trim);
      const rim=this.mesh(g,this.geo('music-gold-cornice',()=>new THREE.TorusGeometry(.77,.012,5,48)),C.gold,0,1.145,-.05);rim.rotation.x=Math.PI/2;
      for(const x of [-.44,.44])this.box(g,x,.31,.525,.23,.025,.04,trim);
    }
    if(b.kind==='park'){
      const pos=[],idx=[];for(let i=0;i<12;i+=2){const a=i*Math.PI/6,b=a+Math.PI/6,k=pos.length/3;pos.push(.56,1.243,.36,.56+Math.cos(a)*.49,.858,.36+Math.sin(a)*.49,.56+Math.cos(b)*.49,.858,.36+Math.sin(b)*.49);idx.push(k,k+1,k+2);}
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setIndex(idx);geometry.computeVertexNormals();this.mesh(g,geometry,this.mat('#F5E9D2',{side:THREE.DoubleSide}));
    }
    if(b.kind==='news'){
      for(const x of [-.46,.46])this.box(g,x,.82,.55,.35,.035,.07,trim);
      this.box(g,-.18,2.07,.035,.59,.016,.018,'#C9BEA8');
    }
    this.batchStatic(g);
  }
  shadowMaterial(){
    if(this.contactMaterial)return this.contactMaterial;const size=64,data=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){const r=Math.hypot((x+0.5-size/2)/(size/2),(y+.5-size/2)/(size/2)),i=(y*size+x)*4;data[i]=62;data[i+1]=74;data[i+2]=65;data[i+3]=Math.round(Math.max(0,1-r)**2*58);}
    const t=new THREE.DataTexture(data,size,size);t.needsUpdate=true;this.textures.push(t);this.contactMaterial=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});return this.contactMaterial;
  }
  footing(g,seat,scale=1,height=backHeight,rotation=0){
    const key=`footing:${seat.toArray()}:${scale}:${rotation}`;const m=this.mesh(g,this.geo(key,()=>makeFootingGeometry(seat.x,seat.z,seat.y,scale,height,rotation)),C.stone);m.userData.groundContact=true;m.name='terrain-fitting-stone-footing';
  }
  contact(g,x,z,rx,rz,height=backHeight){
    const pos=[],uv=[],indices=[],steps=32;
    pos.push(x,height(x,z)+.065,z);uv.push(.5,.5);
    for(let i=0;i<=steps;i++){const a=i/steps*Math.PI*2,dx=Math.cos(a)*rx,dz=Math.sin(a)*rz;pos.push(x+dx,height(x+dx,z+dz)+.065,z+dz);uv.push(.5+Math.cos(a)*.5,.5+Math.sin(a)*.5);if(i<steps)indices.push(0,i+2,i+1);}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    const m=this.mesh(g,geometry,this.shadowMaterial());m.castShadow=false;return m;
  }
  landscape(g,height=backHeight,venues){
    const town=new THREE.Group();town.name='continuous-back-garden';g.add(town);
    this.mesh(town,this.geo('continuous-meadow',()=>makeMeadowGeometry(height)),this.mat('#B3C39C',{roughness:1})).castShadow=false;
    const plan=makeTownPlan(venues,height);town.userData.townPlan=plan;
    const stone=this.mat('#FFFFFF',{vertexColors:true,roughness:1,polygonOffset:true,polygonOffsetFactor:-1});
    for(const path of plan.paths)for(const tiled of [false,true]){const road=this.mesh(town,pathGeometry(path,height,tiled),stone);road.name=`${path.id}:${tiled?'stone':'mortar'}`;road.castShadow=false;}
    this.mesh(town,plazaGeometry(plan.plaza,height),stone).castShadow=false;
    for(const d of plan.decor){const {type,x,z,scale}=d,y=height(x,z)+.05;
      if(type==='tree'){this.tree(town,x,y,z,scale);this.contact(town,x,z,.35*scale,.30*scale,height);}
      if(type==='bench'){const bench=new THREE.Group();bench.position.set(x,y,z);bench.rotation.y=d.rotation;town.add(bench);this.box(bench,0,.20,0,.63,.06,.25,C.wood);for(const dx of [-.23,.23]){this.box(bench,dx,.10,0,.05,.20,.19,C.ink);this.box(bench,dx,.34,-.1,.035,.25,.04,C.ink);}for(const by of [.37,.44])this.box(bench,0,by,-.1,.63,.045,.04,C.wood);}
      if(type==='lamp'){this.cylinder(town,x,y+.44,z,.023,.88,C.ink,10);this.box(town,x,y+.90,z,.16,.23,.16,C.gold);this.box(town,x,y+.90,z,.11,.16,.11,this.mat('#F1D99F',{emissive:'#D9B66F',emissiveIntensity:.12}));this.cylinder(town,x,y+1.06,z,.14,.13,C.ink,4,0);}
      if(type==='flowers'){this.sphere(town,x,y+.07,z,.26,.09,.22,'#9BAF89');for(const dx of [-.12,.12])this.flowers(town,x+dx,y+.07,z);}
      if(type==='sign'){this.cylinder(town,x,y+.30,z,.022,.60,C.wood,8);this.box(town,x,y+.52,z,.37,.14,.055,'#CDBFA0');}
    }
    return this.batchStatic(town);
  }
  environment(scene){
    const g=new THREE.Group();g.name='slow-drifting-cloudbanks';scene.add(g);
    for(const [x,y,z,s,seed]of [[-16,-4.2,5,1.1,0],[13,-5.2,9,1.4,1],[-3,-4.8,-14,1.1,2],[12,-1.8,-18,1.1,3],[-17,2,-19,.95,4],[1,-5,16,1.15,5],[-19,-3,-5,1.2,6],[20,-3,-3,1.1,7],[-9,4,-24,.8,8]])this.cloud(g,x,y,z,s,seed);
    return g;
  }
  collectMotion(root){const out=[];root.traverse(n=>{if(n.userData.motion)out.push(n);});return out;}
  animate(nodes,clouds,time,reduced){
    const t=reduced?0:time;
    for(const n of nodes){const m=n.userData.motion;n.rotation[m.axis]=(m.spin||m.counterSpin||0)*t+(m.amplitude||0)*Math.sin(t*(m.speed||1)+(m.phase||0));}
    for(const n of clouds?.children||[]){const d=n.userData.cloud;if(!d)continue;n.position.x=d.x+(reduced?0:Math.sin(t*.026+d.seed)*.8);n.position.y=d.y+(reduced?0:Math.sin(t*.055+d.seed)*.08);}
  }
  dispose(){for(const g of this.geometries.values())g.dispose();for(const m of this.materials.values())m.dispose();for(const t of this.textures)t.dispose();this.contactMaterial?.dispose();}
}
