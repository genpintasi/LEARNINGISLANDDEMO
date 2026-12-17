import * as THREE from '../libs/three.module.js';
import {OrbitControls} from '../libs/OrbitControls.js';
import {ModelLoader} from './model-loader.js';
import {IslandArt} from './scene-art.js';
import {backHeight,buildingSeat} from './scene-surface.js';
import {fitIslandView,zoomLimits,islandFramingPoints} from './scene-framing.js';
import {placeVenueLabels} from './scene-labels.js';
import {createCharacterDisplay} from './characters/index.js';
import {createTownWalkers} from './characters/walking.js';
import {CharacterGreetings} from './characters/greeting-ui.js';
import {DayNightEnvironment} from './day-night.js';
import {el} from './dom.js';
import {visible,sorted,positions} from './schema.js';

// Public interface remains the V1 interface used by editor.js and viewer.js.
export class IslandScene {
  constructor(host,{onSelect=()=>{},onWarning=()=>{},assets={},forceFallback=false}={}) {
    this.host=host;this.onSelect=onSelect;this.onWarning=onWarning;this.nodes=new Map();this.labels=new Map();this.generation=0;this.disposed=false;this.frameNumber=0;
    this.motionPreference=matchMedia('(prefers-reduced-motion: reduce)');this.reduced=this.motionPreference.matches;this.art=new IslandArt();
    this.motionChange=e=>{this.reduced=e.matches;if(this.controls)this.controls.enableDamping=!this.reduced;this.lastFrameTime=performance.now();};this.motionPreference.addEventListener('change',this.motionChange);
    this.lowPower=(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4;
    this.loader=new ModelLoader({assets,onWarning});this.labelLayer=el('div',{class:'scene-labels'});host.append(this.labelLayer);
    this.loading=el('div',{class:'scene-loading',role:'status'},'正在準備天空城鎮…');host.append(this.loading);
    try {
      if(forceFallback||new URLSearchParams(location.search).has('no3d'))throw Error('文字瀏覽模式');
      this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});this.renderer.setClearColor(0,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
      this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.02;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.VSMShadowMap;this.renderer.shadowMap.autoUpdate=false;
      host.prepend(this.renderer.domElement);this.scene=new THREE.Scene();this.scene.fog=new THREE.Fog('#C5E5F5',62,120);
      this.camera=new THREE.PerspectiveCamera(38,1,.1,180);this.controls=new OrbitControls(this.camera,this.renderer.domElement);
      this.controls.enableDamping=!this.reduced;this.controls.dampingFactor=.075;this.controls.enablePan=false;this.controls.minDistance=7.5;this.controls.maxDistance=60;this.controls.minPolarAngle=.12;this.controls.maxPolarAngle=Math.PI*.66;
      this.hemisphere=new THREE.HemisphereLight('#F4F7ED','#96B4BD',1.38);this.ambient=new THREE.AmbientLight('#BFD7E3',.25);this.scene.add(this.hemisphere,this.ambient);
      this.sun=new THREE.DirectionalLight('#FFF0D4',2.65);this.sun.position.set(-7,17,11);this.sun.castShadow=true;
      Object.assign(this.sun.shadow.camera,{left:-18,right:18,top:16,bottom:-16,near:.5,far:65});this.sun.shadow.normalBias=.025;this.sun.shadow.bias=-.00015;this.sun.shadow.radius=4;this.sun.shadow.blurSamples=6;this.sun.shadow.mapSize.set(1024,1024);this.sun.target.position.set(-1,0,0);this.scene.add(this.sun,this.sun.target);
      const fill=new THREE.DirectionalLight('#BADFF1',.75);fill.position.set(10,5,-12);this.scene.add(fill);this.fill=fill;
      this.island=new THREE.Group();this.island.name='whale-and-town-synchronized-root';this.scene.add(this.island);
      this.ring=this.art.mesh(this.island,this.art.geo('selection-ring',()=>new THREE.TorusGeometry(1.0,.027,8,64)),this.art.mat('#D99180',{emissive:'#C98173',emissiveIntensity:.12}));this.ring.rotation.x=Math.PI/2;this.ring.visible=false;this.ring.castShadow=false;
      this.environment=this.art.environment(this.scene);this.dayNight=new DayNightEnvironment(this);this.time=this.dayNight.clock;this.motionNodes=[];this.startTime=performance.now();this.greetings=new CharacterGreetings(this);this.bindPointer();this.reset(true);
      this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize();this.frame();
      this.contextLost=e=>{e.preventDefault();this.fallback('3D 畫面暫時無法使用，請使用場館文字選單。');};this.renderer.domElement.addEventListener('webglcontextlost',this.contextLost);
    } catch {this.fallback('此裝置使用文字瀏覽模式，所有教學資源仍可正常開啟。');}
  }
  fallback(message){this.isFallback=true;this.loading.hidden=false;this.loading.textContent=message;this.loading.classList.add('fallback');this.host.classList.add('no-webgl');if(this.renderer)this.renderer.domElement.style.display='none';}
  whale(){return this.art.whale();}
  building(b){return this.art.building(b);}
  async setProject(p){
    this.project=p;const generation=++this.generation;if(this.isFallback)return;this.loading.hidden=false;
    const content=new THREE.Group(),nodes=new Map(),labels=new Map(),fragment=document.createDocumentFragment(),leaders=new Map();
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','scene-leaders');svg.setAttribute('aria-hidden','true');
    const whale=await this.loader.load(p.scene.model,()=>this.whale());
    if(this.disposed||generation!==this.generation){this.releaseExternal(whale);return;}content.add(whale);content.updateMatrixWorld(true);
    const procedural=whale.userData.proceduralWhale===true;
    const heightRay=new THREE.Raycaster(),groundCache=new Map();
    const height=(x,z)=>{if(procedural)return backHeight(x,z);const key=`${x.toFixed(3)},${z.toFixed(3)}`;if(groundCache.has(key))return groundCache.get(key);heightRay.set(new THREE.Vector3(x,60,z),new THREE.Vector3(0,-1,0));const hit=heightRay.intersectObject(whale,true)[0],y=hit?hit.point.y:1.55;groundCache.set(key,y);return y;};
    for(const [i,b]of sorted(p.buildings.filter(visible)).entries()){
      const anchor=new THREE.Group(),saved=b.position||positions[i]||[0,1.55,0],scale=b.scale||1;
      const seat=procedural?buildingSeat(saved,scale,height,b.rotation||0,b.id):new THREE.Vector3(saved[0],height(saved[0],saved[2])+.075+(saved[1]-1.55),saved[2]);
      anchor.position.copy(seat);anchor.rotation.y=b.rotation||0;anchor.scale.setScalar(scale);anchor.name=`venue-anchor:${b.id}`;
      const model=await this.loader.load(b.model,()=>this.building(b));
      if(this.disposed||generation!==this.generation){this.releaseExternal(content);this.releaseExternal(model);return;}
      anchor.add(model);
      // The thin footing closes the curved-back/vertical-wall gap. It is not a floating island.
      if(!b.model||model.userData.artKind)this.art.footing(anchor,seat,scale,height,b.rotation||0);
      anchor.traverse(n=>{n.userData.buildingId=b.id;});model.updateMatrixWorld(true);
      const box=new THREE.Box3().setFromObject(model);anchor.userData.labelPoint=model.userData.labelAnchor?new THREE.Vector3(...model.userData.labelAnchor):new THREE.Vector3(0,Math.max(1.6,box.max.y)+.12,0);anchor.userData.visibilityPoint=new THREE.Vector3(0,Math.max(.65,box.max.y*.65),0);anchor.userData.visibilityPoints=[anchor.userData.visibilityPoint,new THREE.Vector3(-.25,box.max.y*.87,0),new THREE.Vector3(.25,box.max.y*.78,.12)];anchor.userData.symbolBoundsList=model.userData.symbolBoundsList||[[box.min.x,box.max.y*.65,box.min.z,box.max.x,box.max.y,box.max.z]];anchor.userData.occluded=false;
      content.add(anchor);nodes.set(b.id,anchor);this.art.contact(content,seat.x,seat.z,1.12*scale,.88*scale,height);
      const label=el('button',{type:'button',class:'scene-label',onclick:()=>this.select(b.id),title:`選擇${b.name}`},b.name);fragment.append(label);labels.set(b.id,label);
      const line=document.createElementNS('http://www.w3.org/2000/svg','line');svg.append(line);leaders.set(b.id,line);
    }
    content.updateMatrixWorld(true);
    const landscape=procedural?this.art.landscape(content,height,[...nodes].map(([id,node])=>({id,position:node.position.clone(),scale:node.scale.x,rotation:node.rotation.y,box:new THREE.Box3().setFromObject(node)}))):null;
    const characters=await createCharacterDisplay({art:this.art,loader:this.loader,height});
    if(this.disposed||generation!==this.generation){this.releaseExternal(content);this.releaseExternal(characters);return;}
    content.add(characters);
    const characterShadows=characters.children.map(()=>this.art.contact(content,0,0,.12,.085,()=>0));
    const walkers=createTownWalkers({display:characters,plan:landscape?.userData.townPlan,height,venues:[...nodes.values()].map(node=>({box:new THREE.Box3().setFromObject(node)})),shadows:characterShadows});
    if(!walkers.enabled)characters.children.forEach((c,i)=>characterShadows[i].position.set(c.position.x,height(c.position.x,c.position.z)+.022,c.position.z));
    this.greetings.clear();this.dayNight.unbindTown();const old=this.content;if(old){this.island.remove(old);this.releaseExternal(old);}this.content=content;this.island.add(content);this.whaleModel=whale;this.nodes=nodes;this.labels=labels;this.leaders=leaders;this.labelLayer.replaceChildren(svg,fragment);this.motionNodes=this.art.collectMotion(content);
    this.walkers=walkers;this.characters=characters;this.landscape=landscape;this.occluders=[...nodes.values(),whale,landscape].filter(Boolean);this.labelPlacements=new Map();this.island.updateMatrixWorld(true);this.framingPoints=islandFramingPoints(this.island,whale,this.nodes);this.loading.hidden=true;this.renderer.shadowMap.needsUpdate=true;this.neededOcclusion=true;
    this.greetings.bind(characters,walkers);
    this.dayNight.bindTown({nodes,landscape,height});
    if(!this.hasProject){this.hasProject=true;this.reset(true);}if(this.selected)this.highlight(this.selected);
  }
  releaseExternal(group){
    const cachedG=new Set(this.art.geometries.values()),cachedM=new Set([...this.art.materials.values(),this.art.contactMaterial]);
    const skeletons=new Set();group.traverse(n=>{if(n.isSkinnedMesh&&n.skeleton&&!skeletons.has(n.skeleton)){skeletons.add(n.skeleton);n.skeleton.dispose();}if(n.geometry&&!cachedG.has(n.geometry))n.geometry.dispose();for(const m of [n.material].flat().filter(Boolean))if(!cachedM.has(m)){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose();}});
  }
  updateLabels(p){this.project=p;for(const b of p.buildings){const label=this.labels.get(b.id);if(label){label.textContent=b.name;label.title=`選擇${b.name}`;}}}
  setTimePreview(mode){this.dayNight?.setPreview(mode);}
  highlight(id){this.selected=id;if(this.isFallback)return;const node=this.nodes.get(id);this.ring.visible=!!node;if(node){this.ring.position.copy(node.position);this.ring.position.y+=.025;this.ring.scale.setScalar(node.scale.x);}for(const [key,label]of this.labels)label.classList.toggle('selected',key===id);}
  select(id,notify=true){this.highlight(id);const n=this.nodes.get(id);if(n&&!this.isFallback){this.userAdjusted=true;const target=n.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.75,0));this.fly(target,target.clone().add(new THREE.Vector3(6.8,5.6,9.2)));}if(notify)this.onSelect(id);}
  fly(target,position){this.orientationZoomLimits(position.clone().sub(target));if(this.reduced){this.flight=null;this.controls.target.copy(target);this.camera.position.copy(position);this.controls.update();return;}this.flight={target,position,fromTarget:this.controls.target.clone(),fromPosition:this.camera.position.clone(),started:performance.now()};}
  fullView(){
    return fitIslandView(this.framingPoints||[new THREE.Vector3(-14,-3,-7),new THREE.Vector3(10,5,7)],this.camera.aspect,this.camera.fov);
  }
  updateZoomLimits(view=this.fullView()){this.homeDistance=view.distance;Object.assign(this.controls,zoomLimits(view.distance));return view;}
  orientationZoomLimits(direction=this.camera.position.clone().sub(this.controls.target)){
    if(!this.framingPoints)return;const view=fitIslandView(this.framingPoints,this.camera.aspect,this.camera.fov,direction);this.controls.maxDistance=zoomLimits(Math.max(this.homeDistance,view.distance)).maxDistance;
  }
  reset(immediate=false){if(!this.controls)return;const {target,position}=this.updateZoomLimits();this.userAdjusted=false;this.neededOcclusion=true;const damping=this.controls.enableDamping;this.controls.enableDamping=false;this.controls.update();this.controls.enableDamping=damping;if(immediate){this.flight=null;this.camera.position.copy(position);this.controls.target.copy(target);this.controls.update();}else this.fly(target,position);this.highlight(null);}
  zoom(factor){if(this.isFallback)return;this.flight=null;this.userAdjusted=true;this.orientationZoomLimits();const offset=this.camera.position.clone().sub(this.controls.target).multiplyScalar(factor);offset.clampLength(this.controls.minDistance,this.controls.maxDistance);this.camera.position.copy(this.controls.target).add(offset);this.controls.update();}
  bindPointer(){
    const canvas=this.renderer.domElement;let start=null,active=new Set(),multi=false,moved=false;
    this.down=e=>{active.add(e.pointerId);if(active.size>1)multi=true;start={x:e.clientX,y:e.clientY,id:e.pointerId};moved=false;this.flight=null;this.userAdjusted=true;};
    this.pointerMove=e=>{if(start&&e.pointerId===start.id&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>=6)moved=true;if(e.buttons||active.size){this.greetings.hover(null);return;}const now=performance.now();if(now-(this.lastHover||0)>50){this.lastHover=now;this.greetings.hover(this.greetings.pick(e));}};
    this.up=e=>{const click=start&&start.id===e.pointerId&&!multi&&!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6;active.delete(e.pointerId);if(!active.size)multi=false;if(!click){this.orientationZoomLimits();return;}
      const character=this.greetings.pick(e);if(character){this.greetings.activate(character);start=null;return;}
      const r=canvas.getBoundingClientRect(),pointer=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(pointer,this.camera);
      const hit=ray.intersectObjects([...this.nodes.values(),this.whaleModel].filter(Boolean),true)[0];if(hit?.object.userData.buildingId)this.select(hit.object.userData.buildingId);start=null;};
    this.cancel=e=>{active.delete(e.pointerId);start=null;if(!active.size)multi=false;};this.wheel=()=>{this.flight=null;this.userAdjusted=true;this.orientationZoomLimits();};
    this.leave=()=>this.greetings.hover(null);canvas.addEventListener('pointerleave',this.leave);
    canvas.addEventListener('pointerdown',this.down);canvas.addEventListener('pointermove',this.pointerMove);canvas.addEventListener('pointerup',this.up);canvas.addEventListener('pointercancel',this.cancel);canvas.addEventListener('wheel',this.wheel,{passive:true,capture:true});
  }
  resize(){
    if(this.isFallback||!this.renderer)return;const {width,height}=this.host.getBoundingClientRect();if(!width||!height)return;
    this.camera.aspect=width/height;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio,width<600?1.4:1.75));this.renderer.setSize(width,height);
    const resolution=width<600?512:1024;if(this.sun.shadow.mapSize.x!==resolution){this.sun.shadow.mapSize.set(resolution,resolution);this.sun.shadow.dispose();this.sun.shadow.map=null;this.sun.shadow.mapPass=null;this.renderer.shadowMap.needsUpdate=true;}
    const oldHome=this.homeDistance,oldDistance=this.camera.position.distanceTo(this.controls.target);this.updateZoomLimits();
    if(!this.userAdjusted){const selected=this.selected;this.reset(true);if(selected)this.highlight(selected);}else{this.flight=null;this.orientationZoomLimits();const offset=this.camera.position.clone().sub(this.controls.target).normalize().multiplyScalar(oldDistance*(this.homeDistance/(oldHome||this.homeDistance))).clampLength(this.controls.minDistance,this.controls.maxDistance);this.camera.position.copy(this.controls.target).add(offset);this.controls.update();this.neededOcclusion=true;}
  }
  checkOcclusion(node){
    const origin=this.camera.position;node.userData.occluded=node.userData.visibilityPoints.every(local=>{const point=node.localToWorld(local.clone()),direction=point.sub(origin),distance=direction.length(),ray=new THREE.Raycaster(origin,direction.normalize(),.01,distance-.025),hit=ray.intersectObjects(this.occluders,true)[0];return !!hit&&hit.object.userData.buildingId!==node.userData.buildingId;});
  }
  layoutLabels(){
    const rect=this.host.getBoundingClientRect();if(!rect.width||!rect.height)return;const projected=[],blocked=[],symbols=[];
    blocked.push(...(this.greetings?.blockedRects||[]));
    for(const selector of ['.canvas-title','.stage-intro','.scene-toolbar','.canvas-view-label']){const n=this.host.parentElement.querySelector(selector);if(n){const r=n.getBoundingClientRect();if(r.width&&r.height)blocked.push({left:r.left-rect.left-5,right:r.right-rect.left+5,top:r.top-rect.top-5,bottom:r.bottom-rect.top+5});}}
    let i=0;
    for(const [id,node]of this.nodes){
      if(this.neededOcclusion||this.frameNumber%12===i%12)this.checkOcclusion(node);i++;
      const point=node.localToWorld(node.userData.labelPoint.clone()),v=point.clone().project(this.camera),label=this.labels.get(id);if(!label)continue;
      label.hidden=node.userData.occluded||v.z>1||v.z< -1||Math.abs(v.x)>1.02||Math.abs(v.y)>1.02;
      const line=this.leaders.get(id);if(line)line.style.display=label.hidden?'none':'';
      if(!label.hidden){projected.push({id,label,x:(v.x*.5+.5)*rect.width,y:(-v.y*.5+.5)*rect.height,width:label.offsetWidth||84,height:label.offsetHeight||27});for(const b of node.userData.symbolBoundsList){const points=[];for(const x of [b[0],b[3]])for(const y of [b[1],b[4]])for(const z of [b[2],b[5]])points.push(node.localToWorld(new THREE.Vector3(x,y,z)).project(this.camera));if(points.every(p=>p.z>-1&&p.z<1))symbols.push({id,box:{left:Math.min(...points.map(p=>(p.x*.5+.5)*rect.width))-3,right:Math.max(...points.map(p=>(p.x*.5+.5)*rect.width))+3,top:Math.min(...points.map(p=>(-p.y*.5+.5)*rect.height))-3,bottom:Math.max(...points.map(p=>(-p.y*.5+.5)*rect.height))+3}});}}
    }
    this.neededOcclusion=false;const placed=placeVenueLabels(projected,{width:rect.width,height:rect.height,blocked,symbols,selected:this.selected,previous:this.labelPlacements});this.labelPlacements=placed;this.projectedSymbols=symbols;
    for(const item of projected){const best=placed.get(item.id),line=this.leaders.get(item.id);if(!best){item.label.hidden=true;line.style.display='none';continue;}item.label.style.left=`${best.x}px`;item.label.style.top=`${best.y}px`;for(const [key,value]of Object.entries({x1:best.from.x,y1:best.from.y,x2:best.to.x,y2:best.to.y}))line.setAttribute(key,value.toFixed(2));}
  }
  frame(){
    if(this.disposed)return;this.raf=requestAnimationFrame(()=>this.frame());const now=performance.now(),dt=this.lastFrameTime?Math.min(.1,(now-this.lastFrameTime)/1000):0;this.lastFrameTime=now;if(this.isFallback||document.hidden)return;this.frameNumber++;
    this.dayNight.update(now);const time=(performance.now()-this.startTime)/1000;this.island.position.y=this.reduced?0:Math.sin(time*.42)*.12;this.art.animate(this.motionNodes,this.environment,time,this.reduced);
    this.walkers?.update(dt,{reduced:this.reduced});
    if(this.flight){const t=THREE.MathUtils.clamp((performance.now()-this.flight.started)/900,0,1),ease=t*t*(3-2*t);this.controls.target.lerpVectors(this.flight.fromTarget,this.flight.target,ease);this.camera.position.lerpVectors(this.flight.fromPosition,this.flight.position,ease);if(t===1)this.flight=null;}
    this.controls.update();const shadowInterval=this.lowPower||this.camera.aspect<1?.35:.16;if(!this.reduced&&now-(this.lastShadowTime||0)>shadowInterval*1000){this.renderer.shadowMap.needsUpdate=true;this.lastShadowTime=now;}const renderStart=performance.now();this.renderer.render(this.scene,this.camera);this.lastRenderMs=performance.now()-renderStart;const labelsStart=performance.now();this.greetings.update(dt);this.layoutLabels();this.lastLabelsMs=performance.now()-labelsStart;
  }
  dispose(){this.disposed=true;this.generation++;cancelAnimationFrame(this.raf);this.motionPreference.removeEventListener('change',this.motionChange);this.greetings?.dispose();this.dayNight?.dispose();const canvas=this.renderer?.domElement;if(canvas)for(const [type,handler]of [['pointerdown',this.down],['pointermove',this.pointerMove],['pointerup',this.up],['pointercancel',this.cancel],['pointerleave',this.leave],['wheel',this.wheel],['webglcontextlost',this.contextLost]])if(handler)canvas.removeEventListener(type,handler,type==='wheel');this.observer?.disconnect();this.controls?.dispose();this.loader.dispose();if(this.scene)this.releaseExternal(this.scene);this.art.dispose();this.sun?.shadow.dispose();this.renderer?.dispose();this.host.replaceChildren();}
}
