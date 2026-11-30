// Environment types describe the setting, not measured historical topography.
export function environmentFor(b){
 const regions=b.region_ids||[],text=(b.features||[]).join(' ');
 if(b.id==='B089')return 'river';
 if(b.id==='B091')return 'mountain';
 if(b.id==='B043')return 'highland';
 if(b.id==='B044')return 'plateau';
 if(b.id==='B045')return 'garden';
 if(b.typology_id==='bridge'||b.typology_id==='waterworks')return 'river';
 if(b.typology_id==='cave')return regions.some(r=>['hexi','xinjiang'].includes(r))?'dry-cliff':'cliff';
 if(regions.some(r=>['hexi','xinjiang','ningxia'].includes(r)))return 'desert';
 if(b.typology_id==='garden'||regions.includes('huizhou'))return 'garden';
 if(/山地|山麓|坡地|山體/.test(text)||['B023','B024','B028','B058','B071','B075'].includes(b.id))return 'mountain';
 if(regions.some(r=>['minnan','taiwan','guangfu','chaoshan','wuyi','hongkong','macao'].includes(r)))return 'southern';
 if(regions.includes('dianxi'))return 'valley';
 return 'plain';
}
export const ENVIRONMENT_NAMES={plain:'平原院落',mountain:'山地台地',highland:'高地宮城',plateau:'高原院落',cliff:'河谷崖壁','dry-cliff':'乾旱崖壁',desert:'乾旱台地',garden:'園林水鄉',river:'河道兩岸',southern:'南方聚落',valley:'山間谷地'};
export function outlinePoint(plan,angle,scale=1){
 const c=Math.cos(angle),s=Math.sin(angle),power=2/(plan.shapePower||3.2);
 const ripple=1+.025*Math.sin(angle*3+plan.seed)+.012*Math.cos(angle*5+plan.seed*.7);
 return {x:Math.sign(c)*Math.abs(c)**power*plan.rx*ripple*scale,z:Math.sign(s)*Math.abs(s)**power*plan.rz*ripple*scale};
}
export function containsIsland(plan,x,z,margin=0){
 const power=plan.shapePower||3.2;return (Math.abs(x-plan.x)/(plan.rx*1.045+margin))**power+(Math.abs(z-plan.z)/(plan.rz*1.045+margin))**power<1;
}
export function shorePoint(plan,dx,dz,scale=.96){
 const power=plan.shapePower||3.2,t=((Math.abs(dx)/plan.rx)**power+(Math.abs(dz)/plan.rz)**power)**(-1/power)*scale;
 return {x:plan.x+dx*t,z:plan.z+dz*t};
}
function elevationFor(type,row){
 return type==='highland'?3.1:type==='mountain'?1.25+row*.28:type==='cliff'||type==='dry-cliff'?1:type==='valley'?.85:type==='plateau'?.65:.53;
}
export function planIslands(groups,footprints){
 const plans=[];
 groups.forEach((group,groupIndex)=>{
  const chunks=Math.ceil(group.buildings.length/8),size=Math.ceil(group.buildings.length/chunks);
  for(let part=0;part<chunks;part++){
   const buildings=group.buildings.slice(part*size,(part+1)*size),n=buildings.length;
   const columns=n<=2?n:Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/columns);
   const bounds=buildings.map(b=>footprints.get(b.id));
   const cellW=Math.max(...bounds.map(p=>p.width))+3.8,cellD=Math.max(...bounds.map(p=>p.depth))+5;
   const plots=buildings.map((b,i)=>{const row=Math.floor(i/columns),length=Math.min(columns,n-row*columns),p=footprints.get(b.id),environment=environmentFor(b);return {id:b.id,building:b,x:(i%columns-(length-1)/2)*cellW,z:(row-(rows-1)/2)*cellD,y:elevationFor(environment,row),width:p.width,depth:p.depth,environment,bounds:p};});
   const halfW=Math.max(...plots.map(p=>Math.abs(p.x)+p.width/2)),halfD=Math.max(...plots.map(p=>Math.abs(p.z)+p.depth/2));
   const counts={};for(const p of plots)counts[p.environment]=(counts[p.environment]||0)+1;
   const dominant=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
   plans.push({name:group.name+(chunks>1?` · ${part+1}`:''),description:group.description,groupIndex,part,seed:groupIndex*1.7+part*.73,group:{...group,buildings},plots,rx:Math.max(9,halfW+6.6),rz:Math.max(8.8,halfD+6.6),dominant});
  }
 });
 // Golden-angle seeds grow into two loose clusters around a winding channel.
 // Sibling islands are linked by a soft spring, so split themes remain nearby.
 for(const p of plans){
  p.shapePower=2.9+Math.sin(p.seed*1.8)*.23;
  const used=Math.max(...p.plots.flatMap(plot=>[-1,1].flatMap(sx=>[-1,1].map(sz=>((Math.abs(plot.x+sx*(plot.width/2+.9))/p.rx)**p.shapePower+(Math.abs(plot.z+sz*(plot.depth/2+.9))/p.rz)**p.shapePower)**(1/p.shapePower)))));
  const breathingRoom=Math.max(1,used/.8);p.rx*=breathingRoom;p.rz*=breathingRoom;
  p.bound=Math.max(...Array.from({length:128},(_,j)=>{const q=outlinePoint(p,j/128*Math.PI*2,1.025);return Math.hypot(q.x,q.z);}))+1;
  const a=p.groupIndex*2.399963+.37,rad=Math.sqrt(p.groupIndex+.5)*28,siblings=plans.filter(q=>q.groupIndex===p.groupIndex),direction=p.groupIndex*.93+.2;
  const offset=siblings.length>1?(p.part-(siblings.length-1)/2)*(p.bound*2+8):0;
  p.x=Math.cos(a)*rad*1.03+Math.cos(direction)*offset;p.z=Math.sin(a)*rad*.94+Math.sin(direction)*offset;p.side=Math.cos(a)>0?1:-1;p.r=Math.max(p.rx,p.rz);
 }
 // Historical islands follow a numbered, two-row chronological path; sibling
 // islands stay close. The regional layout retains its organic clustering.
 if(groups.length && groups.every(g=>g.chronological)){
  const columns=Math.ceil(groups.length/2),widths=Array(columns).fill(0),rows=[[],[]];
  const rowOf=i=>i<columns?0:1, colOf=i=>i<columns?i:columns-1-(i-columns);
  for(const p of plans){const row=rowOf(p.groupIndex),col=colOf(p.groupIndex);rows[row].push(p);widths[col]=Math.max(widths[col],p.bound);}
  const xs=[0];for(let i=1;i<columns;i++)xs[i]=xs[i-1]+widths[i-1]+widths[i]+26;
  const extents=[0,0];
  for(let i=0;i<groups.length;i++){
   const siblings=plans.filter(p=>p.groupIndex===i),positions=[0];
   for(let j=1;j<siblings.length;j++)positions[j]=positions[j-1]+siblings[j-1].bound+siblings[j].bound+9;
   const center=(positions[0]-siblings[0].bound+positions.at(-1)+siblings.at(-1).bound)/2;
   for(let j=0;j<siblings.length;j++){const p=siblings[j];p.x=xs[colOf(i)]+Math.sin(i*1.7)*3;p.z=positions[j]-center+Math.sin(i*1.13)*5;extents[rowOf(i)]=Math.max(extents[rowOf(i)],Math.abs(p.z)+p.bound);}
  }
  const separation=extents[0]+extents[1]+12;
  for(const p of rows[1])p.z+=separation;
  const midX=(Math.min(...plans.map(p=>p.x-p.rx))+Math.max(...plans.map(p=>p.x+p.rx)))/2;
  const midZ=(Math.min(...plans.map(p=>p.z-p.rz))+Math.max(...plans.map(p=>p.z+p.rz)))/2;
  for(const p of plans){p.x-=midX;p.z-=midZ;}
  return plans;
 }
 const channel=p=>{const x=11*Math.sin(p.z/57+.3),distance=p.side*(p.x-x),minimum=p.bound+7;if(distance<minimum)p.x+=p.side*(minimum-distance);};
 const separate=()=>{let overlap=0;for(let i=0;i<plans.length;i++)for(let j=i+1;j<plans.length;j++){const a=plans[i],b=plans[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||.001,gap=a.groupIndex===b.groupIndex?7:9+1.5*Math.sin(i*.8+j*.6),minimum=a.bound+b.bound+gap;if(d<minimum){const push=(minimum-d)*.505;overlap=Math.max(overlap,minimum-d);a.x-=dx/d*push;a.z-=dz/d*push;b.x+=dx/d*push;b.z+=dz/d*push;}}return overlap;};
 for(let iteration=0;iteration<500;iteration++){
  for(const p of plans){p.x*=.9992;p.z*=.9992;channel(p);}
  for(let i=0;i<plans.length;i++)for(let j=i+1;j<plans.length;j++){const a=plans[i],b=plans[j];if(a.groupIndex!==b.groupIndex)continue;const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),target=a.bound+b.bound+8;if(d>target){const force=(d-target)*.025;a.x+=dx/d*force;a.z+=dz/d*force;b.x-=dx/d*force;b.z-=dz/d*force;}}
  separate();
 }
 for(let i=0;i<600;i++){for(const p of plans)channel(p);if(separate()<.00001)break;}
 const midX=(Math.min(...plans.map(p=>p.x-p.rx))+Math.max(...plans.map(p=>p.x+p.rx)))/2,midZ=(Math.min(...plans.map(p=>p.z-p.rz))+Math.max(...plans.map(p=>p.z+p.rz)))/2;
 for(const p of plans){p.x-=midX;p.z-=midZ;}
 return plans;
}
