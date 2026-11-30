import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { C,box,cylinder,material,bake,release,createBuildingModel,createVillager,createHandcart,createSampan } from './models.js';
import {planIslands,outlinePoint,shorePoint,containsIsland,ENVIRONMENT_NAMES} from './layout.js';
import {createIslandLandscape,terrainHeight,distancePathPoint,routeMetric,movementPaths} from './landscape.js';
import {AtlasOcean} from './ocean.js';


const eraOf=(plan,plot)=>Number.isInteger(plot?.building?.visual_era)&&plot.building.visual_era>=0?plot.building.visual_era:(plan.group.chronological?plan.groupIndex:7);
export function countInteraction(state,now){state.clicks=(state.clicks||[]).filter(t=>now-t<6000);state.clicks.push(now);if(state.clicks.length>=5){state.clicks=[];return true;}return false;}
export function boatSubmersion(elapsed){return elapsed<=0||elapsed>=4400?0:elapsed<700?elapsed/700:elapsed<3700?1:(4400-elapsed)/700;}
export function safeCameraDistance(viewSize,zoom,polar,targetY){const half=Math.max(1,viewSize)/(2*Math.max(.1,zoom)),cos=Math.max(.06,Math.cos(polar));return Math.max(180,(half*Math.sin(polar)-targetY+30)/cos);}
function bridgeStyle(a,b){const eraA=eraOf(a,a.plots[0]),eraB=eraOf(b,b.plots[0]);if(a.plots.some(p=>eraOf(a,p)!==eraA)||b.plots.some(p=>eraOf(b,p)!==eraB)||Math.abs(eraA-eraB)>1)return 'neutral';return Math.min(eraA,eraB)>=6?'arch':'wood';}
function segmentDistance(p,a,b){const dx=b.x-a.x,dz=b.z-a.z,length=dx*dx+dz*dz,t=length?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/length)):0;return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);}
export function buildBoatRoutes(plans,bridges=[]){
 const result=[];for(const [index,island] of plans.entries()){
  const plot=island.plots.find(p=>['river','garden','southern','valley'].includes(p.environment));if(!plot)continue;
  const era=eraOf(island,plot),safe=p=>!plans.some(land=>containsIsland(land,p.x,p.z,2))&&!bridges.some(bridge=>segmentDistance(p,bridge.a,bridge.b)<2.1);
  let chosen=null;
  for(const scale of [1.22,1.3,1.4,1.55]){
   const samples=160,points=Array.from({length:samples},(_,j)=>{const p=outlinePoint(island,j/samples*Math.PI*2,scale);return new THREE.Vector3(island.x+p.x,0,island.z+p.z);});
   let run=[],best=[];for(let k=0;k<samples*2;k++){const point=points[k%samples];if(safe(point)){run.push(point);if(run.length>samples)run.shift();if(run.length>best.length)best=run.slice();}else run=[];}
   if(best.length<20)continue;const curve=new THREE.CatmullRomCurve3(best,false,'centripetal');if(curve.getPoints(400).every(safe)&&(!chosen||best.length>chosen.count))chosen={curve,count:best.length};
  }
  if(chosen)result.push({curve:chosen.curve,island:index,buildingId:plot.id,era,phase:(index*.173)%1,speed:.008+(index%3)*.0015});
 }return result;
}

// Paths connect each end of the bridge to the island perimeter road.
export function bridgeWalkPoint(bridge,islands,progress){
 const a=islands[bridge.from],b=islands[bridge.to],u=Math.max(0,Math.min(1,progress)),total=bridge.walkLength,d=u*total,approach=bridge.approach;
 const onRing=(island,at)=>{const p=distancePathPoint(island,at,0);return new THREE.Vector3(island.x+p.x,p.y,island.z+p.z);};
 if(d<approach){const p=onRing(a,bridge.ringA-(approach-d)/bridge.ringLengthA),end=onRing(a,bridge.ringA),weight=Math.max(0,1-(approach-d));return p.add(bridge.a.clone().add(new THREE.Vector3(0,.08,0)).sub(end).multiplyScalar(weight));}
 if(d>approach+bridge.length){const extra=d-approach-bridge.length,p=onRing(b,bridge.ringB+extra/bridge.ringLengthB),end=onRing(b,bridge.ringB),weight=Math.max(0,1-extra);return p.add(bridge.b.clone().add(new THREE.Vector3(0,.08,0)).sub(end).multiplyScalar(weight));}
 const t=Math.max(0,Math.min(1,(d-approach)/bridge.length));return new THREE.Vector3(THREE.MathUtils.lerp(bridge.a.x,bridge.b.x,t),THREE.MathUtils.lerp(bridge.a.y,bridge.b.y,t)+Math.sin(t*Math.PI)*bridge.rise+.08,THREE.MathUtils.lerp(bridge.a.z,bridge.b.z,t));
}
function nearestRingProgress(plan,point){let best=0,dist=Infinity;for(let i=0;i<1024;i++){const t=i/1024,p=distancePathPoint(plan,t,0),d=Math.hypot(plan.x+p.x-point.x,plan.z+p.z-point.z);if(d<dist){dist=d;best=t;}}return best;}

