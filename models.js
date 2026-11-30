import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

// Architectural miniatures communicate typology, rather than measured reconstructions.
export const C={stone:0xa7aaa0,lightStone:0xd9d7c3,wood:0x765038,red:0xa94432,wall:0xf3ead5,roof:0x607665,darkRoof:0x354f48,gold:0xd4a344,earth:0xb89566,green:0x83a86e,leaf:0x63915c,darkLeaf:0x386a50,grass:0xa4bb7e,water:0xacd9d8};
const materials=new Map();
export function material(color){if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.85}));return materials.get(color);}
const boxGeo=new THREE.BoxGeometry(1,1,1),cylinderGeo=new THREE.CylinderGeometry(1,1,1,10),ballGeo=new THREE.IcosahedronGeometry(1,1),rockGeo=new THREE.IcosahedronGeometry(1,0);
export function box(g,x,y,z,w,h,d,color){const m=new THREE.Mesh(boxGeo,material(color));m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m;}
export function cylinder(g,x,y,z,r,h,color,sides=10){const m=new THREE.Mesh(sides===10?cylinderGeo:new THREE.CylinderGeometry(1,1,1,sides),material(color));m.position.set(x,y,z);m.scale.set(r,h,r);g.add(m);return m;}
function mesh(g,geo,color,x=0,y=0,z=0){const m=new THREE.Mesh(geo,material(color));m.position.set(x,y,z);g.add(m);return m;}
function ball(g,x,y,z,r,color,scale=[1,1,1]){const m=mesh(g,ballGeo,color,x,y,z);m.scale.set(r*scale[0],r*scale[1],r*scale[2]);return m;}
function beam(g,a,b,width,color){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),m=box(g,0,0,0,width,av.distanceTo(bv),width,color);m.position.copy(av.clone().lerp(bv,.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),bv.sub(av).normalize());return m;}
export function bake(group){group.updateMatrixWorld(true);const buckets=new Map();group.traverse(m=>{if(!m.isMesh)return;const key=m.material.uuid;if(!buckets.has(key))buckets.set(key,{mat:m.material,geos:[]});let geo=m.geometry.clone().applyMatrix4(m.matrixWorld);if(geo.index){const flat=geo.toNonIndexed();geo.dispose();geo=flat;}for(const attr of Object.keys(geo.attributes))if(!['position','normal'].includes(attr))geo.deleteAttribute(attr);if(!geo.attributes.normal)geo.computeVertexNormals();buckets.get(key).geos.push(geo);});const result=new THREE.Group();for(const {mat,geos} of buckets.values()){const geometry=mergeGeometries(geos,false);geos.forEach(geo=>geo.dispose());if(!geometry)continue;const m=new THREE.Mesh(geometry,mat);m.castShadow=true;m.receiveShadow=true;result.add(m);}return result;}
export function release(g){g.traverse(m=>{m.geometry?.dispose();if(m.material?.isLineBasicMaterial||m.material?.userData?.disposable)m.material.dispose();});g.clear();}

