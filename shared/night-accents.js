import * as T from '../libs/three.module.js';
// Runtime-only replacements. Cached art materials and all original meshes stay
// intact, and are restored before the old scene is released by IslandScene.
export class NightAccents {
  constructor(){this.assignments=[];this.groups=[];this.clones=new Map();this.sphere=new T.SphereGeometry(.026,8,6);this.lantern=new T.BoxGeometry(.166,.195,.166);this.glow=new T.MeshStandardMaterial({color:'#E9CD91',emissive:'#FFDCA0',emissiveIntensity:1.5,roughness:1,transparent:true,opacity:0,depthWrite:false});this.amount=0;}
  material(original,role){
    if(!this.clones.has(original)){const clone=original.clone();clone.userData={...clone.userData,nightRole:role};this.clones.set(original,{clone,role,base:original.emissiveIntensity,emissive:original.emissive.clone()});}return this.clones.get(original).clone;
  }
  group(parent,id){const g=new T.Group();g.name='night-only-warm-accents';parent.add(g);this.groups.push(g);g.userData.buildingId=id;return g;}
  bulb(group,geometry,x,y,z){const m=new T.Mesh(geometry,this.glow);m.position.set(x,y,z);if(group.userData.buildingId)m.userData.buildingId=group.userData.buildingId;group.add(m);return m;}
  bind({nodes,landscape,height}){
    this.unbind();this.counts={windows:0,signs:0,lamps:0,parkLights:0};
    const glass=new Set(['81aeb9','7fa4b4','91aabc','85a8af']);
    for(const [id,anchor]of nodes){const model=anchor.children[0],kind=model?.userData.artKind;if(!kind)continue;
      model.traverse(n=>{if(!n.isMesh||Array.isArray(n.material))return;const m=n.material,color=m.color?.getHexString(),role=glass.has(color)?'window':kind==='cinema'&&['eed49a','a96e69'].includes(color)?'sign':null;if(!role)return;this.assignments.push({node:n,original:m});n.material=this.material(m,role);this.counts[role==='window'?'windows':'signs']++;});
      if(kind==='park'){
        let wheel;model.traverse(n=>{if(n.userData.motion?.spin===.045)wheel=n;});if(wheel){const g=this.group(wheel,id);for(let i=0;i<10;i++){const a=i*Math.PI/5;this.bulb(g,this.sphere,Math.cos(a)*.69,Math.sin(a)*.69,.075);this.counts.parkLights++;}}
        const roof=this.group(model,id);for(let i=0;i<8;i++){const a=i*Math.PI/4;this.bulb(roof,this.sphere,.56+Math.cos(a)*.47,.86,.36+Math.sin(a)*.47);this.counts.parkLights++;}
      }
    }
    const plan=landscape?.userData.townPlan;if(plan){const lamps=this.group(landscape);for(const d of plan.decor.filter(d=>d.type==='lamp')){this.bulb(lamps,this.lantern,d.x,height(d.x,d.z)+.95,d.z);this.counts.lamps++;}}
    this.setNight(this.amount);
  }
  setNight(amount){this.amount=T.MathUtils.clamp(amount,0,1);for(const {clone,role,base,emissive}of this.clones.values()){clone.emissive.copy(emissive).lerp(new T.Color('#FFDDA2'),this.amount);clone.emissiveIntensity=T.MathUtils.lerp(base,role==='window'?1.25:1.65,this.amount);}this.glow.opacity=this.amount;for(const g of this.groups)g.visible=this.amount>.001;}
  unbind(){for(const {node,original}of this.assignments)node.material=original;this.assignments=[];for(const group of this.groups)group.removeFromParent();this.groups=[];}
  dispose(){this.unbind();for(const {clone}of this.clones.values())clone.dispose();this.clones.clear();this.sphere.dispose();this.lantern.dispose();this.glow.dispose();}
}