export class ArchitectureWorld{
 constructor({container,labels,data,onBuilding,onRelation,onHover}){
  Object.assign(this,{container,labelsRoot:labels,data,onBuilding,onRelation,onHover});
  this.models=new Map();this.footprints=new Map();this.islands=[];this.buildingLabels=new Map();this.visible=new Set(data.buildings.map(b=>b.id));
  this.relationFilter='all';this.showLines=true;this.selected=null;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.t=0;this.destroyed=false;this.motionPaused=this.reduced;this.actors=[];
  this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));this.renderer.setClearColor(C.water);
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
  container.appendChild(this.renderer.domElement);
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(C.water);this.scene.fog=new THREE.FogExp2(C.water,.00085);
  this.camera=new THREE.OrthographicCamera(-100,100,100,-100,.1,1200);this.camera.position.set(105,130,145);this.camera.lookAt(0,0,0);
  this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;this.controls.dampingFactor=.07;
  this.controls.mouseButtons.LEFT=THREE.MOUSE.PAN;this.controls.mouseButtons.RIGHT=THREE.MOUSE.ROTATE;this.controls.zoomToCursor=true;this.panMode=true;
  this.controls.minPolarAngle=.12;this.controls.maxPolarAngle=Math.PI*.46;this.controls.minZoom=.5;this.controls.maxZoom=14;this.controls.autoRotateSpeed=.22;
  this.controls.addEventListener('start',()=>{this.flight=null;});
  this.ambient=new THREE.HemisphereLight(0xfff4d9,0x668a82,1.65);this.scene.add(this.ambient);
  this.sun=new THREE.DirectionalLight(0xffe2ad,2.7);this.sun.position.set(-65,95,45);this.sun.castShadow=true;
  this.sun.shadow.mapSize.set(innerWidth>760?4096:2048,innerWidth>760?4096:2048);
  Object.assign(this.sun.shadow.camera,{left:-150,right:150,top:150,bottom:-150,near:1,far:400});
  this.sun.shadow.normalBias=.065;this.sun.shadow.bias=-.00025;this.sun.shadow.radius=2;this.scene.add(this.sun,this.sun.target);
  this.fill=new THREE.DirectionalLight(0xd3e7ed,.6);this.fill.position.set(60,30,-80);this.scene.add(this.fill);
  this.ocean=new AtlasOcean(this.scene);
  this.lampMaterial=new THREE.MeshStandardMaterial({color:0xffe2a2,emissive:0xffaf55,emissiveIntensity:2,roughness:.6});this.lamps=[];
  this.land=new THREE.Group();this.structures=new THREE.Group();this.lines=new THREE.Group();this.decoration=new THREE.Group();this.activity=new THREE.Group();
  this.scene.add(this.land,this.structures,this.lines,this.decoration,this.activity);
  for(const b of data.buildings){const g=createBuildingModel(b);this.models.set(b.id,g);this.structures.add(g);g.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(g),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());this.footprints.set(b.id,{width:size.x,depth:size.z,minY:bounds.min.y,centerX:center.x,centerZ:center.z});}
  this.halo=new THREE.Mesh(new THREE.RingGeometry(3.6,3.69,64),new THREE.MeshBasicMaterial({color:0xc88e49,transparent:true,opacity:.85,side:THREE.DoubleSide}));
  this.halo.rotation.x=-Math.PI/2;this.halo.visible=false;this.scene.add(this.halo);
  this.raycaster=new THREE.Raycaster();this.raycaster.params.Line.threshold=.65;this.pointer=new THREE.Vector2();this.down=null;
  this.boats=[];this.bindEvents();this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);this.resize();
  this.clock=new THREE.Clock();this.frames=0;this.loop();
 }
 bindEvents(){const el=this.renderer.domElement;
  el.addEventListener('pointerdown',e=>{this.down={x:e.clientX,y:e.clientY,button:e.button,modified:e.ctrlKey||e.metaKey||e.shiftKey};});
  el.addEventListener('pointerup',e=>{if(!this.down||this.down.button!==0||this.down.modified||Math.hypot(e.clientX-this.down.x,e.clientY-this.down.y)>6)return;const hit=this.pick(e);if(hit?.actor)this.interactActor(hit.actor);else if(hit?.boat)this.interactBoat(hit.boat);else if(hit?.buildingId)this.onBuilding(hit.buildingId);else if(hit?.relationId)this.onRelation(hit.relationId);});
  el.addEventListener('pointermove',e=>{if(this.movePending)return;this.movePending=true;requestAnimationFrame(()=>{this.movePending=false;const hit=this.pick(e);el.style.cursor=hit?'pointer':this.panMode?'move':'grab';this.onHover(hit,e.clientX,e.clientY);});});
  el.addEventListener('pointerleave',()=>this.onHover(null));
  el.addEventListener('webglcontextlost',e=>{e.preventDefault();this.onHover(null);this.container.dispatchEvent(new CustomEvent('sceneerror'));});
 }
 setPan(enabled){this.panMode=enabled;this.controls.mouseButtons.LEFT=enabled?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;this.controls.mouseButtons.RIGHT=enabled?THREE.MOUSE.ROTATE:THREE.MOUSE.PAN;this.renderer.domElement.style.cursor=enabled?'move':'grab';}
 setMotion(enabled){this.motionPaused=!enabled;this.renderer.domElement.dataset.motion=enabled?'playing':'paused';}
 setLabels(enabled){this.showBuildingNames=enabled;}
 interactActor(actor){const now=performance.now();if(now<(actor.protestUntil||0))return;if(countInteraction(actor,now)){actor.protestUntil=now+4000;if(!actor.bubble){actor.bubble=document.createElement('span');actor.bubble.className='reaction-bubble';actor.bubble.textContent='別再點啦！💢';this.labelsRoot.appendChild(actor.bubble);}actor.bubble.hidden=false;}else actor.direction*=-1;}
 interactBoat(boat){const now=performance.now();if(boat.userData.sinkAt)return;if(countInteraction(boat.userData,now))boat.userData.sinkAt=now;}
 pick(e){const r=this.container.getBoundingClientRect();this.pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);
  const candidates=[...this.actors.filter(a=>a.object.visible).map(a=>a.object),...this.boats.filter(b=>b.visible),...[...this.models.values()].filter(m=>m.visible)];
  const hits=this.raycaster.intersectObjects(candidates,true);if(hits.length){const d=hits[0].object.userData;if(d.pickActor)return {actor:d.pickActor};if(d.pickBoat)return {boat:d.pickBoat};if(d.buildingId)return {buildingId:d.buildingId};}
  if(this.showLines){const h=this.raycaster.intersectObjects(this.lines.children,false);if(h.length)return {relationId:h[0].object.userData.relationId};}return null;
 }
 resize(){const w=this.container.clientWidth,h=this.container.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.aspect=w/h;const size=this.viewSize||150;
  Object.assign(this.camera,{left:-size*this.aspect/2,right:size*this.aspect/2,top:size/2,bottom:-size/2});this.camera.updateProjectionMatrix();const mobile=innerWidth<=760;if(this.mobile!==undefined&&this.mobile!==mobile&&this.selected)this.focusBuilding(this.selected);this.mobile=mobile;}
 setLayout(groups){
  release(this.land);release(this.activity);release(this.decoration);this.boats=[];this.actors=[];this.lamps=[];this.labelsRoot.replaceChildren();this.buildingLabels.clear();this.islands=[];this.bridges=[];
  const plans=planIslands(groups,this.footprints);
  for(const [index,plan] of plans.entries()){
   const g=new THREE.Group();g.position.set(plan.x,0,plan.z);const scenery=createIslandLandscape(plan,this.ocean.shoreMaterial);g.add(scenery.object);this.land.add(g);
   if(scenery.lamps.length){const lamps=new THREE.InstancedMesh(new THREE.BoxGeometry(.2,.2,.035),this.lampMaterial,scenery.lamps.length*2),matrix=new THREE.Matrix4();scenery.lamps.forEach((p,j)=>{for(let side=0;side<2;side++){matrix.makeTranslation(p.x,p.y,p.z+(side?.18:-.18));lamps.setMatrixAt(j*2+side,matrix);}});g.add(lamps);this.lamps.push(lamps);}
   for(const plot of plan.plots){const m=this.models.get(plot.id),bounds=plot.bounds,anchor=new THREE.Vector3(plan.x+plot.x,plot.y+.055,plan.z+plot.z);
    m.position.set(anchor.x-bounds.centerX,anchor.y-bounds.minY,anchor.z-bounds.centerZ);m.rotation.y=0;m.userData.island=index;m.userData.anchor=anchor;m.userData.environment=plot.environment;
    const label=document.createElement('button');label.className='building-label';label.textContent=plot.building.name;label.addEventListener('click',()=>this.onBuilding(plot.id));this.labelsRoot.appendChild(label);this.buildingLabels.set(plot.id,label);
   }
   const label=document.createElement('button');label.className='island-label';label.title=ENVIRONMENT_NAMES[plan.dominant]+' · 地形為環境示意';const badge=document.createElement('b');badge.textContent=String(index+1).padStart(2,'0');label.append(badge,document.createTextNode(plan.name));label.addEventListener('click',()=>this.focusIsland(index));this.labelsRoot.appendChild(label);
   this.islands.push({...plan,label,object:g});
   const paths=movementPaths(plan);
   const walkerCount=scenery.dry?2:Math.min(5,plan.plots.length+1);
   for(let i=0;i<walkerCount;i++){const plot=plan.plots[(index+Math.max(0,i-1))%plan.plots.length],era=eraOf(plan,plot),object=createVillager(index*5+i,era),approach=paths.findIndex(p=>p.kind==='approach'&&!p.cart&&p.plotId===plot.id),variant=i===0?0:approach>=0?approach:0,speed=(.60+(i%3)*.04)/routeMetric(plan,variant).length;object.scale.setScalar(1.6);this.activity.add(object);const actor={object,island:index,buildingId:plot.id,phase:i/walkerCount+index*.13,progress:i/walkerCount+index*.13,speed,direction:i%2?-1:1,variant};object.traverse(m=>{if(m.isMesh)m.userData.pickActor=actor;});this.actors.push(actor);}
   const cartPlot=plan.plots.find(plot=>eraOf(plan,plot)>=3&&paths.some(p=>p.cart&&p.plotId===plot.id))||plan.plots.find(plot=>eraOf(plan,plot)>=3);if(index%3===0&&!scenery.dry&&plan.dominant!=='highland'&&cartPlot){const era=eraOf(plan,cartPlot),object=createHandcart(era,index),found=paths.findIndex(p=>p.cart&&p.plotId===cartPlot.id),variant=Math.max(0,found),speed=.43/routeMetric(plan,variant).length;object.scale.setScalar(.9);this.activity.add(object);const actor={object,island:index,buildingId:cartPlot.id,phase:.2+index*.11,progress:.2+index*.11,speed,direction:1,variant,cart:true};object.traverse(m=>{if(m.isMesh)m.userData.pickActor=actor;});this.actors.push(actor);}
  }
  for(let i=1;i<this.islands.length;i++){
   const a=this.islands[i],candidates=this.islands.slice(0,i).map((b,j)=>({b,j,d:Math.hypot(b.x-a.x,b.z-a.z)})).sort((a,b)=>a.d-b.d);
   for(const {b,j}of candidates){const dx=b.x-a.x,dz=b.z-a.z,pa=shorePoint(a,dx,dz,.89),pb=shorePoint(b,-dx,-dz,.89);
    const blocked=this.islands.some((other,k)=>k!==i&&k!==j&&Array.from({length:19},(_,n)=>(n+1)/20).some(t=>containsIsland(other,pa.x+(pb.x-pa.x)*t,pa.z+(pb.z-pa.z)*t,1)));
    if(blocked)continue;
    this.addBridge(new THREE.Vector3(pa.x,terrainHeight(a,pa.x-a.x,pa.z-a.z)+.13,pa.z),new THREE.Vector3(pb.x,terrainHeight(b,pb.x-b.x,pb.z-b.z)+.13,pb.z),i,j,bridgeStyle(a,b));break;
   }
  }
  this.renderer.domElement.dataset.islands=String(this.islands.length);this.renderer.domElement.dataset.environments=String(new Set(this.islands.flatMap(p=>p.plots.map(b=>b.environment))).size);this.routeBoats();this.home();this.updateVisibility();this.drawRelations();this.day(this.dayValue??28);return this.islands.length;
 }
 addBridge(a,b,from,to,style='neutral'){
  const length=Math.hypot(b.x-a.x,b.z-a.z);if(length<2)return;const g=new THREE.Group(),count=Math.ceil(length*2),rise=style==='arch'?Math.min(2.4,length*.12):.5,deck=style==='arch'?C.stone:C.wood;
  for(let i=0;i<count;i++){const t=i/(count-1),y=THREE.MathUtils.lerp(a.y,b.y,t)+Math.sin(t*Math.PI)*rise;box(g,0,y,(t-.5)*length,1.25,.16,.5,deck);if(i%3===0)for(const x of [-.57,.57])cylinder(g,x,y+.33,(t-.5)*length,.038,.6,C.wood);}
  for(const x of [-.58,.58])for(let i=0;i<16;i++){const t=i/16,t2=(i+1)/16,y=.5+THREE.MathUtils.lerp(a.y,b.y,t)+Math.sin(t*Math.PI)*rise,y2=.5+THREE.MathUtils.lerp(a.y,b.y,t2)+Math.sin(t2*Math.PI)*rise;const beam=box(g,x,(y+y2)/2,((t+t2)/2-.5)*length,.055,.055,length/16+.07,C.wood);beam.rotation.x=-Math.atan2(y2-y,length/16);}
  g.position.set((a.x+b.x)/2,0,(a.z+b.z)/2);g.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);const object=bake(g);this.land.add(object);const bridge={object,from,to,a:a.clone(),b:b.clone(),style,length,rise,approach:3,ringA:nearestRingProgress(this.islands[from],a),ringB:nearestRingProgress(this.islands[to],b),ringLengthA:routeMetric(this.islands[from],0).length,ringLengthB:routeMetric(this.islands[to],0).length,walkLength:length+6};this.bridges.push(bridge);
  const era=bridge.style==='neutral'?Math.min(eraOf(this.islands[from],this.islands[from].plots[0]),eraOf(this.islands[to],this.islands[to].plots[0])):eraOf(this.islands[from],this.islands[from].plots[0]);
  const walker=createVillager(from*31+to,era);walker.scale.setScalar(1.05);this.activity.add(walker);const actor={object:walker,island:from,bridge,phase:(from*.37)%1,progress:.18+(from%5)*.13,speed:.61/bridge.walkLength,direction:from%2?1:-1};walker.traverse(m=>{if(m.isMesh)m.userData.pickActor=actor;});this.actors.push(actor);
 }
 buildingPoint(id){const m=this.models.get(id);return m.userData.anchor?.clone()||m.position.clone();}
 routeBoats(){this.boatRoutes=buildBoatRoutes(this.islands,this.bridges);for(const [islandIndex,island] of this.islands.entries()){const plot=island.plots.find(p=>p.id==='B072');if(!plot)continue;const model=this.models.get(plot.id),s=model.scale.x,point=(x,z)=>new THREE.Vector3(model.position.x+x*s,0,model.position.z+z*s),curve=new THREE.CatmullRomCurve3([point(1.35,-2.1),point(1.5,-1),point(1.4,.15),point(1.25,1.1)],false,'centripetal');this.boatRoutes.push({curve,island:islandIndex,buildingId:plot.id,era:eraOf(island,plot),phase:.2,speed:.035,river:true,waterLevel:model.position.y+.12*s,scale:.32});}
  this.boats=this.boatRoutes.map((route,i)=>{const object=createSampan(i,route.era),geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.7,route.river?.04:-.39,-2.1),new THREE.Vector3(0,route.river?.04:-.39,-1.4),new THREE.Vector3(.7,route.river?.04:-.39,-2.1)]),wake=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:0xe6f3dc,transparent:true,opacity:.32}));object.scale.setScalar(route.scale||.85);object.add(wake);object.userData.wake=wake;object.userData.island=route.island;object.userData.buildingId=route.buildingId;object.userData.river=!!route.river;object.traverse(m=>{if(m.isMesh)m.userData.pickBoat=object;});this.decoration.add(object);return object;});}
 updateVisibility(){for(const [id,m]of this.models)m.visible=this.visible.has(id);for(const island of this.islands){const any=island.group.buildings.some(b=>this.visible.has(b.id));island.object.visible=any;island.label.hidden=!any;}
  for(const bridge of this.bridges||[])bridge.object.visible=this.islands[bridge.from].object.visible&&this.islands[bridge.to].object.visible;
  for(const actor of this.actors)actor.object.visible=actor.bridge?actor.bridge.object.visible:this.islands[actor.island].object.visible&&this.visible.has(actor.buildingId);
  for(const boat of this.boats)boat.visible=this.islands[boat.userData.island].object.visible&&this.visible.has(boat.userData.buildingId);
  this.renderer.domElement.dataset.visibleBoats=String(this.boats.filter(b=>b.visible).length);this.renderer.domElement.dataset.visibleBoatIslands=this.boats.filter(b=>b.visible).map(b=>b.userData.island).join(',');
  this.halo.visible=!!this.selected&&this.visible.has(this.selected);if(this.halo.visible){const m=this.models.get(this.selected);const p=this.buildingPoint(this.selected);this.halo.position.set(p.x,p.y+.08,p.z);}
 }
 filter(ids,{relationFilter='all',showLines=true,year=null}={}){this.visible=new Set(ids);this.relationFilter=relationFilter;this.showLines=showLines;this.year=year;this.updateVisibility();this.drawRelations();}
 matchesRelation(r){return this.relationFilter==='all'||(this.relationFilter==='comparison'&&r.type==='comparison')||(this.relationFilter==='context'&&['contains','same_context'].includes(r.type))||(this.relationFilter==='history'&&['based_on','technology_transfer','religious_branch','participated','depicts'].includes(r.type));}
 drawRelations(){release(this.lines);if(!this.showLines)return;for(const r of this.data.curated_relations){const a=this.models.get(r.source),b=this.models.get(r.target);if(!a||!b||!a.visible||!b.visible||!this.matchesRelation(r)||this.year!==null&&r.valid_from!==null&&r.valid_from>this.year)continue;
  const linked=this.selected&&[r.source,r.target].includes(this.selected);if(this.selected&&!linked)continue;
  const p1=this.buildingPoint(r.source).add(new THREE.Vector3(0,2,0)),p2=this.buildingPoint(r.target).add(new THREE.Vector3(0,2,0)),mid=p1.clone().lerp(p2,.5);mid.y=Math.max(p1.y,p2.y)+3+p1.distanceTo(p2)*.22;
  const curve=new THREE.QuadraticBezierCurve3(p1,mid,p2),comparison=r.type==='comparison';
  const mat=comparison?new THREE.LineDashedMaterial({color:0x527d98,dashSize:.9,gapSize:.5,transparent:true,opacity:linked?.92:.52}):new THREE.LineBasicMaterial({color:['based_on','technology_transfer','religious_branch'].includes(r.type)?0xba6641:0x9a8e65,transparent:true,opacity:linked?.95:.62});
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(64)),mat);line.computeLineDistances();line.userData.relationId=r.id;this.lines.add(line);
  if(!comparison&&['based_on','technology_transfer','religious_branch','contains'].includes(r.type)){const arrow=new THREE.Mesh(new THREE.ConeGeometry(.22,.75,5),material(0xba6641));arrow.position.copy(curve.getPoint(.75));arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),curve.getTangent(.75));arrow.userData.relationId=r.id;this.lines.add(arrow);}
 }}
 select(id,{focus=true}={}){this.selected=id;this.updateVisibility();this.drawRelations();if(focus&&id)this.focusBuilding(id);}
 home(){this.controls.target.set(0,0,0);const span=Math.max(Math.max(...this.islands.map(p=>p.x+p.bound))-Math.min(...this.islands.map(p=>p.x-p.bound)),Math.max(...this.islands.map(p=>p.z+p.bound))-Math.min(...this.islands.map(p=>p.z-p.bound)));const distance=Math.max(1,span/170);this.camera.position.set(110*distance,132*distance,150*distance);this.camera.far=Math.max(1200,1000*distance);this.camera.zoom=1;this.camera.lookAt(this.controls.target);this.controls.update();this.camera.updateMatrixWorld(true);
  const view=new THREE.Box3();for(const island of this.islands)for(let i=0;i<16;i++){const a=i/16*Math.PI*2;for(const y of [-1,18])view.expandByPoint(new THREE.Vector3(island.x+outlinePoint(island,a).x,y,island.z+outlinePoint(island,a).z).applyMatrix4(this.camera.matrixWorldInverse));}
  const size=view.getSize(new THREE.Vector3()),center=view.getCenter(new THREE.Vector3());const shift=new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld,0).multiplyScalar(center.x).addScaledVector(new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld,1),center.y);this.camera.position.add(shift);this.controls.target.add(shift);this.controls.update();this.viewSize=Math.max(size.y*1.18,size.x/(this.aspect||1.5)*1.2);this.resize();this.flight=null;
 }
 focusBuilding(id){const m=this.models.get(id);if(!m)return;const target=this.buildingPoint(id);const mobile=innerWidth<=760;target.y+=mobile?-20:1.2;if(!mobile)target.add(new THREE.Vector3(7.2,0,-5.4));this.fly(target,Math.min(12,Math.max(2,this.viewSize/(mobile?50:34))));}
 focusIsland(i){const island=this.islands[i];if(island)this.fly(new THREE.Vector3(island.x,.6,island.z),Math.min(10,this.viewSize/(island.r*1.9)));}
 fly(target,zoom){this.controls.autoRotate=false;const position=target.clone().add(new THREE.Vector3(90,110,120));if(this.reduced){this.controls.target.copy(target);this.camera.position.copy(position);this.camera.zoom=zoom;this.camera.updateProjectionMatrix();this.controls.update();return;}
  this.flight={from:this.controls.target.clone(),to:target,fromPos:this.camera.position.clone(),toPos:position,fromZoom:this.camera.zoom,toZoom:zoom,start:performance.now(),duration:1100};
 }
 top(){this.flight=null;this.camera.position.copy(this.controls.target.clone().add(new THREE.Vector3(.1,200,1)));this.controls.update();}
 day(value){this.dayValue=value;const night=Math.max(0,(value-48)/52);this.night=night;this.ambient.intensity=1.65-night*1.12;this.sun.intensity=2.7-night*2.48;this.fill.intensity=.6-night*.25;
  this.sun.color.setHex(value<50?0xffe2ad:0xb4c6e5);this.sunOffset=new THREE.Vector3(-65+value*.7,95-night*40,45);
  const color=new THREE.Color(C.water).lerp(new THREE.Color(0x193a46),night*.94);this.scene.background.copy(color);this.scene.fog.color.copy(color);this.ocean.update(this.t,night,this.camera.zoom);
  for(const lamp of this.lamps)lamp.visible=night>.2;
 }
 thumbnail(id){const original=this.models.get(id);if(!original)return null;const scene=new THREE.Scene();scene.background=new THREE.Color(0xdce5d2);scene.add(new THREE.HemisphereLight(0xfff5dc,0x688174,1.8));
  const light=new THREE.DirectionalLight(0xffdfab,2.8);light.position.set(-8,12,10);scene.add(light);const clone=original.clone();clone.visible=true;clone.position.set(0,.1,0);clone.rotation.y=-.2;scene.add(clone);
  const bounds=new THREE.Box3().setFromObject(clone),center=bounds.getCenter(new THREE.Vector3());const cam=new THREE.OrthographicCamera(-10,10,5.2,-5.2,.1,100);cam.position.set(12,11,15);cam.lookAt(center);
  cam.updateMatrixWorld(true);const projected=new THREE.Box3();for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])projected.expandByPoint(new THREE.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse));
  const ps=projected.getSize(new THREE.Vector3()),height=Math.max(ps.y*1.25,ps.x/(600/280)*1.25);cam.left=-height*(600/280)/2;cam.right=-cam.left;cam.top=height/2;cam.bottom=-height/2;cam.updateProjectionMatrix();
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(600,280);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.render(scene,cam);const url=renderer.domElement.toDataURL('image/png');renderer.dispose();renderer.forceContextLoss();return url;
 }
 loop(){if(this.destroyed)return;requestAnimationFrame(()=>this.loop());const delta=Math.min(.04,this.clock.getDelta());if(document.hidden)return;if(!this.motionPaused)this.t+=delta;
  if(this.flight){const f=this.flight,p=Math.min(1,(performance.now()-f.start)/f.duration),t=1-Math.pow(1-p,3);this.controls.target.lerpVectors(f.from,f.to,t);this.camera.position.lerpVectors(f.fromPos,f.toPos,t);this.camera.zoom=THREE.MathUtils.lerp(f.fromZoom,f.toZoom,t);this.camera.updateProjectionMatrix();if(p===1)this.flight=null;}
  this.controls.update();
  // Orthographic zoom changes the visible footprint, not camera distance; at low angles
  // the nearest rays can otherwise start below the sea and clip the foreground.
  const offset=this.camera.position.clone().sub(this.controls.target),distance=offset.length(),minimum=safeCameraDistance(this.viewSize||150,this.camera.zoom,this.controls.getPolarAngle(),this.controls.target.y);
  if(distance<minimum){this.camera.position.copy(this.controls.target).add(offset.setLength(minimum));this.camera.updateMatrixWorld();}
  const far=Math.max(5000,Math.max(distance,minimum)+(this.viewSize||150)*20+3000);if(Math.abs(this.camera.far-far)>1){this.camera.far=far;this.camera.updateProjectionMatrix();}
  this.scene.fog.density=.00085*Math.min(1,200/Math.max(distance,minimum));
  this.ocean.update(this.t,this.night||0,this.camera.zoom);
  const now=performance.now();
  for(const [i,boat]of this.boats.entries()){const route=this.boatRoutes?.[i];if(!route)continue;const phase=(route.phase+this.t*route.speed)*Math.PI*2,u=(1-Math.cos(phase))*.5,direction=Math.sin(phase)>=0?1:-1,p=route.curve.getPointAt(u),tangent=route.curve.getTangentAt(u).multiplyScalar(direction),elapsed=boat.userData.sinkAt?now-boat.userData.sinkAt:0,submerge=boatSubmersion(elapsed);if(elapsed>=4400)boat.userData.sinkAt=0;boat.visible=this.islands[route.island].object.visible&&this.visible.has(route.buildingId)&&submerge<.98;boat.position.set(p.x,(route.river?route.waterLevel+.02:-.38)+Math.sin(this.t+i)*.025-submerge*(route.river?.9:2.4),p.z);const target=Math.atan2(tangent.x,tangent.z),difference=Math.atan2(Math.sin(target-boat.rotation.y),Math.cos(target-boat.rotation.y));if(!this.motionPaused)boat.rotation.y+=difference*Math.min(1,delta*3);boat.rotation.z=elapsed>0&&elapsed<700?Math.sin(elapsed*.018)*.12:0;boat.userData.wake.visible=submerge<.15;boat.userData.wake.material.opacity=(.27+Math.sin(this.t*1.1+i)*.06)*(1-(this.night||0)*.6);}
  for(const actor of this.actors){const island=this.islands[actor.island],protesting=now<(actor.protestUntil||0);let p,next;
   if(actor.bridge){if(!this.motionPaused&&!protesting){actor.progress+=delta*actor.speed*actor.direction;if(actor.progress>=1){actor.progress=1;actor.direction=-1;}else if(actor.progress<=0){actor.progress=0;actor.direction=1;}}p=bridgeWalkPoint(actor.bridge,this.islands,actor.progress);next=bridgeWalkPoint(actor.bridge,this.islands,Math.max(0,Math.min(1,actor.progress+.001*actor.direction)));actor.object.position.copy(p);}
   else{const current=distancePathPoint(island,actor.progress,actor.variant);if(!this.motionPaused&&!protesting)actor.progress+=delta*actor.speed*actor.direction*(current.onStairs?.72:1);p=distancePathPoint(island,actor.progress,actor.variant);next=distancePathPoint(island,actor.progress+.001*actor.direction,actor.variant);actor.object.position.set(island.x+p.x,p.y,island.z+p.z);}
   const target=protesting?Math.atan2(this.camera.position.x-actor.object.position.x,this.camera.position.z-actor.object.position.z):Math.atan2(next.x-p.x,next.z-p.z),difference=Math.atan2(Math.sin(target-actor.object.rotation.y),Math.cos(target-actor.object.rotation.y));if(!this.motionPaused||protesting)actor.object.rotation.y+=difference*Math.min(1,delta*5);
   actor.object.userData.legs?.forEach((leg,i)=>leg.rotation.x=protesting?0:Math.sin(this.t*6+actor.phase*7+i*Math.PI)*.35);actor.object.userData.arms?.forEach((arm,i)=>arm.rotation.z=protesting&&i===1?1.9+.3*Math.sin(now*.014):0);actor.object.userData.animalLegs?.forEach((leg,i)=>leg.rotation.x=protesting?0:Math.sin(this.t*5+actor.phase*7+(i===0||i===3?0:Math.PI))*.27);if(!protesting)for(const wheel of actor.object.userData.wheels||[])wheel.rotation.z=this.t*2;
   if(actor.bubble){const pos=this.project(actor.object.position.clone().add(new THREE.Vector3(0,actor.cart?2.4:2,0)));actor.bubble.hidden=!protesting||!actor.object.visible||!pos.visible;actor.bubble.style.transform=`translate(${pos.x}px,${pos.y}px) translate(-50%,-100%)`;}
  }
  if(this.frames++%12===0){const radius=Math.max(22,Math.min(340,this.viewSize/this.camera.zoom*.9)),target=this.controls.target;Object.assign(this.sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius});this.sun.shadow.camera.updateProjectionMatrix();this.sun.position.copy(target).add(this.sunOffset||new THREE.Vector3(-45,95,45));this.sun.target.position.copy(target);this.sun.target.updateMatrixWorld();}
  if(this.frames%15===0){this.renderer.domElement.dataset.animationTime=this.t.toFixed(3);this.renderer.domElement.dataset.motion=this.motionPaused?'paused':'playing';const actor=this.actors.find(a=>a.object.visible),boat=this.boats.find(b=>b.visible);this.renderer.domElement.dataset.activitySample=actor?actor.object.position.toArray().map(v=>v.toFixed(2)).join(','):'';this.renderer.domElement.dataset.boatSample=boat?boat.position.toArray().map(v=>v.toFixed(2)).join(','):'';}this.renderer.render(this.scene,this.camera);this.updateLabels();
 }
 project(v){const p=v.clone().project(this.camera);return {x:(p.x*.5+.5)*this.container.clientWidth,y:(-.5*p.y+.5)*this.container.clientHeight,visible:p.z>-1&&p.z<1&&Math.abs(p.x)<1.12&&Math.abs(p.y)<1.15};}
 updateLabels(){const close=this.camera.zoom>1.6;if(close!==this.closeView){this.closeView=close;this.container.parentElement.classList.toggle('close-view',close);}
  const used=[],selectedIsland=this.selected?this.models.get(this.selected)?.userData.island:-1,order=this.islands.map((island,index)=>({island,index})).sort((a,b)=>(b.index===selectedIsland)-(a.index===selectedIsland));
  for(const {island}of order){if(island.label.hidden)continue;const p=this.project(new THREE.Vector3(island.x,.8,island.z+island.rz*1.06)),compact=this.camera.zoom<1.5;island.label.classList.toggle('compact',compact);const mode=(compact?'c':'n')+(innerWidth<=760?'m':'d')+document.documentElement.dataset.reading;if(island.labelSize?.mode!==mode)island.labelSize={width:island.label.offsetWidth||94,height:island.label.offsetHeight||24,mode};const w=island.labelSize.width,h=island.labelSize.height;let chosen=null;
   if(p.visible)for(const offset of [0,25,-25,47]){const rect={left:p.x-w/2,right:p.x+w/2,top:p.y+offset-h/2,bottom:p.y+offset+h/2};if(rect.left<5||rect.right>this.container.clientWidth-5||rect.top<5||rect.bottom>this.container.clientHeight-5)continue;if(used.some(q=>rect.left<q.right+5&&rect.right>q.left-5&&rect.top<q.bottom+4&&rect.bottom>q.top-4))continue;chosen=rect;used.push(rect);break;}
   island.label.style.visibility=chosen?'visible':'hidden';island.label.style.transform=`translate(${p.x}px,${chosen?(chosen.top+chosen.bottom)/2:p.y}px) translate(-50%,-50%)`;island.label.style.pointerEvents=chosen?'auto':'none';}

  for(const [id,label]of this.buildingLabels){const model=this.models.get(id),selected=id===this.selected;label.hidden=!(model.visible&&(selected||this.showBuildingNames&&this.camera.zoom>2.4));if(label.hidden)continue;const p=this.project(this.buildingPoint(id).add(new THREE.Vector3(0,model.userData.height+.6,0)));label.classList.toggle('selected',selected);label.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-100%)`;label.style.opacity=p.visible?'1':'0';label.style.pointerEvents=p.visible?'auto':'none';}
 }
}
