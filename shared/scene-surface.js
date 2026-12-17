import * as THREE from '../libs/three.module.js';

// V3.1 expands the body surface only; venue models keep their original scale.
export const BODY = Object.freeze({length:1.24,width:1.38,height:1.08});
export const VENUE_LAYOUT = Object.freeze({
  school:{legacy:[-3.6,-1.25],town:[-3.9,-2.85]},
  library:{legacy:[-1.2,-1.25],town:[-.9,-2.70]},
  exam:{legacy:[1.2,-1.25],town:[3.15,-2.60]},
  music:{legacy:[3.6,-1.25],town:[5.65,.10]},
  cinema:{legacy:[-3.6,1.25],town:[-5.4,.65]},
  cloud:{legacy:[-1.2,1.25],town:[-2.65,2.65]},
  park:{legacy:[1.2,1.25],town:[.15,-.05]},
  news:{legacy:[3.6,1.25],town:[3.10,2.65]}
});
export function venueLocation(position,id){
  const layout=VENUE_LAYOUT[id]||Object.values(VENUE_LAYOUT).find(v=>Math.abs(position[0]-v.legacy[0])<1e-6&&Math.abs(position[2]-v.legacy[1])<1e-6);
  return layout?[layout.town[0]+(position[0]-layout.legacy[0])*1.24,layout.town[1]+(position[2]-layout.legacy[1])*1.38]:[position[0]*1.24,position[2]*1.38];
}
// Continuous humpback body profile: x, centre y, dorsal radius, half-width.
const PROFILE = [
  [-9.4,-.14,.16,.20],[-8.6,-.16,.38,.48],[-7.5,-.14,.73,1.02],
  [-6.2,-.08,1.20,2.02],[-4.6,0,1.67,3.16],[-2.4,.04,1.96,3.77],
  [0,.05,2.10,4.02],[2.2,.02,2.02,3.99],[4.2,-.04,1.78,3.62],
  [5.7,-.13,1.40,2.85],[6.8,-.20,.91,1.92],[7.45,-.23,.38,.87],[7.65,-.23,.015,.025]
];
const cubic=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
export function whaleProfile(x) {
  x/=BODY.length;
  x=THREE.MathUtils.clamp(x,PROFILE[0][0],PROFILE.at(-1)[0]);
  let i=0;while(i<PROFILE.length-2&&x>PROFILE[i+1][0])i++;
  const t=(x-PROFILE[i][0])/(PROFILE[i+1][0]-PROFILE[i][0]);
  const a=PROFILE[Math.max(0,i-1)],b=PROFILE[i],c=PROFILE[i+1],d=PROFILE[Math.min(PROFILE.length-1,i+2)];
  return {center:cubic(a[1],b[1],c[1],d[1],t)*BODY.height,height:Math.max(.01,cubic(a[2],b[2],c[2],d[2],t))*BODY.height,width:Math.max(.01,cubic(a[3],b[3],c[3],d[3],t))*BODY.width};
}
export function backHeight(x,z) {
  const p=whaleProfile(x),side=Math.min(.999999,Math.abs(z)/p.width);
  return p.center+p.height*Math.pow(Math.max(0,1-Math.pow(side,4)),.25);
}
export function whalePoint(x,angle) {
  const p=whaleProfile(x),s=Math.sin(angle),c=Math.cos(angle);
  // Ease the nose sections beyond the meadow boundary; the town's terrain
  // sampler and the whole carrying patch remain byte-for-byte unchanged.
  const headBlend=THREE.MathUtils.smoothstep(x,7.05,8.05);
  if(x>7.05){const start=whaleProfile(7.05),end=7.65*BODY.length,t=THREE.MathUtils.clamp((x-7.05)/(end-7.05),0,1),round=Math.sqrt(Math.max(0,1-t*t));p.width=THREE.MathUtils.lerp(p.width,Math.max(.025*BODY.width,start.width*round),headBlend);p.height=THREE.MathUtils.lerp(p.height,Math.max(.015*BODY.height,start.height*round),headBlend);}
  // Keep the entire upper carrying surface unchanged. Add volume below the
  // flank, gradually fading toward the peduncle rather than stretching the town.
  const local=x/BODY.length,fullness=THREE.MathUtils.smoothstep(local,-9.4,-5)*(1-.28*THREE.MathUtils.smoothstep(local,4,7.65));
  const lower=p.height*1.18*(c-.46*fullness*Math.pow(Math.max(0,-c),1.5));
  const upper=THREE.MathUtils.lerp(p.height*Math.pow(Math.max(0,1-s**4),.25),p.height*c,headBlend);
  const point=new THREE.Vector3(x,p.center+(c>=0?upper:lower),p.width*s);
  // V3.12: a monotone rounded cap, restricted to the head outside the town.
  if(x<=7.05)return point;
  const startX=7.05,endX=7.65*BODY.length,L=endX-startX,u=THREE.MathUtils.clamp((x-startX)/L,0,1),root=whaleProfile(startX),eps=.001,prev=whaleProfile(startX-eps),centerSlope=(root.center-prev.center)/eps;
  const rootBottom=whalePoint(startX,Math.PI).y,prevBottom=whalePoint(startX-eps,Math.PI).y,lowerRadius=root.center-rootBottom,lowerSlope=centerSlope-(rootBottom-prevBottom)/eps;
  const radius=(r,slope)=>r*Math.sqrt(Math.max(0,(1-u)*(1+(2*slope/r+1/L)*L*u))),width=radius(root.width,(root.width-prev.width)/eps),top=radius(root.height,(root.height-prev.height)/eps)*(1+.12*Math.sin(Math.PI*u)**2),bottom=radius(lowerRadius,lowerSlope);
  const center=(2*u**3-3*u*u+1)*root.center+(u**3-2*u*u+u)*L*centerSlope+(-2*u**3+3*u*u)*whaleProfile(endX).center,round=THREE.MathUtils.smoothstep(x,startX,startX+.85);
  const upperShape=THREE.MathUtils.lerp(Math.pow(Math.max(0,1-s**4),.25),Math.max(0,c),round),lowerShape=THREE.MathUtils.lerp((c-.46*fullness*Math.pow(Math.max(0,-c),1.5))/(1+.46*fullness),c,round);
  return new THREE.Vector3(x,center+(c>=0?top*upperShape:bottom*lowerShape),width*s);
}
const sectionAngle=u=>{const a=u*Math.PI*2,c=Math.cos(a),v=Math.sign(c)*c*c;return Math.atan2(Math.sign(Math.sin(a))*Math.sqrt(Math.max(0,1-v*v)),v);};
function smoothSeamNormals(g){
  g.computeVertexNormals();const p=g.getAttribute('position'),n=g.getAttribute('normal'),groups=new Map();
  for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e6)).join(','),group=groups.get(key)||{sum:new THREE.Vector3(),indices:[]};group.sum.add(new THREE.Vector3().fromBufferAttribute(n,i));group.indices.push(i);groups.set(key,group);}
  for(const group of groups.values()){group.sum.normalize();for(const i of group.indices)n.setXYZ(i,group.sum.x,group.sum.y,group.sum.z);}
}
export function makeWhaleGeometry() {
  const positions=[],colors=[],indices=[],rings=132,sides=64,rootX=-9.4*BODY.length;
  const back=new THREE.Color('#5C96B3'),side=new THREE.Color('#8BB4C6'),belly=new THREE.Color('#E9E6D9'),color=new THREE.Color();
  for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++) {
    const linearX=THREE.MathUtils.lerp(-9.4,7.65,i/rings)*BODY.length,x=linearX>7.05?7.05+(7.65*BODY.length-7.05)*Math.sin((linearX-7.05)/(7.65*BODY.length-7.05)*Math.PI/2):linearX,angle=sectionAngle(j/sides),v=whalePoint(x,angle),c=Math.cos(angle);
    positions.push(v.x,v.y,v.z);
    if(c>.08)color.copy(side).lerp(back,THREE.MathUtils.smoothstep(c,.08,.9));
    else color.copy(side).lerp(belly,THREE.MathUtils.smoothstep(-c,-.05,.65));
    // Head colours follow physical height, so the single nose pole cannot
    // inherit conflicting blue/cream colours from different radial wedges.
    if(x>7.05){const h=(v.y-whalePoint(x,Math.PI/2).y)/1.4,cap=side.clone();if(h>=0)cap.lerp(back,THREE.MathUtils.smoothstep(h,.04,.9));else cap.lerp(belly,THREE.MathUtils.smoothstep(-h,.04,.85));color.lerp(cap,THREE.MathUtils.smoothstep(x,7.05,7.90));}
    color.multiplyScalar(1+.014*Math.sin(x*1.7+v.z*2.8)*Math.sin(v.y*3.1));colors.push(color.r,color.g,color.b);
    if(i<rings&&j<sides){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,a+1,b+1,b);}
  }
  // V3.11: retain the body/root ring, then loft an integrated fan volume.
  // Expand the leading rim early; the rest of each lobe fills a broad chord
  // before closing at the rounded central notch and swept, upturned tips.
  let previous=0;const tailRings=28;
  const notchProfile=w=>Math.pow((Math.sqrt(w*w+.06*.06)-.06)/(Math.sqrt(1+.06*.06)-.06),.42),roundAt=.14,roundValue=notchProfile(roundAt),roundSlope=.42*roundValue*roundAt/(Math.sqrt(roundAt*roundAt+.06*.06)*(Math.sqrt(roundAt*roundAt+.06*.06)-.06));
  for(let i=1;i<=tailRings;i++){
    const t=i/tailRings,h00=2*t**3-3*t*t+1,h10=t**3-2*t*t+t,h01=-2*t**3+3*t*t,row=positions.length/3,u=Math.min(1,t/.50),spread=u*u*u*(10+u*(-15+6*u));
    for(let j=0;j<=sides;j++){
      const a=sectionAngle(j/sides),raw=j/sides*Math.PI*2,v=Math.sign(Math.sin(raw))*Math.pow(Math.abs(Math.sin(raw)),1.35),w=Math.abs(v),p=whalePoint(rootX,a),d=whalePoint(rootX+.002,a).sub(whalePoint(rootX,a)).multiplyScalar(-2.2/.002),tipY=.03+.37*Math.pow(w,2.4);
      const z=p.z*(1-spread)+d.z*(t<.50?t*(1-t/.50)**3:0)+3.85*v*spread,span=Math.min(1,Math.abs(z)/3.85),baseX=h00*p.x+h10*d.x+h01*(rootX-1.7),q=Math.min(1,w/roundAt),notch=w<roundAt?(-2*q**3+3*q*q)*roundValue+(q**3-q*q)*roundAt*roundSlope:notchProfile(w);
      const x=baseX-(4.6-(rootX-baseX))*spread*Math.pow(span,2.15)-h01*2.9*(notch-Math.pow(w,2.15));
      const y=(h00*p.y+h10*d.y+h01*tipY)*(1-spread)+tipY*spread+Math.cos(raw)*.24*Math.pow(Math.max(0,Math.sin(Math.PI*t)),.65)*spread;
      positions.push(x,y,z);const finish=back.clone().lerp(belly,THREE.MathUtils.smoothstep(-Math.cos(a),.05,.85)*.72);color.setRGB(colors[j*3],colors[j*3+1],colors[j*3+2]).lerp(finish,THREE.MathUtils.smoothstep(t,0,.65));colors.push(color.r,color.g,color.b);
      if(j<sides){const k=previous+j,n=row+j;indices.push(k,n,k+1,k+1,n,n+1);}
    }previous=row;
  }
  // Only the small nose pole needs a cap; the tail closes along its own rim.
  for(const [ring,x,reverse]of [[rings,7.65*BODY.length,false]]) {
    const center=positions.length/3;positions.push(x,whaleProfile(x).center,0);colors.push(side.r,side.g,side.b);
    for(let j=0;j<sides;j++){const a=ring*(sides+1)+j;indices.push(center,reverse?a+1:a,reverse?a:a+1);}
  }
  // V3.12 local head refinement: split eight meridian strips, appending
  // vertices after the existing tail so all non-head vertex IDs stay stable.
  for(let i=117;i<rings;i+=2){
    const left=i*(sides+1),right=left+sides+1,x=(positions[left*3]+positions[right*3])/2,row=positions.length/3;
    for(let j=0;j<=sides;j++){const p=whalePoint(x,sectionAngle(j/sides));positions.push(p.x,p.y,p.z);for(let k=0;k<3;k++)colors.push((colors[(left+j)*3+k]+colors[(right+j)*3+k])/2);}
    for(let j=0;j<sides;j++){const a=left+j,b=right+j,m=row+j,at=(i*sides+j)*6;indices.splice(at,6,a,a+1,m,a+1,m+1,m);indices.push(m,m+1,b,m+1,b+1,b);}
  }
  const skinIndex=[],skinWeight=[],joints=[-7.4,-10.8,-13,-15.2];
  for(let i=0;i<positions.length;i+=3){const x=positions[i];let bone=0,t=0;if(x<joints[0]){bone=1;while(bone<3&&x<joints[bone])bone++;const a=joints[bone-1],b=joints[bone];t=THREE.MathUtils.smoothstep(a-x,0,a-b);}skinIndex.push(Math.max(0,bone-1),bone,0,0);skinWeight.push(1-t,t,0,0);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndex,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeight,4));g.setIndex(indices);smoothSeamNormals(g);g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function makeFinGeometry(sign=1) {
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(-.25,-.25,sign*.85),new THREE.Vector3(-1.2,-.85,sign*1.95),new THREE.Vector3(-2.65,-1.18,sign*2.8),new THREE.Vector3(-3.25,-.98,sign*3.15)]);
  const pos=[],colors=[],indices=[],rings=36,sides=20;
  const blue=new THREE.Color('#6199B4'),cream=new THREE.Color('#E3E5DC');
  for(let i=0;i<=rings;i++){
    const t=i/rings,center=curve.getPoint(t),width=.30*(1-t)**2+.68*Math.pow(Math.max(0,Math.sin(Math.PI*t)),.55)*(1-t*.28),thickness=(.10*(1-t)+.12*Math.sin(Math.PI*t))*Math.sqrt(Math.max(0,1-t));
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2,w=width*(1+.035*Math.sin(t*10*Math.PI));pos.push(center.x+Math.cos(a)*w,center.y+Math.sin(a)*thickness,center.z);
      const c=blue.clone().lerp(cream,THREE.MathUtils.smoothstep(-Math.sin(a),-.05,.7));colors.push(c.r,c.g,c.b);
      if(i<rings&&j<sides){const k=i*(sides+1)+j,n=k+sides+1;if(sign===1)indices.push(k,k+1,n,k+1,n+1,n);else indices.push(k,n,k+1,k+1,n,n+1);}
    }
  }
  const center=pos.length/3;pos.push(0,0,0);colors.push(blue.r,blue.g,blue.b);for(let j=0;j<sides;j++)if(sign>0)indices.push(center,j+1,j);else indices.push(center,j,j+1);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);smoothSeamNormals(g);g.computeBoundingBox();return g;
}
export function makeMeadowGeometry(height=backHeight) {
  const pos=[],indices=[],rings=26,sides=96;
  for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){
    const t=j/sides*Math.PI*2,r=i/rings,c=Math.cos(t),s=Math.sin(t);
    const x=5.65*BODY.length*Math.sign(c)*Math.pow(Math.abs(c),.72)*r;
    const edgeZ=3.06*BODY.width*Math.sign(s)*Math.pow(Math.abs(s),.72)*r;
    const z=THREE.MathUtils.clamp(edgeZ,-whaleProfile(x).width*.88,whaleProfile(x).width*.88);
    pos.push(x,height(x,z)+.045,z);
    if(i<rings&&j<sides){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,a+1,b+1,b);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function buildingSeat(position,scale=1,height=backHeight,rotation=0,id) {
  // Only render-space placement changes; the saved V1 position and all IDs stay intact.
  const [x,z]=venueLocation(position,id),lift=position[1]-1.55;
  let y=-Infinity;
  for(const dx of [-.86,0,.86])for(const dz of [-.65,0,.65])y=Math.max(y,height(x+(dx*Math.cos(rotation)+dz*Math.sin(rotation))*scale,z+(-dx*Math.sin(rotation)+dz*Math.cos(rotation))*scale));
  return new THREE.Vector3(x,y+.075+lift,z);
}
export function makeFootingGeometry(x,z,y,scale=1,height=backHeight,rotation=0) {
  const pos=[],index=[],count=48;
  for(let i=0;i<count;i++){
    const a=i/count*Math.PI*2,c=Math.cos(a),s=Math.sin(a),dx=.86*Math.sign(c)*Math.pow(Math.abs(c),.4),dz=.65*Math.sign(s)*Math.pow(Math.abs(s),.4);
    const wx=x+(dx*Math.cos(rotation)+dz*Math.sin(rotation))*scale,wz=z+(-dx*Math.sin(rotation)+dz*Math.cos(rotation))*scale;
    pos.push(dx,0,dz,dx,(height(wx,wz)+.04-y)/scale,dz);
  }
  const center=pos.length/3;pos.push(0,0,0);
  for(let i=0;i<count;i++){const a=i*2,b=((i+1)%count)*2;index.push(center,b,a,a,b,b+1,a,b+1,a+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals();return g;
}

// Smooth implicit cloud surface: overlapping density fields, not stacked visible spheres.
export function makeCloudGeometry(seed=0) {
  const lumps=[[-1.5,-.1,0,1,.62,.75],[-.65,.24,.08,1.05,.88,.88],[.28,.42,-.03,1.04,1,.9],[1.25,.06,0,1.08,.70,.76],[.15,-.17,.45,1.1,.56,.72]];
  const field=(x,y,z)=>lumps.reduce((sum,[a,b,c,rx,ry,rz],i)=>sum+Math.exp(-2.5*(((x-a)/rx)**2+((y-b-.06*Math.sin(seed+i))/ry)**2+((z-c)/rz)**2)),0)-.33;
  const normal=p=>{const e=.002;return new THREE.Vector3(field(p.x-e,p.y,p.z)-field(p.x+e,p.y,p.z),field(p.x,p.y-e,p.z)-field(p.x,p.y+e,p.z),field(p.x,p.y,p.z-e)-field(p.x,p.y,p.z+e)).normalize();};
  const nx=26,ny=13,nz=16,verts=[],values=[],positions=[],normals=[];
  const at=(i,j,k)=>(i*(ny+1)+j)*(nz+1)+k;
  for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)for(let k=0;k<=nz;k++){const p=new THREE.Vector3(-2.8+i/nx*5.6,-1.05+j/ny*2.7,-1.45+k/nz*3.1);verts.push(p);values.push(field(p.x,p.y,p.z));}
  const tetra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]],edges=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
    const cube=[at(i,j,k),at(i+1,j,k),at(i+1,j+1,k),at(i,j+1,k),at(i,j,k+1),at(i+1,j,k+1),at(i+1,j+1,k+1),at(i,j+1,k+1)];
    for(const t of tetra){const polygon=[];for(const [a,b]of edges){const ia=cube[t[a]],ib=cube[t[b]],va=values[ia],vb=values[ib];if((va>0)===(vb>0))continue;polygon.push(verts[ia].clone().lerp(verts[ib],va/(va-vb)));}
      if(polygon.length<3)continue;const c=polygon.reduce((v,p)=>v.add(p),new THREE.Vector3()).multiplyScalar(1/polygon.length),n=normal(c),u=polygon[0].clone().sub(c).normalize(),v=new THREE.Vector3().crossVectors(n,u).normalize();
      polygon.sort((a,b)=>Math.atan2(a.clone().sub(c).dot(v),a.clone().sub(c).dot(u))-Math.atan2(b.clone().sub(c).dot(v),b.clone().sub(c).dot(u)));
      for(let m=1;m<polygon.length-1;m++)for(const p of [polygon[0],polygon[m],polygon[m+1]]){positions.push(p.x,p.y,p.z);const n=normal(p);normals.push(n.x,n.y,n.z);}
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.computeBoundingBox();return g;
}
