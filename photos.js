const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=value=>{try{const url=new URL(value);return url.protocol==='https:'?url.href:'#';}catch{return '#';}};
const asset=value=>/^\.\/photos\/B\d{3}_P\d{2}(?:-thumb)?\.jpg$/.test(value)||/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)?value:'';

export class PhotoGallery {
 constructor(){
  this.cases={};this.summary={cases_with_photos:0,photos:0};this.building=null;this.index=0;this.failed=false;
  this.dialog=document.querySelector('#photo-lightbox');
  this.dialog.querySelector('[data-lightbox-close]').addEventListener('click',()=>this.close());
  for(const button of this.dialog.querySelectorAll('[data-photo-step]'))button.addEventListener('click',()=>this.step(Number(button.dataset.photoStep)));
  this.dialog.addEventListener('click',event=>{if(event.target!==this.dialog)return;const r=this.dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)this.close();});
  this.dialog.addEventListener('close',()=>{if(this.opener?.isConnected&&!this.opener.closest('[hidden]'))this.opener.focus({preventScroll:true});});
  this.dialog.addEventListener('keydown',event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();event.stopPropagation();this.step(event.key==='ArrowRight'?1:-1);}});
  const stage=this.dialog.querySelector('.photo-lightbox-stage');
  stage.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')this.touch=event.isPrimary?{x:event.clientX,y:event.clientY,id:event.pointerId}:null;});
  stage.addEventListener('pointercancel',()=>this.touch=null);
  stage.addEventListener('pointerup',event=>{const start=this.touch;this.touch=null;if(!start||event.pointerId!==start.id)return;const dx=event.clientX-start.x,dy=event.clientY-start.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4)this.step(dx<0?1:-1);});
 }
 async load(){
  try{
   const embedded=document.querySelector('#atlas-photos-data');
   let library;
   if(embedded)library=JSON.parse(embedded.textContent);
   else{const response=await fetch('./photos.json');if(!response.ok)throw new Error('照片索引載入失敗');library=await response.json();}
   this.cases=library.cases;this.summary=library.summary;
  }catch(error){console.warn('照片暫時無法載入',error);this.failed=true;}
 }
 get photos(){return this.cases[this.building?.id]?.photos||[];}
 get isOpen(){return this.dialog.open;}
 credits(photo){return `<div class="photo-credit">作者／供圖：${escape(photo.creator)}<span> · <a href="${escape(link(photo.license_url||photo.source_page))}" target="_blank" rel="noopener noreferrer">${escape(photo.license)}</a> · <a href="${escape(link(photo.source_page))}" target="_blank" rel="noopener noreferrer">來源 ↗</a></span></div>`;}
 information(photo){return `<strong class="photo-view">${escape(photo.view)}</strong><p class="photo-caption">${escape(photo.caption)}</p>${this.credits(photo)}<details class="photo-attribution"><summary>圖像資訊與署名</summary><p>${escape(photo.attribution)}</p><p>拍攝日期（依來源）：${escape(photo.capture_date_as_source||'未提供')}</p><p>${escape(photo.modification_note)}</p><a href="${escape(link(photo.source_page))}" target="_blank" rel="noopener noreferrer">${escape(photo.source_file_title.replace(/^File:/,''))} ↗</a></details>`;}
 render(building){
  this.close();this.building=building;this.index=0;
  const photos=this.photos;
  if(!photos.length)return `<section class="detail-section photo-gallery photo-empty"><h3>建築與遺址圖像</h3><p>${this.failed?'照片暫時無法載入，請稍後重新整理。':'圖像待補，先從上方模型與下方建築特色探索。'}</p></section>`;
  const photo=photos[0];
  return `<section class="detail-section photo-gallery" aria-label="${escape(building.name)}建築與遺址圖像"><div class="photo-heading"><h3>建築與遺址圖像</h3><span>${photos.length>1?photos.length+' 張圖像':'圖像記錄'}</span></div><figure class="photo-figure"><button class="photo-main" data-photo-action="open" aria-label="放大檢視${escape(photo.view)}"><img data-photo-image src="${escape(asset(photo.image))}" alt="${escape(photo.alt)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async"><span class="photo-enlarge" aria-hidden="true">⤢ 放大檢視</span><span class="photo-error" data-photo-error hidden>照片暫時無法顯示，可由下方來源查看。</span></button><figcaption data-photo-info>${this.information(photo)}</figcaption></figure>${photos.length>1?`<div class="photo-thumbnails" role="group" aria-label="選擇圖像">${photos.map((p,i)=>`<button data-photo-action="select" data-photo-index="${i}" aria-pressed="${i===0}" aria-label="第${i+1}張：${escape(p.view)}"><img src="${escape(asset(p.thumbnail))}" alt="" loading="lazy" decoding="async"><span>${escape(p.view)}</span></button>`).join('')}</div>`:''}</section>`;
 }
 mount(container){
  this.events?.abort();this.events=new AbortController();this.container=container;
  container.addEventListener('click',event=>{const button=event.target.closest('[data-photo-action]');if(!button||!container.contains(button))return;if(button.dataset.photoAction==='open')this.open(button);else this.setIndex(Number(button.dataset.photoIndex));},{signal:this.events.signal});
  this.watchImage(container.querySelector('[data-photo-image]'),container.querySelector('[data-photo-error]'));
 }
 watchImage(image,message){
  if(!image)return;
  const failed=()=>{image.hidden=true;message.hidden=false;};
  image.onerror=failed;
  if(image.complete&&!image.naturalWidth)failed();
 }
 setIndex(index){
  if(!this.photos.length)return;
  this.index=(index+this.photos.length)%this.photos.length;
  const photo=this.photos[this.index],image=this.container?.querySelector('[data-photo-image]');
  if(image){image.hidden=false;image.width=photo.width;image.height=photo.height;image.alt=photo.alt;image.src=asset(photo.image);this.container.querySelector('[data-photo-error]').hidden=true;this.container.querySelector('[data-photo-action="open"]').setAttribute('aria-label','放大檢視'+photo.view);this.container.querySelector('[data-photo-info]').innerHTML=this.information(photo);for(const button of this.container.querySelectorAll('[data-photo-index]'))button.setAttribute('aria-pressed',Number(button.dataset.photoIndex)===this.index);this.watchImage(image,this.container.querySelector('[data-photo-error]'));}
  if(this.isOpen)this.updateLightbox();
 }
 step(delta){if(this.photos.length>1)this.setIndex(this.index+delta);}
 open(opener){
  if(!this.photos.length)return;
  this.opener=opener;this.updateLightbox();this.dialog.showModal();
 }
 close(){if(this.isOpen)this.dialog.close();}
 updateLightbox(){
  const photo=this.photos[this.index];if(!photo)return;
  const image=this.dialog.querySelector('[data-lightbox-image]'),error=this.dialog.querySelector('[data-lightbox-error]');
  this.dialog.querySelector('#photo-lightbox-title').textContent=this.building.name;
  this.dialog.querySelector('[data-lightbox-view]').textContent=photo.view;
  image.hidden=false;error.hidden=true;image.alt=photo.alt;image.width=photo.width;image.height=photo.height;image.src=asset(photo.image);
  this.dialog.querySelector('[data-lightbox-caption]').innerHTML=`<p>${escape(photo.caption)}</p>${this.credits(photo)}`;
  const multiple=this.photos.length>1,count=this.dialog.querySelector('[data-lightbox-count]');
  this.dialog.querySelector('.photo-lightbox-stage').setAttribute('aria-label',multiple?'建築與遺址圖像，可左右滑動切換':'建築與遺址圖像');
  count.hidden=!multiple;count.textContent=`${this.index+1} / ${this.photos.length}`;
  for(const button of this.dialog.querySelectorAll('[data-photo-step]'))button.hidden=!multiple;
  this.watchImage(image,error);
 }
}