function roofGeometry(w,d,h){const nx=16,nz=12,positions=[],indices=[];for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const u=i/nx*2-1,v=j/nz*2-1;const slope=Math.max(0,Math.min(1-Math.abs(v),(1-Math.abs(u))*2.5));const curl=.23*Math.pow(Math.abs(u),5)*Math.pow(Math.abs(v),4);positions.push(u*w/2,h*Math.pow(slope,.8)+curl,v*d/2);}for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=i*(nz+1)+j,b=a+nz+1;indices.push(a,a+1,b,a+1,b+1,b);}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;}
function roof(g,x,y,z,w,d,h,color=C.darkRoof,ornate=false,finial=false){
 const group=new THREE.Group();group.position.set(x,y,z);g.add(group);
 const under=mesh(group,roofGeometry(w,d,h),C.wood);under.position.y=-.09;under.material.side=THREE.DoubleSide;
 const top=mesh(group,roofGeometry(w,d,h),color);top.material.side=THREE.DoubleSide;
 const ridgeColor=color===C.gold?0xe6c369:color===0xa65f48?0xb97c58:0x768b79;
 box(group,0,h+.05,0,w*.51,.13,.15,ridgeColor);
 // Tile rolls follow the curved roof pitch, and catch the low afternoon light.
 for(let i=0;i<Math.round(w*3);i++){const u=-.88+i/(Math.round(w*3)-1)*1.76;for(const side of [-1,1]){let last=null;for(let j=0;j<=5;j++){const v=side*j/5;const s=Math.max(0,Math.min(1-Math.abs(v),(1-Math.abs(u))*2.5));const p=[u*w/2,h*Math.pow(s,.8)+.23*Math.pow(Math.abs(u),5)*Math.pow(Math.abs(v),4)+.025,v*d/2];if(last)beam(group,last,p,.028,ridgeColor);last=p;}}}
 for(const side of [-1,1]){const end=side*w*.255;beam(group,[end,h+.03,0],[end+side*.27,h+.23,0],.1,ridgeColor);if(finial){const ornament=mesh(group,new THREE.ConeGeometry(.18,.55,5),0xb19568,end+side*.12,h+.34,0);ornament.rotation.z=side*.32;box(group,end,h+.12,0,.32,.15,.22,0xb19568);}if(ornate){ball(group,end+side*.3,h+.31,0,.09,C.gold);for(const front of [-1,1])beam(group,[side*w*.33,.35,front*d*.4],[side*w*.5,.38,front*d*.5],.07,ridgeColor);}}
 for(const side of [-1,1])beam(group,[-w*.46,.08,side*d*.49],[w*.46,.08,side*d*.49],.065,ridgeColor);
 return group;
}
// Single-eave hip-and-gable roof: lower hipped slopes, raised gable ends and upper two slopes.
function xieshanRoof(g,x,y,z,w,d,h,color=C.darkRoof,ornate=false,finial=false){
 const lower=new THREE.Group();lower.position.set(x,y,z);g.add(lower);
 const nx=16,nz=12,positions=[],indices=[];
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const u=i/nx*2-1,v=j/nz*2-1;const t=Math.max(0,Math.min(1-Math.abs(v),(1-Math.abs(u))/.38*.45));positions.push(u*w/2,h*t,v*d/2);}
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){let a=i*(nz+1)+j,b=a+nz+1;indices.push(a,a+1,b,a+1,b+1,b);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();const m=mesh(lower,geo,color);m.material.side=THREE.DoubleSide;
 const half=w*.31, zz=d*.275, y0=h*.45, peak=h;
 for(const side of [-1,1]){
  const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.Float32BufferAttribute([side*half,y0,-zz,side*half,y0,zz,side*half,peak,0],3));tri.computeVertexNormals();const face=mesh(lower,tri,C.wall);face.material.side=THREE.DoubleSide;
  const top=new THREE.BufferGeometry();top.setAttribute('position',new THREE.Float32BufferAttribute([-half,y0,side*zz,half,y0,side*zz,-half,peak,0,half,peak,0],3));top.setIndex([0,1,2,1,3,2]);top.computeVertexNormals();const surface=mesh(lower,top,color);surface.material.side=THREE.DoubleSide;
  beam(lower,[-half,y0,side*zz],[half,y0,side*zz],.055,0x768b79);
 }
 const ridge=color===0xa65f48?0xb97960:0x849185;
 box(lower,0,peak+.04,0,half*2,.1,.13,ridge);
 // Separate tile rolls on upper and lower slopes retain the gable silhouette.
 for(let i=0;i<Math.max(7,Math.round(w*2.2));i++){
  const u=-.94+i*1.88/(Math.max(7,Math.round(w*2.2))-1), ax=Math.abs(u);
  for(const side of [-1,1]){let last=null;
   for(let j=0;j<=8;j++){const v=side*j/8,t=Math.max(0,Math.min(1-Math.abs(v),(1-ax)/.38*.45));const p=[u*w/2,h*t+.022,v*d/2];if(last)beam(lower,last,p,.018,ridge);last=p;}
   if(ax<=.62){let lastTop=null;for(let j=0;j<=5;j++){const v=side*j/5,p=[u*w/2,peak-(peak-y0)*Math.abs(v)+.025,v*zz];if(lastTop)beam(lower,lastTop,p,.022,ridge);lastTop=p;}}
  }
 }
 for(const side of [-1,1]){
  for(const front of [-1,1]){beam(lower,[side*half,y0,front*zz],[side*w*.49,.09,front*d*.49],.065,ridge);beam(lower,[-w*.47,.07,front*d*.49],[w*.47,.07,front*d*.49],.055,ridge);}
  if(finial){const ornament=mesh(lower,new THREE.ConeGeometry(.16,.48,5),0xb19568,side*half,peak+.25,0);ornament.rotation.z=side*.3;}
  if(ornate){for(const dz of [-.12,.12]){beam(lower,[side*half,peak+.03,dz],[side*(half+.26),peak+.29,dz],.09,0xe3d9ba);beam(lower,[side*(half+.26),peak+.29,dz],[side*(half+.37),peak+.52,dz],.075,0xe3d9ba);}}
 }
 return lower;
}
function steps(g,x,z,w,base=0){for(let i=0;i<3;i++)box(g,x,base+.065+i*.11,z+i*.15,w,.13,.62-i*.12,C.lightStone);}
function rail(g,x,y,z,length,axis='x',color=C.lightStone){for(let i=0;i<=Math.ceil(length/.45);i++){const p=i/Math.ceil(length/.45)*length-length/2;box(g,x+(axis==='x'?p:0),y+.2,z+(axis==='z'?p:0),.075,.43,.075,color);}box(g,x,y+.4,z,axis==='x'?length:.06,.06,axis==='z'?length:.06,color);}
function hall(g,{x=0,z=0,y=0,w=4.4,d=3,bays=5,h=1.85,roofColor=C.darkRoof,wallColor=C.wall,pillarColor=C.red,ornate=false,roofType="hip",roofHeight=1.05,overhang=1.12,finial=false}={}){
 box(g,x,y+.13,z,w+.75,.26,d+.68,C.stone);box(g,x,y+.3,z,w+.48,.12,d+.44,C.lightStone);
 box(g,x,y+h*.52+.37,z+.18,w*.94,h*.9,d*.72,wallColor);
 for(const side of [-1,1])for(let i=0;i<=bays;i++){const px=x-w/2+i*w/bays,pz=z+side*d*.43;cylinder(g,px,y+h/2+.4,pz,.072,h,pillarColor);cylinder(g,px,y+.42,pz,.11,.16,C.lightStone);box(g,px,y+h+.38,pz,.38,.12,.32,C.wood);box(g,px,y+h+.48,pz,.24,.1,.51,C.wood);box(g,px,y+h+.59,pz,.46,.12,.22,C.red);beam(g,[px-.16,y+h+.37,pz],[px-.3,y+h+.61,pz],.06,C.wood);beam(g,[px+.16,y+h+.37,pz],[px+.3,y+h+.61,pz],.06,C.wood);}
 box(g,x,y+h+.43,z-d*.43,w+.25,.16,.16,pillarColor);
 const facade=z+.18-d*.36-.045;for(let i=0;i<bays;i++){const px=x-w/2+(i+.5)*w/bays,ww=w/bays*.73;box(g,px,y+1.05,facade,ww,1.18,.065,C.wood);for(let k=1;k<4;k++)box(g,px-ww/2+k*ww/4,y+1.12,facade-.045,.027,.93,.028,C.gold);for(const yy of [.82,1.32])box(g,px,y+yy,facade-.05,ww,.025,.025,C.earth);}
 (roofType==="xieshan"?xieshanRoof:roof)(g,x,y+h+.64,z,w+overhang,d+overhang*.94,roofHeight,roofColor,ornate,finial);steps(g,x,z-d/2-.65,w*.36,y);
}
// Simplified upturned, concave helmet-roof silhouette, not a construction drawing.
function helmetRoof(g,y,w,d,h){
 const nx=20,nz=10,positions=[],indices=[];
 const height=(u,v)=>{const ridge=h*(.65+.5*u*u),edge=.12+h*.42*Math.pow(Math.abs(u),3);return edge+(ridge-edge)*Math.pow(1-Math.abs(v),.75);};
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const u=2*i/nx-1,v=2*j/nz-1;positions.push(u*w/2,height(u,v),v*d/2);}
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=i*(nz+1)+j,b=a+nz+1;indices.push(a,a+1,b,a+1,b+1,b);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();const m=mesh(g,geo,C.gold,0,y,0);m.material.side=THREE.DoubleSide;
 for(let i=0;i<22;i++){const u=-.96+i*1.92/21;for(const side of [-1,1]){let last=null;for(let j=0;j<=8;j++){const v=side*j/8,p=[u*w/2,y+height(u,v)+.025,v*d/2];if(last)beam(g,last,p,.025,0xe7bf6b);last=p;}}}
 for(let i=0;i<16;i++){const u=-1+i/8,v=-1+(i+1)/8;beam(g,[u*w/2,y+height(u,0)+.05,0],[v*w/2,y+height(v,0)+.05,0],.1,0x688377);}
}
function radialRoof(g,y,r,h,color,sides=8){const points=[new THREE.Vector2(0,h),new THREE.Vector2(r*.18,h*.84),new THREE.Vector2(r*.55,h*.35),new THREE.Vector2(r,.04),new THREE.Vector2(r*1.08,.2),new THREE.Vector2(r*1.08,.12),new THREE.Vector2(0,-.04)];const geo=new THREE.LatheGeometry(points,sides);geo.rotateY(Math.PI/sides);mesh(g,geo,color,0,y,0);for(let i=0;i<sides;i++){const a=i/sides*Math.PI*2+Math.PI/sides;beam(g,[0,y+h,0],[Math.sin(a)*r*1.08,y+.19,Math.cos(a)*r*1.08],.045,color===C.gold?0xe6c369:0x849680);}}
function pagoda(g,b){
 const id=b.id,wooden=id==='B026',dense=['B017','B021','B061','B062'].includes(id),stone=['B047','B048'].includes(id);
 const sides=id==='B021'?12:['B016','B017','B061'].includes(id)?4:8,n=({B016:7,B017:13,B021:15,B061:16,B062:10})[id]||5;
 // Rotate every polygon alike, so bases, walls and eaves have aligned corners.
 const poly=(y,r,h,color)=>{const m=cylinder(g,0,y,0,r,h,color,sides);m.rotation.y=Math.PI/sides;return m;};
 const rad=wooden?1.75:id==='B016'?1.62:1.32;
 poly(.12,rad+.42,.24,C.stone);poly(.31,rad+.27,.14,C.lightStone);steps(g,0,-rad-.62,.9,.02);
 if(stone){
  // Low-relief blocks suggest carved panels, rather than copying particular sculptures.
  poly(.39,rad+.2,.12,0x96998e);for(let a=0;a<8;a++){const t=a*Math.PI/4,f=(rad+.2)*Math.cos(Math.PI/8)+.015,plate=box(g,Math.sin(t)*f,.23,Math.cos(t)*f,.46,.13,.025,id==='B047'?0x858c81:0x9da398);plate.rotation.y=t;}
 }
 if(dense){
  const body=id==='B021'?1.42:1.1,spacing=id==='B062'?.37:.31,main=id==='B021'?0xb39a76:id==='B061'?0xd0c2a3:0xc5b698;
  poly(.43+body/2,rad,body,main);
  const face=rad*Math.cos(Math.PI/sides)+.012;box(g,0,.9,face,.29,.68,.04,0x625a4d);
  for(let i=0;i<n;i++){
   const t=i/Math.max(1,n-1),r=rad*(1-(id==='B021'?.47:id==='B017'?.43:.4)*Math.pow(t,.8)),y=.43+body+i*spacing;
   poly(y+spacing*.34,r,spacing*.68,main);poly(y+spacing*.74,r+.12,.10,0x9d8e73);poly(y+spacing*.82,r+.06,.06,0xd1c2a2);
  }
  const top=.43+body+n*spacing;cylinder(g,0,top+.24,0,.065,.55,0x8f816d);for(let i=0;i<3;i++)cylinder(g,0,top+.1+i*.11,0,.16-i*.035,.06,0xa9997e);
 }else if(id==='B016'){
  const level=.9;for(let i=0;i<7;i++){const r=rad*(1-i*.065),y=.42+i*level;poly(y+level*.44,r,level*.88,0xb88f64);poly(y+level*.87,r+.1,.09,0x8d6f54);
   const f=r*Math.cos(Math.PI/4)+.015;for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const opening=box(g,Math.sin(a)*f,y+.45,Math.cos(a)*f,.18,.28,.035,0x5f5146);opening.rotation.y=a;for(const off of [-.43,.43]){const panel=box(g,Math.sin(a)*f+Math.cos(a)*off*r,y+.43,Math.cos(a)*f-Math.sin(a)*off*r,.045,.66,.04,0x9c7654);panel.rotation.y=a;}}}
  poly(.42+7*level,rad*.57,.14,0x9c7957);cylinder(g,0,.42+7*level+.16,0,.1,.22,0x8e775b);
 }else{
  const level=wooden?1.22:id==='B047'?1.08:1;for(let i=0;i<5;i++){const r=rad*(1-i*.055),y=.42+i*level;
   poly(y+level*.4,r,level*.8,wooden?0xa0553d:0xb5b0a1);
   for(let a=0;a<sides;a++){const t=a/sides*Math.PI*2,face=r*Math.cos(Math.PI/sides)+.02,px=Math.sin(t)*face,pz=Math.cos(t)*face;const door=box(g,px,y+level*.39,pz,.22,level*.45,.045,wooden?C.darkRoof:0x625e55);door.rotation.y=t;
    for(const off of [-.25,.25]){const p=t+off;cylinder(g,Math.sin(p)*r*.98,y+level*.4,Math.cos(p)*r*.98,.045,level*.75,wooden?C.wood:0x918c80);}if(stone){const ledge=box(g,px,y+.2,pz,.62,.07,.08,0x8c9189);ledge.rotation.y=t;for(const off of [-.19,.19]){const ornament=box(g,px+Math.cos(t)*off,y+.42,pz-Math.sin(t)*off,.09,.36,.05,0x989d93);ornament.rotation.y=t;}}}
   radialRoof(g,y+level*.78,r+(wooden?.56:.4),level*(wooden?.36:.48),wooden?C.darkRoof:0x777e72,sides);
   if(wooden&&i===0)radialRoof(g,y+.34,r+.52,.24,C.darkRoof,sides);
  }
  const top=.42+5*level;cylinder(g,0,top+.28,0,.055,.9,wooden?C.gold:0x726f65);for(let i=0;i<4;i++)cylinder(g,0,top+i*.13,0,.18-i*.035,.055,wooden?C.gold:0x8b877a);ball(g,0,top+.76,0,.09,C.gold);
 }
}
function courtyard(g,{gold=false,south=false,academy=false}={}){
 const rc=gold?C.gold:south?0xa65f48:C.darkRoof;
 box(g,0,.09,0,8,.18,8,C.lightStone);box(g,0,.19,0,5.6,.04,4.9,0xc4c5ac);
 hall(g,{z:2.1,w:5,d:2.25,roofColor:rc,h:1.65,ornate:gold||south});
 for(const x of [-3,3]){const side=new THREE.Group();hall(side,{w:4.8,d:1.4,h:1.1,roofColor:rc,pillarColor:academy?C.wood:C.red});side.rotation.y=Math.PI/2;side.position.set(x,.02,-.2);g.add(side);}
 hall(g,{z:-2.8,w:4.6,d:1.2,h:1.15,roofColor:rc,ornate:south});
 for(const x of [-3.8,3.8])box(g,x,.7,0,.17,1.4,7.8,south?0xc77d61:C.red);
 if(gold){for(const x of [-1.8,1.8]){cylinder(g,x,.55,-.7,.2,.7,C.gold);ball(g,x,.96,-.7,.18,C.gold);}rail(g,0,.3,1.1,5.4);}
 if(south){for(const x of [-1.9,1.9]){cylinder(g,x,.8,-2.9,.12,1.35,C.red);ball(g,x,1.65,-2.9,.17,C.gold);}for(let i=0;i<5;i++)ball(g,(i-2)*.29,3.44,2.1,.1,i%2?C.gold:C.red);}
}
function templeHeaven(g){
 // Hall of Prayer for Good Harvests: three circular eaves belong to one hall.
 for(let i=0;i<3;i++){const r=3.3-i*.55,y=.16+i*.27;cylinder(g,0,y,0,r,.24,C.lightStone,48);for(let k=0;k<28;k++){const t=k/28*Math.PI*2;box(g,Math.sin(t)*r,y+.29,Math.cos(t)*r,.055,.35,.055,C.wall);}cylinder(g,0,y+.46,0,r,.045,C.wall,48);}
 const blue=0x285c89,edge=0x1d466c,gold=0xd6ae52;
 cylinder(g,0,1.66,0,1.68,1.6,C.red,32);
 const levels=[{y:2.35,r:2.55,inner:1.63,rise:.5},{y:3.14,r:2.02,inner:1.10,rise:.46},{y:3.88,r:1.48,inner:0,rise:.76}];
 for(const {y,r,inner,rise} of levels){
  const points=inner?[new THREE.Vector2(inner,rise),new THREE.Vector2((inner+r)*.5,rise*.52),new THREE.Vector2(r,.08),new THREE.Vector2(r*1.025,.17),new THREE.Vector2(r*1.025,.08)]:[new THREE.Vector2(0,rise),new THREE.Vector2(r*.32,rise*.72),new THREE.Vector2(r*.7,rise*.29),new THREE.Vector2(r,.08),new THREE.Vector2(r*1.025,.17),new THREE.Vector2(r*1.025,.08)];
  const cover=mesh(g,new THREE.LatheGeometry(points,48),blue,0,y,0);cover.material.side=THREE.DoubleSide;
  const rim=mesh(g,new THREE.TorusGeometry(r*1.015,.045,6,48),edge,0,y+.13,0);rim.rotation.x=Math.PI/2;
  for(let j=0;j<48;j++){const t=j*Math.PI*2/48,ri=inner||.04;beam(g,[Math.sin(t)*ri,y+rise+.018,Math.cos(t)*ri],[Math.sin(t)*r,y+.1,Math.cos(t)*r],.018,0x48779d);}
 }
 for(const [y,r] of [[2.93,1.60],[3.67,1.08]]){cylinder(g,0,y,0,r,.52,C.red,32);for(let i=0;i<16;i++){const t=i*Math.PI*2/16;cylinder(g,Math.sin(t)*r,y,Math.cos(t)*r,.055,.55,0xa14737);}cylinder(g,0,y+.27,0,r+.06,.09,0x3f6873,32);}
 cylinder(g,0,4.69,0,.17,.16,gold,24);ball(g,0,4.84,0,.15,gold);cylinder(g,0,4.99,0,.035,.17,gold,12);steps(g,0,-3.7,1.2);
}
function tulou(g){
 const shape=new THREE.Shape();shape.absarc(0,0,3,0,Math.PI*2,false);const hole=new THREE.Path();hole.absarc(0,0,2.24,0,Math.PI*2,true);shape.holes.push(hole);const geo=new THREE.ExtrudeGeometry(shape,{depth:2.8,bevelEnabled:false,curveSegments:48});geo.rotateX(-Math.PI/2);mesh(g,geo,0xc6a272,0,.15,0);
 mesh(g,new THREE.LatheGeometry([new THREE.Vector2(2.12,0),new THREE.Vector2(2.43,.63),new THREE.Vector2(3.3,.04),new THREE.Vector2(3.3,-.08),new THREE.Vector2(2.12,-.08)],48),C.darkRoof,0,2.96,0);
 for(let i=0;i<32;i++){const a=i/32*Math.PI*2;for(let floor=0;floor<3;floor++){if(floor>0){const win=box(g,Math.sin(a)*3.01,.9+floor*.73,Math.cos(a)*3.01,.16,.23,.04,C.darkRoof);win.rotation.y=a;}const p=box(g,Math.sin(a)*2.22,.6+floor*.78,Math.cos(a)*2.22,.045,.7,.045,C.wood);p.rotation.y=a;}for(const y of [1.22,2]){const bar=box(g,Math.sin(a)*2.17,y,Math.cos(a)*2.17,.43,.06,.05,C.wood);bar.rotation.y=a;}}
 box(g,0,.75,-3,.62,1.25,.16,C.wood);box(g,0,.13,0,3.5,.12,3.5,C.lightStone);hall(g,{z:.7,w:1.7,d:1.15,h:.72,bays:3});
}
function village(g,b){const canal=b.id==='B053';box(g,0,.04,0,8,.08,7.3,0xb7bc94);for(let i=0;i<7;i++){const x=i%3*2.6-2.6,z=Math.floor(i/3)*2.4-2.6;hall(g,{x,z,w:1.65+i%2*.3,d:1.38,h:.9+i%3*.1,bays:3,pillarColor:C.wood,wallColor:C.wall,roofColor:b.id==='B059'?0x717876:C.darkRoof});if([0,3,5].includes(i))for(const side of [-1,1]){box(g,x+side*.92,1.35,z,.13,.78,1.4,C.wall);box(g,x+side*.92,1.75,z-.2,.16,.12,1.05,C.darkRoof);box(g,x+side*.92,1.95,z+.35,.13,.37,.5,C.wall);}}
 if(canal){const pond=mesh(g,new THREE.CircleGeometry(1.1,32),0x609e99,2.35,.16,1.2);pond.rotation.x=-Math.PI/2;pond.scale.y=1.5;rail(g,2.35,.15,2.9,2.8);}
 if(b.id==='B059'){box(g,2,2.1,0,1.35,4.2,1.4,C.wall);for(const y of [1,2,3])for(const x of [1.67,2.33])box(g,x,y,-.72,.18,.35,.04,C.darkRoof);roof(g,2,4.23,0,1.8,1.9,.4,C.darkRoof);}
}
function tree(g,x,z,seed=0,scale=1,pink=false){const t=new THREE.Group();cylinder(t,0,.65,0,.095,1.3,C.wood);beam(t,[0,.7,0],[.38,1.45,.1],.08,C.wood);if(seed%4===0&&!pink){for(let i=0;i<3;i++){const m=mesh(t,new THREE.ConeGeometry(.7-i*.1,1.15,7),i%2?C.darkLeaf:C.leaf,0,1.2+i*.4,0);m.rotation.y=i;}}else for(let i=0;i<4;i++){const a=i*2.4;ball(t,Math.cos(a)*.36,1.6+i*.13,Math.sin(a)*.34,.65,pink?(i%2?0xe1af9e:0xc58982):seed%2?C.leaf:C.darkLeaf,[1,.8,1]);}t.position.set(x,0,z);t.scale.setScalar(scale);g.add(t);}
function garden(g){
 box(g,0,.05,0,8.5,.1,7.5,0x9bb483);const pond=mesh(g,new THREE.CircleGeometry(2.1,40),0x6ea9a0,.4,.12,-.3);pond.rotation.x=-Math.PI/2;pond.scale.y=1.23;
 for(const z of [-3.6,3.6]){box(g,0,.62,z,8.5,1.1,.15,C.wall);box(g,0,1.2,z,8.6,.1,.3,C.darkRoof);}for(let i=0;i<7;i++){const rock=mesh(g,rockGeo,i%2?C.lightStone:C.stone,-2.9+i*.5,.45+i%3*.1,-2.5);rock.scale.set(.43,.7+(i%2)*.4,.4);rock.rotation.y=i;}
 const pavilion=new THREE.Group();for(let i=0;i<6;i++){const a=i/6*Math.PI*2;cylinder(pavilion,Math.sin(a)*.72,.75,Math.cos(a)*.72,.06,1.5,C.red);}cylinder(pavilion,0,.1,0,1,.2,C.lightStone,6);radialRoof(pavilion,1.55,1.3,.85,C.darkRoof,6);pavilion.position.set(-2.1,0,1.4);g.add(pavilion);
 for(let i=0;i<9;i++){const x=2.5-i*.55,z=1.2+Math.sin(i*.7)*.6;box(g,x,.22,z,.7,.14,.4,C.lightStone);}
 hall(g,{x:2,z:2.55,w:2.9,d:1.15,h:1.05,bays:3});tree(g,3,-2.5,3,.8);tree(g,-3.3,.1,7,.9);
 for(let i=0;i<6;i++){const a=i*2.4;const leaf=mesh(g,new THREE.CircleGeometry(.16,8),0x5e8b63,.4+Math.sin(a)*1.3,.14,Math.cos(a)*1.2);leaf.rotation.x=-Math.PI/2;if(i%2===0)ball(g,.4+Math.sin(a)*1.3,.2,Math.cos(a)*1.2,.07,0xe0b2a1);}
}
function bridge(g,b){box(g,0,-.06,0,8,.1,3.9,0x71aaa4);if(b.id==='B022'){
 const shape=new THREE.Shape();shape.moveTo(-3,0);shape.quadraticCurveTo(0,3.4,3,0);shape.lineTo(3,.52);shape.quadraticCurveTo(0,4.1,-3,.52);shape.closePath();mesh(g,new THREE.ExtrudeGeometry(shape,{depth:1.7,bevelEnabled:false,curveSegments:28}),C.lightStone,0,.05,-.85);
 for(let i=0;i<24;i++){const x=-2.9+i/23*5.8,y=1.7*(1-x*x/9)+.53;for(const z of [-.87,.87]){box(g,x,y+.26,z,.07,.5,.07,C.stone);if(i<23)beam(g,[x,y+.48,z],[x+.25,1.7*(1-(x+.25)**2/9)+1.01,z],.055,C.lightStone);}}
 for(const x of [-3.3,3.3])box(g,x,.18,0,.7,.36,2.3,C.stone);
 }else if(b.id==='B087'){for(const x of [-2.7,2.7])box(g,x,.55,0,.9,1.1,1.5,C.stone);for(let i=0;i<13;i++){const x=i*.45-2.7;box(g,x,.7+Math.cos(x/3*Math.PI/2)*.65,0,.55,.22,1.8,C.wood);}hall(g,{y:1.25,w:6,d:1.35,h:.9,bays:9,pillarColor:C.wood});
 }else{for(let i=0;i<9;i++){const x=i*.82-3.28;box(g,x,.45,0,.4,.9,1.15,C.stone);if(b.id==='B050'||i%3!==0){const pier=box(g,x,.44,-.6,.35,.85,.55,C.stone);pier.rotation.y=Math.PI/4;}if(b.id==='B051'&&i%3===2){const pier=box(g,x,.44,.6,.35,.85,.55,C.stone);pier.rotation.y=Math.PI/4;}box(g,x,1.01,0,.85,.22,1.55,C.lightStone);}for(const z of [-.77,.77])rail(g,0,1.08,z,7);if(b.id==='B050'){const p=new THREE.Group();cylinder(p,0,.9,0,.32,1.6,C.lightStone);radialRoof(p,1.75,.6,.38,C.stone,6);p.position.set(-2.8,1.15,0);g.add(p);}}
}
function ruins(g,b){box(g,0,.07,0,7.5,.14,6.5,C.earth);if(b.typology_id==='mausoleum'){const mound=mesh(g,new THREE.CylinderGeometry(.8,2.3,2.3,4),0xb69b6c,0,1.25,.4);mound.rotation.y=Math.PI/4;for(const x of [-2.8,2.8])box(g,x,.3,0,.25,.4,5.4,C.stone);return;}
 for(const x of [-3.3,3.3])box(g,x,.28,0,.3,.42,5.8,0xc9ac7d);for(const z of [-2.9,2.9])box(g,0,.28,z,6.6,.42,.3,0xc9ac7d);
 for(let i=0;i<3;i++){const z=i*1.85-1.8;box(g,0,.23,z,4.5,.22,1.2,C.lightStone);for(const x of [-1.8,-.6,.6,1.8])for(const dz of [-.38,.38])cylinder(g,x,.43,z+dz,.13,.18,C.stone);}
 for(let i=0;i<8;i++)box(g,-3+i*.86,.15,-3.2,.62,.035,.4,0xdac49b);
}
function caves(g,b){
 // Landmark-focused schematic views of present-day settings, not measured surveys.
 const id=b.id,rock=id==='B015'?0xa98268:id==='B020'?0xaca69a:0xc2a47b;
 const niche=(x,y,z,w=.5,h=.8)=>{box(g,x,y+h/2,z,w,h,.055,0x514d43);};
 const figure=(x,y,z,s=1)=>{box(g,x,y+.07*s,z,.76*s,.14*s,.43*s,C.stone);ball(g,x,y+.28*s,z-.03*s,.32*s,C.lightStone,[1.25,.42,.72]);ball(g,x,y+.69*s,z,.29*s,C.lightStone,[.85,1.15,.65]);ball(g,x,y+1.15*s,z,.17*s,C.lightStone);for(const side of [-1,1])beam(g,[x+side*.2*s,y+.82*s,z],[x+side*.31*s,y+.4*s,z-.04*s],.1*s,C.lightStone);};
 if(id==='B015'){
  const cliff=new THREE.Shape();cliff.moveTo(-2.8,0);cliff.lineTo(-2.75,3.55);cliff.quadraticCurveTo(-2.6,4.8,-1.6,5.1);cliff.quadraticCurveTo(0,5.55,1.7,5.05);cliff.quadraticCurveTo(2.6,4.7,2.75,3.55);cliff.lineTo(2.8,0);cliff.closePath();mesh(g,new THREE.ExtrudeGeometry(cliff,{depth:2.1,bevelEnabled:false,curveSegments:12}),rock,0,.12,-1.05);
  for(let row=0;row<4;row++){const y=.65+row*1.03,center=row%2?.42:-.35,length=row%2?4.1:4.35;for(let i=0;i<5;i++)niche((i-2)*.88+(row%2)*.15,y,-1.09,.4,.57);box(g,center,y-.08,-1.31,length,.09,.42,C.wood);rail(g,center,y-.02,-1.55,length,'x',C.wood);}
  for(let i=0;i<9;i++)box(g,-2.5+i*.23,.28+i*.18,-1.48,.36,.09,.35,C.wood);
 }else if(id==='B020'){
  box(g,0,.05,-2.45,7,.1,1.1,0x83b8b2);box(g,0,1.45,.5,6.5,2.9,1.8,rock);
  box(g,0,.82,-.48,3.9,1.65,.12,0x766f65);figure(0,.18,-.62,2.2);for(const x of [-2.1,-1.3,1.3,2.1])figure(x,.2,-.64,.85);for(const x of [-3,3])for(const y of [.5,1.5,2.4])niche(x,y,-.43,.32,.46);
 }else{
  const height=id==='B018'?3.45:id==='B019'?3.3:2.5;
  const profile=new THREE.Shape();profile.moveTo(-3.5,0);profile.lineTo(-3.5,height*.7);profile.quadraticCurveTo(-3.15,height*.94,-2.2,height*.9);profile.quadraticCurveTo(-.7,height*1.08,.5,height*.95);profile.quadraticCurveTo(2,height*1.06,3.5,height*.73);profile.lineTo(3.5,0);profile.closePath();mesh(g,new THREE.ExtrudeGeometry(profile,{depth:1.8,bevelEnabled:false,curveSegments:10}),rock,0,.12,-.45);
  for(let row=0;row<(id==='B014'?2:3);row++)for(let i=0;i<7;i++){const x=(i-3)*.92+(row%2)*.18,y=.38+row*.88;if(id==='B019'&&row===0&&i>=2&&i<=4)continue;niche(x,y,-.48,.38,.56);}
  if(id==='B014'){box(g,0,.05,-2.15,7,.1,1,0x8cb6ab);for(const y of [.27,1.15])box(g,0,y,-.8,6.8,.08,.38,0xa58c6a);}
  if(id==='B019'){for(const x of [-1.5,0,1.5]){niche(x,.35,-.51,1.05,2.15);figure(x,.4,-.59,1.65);}}
  if(id==='B018'){for(const y of [.26,1.14,2.02])box(g,0,y,-.8,6.8,.08,.38,C.wood);for(let i=0;i<9;i++){const y=.22+i*.43;box(g,0,y+.18,-1.08,1.15-i*.035,.35,.67,0x9e4e3a);roof(g,0,y+.39,-1.08,1.5-i*.04,.98,.16,C.darkRoof);}}
 }
}
function tibet(g){for(let i=0;i<5;i++){const w=7-i*1.12,y=.5+i*.83;box(g,.15*i,y,.12*i,w,1.25,4-i*.48,i>2?0x964b3c:C.wall);box(g,.15*i,y+.66,.12*i,w+.12,.14,4.15-i*.48,C.darkRoof);for(let j=0;j<Math.max(2,7-i);j++){const x=-w/2+.5+j*(w-.5)/Math.max(2,7-i);box(g,x,y,-2.04+i*.36,.29,.39,.04,0x563e31);box(g,x,y+.03,-2.07+i*.36,.13,.26,.035,0xd8b176);}}for(const x of [-.8,1.2]){const sub=new THREE.Group();radialRoof(sub,0,.7,.5,C.gold,4);sub.position.set(x,4.5,.8);g.add(sub);}for(let i=0;i<10;i++)box(g,-2.6+i*.22,.1+i*.08,-2.5,.32,.13,.7,C.lightStone);}
function fortress(g){for(let i=0;i<12;i++){const x=i*.6-3.3,z=Math.sin(i*.6)*.65;box(g,x,.85,z,.64,1.7,1.2,C.stone);for(const dz of [-.53,.53])box(g,x,1.88,z+dz,.3,.42,.2,C.lightStone);}for(const x of [-2,2]){box(g,x,1.8,0,1.5,1.7,1.6,C.stone);for(const z of [-.81,.81])for(let i=0;i<3;i++)box(g,x+(i-1)*.55,2.86,z,.3,.35,.2,C.lightStone);box(g,x,1.96,-.82,.3,.5,.05,C.darkRoof);}}
// Site layouts are interpretive miniatures: visible foundations and routes,
// not survey-scale plans or reconstructions of lost upper structures.
function siteLandmark(g,id){
 const earth=0xbea276,soil=0x9a805e,light=0xd4c09a,stone=0xa69e88,road=0xb7ab90;
 box(g,0,.08,0,7.7,.16,7.2,earth);
 if(id==='B002'){
  // Palace-zone walls, paths and unequal courtyards suggest excavation layout.
  for(const x of [-3.15,3.15])box(g,x,.25,0,.22,.34,6.2,soil);
  for(const z of [-2.9,2.9]){box(g,-2.05,.25,z,2.2,.34,.22,soil);box(g,2.05,.25,z,2.2,.34,.22,soil);}
  box(g,-.95,.18,0,.55,.08,6.6,road);box(g,0,.18,.2,6.8,.08,.52,road);
  for(const [x,z,w,d] of [[1.3,-1.55,2.35,1.32],[1.3,1.55,2.35,1.12],[-2,-1.55,1.35,1.25],[-2,1.55,1.35,1.15]]){
   box(g,x,.29,z,w,.26,d,light);for(let k=0;k<4;k++)for(const dz of [-.34,.34])cylinder(g,x-w*.36+k*w*.24,.45,z+dz,.07,.08,stone);
  }
  for(const x of [-.52,.52])box(g,x,.21,-3.05,.23,.26,.55,light);
 }else if(id==='B013'){
  // East gateway, north range and the southwest beacon are diagrammatic.
  box(g,0,.12,0,6.4,.24,5.8,0xd0b68b);
  box(g,-2.95,.43,0,.3,.65,5.3,soil);box(g,0,.43,-2.55,6,.65,.3,soil);box(g,0,.43,2.55,6,.65,.3,soil);
  box(g,2.95,.43,-1.55,.3,.65,2,soil);box(g,2.95,.43,1.55,.3,.65,2,soil);
  for(let i=0;i<5;i++){const x=-2.4+i*.96;box(g,x,.24,-1.85,.83,.2,.9,light);box(g,x+.4,.37,-1.85,.08,.36,.9,soil);}
  box(g,-2.08,.35,1.75,1.15,.45,1.05,soil);box(g,-2.08,.75,1.75,.82,.35,.76,light);
  for(let i=0;i<4;i++)box(g,-.7+i*.4,.22,1.7,.06,.22,1.35,C.wood);
  box(g,3.32,.15,0,1.05,.06,.7,road);
 }else if(id==='B093'){
  // Elevated palace terrace and lower platforms; roof and storeys unasserted.
  box(g,-.9,.31,.15,5.5,.46,3.95,soil);box(g,-.9,.62,.15,4.85,.28,3.4,light);
  box(g,-1.85,.97,.25,2.45,.42,2.6,earth);box(g,.55,.8,.25,2.1,.22,2.6,earth);
  for(let i=0;i<6;i++)for(const z of [-.75,.95])cylinder(g,-2.75+i*.7,1.02,z,.09,.1,stone);
  for(let i=0;i<4;i++)box(g,1.9-i*.18,.24+i*.11,-1.8,1.2,.17,.5,light);
  box(g,-.6,.18,2.65,4.8,.1,.55,road);
 }
}
function earlyBuilding(g,b){
 const earth=0xbfa477,cut=0x897558,stone=0xa79d83;
 if(b.id==='B088'){
  const shape=new THREE.Shape();shape.moveTo(-3.8,-3.2);shape.lineTo(3.8,-3.2);shape.lineTo(3.8,3.2);shape.lineTo(-3.8,3.2);shape.closePath();
  for(const [x,z,r]of [[-1.8,-1,1.05],[1.6,1.2,1.2]]){const h=new THREE.Path();h.absarc(x,-z,r,0,Math.PI*2,true);shape.holes.push(h);const floor=mesh(g,new THREE.CircleGeometry(r,28),cut,x,.012,z);floor.rotation.x=-Math.PI/2;for(let i=0;i<8;i++){const a=i*Math.PI/4;cylinder(g,x+Math.cos(a)*r*.93,.21,z+Math.sin(a)*r*.93,.07,.35,C.wood);}cylinder(g,x,.05,z,.23,.08,0x6f6454);}
  const square=new THREE.Path();square.moveTo(1.1,1.3);square.lineTo(1.1,2.5);square.lineTo(2.6,2.5);square.lineTo(2.6,1.3);square.closePath();shape.holes.push(square);box(g,1.85,.012,-1.9,1.5,.02,1.2,cut);for(const x of [1.1,2.6])for(const z of [-1.3,-2.5])cylinder(g,x,.2,z,.06,.32,C.wood);
  const ground=new THREE.ExtrudeGeometry(shape,{depth:.22,bevelEnabled:false});ground.rotateX(-Math.PI/2);mesh(g,ground,earth);for(let i=0;i<16;i++)box(g,-3.5+i*.46,.24,2.8,.25,.05,.3,cut);
  // Settlement ditch and approach are diagrammatic, not a measured excavation plan.
  for(const x of [-3.45,3.45])box(g,x,.235,0,.16,.025,5.2,cut);box(g,0,.235,-2.75,5.5,.025,.16,cut);box(g,0,.24,2.8,1.1,.04,.6,earth);
 }else if(b.id==='B089'){
  box(g,0,.06,0,7,.12,5.6,0x88a99a);for(const x of [-2.2,-.75,.75,2.2])for(const z of [-1.1,1.1]){cylinder(g,x,.62,z,.09,1.24,C.wood);box(g,x,1.28,z,.15,.22,.32,C.wood);}for(let i=0;i<13;i++)box(g,-2.25+i*.375,1.17,0,.34,.1,2.8,0xb49a6e);for(const z of [-1.1,1.1])box(g,0,1.05,z,5,.19,.18,C.wood);for(const x of [-2.2,2.2])for(const z of [-1.1,1.1])cylinder(g,x,1.75,z,.08,1.25,C.wood);
  // Posts and planks illustrate the pile-supported structural principle.
  for(const x of [-2.8,-1.4,0,1.4,2.8])cylinder(g,x,.35,2,.07,.7,C.wood);for(let i=0;i<4;i++)box(g,2.65+i*.18,.9-i*.18,1.75+i*.22,.62,.09,.32,0xb49a6e);
 }else if(b.id==='B091'){
  for(let j=0;j<3;j++){const w=7-j*1.55,d=6-j*1.2,y=.16+j*.55;box(g,.3*j,y,0,w,.55,d,earth);for(const z of [-d/2,d/2])for(let i=0;i<Math.ceil(w/.45);i++)box(g,.3*j-w/2+i*.45,y+.25,z,.43,.6,.32,i%2?stone:C.stone);for(const x of [-w/2,w/2])box(g,.3*j+x,y+.25,0,.35,.6,d,stone);}box(g,-2.6,.4,-3.5,1.5,.35,1.2,stone);box(g,-1.8,.6,-2.7,.4,.7,1.9,stone);
  for(let i=0;i<7;i++){box(g,-3.4+i*.42,.38,-3.4+i*.27,.46,.5,.35,stone);box(g,2.6-i*.2,.32,-3.35+i*.35,.35,.42,.44,C.stone);}for(let i=0;i<4;i++)box(g,-.5+i*.32,.25+i*.13,-3+i*.4,1,.16,.45,stone);
 }else if(b.id==='B094'){
  box(g,0,.06,0,7.5,.12,3.5,C.earth);
  function que(x,complete,small=false){const k=small?.66:1;box(g,x,.25,0,1.3*k,.4,1.2*k,C.stone);box(g,x,1.6*k,0,.78*k,2.7*k,.83*k,C.lightStone);for(const y of [.6,1.2,1.8,2.4])box(g,x,y*k,-.425*k,.82*k,.07*k,.08,C.stone);if(complete){for(let j=0;j<3;j++)box(g,x,(3+j*.18)*k,0,(1.05+j*.22)*k,.16*k,(1.02+j*.18)*k,C.stone);box(g,x,3.65*k,0,1.02*k,.65*k,.9*k,C.lightStone);box(g,x,4.04*k,0,1.65*k,.22*k,1.38*k,C.stone);beam(g,[x-.78*k,4.14*k,0],[x,4.6*k,0],.16*k,C.stone);beam(g,[x,4.6*k,0],[x+.78*k,4.14*k,0],.16*k,C.stone);}else box(g,x,2.85,0,.9,.2,.87,stone);}
  que(-1.8,true);que(-3.1,true,true);que(1.8,false);
 }else if(b.id==='B093'){
  siteLandmark(g,b.id);
 }else if(b.id==='B095'){
  box(g,0,.06,0,7.5,.12,8.2,earth);box(g,0,.15,0,2.4,.1,8.2,0xc6bda4);for(const x of [-1.45,1.45])box(g,x,.14,0,.24,.1,8.2,cut);for(const x of [-2.6,2.6]){box(g,x,.35,.4,2.7,.55,1.1,C.earth);box(g,x,.2,-.2,2.7,.25,.2,C.stone);}for(const x of [-1.8,1.8])box(g,x,.29,.4,1,.46,2.2,stone);for(let i=0;i<9;i++)for(let j=0;j<4;j++)box(g,-.95+j*.63,.22,-2+i*.55,.58,.035,.49,0xa4977a);
  for(const x of [-1.85,1.85])for(let i=0;i<5;i++)box(g,x,.53,-.42+i*.41,.94,.1,.37,i%2?0x998b76:stone);
  for(const x of [-.42,.42])box(g,x,.205,2.35,.08,.025,2.4,cut);
 }else{
  box(g,0,.07,0,7.5,.14,6.5,earth);
  const placements=b.id==='B092'?[[0,-1.8,3.2,1],[0,0,3.2,1],[0,1.8,3.2,1],[-2.4,-2.3,1.2,1],[2.4,-2.3,1.2,1]]:b.id==='B093'?[[0,0,5,3.8],[0,.5,3.2,2]]:[[0,1.4,4.2,2],[-2,-1.5,2,1.5],[1.8,-1.5,2.2,1.5]];
  placements.forEach(([x,z,w,d],i)=>{const y=b.id==='B093'?.2+i*.28:.2;box(g,x,y,z,w,.26,d,0xc9ac7d);for(let j=0;j<4;j++)for(const dz of [-.33,.33])cylinder(g,x-w*.38+j*w*.25,y+.18,z+dz,.08,.13,C.stone);});
  for(const x of [-3.5,3.5])box(g,x,.24,0,.25,.34,6,0xad936b);if(b.id==='B092'){box(g,-2.5,.25,-3.2,1.1,.2,.7,C.lightStone);for(const z of [-2.7,2.7])for(const x of [-3.15,3.15])box(g,x,.35,z,.48,.48,.48,stone);box(g,0,.18,0,.34,.025,4.6,0xd5bd91);}if(b.id==='B090'){for(const z of [-3,3])box(g,0,.24,z,7,.34,.25,0xad936b);box(g,0,.2,0,1.15,.07,1.1,0xd4bd94);for(const x of [-2.5,2.5])for(const z of [-2.2,2.2])cylinder(g,x,.24,z,.15,.14,cut);}
 }
}

