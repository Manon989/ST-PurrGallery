import { getBackgrounds, background_settings, getBackgroundPath } from '../../../backgrounds.js';
import { getRequestHeaders } from '../../../../script.js';
function galleryConfirm(message){
 if(window.PurrUI?.confirm)return window.PurrUI.confirm(message,{title:'删除背景',confirmText:'删除',danger:true});
 return new Promise(resolve=>{
 const d=document.createElement('dialog');d.className='purr-confirm-fallback';
 const title=document.createElement('strong');title.textContent='删除背景';
 const body=document.createElement('p');body.textContent=message;
 const actions=document.createElement('div');
 let done=false;function finish(value){if(done)return;done=true;d.remove();resolve(value);}
 for(const [label,value] of [['取消',false],['删除',true]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>finish(value);actions.append(b);}
 d.append(title,body,actions);d.addEventListener('cancel',e=>{e.preventDefault();finish(false);});d.addEventListener('close',()=>finish(false));document.body.append(d);try{d.showModal();}catch(e){d.remove();resolve(window.confirm(message));}
 });
}
jQuery(() => {
 const root=document.querySelector('#Backgrounds');
 if(!root || root.classList.contains('purr-gallery')) return;
 root.classList.add('purr-gallery');
 const bar=document.createElement('div');
 bar.className='purr-toolbar';
 bar.innerHTML='<strong class="purr-count">背景图库</strong><button data-purr="columns">三列</button><button data-purr="select">选择</button><button data-purr="all" hidden>全选</button><button data-purr="delete" hidden>删除</button><button data-purr="preview">预览</button>';
 root.prepend(bar);
 const picked=new Set(); let selecting=false,busy=false,columns=3;
 const selector='#bg_menu_content > .bg_example, #bg_custom_content > .bg_example';
 const cards=()=>Array.from(root.querySelectorAll(selector)).filter(e=>e.getClientRects().length);
 const key=e=>e.getAttribute('custom')+':'+e.getAttribute('bgfile');
 const btn=a=>bar.querySelector('[data-purr="'+a+'"]');
 function sync(){
 root.classList.toggle('purr-selecting',selecting);
 root.querySelectorAll(selector).forEach(e=>e.classList.toggle('purr-picked',selecting&&picked.has(key(e))));
 bar.querySelector('.purr-count').textContent=selecting?'已选择 '+picked.size+' 张':'背景图库';
 btn('select').textContent=selecting?'取消':'选择';
 btn('all').hidden=!selecting;btn('delete').hidden=!selecting;
 btn('delete').disabled=busy;btn('select').disabled=busy;
 }
 function reset(){selecting=false;picked.clear();sync();}
 function toggle(e){const k=key(e);picked.has(k)?picked.delete(k):picked.add(k);sync();}
 let suppressUntil=0;
 root.addEventListener('click',e=>{
 const card=e.target.closest(selector);
 if(!card)return;
 if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();return;}
 if(!selecting)return;
 e.preventDefault();e.stopImmediatePropagation();if(!busy)toggle(card);
 },true);
 let start=null;
 root.addEventListener('pointerdown',e=>{const card=e.target.closest(selector);if(!card||selecting||e.target.closest('.jg-button,.mobile-only-menu-toggle'))return;start={card,x:e.clientX,y:e.clientY,t:setTimeout(()=>{selecting=true;picked.add(key(card));sync();suppressUntil=Date.now()+800;start=null;},500)};});
 function clear(){if(start)clearTimeout(start.t);start=null;}
 root.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10)clear();});
 for(const event of ['pointerup','pointercancel','pointerleave'])root.addEventListener(event,clear);
 bar.addEventListener('click',async e=>{
 const action=e.target.dataset.purr;if(!action||busy)return;
 if(action==='select'){if(selecting)reset();else{selecting=true;sync();}}
 if(action==='all'){const visible=cards();if(visible.every(c=>picked.has(key(c))))visible.forEach(c=>picked.delete(key(c)));else visible.forEach(c=>picked.add(key(c)));sync();}
 if(action==='columns'){columns=columns===3?5:columns===5?2:3;root.style.setProperty('--bg-thumb-columns',columns);btn('columns').textContent=columns+'列';}
 if(action==='preview'){
 const card=cards().find(c=>c.classList.contains('locked-background'))||cards().find(c=>c.classList.contains('selected-background'))||cards()[0];if(!card)return;
 const dialog=document.createElement('dialog');dialog.className='purr-preview';
 const img=document.createElement('img');const file=card.getAttribute('bgfile');img.src=card.getAttribute('custom')==='true'?file:getBackgroundPath(file);
 const close=document.createElement('button');close.textContent='关闭';close.onclick=()=>dialog.close();dialog.append(img,close);root.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 }
 if(action==='delete'){
 const targets=cards().filter(c=>picked.has(key(c))&&c.getAttribute('custom')!=='true'&&!c.getAttribute('bgfile').startsWith('__')&&c.getAttribute('bgfile')!==background_settings.name&&!c.classList.contains('locked-background'));
 if(!targets.length){toastr.warning('没有可删除的全局背景（当前背景、内置背景及聊天背景受保护）');return;}
 const message='永久删除 '+targets.length+' 张全局背景？无法撤销。';
 busy=true;sync();let confirmed=false;
 try{confirmed=await galleryConfirm(message);}finally{busy=false;sync();}
 if(!confirmed)return;
 busy=true;sync();let ok=0,fail=0;
 try{for(const card of targets){try{const res=await fetch('/api/backgrounds/delete',{method:'POST',headers:getRequestHeaders(),body:JSON.stringify({bg:card.getAttribute('bgfile')})});if(!res.ok)throw Error(res.status);ok++;}catch(err){console.error(err);fail++;}}await getBackgrounds();}catch(err){console.error(err);toastr.warning('刷新图库失败，请重新打开酒馆');}finally{busy=false;reset();toastr.info('删除成功 '+ok+' 张，失败 '+fail+' 张');}
 }
 });
 root.querySelector('#bg_selection_mode_button')?.addEventListener('click',reset);
 root.querySelector('#bg_tabs')?.addEventListener('click',e=>{if(e.target.closest('[role=tab]'))reset();});
 root.querySelector('#add_bg_button')?.setAttribute('multiple','');
 root.style.setProperty('--bg-thumb-columns','3');
 sync();
});