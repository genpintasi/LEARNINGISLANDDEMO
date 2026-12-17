import * as T from '../../libs/three.module.js';

const ease=t=>{t=T.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
function profile(rows,t){
  let i=0;while(i<rows.length-2&&t>rows[i+1][0])i++;
  const a=rows[i],b=rows[i+1],u=ease((t-a[0])/(b[0]-a[0]));return [T.MathUtils.lerp(a[1],b[1],u),T.MathUtils.lerp(a[2],b[2],u)];
}
function weights(t,indices,arm){
  const transitions=arm?[[.02,.17],[.38,.64],[.75,.93]]:[[.32,.67],[.73,.95]];
  for(let i=0;i<transitions.length;i++){const [a,b]=transitions[i];if(t<b){const u=ease((t-a)/(b-a));return {indices:[indices[i],indices[i+1],0,0],weights:[1-u,u,0,0]};}}
  return {indices:[indices.at(-1),0,0,0],weights:[1,0,0,0]};
}

// The original named Groups remain the animation controls. A Bone at each
// control's origin supplies its matrix to one shared Skeleton per doll.
// No second animation clock or replacement rig is introduced.
export function addSoftLimbs(art,root,colors){
  root.updateMatrixWorld(true);const names=['torso'];for(const side of ['left','right'])for(const part of ['shoulder','elbow','hand','hip','knee','ankle'])names.push(`${side}-${part}`);
  const bones=names.map(name=>{const bone=new T.Bone();bone.name=`skin-bind:${name}`;root.getObjectByName(name).add(bone);return bone;});root.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(bones),index=name=>names.indexOf(name),inverse=root.matrixWorld.clone().invert();
  const local=(name,x=0,y=0,z=0)=>root.getObjectByName(name).localToWorld(new T.Vector3(x,y,z)).applyMatrix4(inverse);
  for(const [side,sign]of [['left',-1],['right',1]])for(const kind of ['arm','leg']){
    const arm=kind==='arm',parts=arm?['torso',`${side}-shoulder`,`${side}-elbow`,`${side}-hand`]:[`${side}-hip`,`${side}-knee`,`${side}-ankle`],indices=parts.map(index);
    const points=arm?[
      local(`${side}-shoulder`,-sign*.030,.018),local(`${side}-shoulder`,sign*.004,-.045),local(`${side}-elbow`,0,.018),local(`${side}-elbow`,0,-.045,.001),local(`${side}-hand`,0,.008),local(`${side}-hand`,0,-.014,.003),local(`${side}-hand`,0,-.050,.004)
    ]:[local(`${side}-hip`,0,.020),local(`${side}-hip`,0,-.055),local(`${side}-knee`),local(`${side}-knee`,0,-.055),local(`${side}-ankle`,0,.010),local(`${side}-ankle`,0,-.033)];
    const path=new T.CatmullRomCurve3(points),rows=arm?[[0,.012,.018],[.12,.037,.038],[.32,.034,.035],[.50,.030,.032],[.65,.029,.031],[.77,.022,.023],[.86,.032,.026],[.94,.025,.021],[1,.0005,.0005]]:[[0,.033,.036],[.22,.034,.036],[.46,.027,.029],[.61,.030,.032],[.73,.028,.030],[.86,.026,.028],[1,.023,.025]];
    const geometry=art.geo(`ip-soft-skin:${root.userData.characterId}:${side}:${kind}`,()=>{
      const positions=[],colorsOut=[],skinIndices=[],skinWeights=[],faces=[],rings=28,sides=16,skin=new T.Color(colors.skin),sock=new T.Color(colors.cream);
      for(let i=0;i<=rings;i++){
        const t=i/rings,p=path.getPointAt(t),tangent=path.getTangentAt(t),u=new T.Vector3(1,0,0).addScaledVector(tangent,-tangent.x).normalize(),v=new T.Vector3().crossVectors(tangent,u).normalize(),[rx,rz]=profile(rows,t),w=weights(t,indices,arm),c=!arm&&t>=.73?sock:skin;
        for(let j=0;j<=sides;j++){
          const angle=j/sides*Math.PI*2,thumb=arm?.007*Math.exp(-(((t-.86)/.06)**2))*Math.max(0,-sign*Math.cos(angle)):0,point=p.clone().addScaledVector(u,Math.cos(angle)*(rx+thumb)).addScaledVector(v,Math.sin(angle)*rz);
          positions.push(...point.toArray());colorsOut.push(c.r,c.g,c.b);skinIndices.push(...w.indices);skinWeights.push(...w.weights);
          if(i<rings&&j<sides){const k=i*(sides+1)+j,n=k+sides+1;faces.push(k,k+1,n,k+1,n+1,n);}
        }
      }
      // Closed ends lie inside sleeve/shorts/shoes; the hand tip is rounded.
      for(const [row,flip]of [[0,true],[rings,false]]){const k=positions.length/3,p=path.getPointAt(row/rings),w=weights(row/rings,indices,arm),c=!arm&&row===rings?sock:skin;positions.push(...p.toArray());colorsOut.push(c.r,c.g,c.b);skinIndices.push(...w.indices);skinWeights.push(...w.weights);for(let j=0;j<sides;j++)faces.push(k,row*(sides+1)+(flip?j+1:j),row*(sides+1)+(flip?j:j+1));}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colorsOut,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndices,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeights,4));g.setIndex(faces);g.computeVertexNormals();
      // Average duplicate seam normals; no visible vertical shading seam.
      const n=g.getAttribute('normal');for(let i=0;i<=rings;i++){const a=i*(sides+1),b=a+sides,normal=new T.Vector3().fromBufferAttribute(n,a).add(new T.Vector3().fromBufferAttribute(n,b)).normalize();n.setXYZ(a,...normal.toArray());n.setXYZ(b,...normal.toArray());}return g;
    });
    const mesh=new T.SkinnedMesh(geometry,art.mat('#FFFFFF',{vertexColors:true,roughness:.88,metalness:0,emissive:colors.skinShade,emissiveIntensity:.045}));mesh.name=`${side}-${kind}-skin`;mesh.userData.continuousLimb=true;mesh.userData.controlNames=parts;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;root.add(mesh);mesh.bind(skeleton);mesh.normalizeSkinWeights();
  }
  root.userData.softSkin=true;return root;
}