// Five distinctive site miniatures: simplified footprints, not measured plans.
function siteIdentity(g,id){
 const soil=0xb7986d,wall=0xa98459,light=0xd0b88e,stone=0x9b9f93;
 box(g,0,.07,0,7.6,.14,7,soil);
 if(id==='B012'){
  // Small square rammed-earth enclosure; gate placement remains diagrammatic.
  box(g,0,.2,0,4.6,.23,4.6,light);
  for(const z of [-2.15,2.15])box(g,0,.83,z,4.6,1.25,.4,wall);
  box(g,-2.1,.83,0,.4,1.25,4.6,wall);
  for(const z of [-1.35,1.35])box(g,2.1,.83,z,.4,1.25,1.75,wall);
  for(let i=0;i<3;i++)for(const z of [-2.15,2.15])box(g,0,.43+i*.35,z,4.5,.025,.42,light);
 }else if(id==='B011'){
  // Long leaf-like plateau between two dry river valleys.
  const s=new THREE.Shape();s.moveTo(0,-3.5);s.quadraticCurveTo(2.55,-2.2,2.2,.2);s.quadraticCurveTo(1.9,2.65,0,3.45);s.quadraticCurveTo(-2.0,2.65,-2.3,.2);s.quadraticCurveTo(-2.6,-2.2,0,-3.5);
  const geo=new THREE.ExtrudeGeometry(s,{depth:.62,bevelEnabled:false});geo.rotateX(-Math.PI/2);mesh(g,geo,soil,0,.12,0);
  box(g,0,.78,0,.35,.08,5.3,light);
  for(const x of [-1.15,1.15])for(let i=0;i<4;i++){const z=-2+i*1.25;box(g,x,.9,z,1,.34,.82,wall);box(g,x,.99,z,.78,.17,.62,light);}
  for(const x of [-2.9,2.9])box(g,x,.17,0,.55,.06,6.4,0xcab991);
 }else if(id==='B010'){
  // Outer, inner and palace enclosures make the city distinct from Jiaohe.
  for(const scale of [1,.66,.32]){const w=6.7*scale,d=6.1*scale,z=-.25*(1-scale);for(const x of [-w/2,w/2])box(g,x,.36,z,.28,.58,d,wall);for(const dz of [-d/2,d/2])box(g,0,.36,z+dz,w,.58,.28,wall);}
  for(const x of [-3.35,3.35])for(const z of [-1.8,0,1.8])box(g,x,.43,z,.55,.7,.55,soil);
  box(g,0,.25,2.6,.68,.1,1.1,light);box(g,0,.42,-.6,1.2,.45,1.25,light);
  for(const x of [-2.1,2.1])box(g,x,.24,1.5,1.3,.22,1.1,light);
 }else if(id==='B064'){
  // Tangya's standing memorial archway and low archaeological traces.
  box(g,0,.2,0,6.3,.25,5.1,0xc1ad83);box(g,0,.35,-.1,2.8,.28,1.8,light);
  box(g,0,.24,1.8,1,.08,2.3,0xc9b99c);
  for(const x of [-1.32,-.46,.46,1.32]){box(g,x,1.35,2.05,.22,2.45,.22,stone);box(g,x,.22,2.05,.42,.24,.38,light);}
  for(const y of [1.75,2.3])box(g,0,y,2.05,3.05,.19,.26,stone);
  for(const x of [-.9,0,.9])box(g,x,2.52,2.05,.72,.18,.36,stone);
  for(const x of [-2.7,2.7])box(g,x,.29,-.9,.22,.36,3,stone);
 }else if(id==='B065'){
  // Mountain ridge with successive masonry gates and ascending path.
  for(let i=0;i<4;i++)box(g,0,.25+i*.35,.4-i*.55,6.8-i*.75,.5,5.7-i*.6,i%2?0x9b987d:0xaaa489);
  for(let i=0;i<9;i++)box(g,0,.35+i*.16,2.7-i*.55,.85,.17,.62,light);
  for(let k=0;k<3;k++){const z=2-k*1.4,y=.65+k*.55;for(const x of [-1.05,1.05])box(g,x,y+.35,z,.64,1,.55,stone);box(g,0,y+.92,z,2.75,.2,.6,stone);for(const side of [-1,1])box(g,side*2.2,y+.25,z,1.75,.65,.35,stone);}
 }
}
// Curatorial miniatures distinguish excavation traces, without reconstructing roofs.
function moreSites(g,id){
 const earth=0xb79b71,light=0xd2be96,dark=0x957b5b,stone=0xa59e8b,water=0x8fb7a5;
 box(g,0,.07,0,7.6,.14,7,earth);
 const pad=(x,z,w,d,h=.25)=>box(g,x,.14+h/2,z,w,h,d,light);
 const wall=(x,z,w,d,h=.45)=>box(g,x,.14+h/2,z,w,h,d,dark);
 const dots=(x,z,w,d)=>{for(let i=0;i<4;i++)for(const t of [-1,1])cylinder(g,x-w*.36+i*w*.24,.45,z+t*d*.32,.07,.09,stone);};
 if(id==='B003'){
  box(g,0,.15,2.95,7.5,.05,.55,water);
  for(const [x,z,w,d] of [[-2,-1.9,1.6,1],[0,-1.8,1.7,1],[2,-1.7,1.5,1],[-1.4,.05,2,1.1],[1.2,.1,1.6,1.25],[-1.9,1.85,1.2,.8],[1.4,1.8,1.3,.8]]){pad(x,z,w,d);dots(x,z,w,d);}
 }else if(id==='B004'){
  // Fengchu building foundation: an inner courtyard, with flanking foundations.
  pad(0,-2.25,4.8,1.1);pad(-2,-.1,.8,3.2);pad(2,-.1,.8,3.2);pad(0,2,4.8,.75);pad(0,.1,2.7,2.7,.08);
  for(const x of [-1.9,-.65,.65,1.9])cylinder(g,x,.47,-2.25,.09,.12,stone);
  box(g,0,.24,2.5,.9,.08,1.1,dark);
 }else if(['B006','B008'].includes(id)){
  const tang=id==='B008';for(const x of [-3.2,3.2])wall(x,0,.3,6.4);wall(0,-3.05,6.5,.3);
  for(const x of [-2.1,2.1])wall(x,3.05,2.3,.3);
  box(g,0,.18,1.8,.7,.08,3,0xc5b698);
  if(tang){pad(0,-1.35,4.8,2.15,.75);pad(-2.65,-1,1.05,1.25,.4);pad(2.65,-1,1.05,1.25,.4);for(let i=0;i<5;i++)box(g,0,.2+i*.11,.5-i*.25,1.15,.15,.4,light);}
  else{pad(0,-1.1,4.5,2.65,.55);pad(-2,1.35,1.2,1,.2);pad(2,1.35,1.2,1,.2);dots(0,-1.1,4,2);}
 }else if(id==='B009'){
  for(const x of [-2.5,2.5]){wall(x,0,2.5,1.4,.85);box(g,x,.23,-.8,2.5,.18,.25,stone);}
  for(const x of [-1.1,1.1])wall(x,0,.65,1.55,.8);
  for(const x of [-2.05,0,2.05])box(g,x,.19,-.4,.7,.07,5.8,light);
 }else if(['B007','B085','B086'].includes(id)){
  const ye=id==='B085';for(const x of [-3.2,3.2])wall(x,0,.28,6.3);for(const z of [-3,3])wall(0,z,6.5,.28);
  box(g,0,.19,0,.5,.07,5.8,light);if(ye)wall(0,.5,6.3,.22,.3);
  pad(0,-1.8,3.1,1.2,.35);pad(-1.7,1.45,1.5,1.1);pad(1.7,1.45,1.5,1.1);
  if(id==='B086')for(const x of [-1.8,1.8])box(g,x,.18,0,.32,.06,5.8,light);
 }else if(id==='B001'){
  box(g,0,.18,0,5.5,.2,5.2,0xabb395);for(const x of [-2.7,2.7])wall(x,0,.36,5.4,.28);
  for(const z of [-2.5,2.5])wall(0,z,5.5,.36,.28);pad(0,-.7,2.2,2,.38);
  for(const x of [-3.3,3.3])box(g,x,.16,0,.45,.06,6.4,water);
 }else if(id==='B063'){
  for(let i=0;i<3;i++)box(g,0,.18+i*.22,-.9+i*.55,6.4-i*.8,.35,4.8-i*.65,i%2?earth:0xa9a88b);
  for(let i=0;i<9;i++)box(g,-2.7+i*.58,.53,-1.3,.55,.4,.28,stone);
  box(g,0,.22,2.7,6.3,.06,.55,water);pad(0,-.15,2.6,1.2,.15);
 }else if(id==='B005'||id==='B074'){
  const mound=mesh(g,new THREE.CylinderGeometry(id==='B005'?1.15:.55,id==='B005'?2.35:1.15,id==='B005'?1.65:1.8,4),earth,0,1,0);mound.rotation.y=Math.PI/4;
  if(id==='B005'){for(const x of [-3.2,3.2])wall(x,0,.25,6);for(const z of [-2.8,2.8])wall(0,z,6.4,.25);}
  else{for(const x of [-2.65,2.65])wall(x,0,.25,5.6);for(const z of [-2.5,2.5])wall(0,z,5.3,.25);pad(0,2.15,1.3,.65,.12);}
 }
}
// Landmark-oriented interpretations. Layouts are schematic and are not site plans.
function distinctCase(g,b){
 const id=b.id,ground=0xd0c5a6,water=0x79b1ac;
 const base=()=>box(g,0,.08,0,8,.16,7,ground);
 const pond=(x,z,rx,rz)=>{const m=mesh(g,new THREE.CircleGeometry(1,32),water,x,.19,z);m.rotation.x=-Math.PI/2;m.scale.set(rx,rz,1);};
 const smallHall=(x,z,w=2.5,d=1.35,opts={})=>hall(g,{x,z,w,d,h:1.05,bays:3,...opts});
 const huiHouse=(x,z)=>{smallHall(x,z,1.55,1.15,{pillarColor:C.wood});for(const side of [-1,1])for(let k=0;k<3;k++){const h=2.25+k*.25;box(g,x+side*.98,h/2+.15,z+(k-1)*.4,.12,h,.42,C.wall);box(g,x+side*.98,h+.15,z+(k-1)*.4,.16,.07,.43,C.darkRoof);}};
 const wall=(x,z,w,d)=>box(g,x,.55,z,w,.95,d,C.wall);
 if(['B030','B032','B033','B035','B036','B037','B038','B042','B044','B046','B067','B068','B069','B071','B073','B076','B077','B078','B080','B084'].includes(id)){
  base();
  const southern=['B046','B067','B068','B076','B078','B084'].includes(id),roofColor=southern?0xa65f48:['B037','B038','B044'].includes(id)?C.gold:C.darkRoof;
  const props={roofColor,ornate:southern,pillarColor:id==='B071'?C.wood:C.red};
  if(id==='B042'||id==='B073'){
   for(let i=0;i<3;i++){const y=.1+i*.42,z=2-i*1.7;box(g,0,y,z,6-i*.65,.6,1.8,0xa9aa8c);smallHall(0,z,4-i*.5,1.25,{...props,y:y+.3});}for(let i=0;i<5;i++)box(g,0,.22+i*.13,3-i*.29,1,.16,.34,C.lightStone);for(const x of [-3,3])tree(g,x,.2,2,.72);
  }else if(id==='B067'){
   for(const x of [-2.3,0,2.3])for(const z of [-2,0,2])smallHall(x,z,2,1.05,props);
  }else if(id==='B068'){
   wall(-2.3,0,.16,5);wall(2.3,0,.16,5);smallHall(0,-1.9,4.5,1.5,props);smallHall(0,2,4.5,1.25,props);for(const x of [-1.6,-.8,0,.8,1.6])ball(g,x,2.35,-1.9,.12,C.gold);
  }else if(id==='B069'){
   for(let i=0;i<3;i++){const x=-2.2+i*2.2,y=i*.3;box(g,x,y+.15,0,2.2,.3,6,0xbeb39d);smallHall(x,1.4,1.9,1.3,{...props,y:y+.3});smallHall(x,-1.7,1.9,1.3,{...props,y:y+.3});}
  }else if(id==='B037'){
   for(const z of [-2.5,-.2,2.2]){box(g,0,.25,z,5.3,.34,1.65,C.lightStone);smallHall(0,z,4.3,1.15,{...props,y:.42,h:1.4});}for(const x of [-3.6,3.6])wall(x,0,.18,6.8);
  }else if(id==='B038'){
   cylinder(g,0,.85,-2,1,1.5,C.red,8);const pavilion=new THREE.Group();radialRoof(pavilion,1.7,1.35,.85,C.gold,8);pavilion.position.z=-2;g.add(pavilion);smallHall(0,.4,4.2,1.4,props);for(const x of [-2.7,2.7])smallHall(x,1.9,1.7,1.1,props);
  }else if(id==='B044'){
   for(const x of [-2.6,2.6])wall(x,0,.3,5.7);for(const z of [-2.75,2.75])wall(0,z,5.5,.3);box(g,0,1.1,-.8,3.6,2,2,C.wall);box(g,0,2.15,-.8,3.9,.18,2.3,C.gold);smallHall(0,1.6,4.2,1.15,props);
  }else if(id==='B046'){
   smallHall(0,0,3.5,1.6,{...props,roofType:'xieshan'});roof(g,0,1.43,0,5.1,3.25,.35,roofColor,true);for(const x of [-3,3]){const tower=new THREE.Group();cylinder(tower,0,1,0,.45,1.7,C.lightStone,8);for(let i=0;i<5;i++)radialRoof(tower,.4+i*.36,.6-i*.04,.2,C.stone,8);tower.position.x=x;g.add(tower);}
  }else if(id==='B076'||id==='B078'||id==='B080'){
   for(const z of [-2.3,0,2.2]){smallHall(0,z,4.7,1.35,{...props,roofType:((id==='B076'&&z===0)||(id==='B078'&&z===2.2))?'xieshan':'hip'});if((id==='B076'&&z===0)||(id==='B078'&&z===2.2))roof(g,0,1.38,z,5.55,2.35,.32,roofColor,true);}for(const x of [-3,3])wall(x,0,.18,5.8);if(id==='B078')for(const x of [-2.7,2.7])smallHall(x,0,1.25,1,props);if(id==='B076')box(g,0,.34,2.05,2,.45,1,C.wood);
  }else if(id==='B077'){
   smallHall(-1.8,-1.1,3.1,1.55,props);smallHall(1.8,-1.1,3.1,1.55,props);for(const x of [-1.8,1.8])smallHall(x,2,2.9,1,props);wall(0,0,.18,5.6);
  }else if(id==='B032'||id==='B033'||id==='B071'){
   for(const z of [-2.3,0,2.2])smallHall(0,z,id==='B032'?4.8:3.7,1.1,props);for(const x of [-3,3])wall(x,0,.16,6);if(id==='B032')for(const x of [-2.2,2.2])tree(g,x,1,1,.6);if(id==='B071')for(const x of [-3.4,3.4])tree(g,x,-1,4,.8);
  }else if(id==='B030'){
   for(const z of [-2.2,0,2.2])smallHall(0,z,4.3,1.3,props);for(const x of [-3.2,3.2])wall(x,0,.2,6);
  }else if(id==='B035'||id==='B036'){
   smallHall(0,-1.5,id==='B035'?3.8:4.6,1.8,id==='B035'?{...props,roofType:'xieshan'}:props);smallHall(0,2.1,3.4,1.1,props);if(id==='B036')for(const x of [-2.8,2.8])smallHall(x,0,1.2,1.5,props);
  }else{smallHall(0,-1.5,4.4,1.7,props);smallHall(0,2,4,1.1,props);for(const x of [-3,3])wall(x,0,.18,5.8);}
  return true;
 }
 if(['B040','B041','B045','B054','B055','B056','B057','B079','B083'].includes(id)){
  base();
  if(id==='B040'||id==='B041'){
   pond(0,1,3.6,1.85);const hill=mesh(g,new THREE.ConeGeometry(3,2.5,9),0x87a37b,0,1.4,-2);hill.scale.z=.55;smallHall(0,-1.9,3,1.3,{y:1.55,roofColor:id==='B040'?C.gold:C.darkRoof});smallHall(-2,1.2,1.6,.9);for(let i=0;i<7;i++)box(g,1.1+i*.32,.25,1.5,.35,.12,.55,C.lightStone);
  }else if(id==='B045'){
   for(const x of [-2.8,2.8])for(const z of [-2,2])tree(g,x,z,3,.8);box(g,0,.8,0,3.4,1.45,2.1,C.wall);box(g,0,1.55,0,3.65,.18,2.35,C.red);box(g,0,1.75,0,2.8,.24,1.5,C.gold);pond(2,2,.9,.55);
  }else if(id==='B079'){
   for(const x of [-2.2,0,2.2])smallHall(x,-2.1,2,1.1,{roofColor:0xa65f48});pond(.8,.65,1.5,1);smallHall(-2,1.8,2,1.1,{roofColor:0xa65f48});for(let i=0;i<5;i++)box(g,-.3+i*.35,.24,2.2,.38,.12,.35,C.lightStone);
  }else if(id==='B083'){
   wall(0,-2.5,5.2,.16);wall(-2.5,0,.16,5);wall(2.5,0,.16,5);pond(.1,0,1.1,.8);smallHall(0,2.2,4.8,1.1);for(const x of [-1.8,1.8])tree(g,x,-1.5,1,.55);
  }else{
   const p=id==='B054'?[0,0,2.8,1.9]:id==='B055'?[0,.2,1.35,1]:id==='B056'?[.7,-.5,1.6,1.1]:[0,2.8,3.5,.55];pond(...p);
   if(id==='B057'){for(let i=0;i<7;i++){const r=mesh(g,rockGeo,C.stone,-2.6+i*.8,.42,-.5);r.scale.set(.55,.8,.5);}smallHall(0,-2.2,2.3,1.25);}
   else{smallHall(-2.6,-1.7,2.2,1.15);smallHall(2.5,1.8,2.1,1.05);if(id==='B056')for(let i=0;i<6;i++){const r=mesh(g,rockGeo,C.lightStone,-2+i*.35,.55,1.7);r.scale.set(.38,.8+i*.08,.38);}for(let i=0;i<6;i++)box(g,-1.5+i*.6,.28,2.8,.62,.08,.22,C.wood);}
   for(const x of [-3.3,3.3])tree(g,x,-2.5,2,.7);
  }return true;
 }
 if(['B034','B052','B053','B059','B060','B066','B081','B082'].includes(id)){
  base();
  if(id==='B034'){
   for(const x of [-3.4,3.4])wall(x,0,.35,6.8);for(const z of [-3.2,3.2])wall(0,z,6.8,.35);for(const z of [-1.7,1.7])for(const x of [-1.7,1.7])smallHall(x,z,2,1.2);box(g,0,.2,0,.75,.08,6,0xbfb59d);
  }else if(id==='B066'){
   for(const x of [-2.6,2.6])for(const z of [-2,1.8])smallHall(x,z,1.7,1.1,{pillarColor:C.wood});for(let a=0;a<8;a++){const t=a*Math.PI/4;cylinder(g,Math.sin(t)*.85,.9,Math.cos(t)*.85,.07,1.65,C.wood);}for(let i=0;i<13;i++){const r=1.25-i*.052,y=1.65+i*.24;cylinder(g,0,y-.08,0,r*.68,.18,C.wood,8);radialRoof(g,y,r,.17,C.darkRoof,8);}cylinder(g,0,4.92,0,.08,.55,C.gold);pond(0,2.7,1.25,.48);
  }else if(id==='B081'){
   for(const x of [-3.1,3.1])wall(x,0,.25,6);for(const z of [-2.5,0,2.5])smallHall(0,z,4.8,1.1);for(const x of [-2.5,2.5])for(const z of [-1.5,1.5])smallHall(x,z,1.3,1.2);for(const x of [-3.1,3.1])for(const z of [-2.8,2.8]){box(g,x,1.25,z,.8,2.3,.8,0xb6b3a3);for(const y of [.7,1.35,2])box(g,x,y,z-.41,.15,.16,.04,C.darkRoof);roof(g,x,2.42,z,1,.95,.32,C.darkRoof);}
  }else if(id==='B082'){
   for(const x of [-2.3,0,2.3]){smallHall(x,-1.4,2,1.5);box(g,x,1.6,-2.08,1.5,.72,.05,C.wall);for(const dx of [-.45,.45])box(g,x+dx,1.65,-2.12,.3,.43,.06,0x764d43);}for(const x of [-3.25,3.25])wall(x,0,.18,6);wall(0,-2.9,6,.18);box(g,0,.75,3,1.3,1.4,.3,C.wall);box(g,0,.2,.65,5.2,.05,2.5,0xc7c2ad);
  }else{
   for(const x of id==='B052'||id==='B053'?[-2.7,0,2.7]:[-2.7,-.8,1.1,2.8])for(const z of [-2.2,1.9]){if(id==='B053'&&x===0&&z===1.9)continue;if(id==='B052'||id==='B053')huiHouse(x,z);else smallHall(x,z,1.55,1.15,{pillarColor:C.wood});}
   if(id==='B053')pond(0,1.2,1.5,.95);if(id==='B060'){box(g,0,.19,0,7,.05,.5,water);box(g,-.6,.19,0,.45,.05,5,water);}if(id==='B052')box(g,0,.2,0,.55,.04,6,C.lightStone);if(id==='B059'){box(g,0,1.9,0,1.35,3.65,1.35,C.wall);for(const y of [1,2,3])for(const x of [-.35,.35])box(g,x,y,-.69,.2,.3,.04,C.darkRoof);roof(g,0,3.75,0,1.75,1.75,.45,C.darkRoof);}
  }return true;
 }
 if(id==='B070'){
  base();for(let i=0;i<3;i++){const y=.25+i*1.03,w=4.1-i*.38,d=2.8-i*.22;box(g,0,y+.52,0,w*.92,1.04,d*.75,0x883d30);for(const x of [-w*.46,-w*.23,0,w*.23,w*.46])for(const z of [-d*.4,d*.4])cylinder(g,x,y+.55,z,.055,1,C.red);for(const z of [-d*.43,d*.43]){box(g,0,y+.22,z,w,.07,.07,0x754d39);if(i===1)rail(g,0,y+.25,z,w,'x',0x874635);}helmetRoof(g,y+1,w+.9,d+.8,.68);}
  box(g,0,2.9,-1.12,1.25,.28,.06,0x353e32);steps(g,0,-2.2,1.3,.1);return true;
 }
 if(id==='B072'){
  // The main river, banks and three works are a spatial teaching diagram.
  const surface=(points,color,y)=>{const shape=new THREE.Shape();shape.moveTo(points[0][0],-points[0][1]);for(const [x,z] of points.slice(1))shape.lineTo(x,-z);shape.closePath();const m=mesh(g,new THREE.ShapeGeometry(shape),color,0,y,0);m.rotation.x=-Math.PI/2;return m;};
  surface([[-2.3,-3.5],[2.35,-3.1],[3.25,-2],[3.1,-.4],[3.55,1.4],[2.6,3.5],[-2.55,3.1],[-3.6,1.7],[-3.1,0],[-3.5,-1.6]],0x78b2af,.12);
  surface([[-2.3,-3.5],[-1.95,-3.45],[-2.55,-2],[-2.7,-.5],[-2.55,1],[-2.15,3.15],[-2.55,3.1],[-3.6,1.7],[-3.1,0],[-3.5,-1.6]],0x91a87b,.17);
  surface([[2.35,-3.1],[1.95,-3.15],[2.4,-1.8],[2.55,-.2],[2.3,1.1],[2.2,3.4],[2.6,3.5],[3.55,1.4],[3.1,-.4],[3.25,-2]],0x9eae85,.17);
  // Fish-mouth divider: pointed upstream, widening gradually downstream.
  surface([[-.1,-2.75],[-.47,-1.75],[-.63,2.8],[.58,2.8],[.43,-1.75]],0xc5b69a,.22);
  surface([[-.08,-2.56],[-.31,-1.7],[-.38,2.7],[.37,2.7],[.28,-1.7]],0xa8a593,.25);
  // The low spillway and the narrowed intake are indicative, not surveyed.
  box(g,-1.48,.22,1.8,1.8,.16,.28,0xc4baa1);for(const x of [1.65,2.8])box(g,x,.4,2.2,.65,.55,1.1,0x98a681);
  for(const x of [-2.25,-1.35,.95,1.8])for(const z of [-2,-.4,.9])box(g,x,.135,z,.07,.014,.55,0xc1ded4);
  for(const x of [-3.05,3.05])for(const z of [-2.5,0,2.5])tree(g,x,z,2,.35);
  return true;
 }
 if(id==='B075'){
  for(let i=0;i<13;i++){const x=-3.4+i*.56,y=.35+Math.sin(i*.25)*.4,z=Math.sin(i*.45)*.7;box(g,x,y,z,.6,.7,.55,C.stone);box(g,x,y+.45,z,.6,.2,.58,C.lightStone);}for(const x of [-2.7,2.5]){const z=Math.sin((x+3.4)/.56*.45)*.7;box(g,x,1.05,z,1.05,1.6,1,C.stone);for(const dz of [-.4,.4])box(g,x,1.9,z+dz,1,.2,.2,C.lightStone);}return true;
 }
 return false;
}
export function createBuildingModel(b){const g=new THREE.Group();const south=b.region_ids.some(r=>['minnan','taiwan','guangfu','chaoshan','hongkong','macao'].includes(r));
 if(Number(b.id.slice(1))>=88&&Number(b.id.slice(1))<=95)earlyBuilding(g,b);
 else if(['B001','B003','B004','B005','B006','B007','B008','B009','B063','B074','B085','B086'].includes(b.id))moreSites(g,b.id);
 else if(['B010','B011','B012','B064','B065'].includes(b.id))siteIdentity(g,b.id);
 else if(['B002','B013'].includes(b.id))siteLandmark(g,b.id);
 else if(distinctCase(g,b)){}
 else if(b.id==='B043')tibet(g);
 else if(b.id==='B044')courtyard(g,{gold:true});
 else if(b.id==='B045')garden(g);
 else if(b.survival_state==='ruins')ruins(g,b);
 else if(b.id==='B039')templeHeaven(g);
 else if(b.id==='B058')tulou(g);
 else if(b.id==='B062'){for(const x of [-1.55,1.55]){const tower=new THREE.Group();pagoda(tower,b);tower.scale.setScalar(.72);tower.position.x=x;g.add(tower);}}
 else if(b.typology_id==='pagoda')pagoda(g,b);
 else if(b.typology_id==='bridge')bridge(g,b);
 else if(b.typology_id==='cave')caves(g,b);
 else if(b.typology_id==='garden')garden(g);
 else if(['settlement','residence','city'].includes(b.typology_id))village(g,b);
 else if(b.id==='B025'){hall(g,{w:5,d:3.6,h:2.1,bays:5});hall(g,{y:2.6,w:4,d:2.8,h:1.6,bays:5,roofType:'xieshan'});}
 else if(b.id==='B049'){
  // Existing stone portal and roofless prayer-hall remains; layout is schematic.
  const stone=0xaaa99b,dark=0x666c67;
  const pointedWall=(x,y,z,w,h,openings,depth=.23)=>{
   const shape=new THREE.Shape();shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(w/2,h);shape.lineTo(-w/2,h);shape.closePath();
   for(const [cx,bottom,ow,oh,rect] of openings){const hole=new THREE.Path();hole.moveTo(cx-ow/2,bottom);if(rect){hole.lineTo(cx-ow/2,bottom+oh);hole.lineTo(cx+ow/2,bottom+oh);}else{hole.lineTo(cx-ow/2,bottom+oh*.63);hole.quadraticCurveTo(cx-ow/2,bottom+oh*.85,cx,bottom+oh);hole.quadraticCurveTo(cx+ow/2,bottom+oh*.85,cx+ow/2,bottom+oh*.63);}hole.lineTo(cx+ow/2,bottom);hole.closePath();shape.holes.push(hole);}
   const m=mesh(g,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:8}),stone,x,y,z);return m;
  };
  box(g,0,.08,0,8,.16,6.7,0xc9c1aa);
  // Gate has a tall, deep recessed sequence of pointed portals.
  for(let i=0;i<3;i++)pointedWall(2.15,.16,-2.8+i*.37,2.55,3.85-i*.12,[[0,0,1.25-i*.13,2.95-i*.2]],.32);
  box(g,2.15,4.08,-2.28,2.75,.19,1.45,0xb5b3a6);for(const x of [1.05,1.6,2.15,2.7,3.25])box(g,x,4.25,-2.9,.26,.25,.18,stone);
  box(g,2.15,3.18,-2.84,1.32,.11,.08,dark);
  for(let i=0;i<3;i++)box(g,2.15-i*.12,3.18,-2.89,.07,.045,.02,0xd2d0bd);
  // Western prayer hall: no roof, pointed openings and scattered surviving bases.
  pointedWall(-1.1,.16,-2.55,3.85,2.05,[[-1.12,.55,.48,1.05,true],[0,.12,.85,1.62],[1.12,.55,.48,1.05,true]]);
  pointedWall(-1.1,.16,2.25,3.85,1.75,[[-1.15,.5,.4,.9,true],[1.15,.5,.4,.9,true]]);
  for(const x of [-3.03,.83])box(g,x,1.15,-.05,.23,2,4.8,stone);
  for(const x of [-2.2,-1.1,0])for(const z of [-1,1])cylinder(g,x,.28,z,.18,.22,0xc5c4b5,8);
  hall(g,{x:2.15,z:1.35,w:1.55,d:1.15,h:.8,bays:3,pillarColor:C.wood});
  steps(g,2.15,-3.35,.9,.1);
 }
 else if(b.typology_id==='fortress')fortress(g);
 else if(b.typology_id==='observatory'){box(g,0,1.3,0,3.2,2.6,3.5,C.stone);for(const x of [-1.6,1.6])box(g,x,1.5,0,.3,3,3.6,C.lightStone);box(g,0,.15,-3,1.1,.3,5.5,C.lightStone);rail(g,0,2.6,1.5,3.3);}
 else if(b.typology_id==='waterworks'){box(g,0,.06,0,7,.12,6,0x77a99b);for(const x of [-1.5,1.5]){const m=box(g,x,.4,0,.8,.8,6,C.stone);m.rotation.y=x<0?.3:-.3;}for(let i=0;i<10;i++)box(g,.1+Math.sin(i)*.2,.27,i*.5-2.4,.5,.45,.4,C.earth);}
 else if(['palace','ritual','ancestral_hall','guild_hall','academy','building_group','temple'].includes(b.typology_id))courtyard(g,{gold:['B037','B038'].includes(b.id),south,academy:b.typology_id==='academy'});
 else if(b.id==='B024'){box(g,0,.25,0,7.4,.5,4.8,C.stone);hall(g,{y:.5,w:6.2,d:3.7,bays:7,h:1.75,roofHeight:.92,overhang:1.5,finial:true});}
 else if(b.id==='B028'){
  // Present-day exterior includes later enlargement; the Song structural core is inside.
  hall(g,{w:5,d:3.6,bays:7,h:1.85,pillarColor:C.wood,roofType:'xieshan'});roof(g,0,2.08,0,6.9,5.25,.46,C.darkRoof);
  for(let i=0;i<=7;i++){const x=-2.5+i*5/7,z=-3.6*.43;for(let j=0;j<8;j++){const a=j*Math.PI/4;cylinder(g,x+Math.sin(a)*.075,1.32,z+Math.cos(a)*.075,.012,1.78,0x9b7254);}}
 }
 else hall(g,{w:b.id==='B027'?7.2:b.id==='B029'?6.1:b.id==='B023'?3.5:4.2,d:b.id==='B027'?3.8:3,bays:b.id==='B027'?9:b.id==='B029'?7:b.id==='B023'?3:5,roofType:['B023','B029'].includes(b.id)?'xieshan':'hip',roofHeight:b.id==='B023'?.91:1.05,overhang:b.id==='B023'?1.45:1.12,finial:['B027','B029'].includes(b.id),roofColor:b.id==='B070'?C.gold:C.darkRoof,ornate:south});
 // Orient entrance-facing miniatures toward the default +Z view; site remains are schematic.
 if(b.typology_id==='cave'||['B034','B060','B094'].includes(b.id)||(b.survival_state!=='ruins'&&['timber_hall','palace','temple','ancestral_hall','guild_hall','academy','building_group','pavilion','residence','settlement','garden'].includes(b.typology_id)&&!['B088','B089'].includes(b.id)))g.rotation.y=Math.PI;
 const result=bake(g),size=new THREE.Box3().setFromObject(result).getSize(new THREE.Vector3()),s=Math.min(.92,6.2/Math.max(size.x,size.z));result.scale.setScalar(s);result.userData={buildingId:b.id,height:size.y*s};result.traverse(m=>{if(m.isMesh)m.userData.buildingId=b.id;});return result;
}

