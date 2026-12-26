'use strict';
/* Demo repository. Replace this boundary with Supabase in phase two. It is NOT authentication. */
Rose.store={
 key:'rose-room-preview-v1',
 read(){try{const s=JSON.parse(localStorage.getItem(this.key)||'{"orders":[],"submissions":[]}');if(!Array.isArray(s.orders)||!Array.isArray(s.submissions))throw Error();return s;}catch{throw Error('Preview storage could not be read. Enable browser storage, or clear this site’s demo data before trying again.');}},
 write(data){try{localStorage.setItem(this.key,JSON.stringify(data));}catch{throw Error('Could not save. Browser storage may be disabled or full. Your form has been kept so you can try again.');}},
 update(fn){const data=this.read();fn(data);this.write(data);return data;},
 id(){return crypto.randomUUID?crypto.randomUUID():'demo-'+Date.now()+'-'+Math.random().toString(36).slice(2);}
};
Rose.notify=function(message){const t=document.querySelector('#toast');t.textContent=message;t.hidden=false;clearTimeout(Rose.toastTimer);Rose.toastTimer=setTimeout(()=>t.hidden=true,4500);};
document.querySelector('.menu-toggle')?.addEventListener('click',e=>{const button=e.currentTarget;const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',open);document.querySelector('#navigation').classList.toggle('open',open);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.querySelector('#navigation').classList.remove('open');document.querySelector('.menu-toggle').setAttribute('aria-expanded','false');}});
document.querySelectorAll('.close-dialog,.close-action').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelectorAll('.gallery-item').forEach(x=>x.hidden=b.dataset.filter!=='All'&&x.dataset.colour!==b.dataset.filter);}));
document.querySelectorAll('.gallery-item').forEach(b=>b.addEventListener('click',()=>{const photo=b.querySelector('img');document.querySelector('#lightbox-image').src=photo.src;document.querySelector('#lightbox-image').alt=photo.alt;document.querySelector('#lightbox-title').textContent=b.dataset.title;document.querySelector('#lightbox').showModal();}));
