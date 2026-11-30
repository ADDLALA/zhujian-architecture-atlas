import * as THREE from 'three';
import {C,box,cylinder,material,bake} from './models.js';
import {outlinePoint} from './layout.js';

const PALETTES={plain:0xa8be81,mountain:0x83a573,highland:0xb4ac8d,plateau:0xb8b695,cliff:0x8ea67d,'dry-cliff':0xcbb47d,desert:0xd6be8b,garden:0x9cbd88,river:0x9bbb8d,southern:0x91b77b,valley:0x9cb68b};
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const mesh=(g,geometry,color,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geometry,material(color));m.position.set(x,y,z);g.add(m);return m;};
const rockGeo=new THREE.IcosahedronGeometry(1,0),crownGeo=new THREE.IcosahedronGeometry(1,1);
function tree(g,x,y,z,seed,scale=1){
 cylinder(g,x,y+.42*scale,z,.055*scale,.84*scale,C.wood);
 const m=mesh(g,crownGeo,[0x68945a,0x789e61,0x4e8054,0x88aa6a][seed%4],x,y+1.05*scale,z);m.scale.set(.52*scale,.72*scale,.52*scale);
}
function free(plan,x,z,margin=1.2){return plan.plots.every(p=>Math.abs(x-p.x)>p.width/2+margin||Math.abs(z-p.z)>p.depth/2+margin);}
export function terrainHeight(plan,x,z){
 const nx=x/plan.rx,nz=z/plan.rz;
 let height=.47;
 for(const p of plan.plots){
  if(['mountain','highland','cliff','dry-cliff','valley'].includes(p.environment)){
   const amp=p.environment==='highland'?2.6:p.environment.includes('cliff')?1.6:1.25;
   const bx=p.x,back=p.z-p.depth/2-2.4;
   height+=amp*Math.exp(-((x-bx)**2/15+(z-back)**2/5));
  }
 }
 height+=.15*Math.sin(nx*4+plan.seed)*Math.cos(nz*4)*Math.max(0,1-Math.max(Math.abs(nx),Math.abs(nz)));
 for(const p of plan.plots){
  const dx=Math.max(0,Math.abs(x-p.x)-p.width/2-.65),dz=Math.max(0,Math.abs(z-p.z)-p.depth/2-.65),distance=Math.hypot(dx,dz);
  const weight=1-smooth(distance/1.9);height=height*(1-weight)+p.y*weight;
 }
 return Math.max(.46,height);
}
function surface(plan){
 const positions=[0,terrainHeight(plan,0,0),0],colors=[],indices=[],segments=96,rings=22;
 const base=new THREE.Color(PALETTES[plan.dominant]),color=new THREE.Color();
 function vertexColor(x,z){color.copy(base);for(const p of plan.plots){const d=Math.hypot((x-p.x)/(p.width*.8+1),(z-p.z)/(p.depth*.8+1));if(d<1.6)color.lerp(new THREE.Color(PALETTES[p.environment]),(1-smooth(d/1.6))*.75);}color.multiplyScalar(.97+.035*Math.sin(x*1.2+z*.8+plan.seed));colors.push(color.r,color.g,color.b);}
 vertexColor(0,0);
 for(let ring=1;ring<=rings;ring++)for(let j=0;j<segments;j++){const p=outlinePoint(plan,j/segments*Math.PI*2,ring/rings);positions.push(p.x,terrainHeight(plan,p.x,p.z),p.z);vertexColor(p.x,p.z);}
 for(let j=0;j<segments;j++)indices.push(0,1+(j+1)%segments,1+j);
 for(let ring=1;ring<rings;ring++)for(let j=0;j<segments;j++){const a=1+(ring-1)*segments+j,b=1+(ring-1)*segments+(j+1)%segments,c=a+segments,d=b+segments;indices.push(a,b,c,b,d,c);}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true});mat.userData.disposable=true;
 const result=new THREE.Mesh(geometry,mat);result.receiveShadow=true;result.castShadow=true;return result;
}
function outlineSlab(plan,scale,depth){
 const shape=new THREE.Shape();for(let j=0;j<=96;j++){const p=outlinePoint(plan,j/96*Math.PI*2,scale);j?shape.lineTo(p.x,-p.z):shape.moveTo(p.x,-p.z);}
 const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false});geo.rotateX(-Math.PI/2);return geo;
}
function ribbon(plan,scale,width){
 const positions=[],indices=[];
 for(let j=0;j<=128;j++)for(const s of [scale-width/(2*plan.r),scale+width/(2*plan.r)]){const p=outlinePoint(plan,j/128*Math.PI*2,s);positions.push(p.x,terrainHeight(plan,p.x,p.z)+.055,p.z);}
 for(let j=0;j<128;j++){const a=j*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
export function coastGeometry(plan){
 const positions=[],uv=[],indices=[],segments=128,rings=8;
 for(let ring=0;ring<=rings;ring++)for(let j=0;j<=segments;j++){const p=outlinePoint(plan,j/segments*Math.PI*2,1+ring/rings*.27);positions.push(p.x,-.73,p.z);uv.push(j/segments,ring/rings);}
 for(let ring=0;ring<rings;ring++)for(let j=0;j<segments;j++){const a=ring*(segments+1)+j,b=a+segments+1;indices.push(a,b,a+1,a+1,b,b+1);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
// Routes are constrained by the actual plots and landscape features.
function clearRoutePoint(plan,x,z,margin=.8){
 if(!free(plan,x,z,margin))return false;
 for(const p of plan.plots){
  if(['garden','valley'].includes(p.environment)&&Math.hypot(x-(p.x+p.width/2+1.65),z-(p.z+.2))<2.4)return false;
  if(p.environment==='river'&&Math.abs(x-p.x)<Math.max(1.5,p.width*.27)/2+margin&&Math.abs(z-p.z)<p.depth/2+2.3)return false;
 }
 return true;
}
function clearRouteSegment(plan,a,b,margin=.8){const length=Math.hypot(b.x-a.x,b.z-a.z),count=Math.ceil(length/.25);for(let i=0;i<=count;i++){const t=i/Math.max(1,count),x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;if(!clearRoutePoint(plan,x,z,margin))return false;}return true;}
function gentleRouteSegment(plan,a,b){const length=Math.hypot(b.x-a.x,b.z-a.z),count=Math.max(1,Math.ceil(length/.35));let previous=terrainHeight(plan,a.x,a.z);for(let i=1;i<=count;i++){const t=i/count,y=terrainHeight(plan,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);if(Math.abs(y-previous)>length/count*.24)return false;previous=y;}return true;}
function stepPosition(plan,p,i){const z=p.z+p.depth/2+.7+(i+.5)*2.5/8,ground=terrainHeight(plan,p.x,z),top=p.y+(ground-p.y)*(i+1)/8;return {x:p.x,z,y:top+.12};}
function approachRoute(plan,plot,cart=false){
 if(plot.environment==='river')return null;
 const outer=stepPosition(plan,plot,7),end={x:plot.x,z:outer.z+.55,y:terrainHeight(plan,plot.x,outer.z+.55)+.12},margin=cart?1.25:.8;
 if(!clearRoutePoint(plan,end.x,end.z,margin))return null;
 const starts=Array.from({length:72},(_,i)=>outlinePoint(plan,i/72*Math.PI*2,.89)).sort((a,b)=>Math.hypot(a.x-end.x,a.z-end.z)-Math.hypot(b.x-end.x,b.z-end.z));
 for(const start of starts){
  const bends=[null,{x:start.x,z:end.z},{x:end.x,z:start.z}];
  for(const bend of bends){const points=bend?[start,bend,end]:[start,end];if(!points.slice(1).every((p,i)=>clearRouteSegment(plan,points[i],p,margin)&&(!cart||gentleRouteSegment(plan,points[i],p))))continue;
   const path=points.map(p=>({...p,y:terrainHeight(plan,p.x,p.z)+.12})),roadPoints=path.length;
   if(!cart){for(let i=7;i>=0;i--)path.push({...stepPosition(plan,plot,i),stair:true});}
   const distances=[0];for(let i=1;i<path.length;i++)distances.push(distances[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z));
   return {kind:'approach',plotId:plot.id,cart,points:path,distances,length:distances.at(-1),roadLength:distances[roadPoints-1]};
  }
 }
 return null;
}
export function movementPaths(plan){
 if(plan.movementPaths)return plan.movementPaths;
 const routes=[{phase:0,depth:0,width:0}],width=.12;
 for(const phase of [.08,.33,.58,.81]){
  const route={phase,depth:Math.min(2.2,plan.r*.07),width};let safe=true;
  for(let i=0;i<=80;i++){const p=movementPoint(plan,route,phase+width*i/80);if(!free(plan,p.x,p.z,1.65)){safe=false;break;}
   for(const plot of plan.plots){if(['garden','valley'].includes(plot.environment)){const x=plot.x+plot.width/2+1.65,z=plot.z+.2;if(Math.hypot(p.x-x,p.z-z)<2.6)safe=false;}}
   if(!safe)break;
  }
  if(safe)routes.push(route);if(routes.length>=3)break;
 }
 for(const plot of plan.plots){const route=approachRoute(plan,plot);if(route)routes.push(route);const cart=approachRoute(plan,plot,true);if(cart)routes.push(cart);}
 return plan.movementPaths=routes;
}
function movementPoint(plan,route,t){
 if(route.kind==='approach'){const u=((t%1)+1)%1,d=(u<.5?u*2:(1-u)*2)*route.length;let i=1;while(i<route.distances.length-1&&route.distances[i]<d)i++;const a=route.points[i-1],b=route.points[i],k=(d-route.distances[i-1])/(route.distances[i]-route.distances[i-1]||1),x=a.x+(b.x-a.x)*k,z=a.z+(b.z-a.z)*k;return {x,y:b.stair?a.y+(b.y-a.y)*k:terrainHeight(plan,x,z)+.12,z,onStairs:!!b.stair};}
 const u=((t-route.phase)%1+1)%1,branch=route.depth&&u<route.width?route.depth*Math.sin(Math.PI*u/route.width)**2:0;const p=outlinePoint(plan,t*Math.PI*2,.89-branch/plan.r);return {x:p.x,y:terrainHeight(plan,p.x,p.z)+.12,z:p.z};
}
export function pathPoint(plan,t,variant=0){const routes=movementPaths(plan),route=routes[variant%routes.length];return movementPoint(plan,route,t);}
// Reparameterize the whole route by distance, not by angle or island size.
export function routeMetric(plan,variant=0){
 const routes=movementPaths(plan),route=routes[variant%routes.length];if(route.metric)return route.metric;
 const count=4096,lengths=[0];let previous=movementPoint(plan,route,0);
 for(let i=1;i<=count;i++){const p=movementPoint(plan,route,i/count);lengths.push(lengths[i-1]+Math.hypot(p.x-previous.x,p.z-previous.z));previous=p;}
 return route.metric={length:Math.max(lengths[count],.001),lengths,count};
}
export function distancePathPoint(plan,progress,variant=0){
 const metric=routeMetric(plan,variant),u=((progress%1)+1)%1,wanted=u*metric.length;let lo=0,hi=metric.count;while(lo+1<hi){const mid=(lo+hi)>>1;if(metric.lengths[mid]<wanted)lo=mid;else hi=mid;}const a=metric.lengths[lo],b=metric.lengths[hi],t=(lo+(wanted-a)/(b-a||1))/metric.count;return pathPoint(plan,t,variant);
}
function nearRoad(plan,x,z,margin=1.4){if(!plan.roadSamples)plan.roadSamples=movementPaths(plan).flatMap(route=>Array.from({length:160},(_,j)=>movementPoint(plan,route,j/160)));return plan.roadSamples.some(p=>Math.hypot(p.x-x,p.z-z)<margin);}
function pathRibbon(plan,route){const positions=[],indices=[],count=route.kind==='approach'?100:60;for(let i=0;i<=count;i++){const t=route.kind==='approach'?i/count*.5*route.roadLength/route.length:route.phase+route.width*i/count,p=movementPoint(plan,route,t),q=movementPoint(plan,route,t+.0003),dx=q.x-p.x,dz=q.z-p.z,length=Math.hypot(dx,dz)||1;for(const side of [-1,1]){const x=p.x+side*dz/length*.38,z=p.z-side*dx/length*.38;positions.push(x,p.y-.06,z);}if(i){const a=(i-1)*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;}
export function createIslandLandscape(plan,shoreMaterial){
 const g=new THREE.Group(),lamps=[],dry=['desert','dry-cliff'].includes(plan.dominant);
 mesh(g,outlineSlab(plan,1.025,.31),0xc5ab7d,0,-.74,0);
 mesh(g,outlineSlab(plan,1.016,.37),0xdfc99e,0,-.43,0);
 mesh(g,outlineSlab(plan,1,.5),dry?0xdfceaa:0xe9dfbc,0,-.06,0);
 mesh(g,ribbon(plan,.89,1.1),dry?0xc3ad82:0xe0d5b3);
 mesh(g,ribbon(plan,.89,.65),dry?0xd5c29a:0xd0ceb5);
 for(const route of movementPaths(plan).slice(1))if(!route.cart)mesh(g,pathRibbon(plan,route),dry?0xd5c29a:0xd0ceb5);
 for(const p of plan.plots){
  // A river engineering landscape has no architectural plinth or entrance stair.
  if(p.id==='B072')continue;
  const padColor=['mountain','highland','plateau','cliff'].includes(p.environment)?0xbdb59e:dry?0xcfbd94:0xc9ceb2;
  box(g,p.x,p.y-.04,p.z,p.width+1.25,.09,p.depth+1.3,padColor);
  // Steps provide a legible approach to raised building platforms.
  const start=p.z+p.depth/2+.7,run=2.5,steps=8;
  for(let i=0;i<steps;i++){const z=start+(i+.5)/steps*run,ground=terrainHeight(plan,p.x,z),top=p.y+(ground-p.y)*(i+1)/steps;box(g,p.x,top-.055,z,1.15,.11,run/steps+.035,0xded6bb);}
  if(p.environment==='river'){
   const water=box(g,p.x,p.y+.018,p.z,Math.max(1.5,p.width*.27),.025,p.depth+3.5,0x7db5b0);water.receiveShadow=true;
   for(const side of [-1,1])for(let i=0;i<7;i++)box(g,p.x+side*Math.max(.9,p.width*.16),p.y+.07,p.z-p.depth/2-1+i*(p.depth+2)/6,.25,.13,.55,0xc2c1aa);
  }
  if(p.environment==='garden'||p.environment==='valley'){
   const x=p.x+p.width/2+1.65,z=p.z+.2,pond=mesh(g,new THREE.CircleGeometry(1.25,32),0x86b8a7,x,terrainHeight(plan,x,z)+.025,z);pond.rotation.x=-Math.PI/2;pond.scale.y=.65;
   for(let k=0;k<7;k++){const a=k/7*Math.PI*2,m=mesh(g,rockGeo,0xa9afa0,x+Math.cos(a)*1.25,terrainHeight(plan,x+Math.cos(a)*1.25,z+Math.sin(a)*.8)+.12,z+Math.sin(a)*.8);m.scale.set(.22,.18,.26);}
  }
 }
 // Plantings follow available ground instead of overlapping architecture.
 const trees=Math.min(76,Math.round(plan.rx*plan.rz*.17));
 for(let i=0;i<trees*3;i++){
  if(i>=trees&&i%2)continue;const a=i*2.39996+plan.seed,s=.4+(i%11)/11*.46,p=outlinePoint(plan,a,s);
  if(!free(plan,p.x,p.z,1.6)||nearRoad(plan,p.x,p.z,2.1))continue;
  const y=terrainHeight(plan,p.x,p.z),scale=.75+(i%4)*.14;
  if(dry){if(i%4)continue;const rock=mesh(g,rockGeo,0xbcaa84,p.x,y+.16,p.z);rock.scale.set(.45,.27,.34);}
  else tree(g,p.x,y,p.z,i,scale);
 }
 for(let i=0;i<8;i++){
  const p=outlinePoint(plan,(i/8+.035)*Math.PI*2,.97),x=p.x,z=p.z,y=terrainHeight(plan,x,z);
  if(!free(plan,x,z,.6)||nearRoad(plan,x,z,1.4))continue;
  cylinder(g,x,y+.65,z,.045,1.3,C.wood);box(g,x,y+1.34,z,.33,.34,.33,C.red);box(g,x,y+1.54,z,.42,.07,.42,C.darkRoof);lamps.push({x,y:y+1.34,z});
 }
 // Exposed rock ridges distinguish cliffs and upland sites without covering plots.
 for(const p of plan.plots.filter(p=>['highland','mountain','cliff','dry-cliff'].includes(p.environment))){
  for(let i=0;i<5;i++){const x=p.x+(i-2)*1.1,z=p.z-p.depth/2-2.5;if(!free(plan,x,z,.4)||nearRoad(plan,x,z,1.7))continue;const y=terrainHeight(plan,x,z),rock=mesh(g,rockGeo,p.environment==='dry-cliff'?0xb8a17b:p.environment==='highland'?0xb0ac9c:0x96a28b,x,y+.2,z);rock.scale.set(.72,.45+(i%2)*.35,.55);}
 }
 const object=bake(g);object.add(surface(plan));
 if(shoreMaterial){const coast=new THREE.Mesh(coastGeometry(plan),shoreMaterial);coast.renderOrder=1;object.add(coast);}
 return {object,lamps,dry};
}