// Figures and vehicles are period-informed miniature symbols, not measured reconstructions.
export function createVillager(seed=0,era=7){
 const g=new THREE.Group(),body=new THREE.Group(),palettes=[[0xa18363,0x9d7655,0xb79c73],[0x96805e,0x765c4c,0xb29b7a],[0x96805e,0x765c4c,0xb29b7a],[0x677d70,0x996e58,0x928675],[0x66718a,0x937d69,0x8a7160],[0x8e726d,0x71866e,0xb39374],[0x687c84,0xa1775c,0x8d9475],[0x727d73,0xa27d66,0x7f8790],[0x5a7780,0x987d6d,0x8c795f],[0x4f6d75,0x856b60,0x778a70],[0x576f71,0x9a7a5b,0x728176]];
 const color=(palettes[era]||palettes[7])[seed%3],robe=[2,3,5,7,8].includes(era);
 cylinder(body,0,.43,0,.115,.39,color);if(robe){const m=mesh(body,new THREE.CylinderGeometry(.11,.19,.32,8),color,0,.34,0);box(body,0,.44,.116,.21,.045,.02,0x715747);}else box(body,0,.31,0,.28,.2,.19,color);
 ball(body,0,.7,0,.105,0xd6b28b);if(era>=3&&seed%3===0){const hat=mesh(body,new THREE.CylinderGeometry(.09,.14,.08,10),0x6a5b4c,0,.79,0);hat.rotation.z=.04;}else ball(body,0,.77,.02,.09,0x433d33,[1,.45,1]);
 for(const x of [-.04,.04])ball(body,x,.72,.092,.018,0x403b35);g.add(bake(body));const arms=[];for(const x of [-.15,.15]){const arm=new THREE.Group();arm.position.set(x,.56,0);box(arm,0,-.13,.02,.045,.26,.045,0xd6b28b);g.add(arm);arms.push(arm);}const legs=[];for(const x of [-.055,.055]){const pivot=new THREE.Group();pivot.position.set(x,.27,0);box(pivot,0,-.12,0,.065,.25,.07,0x444e47);box(pivot,0,-.25,-.025,.08,.06,.13,0x443d32);g.add(pivot);legs.push(pivot);}g.userData.legs=legs;g.userData.arms=arms;g.userData.visualEra=era;return g;
}
export function createHandcart(era=7,seed=3){
 const g=new THREE.Group(),body=new THREE.Group();box(body,0,.46,0,.7,.1,1,C.wood);
 for(const x of [-.36,.36]){box(body,x,.66,0,.045,.4,1,C.wood);beam(body,[x,.45,-.4],[x,.65,-1.2],.05,C.wood);}
 for(const z of [-.5,.5])box(body,0,.65,z,.75,.38,.06,C.wood);for(let i=0;i<4;i++)box(body,(i%2-.5)*.3,.8,Math.floor(i/2)*.4-.2,.27,.35,.3,0xc2ac79);g.add(bake(body));
 const wheels=[];for(const x of [-.46,.46]){const parts=new THREE.Group();mesh(parts,new THREE.TorusGeometry(.3,.045,6,12),0x4a4636);for(let i=0;i<6;i++){const a=i/6*Math.PI*2;beam(parts,[0,0,0],[Math.cos(a)*.28,Math.sin(a)*.28,0],.026,C.wood);}const wheel=bake(parts);wheel.position.set(x,.33,.12);wheel.rotation.y=Math.PI/2;g.add(wheel);wheels.push(wheel);}
 if(era>=3&&era<=5){const ox=new THREE.Group();box(ox,0,.55,1.32,.56,.48,.85,0x806b55);ball(ox,0,.68,1.82,.28,0x806b55,[1,.85,.85]);for(const x of [-.2,.2])beam(ox,[x,.86,1.76],[x*1.5,.98,1.84],.045,0xe5d7b7);g.add(bake(ox));const legs=[];for(const x of [-.22,.22])for(const z of [1.04,1.58]){const leg=new THREE.Group();leg.position.set(x,.38,z);box(leg,0,-.19,0,.10,.38,.1,0x63503d);g.add(leg);legs.push(leg);}g.userData.animalLegs=legs;}
 const person=createVillager(seed,era);person.position.set(era>=3&&era<=5?.7:0,0,era>=3&&era<=5?.8:-1.32);g.add(person);g.userData.legs=person.userData.legs;g.userData.arms=person.userData.arms;g.userData.wheels=wheels;g.userData.visualEra=era;return g;
}
export function createSampan(seed=0,era=7){
 const g=new THREE.Group();const hull=mesh(g,new THREE.SphereGeometry(1,12,6,0,Math.PI*2,Math.PI*.5,Math.PI*.5),0x805b3f);hull.scale.set(.52,.45,1.6);box(g,0,.05,0,.85,.08,2.5,C.wood);
 if(era>=6){cylinder(g,0,1,0,.035,2,C.wood);const sail=mesh(g,new THREE.PlaneGeometry(.88,1.45,1,4),seed%2?0xd6b985:0xe7dbc0,.47,1.2,0);sail.material.side=THREE.DoubleSide;sail.rotation.y=.2;for(let i=0;i<5;i++)beam(g,[.03,.5+i*.3,0],[.9,.5+i*.3,-.15],.02,C.wood);}
 else{const rower=createVillager(seed,era);rower.scale.setScalar(.65);rower.position.set(0,.12,0);g.add(rower);beam(g,[.15,.5,.05],[.75,-.3,.5],.045,0x966b43);}
 const result=bake(g);result.userData.visualEra=era;result.userData.kind=era>=6?'sail':'paddle';return result;
}
