/* Shared pure domain logic. No credentials or server authority belong here. */
(function(root){
'use strict';
const prices=Object.freeze({7:20,9:25,12:35,15:40,20:45,30:60});
const colours={'Blush pink':'#d69aab','Red':'#a72e36','Pastel pink':'#f1bfd0','Hot pink':'#dc427e','Baby blue':'#a4cfeb','Aqua blue':'#52cbd1','Blue':'#234f9b','Yellow':'#e4c554','White':'#f3eee4','Black':'#222222','Brown':'#815941','Deep magenta':'#812a5c','Peach':'#eab394','Grey':'#9c9c9a','Green':'#527655','Gold':'#c5a362'};
const money=v=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(v);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function dateValid(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T12:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;}
function estimate(o){
 const n=Number(o.roses);if(!Number.isInteger(n)||n<1||n>999)throw Error('Choose a valid rose count.');
 const quantities=['crowns','butterflies','dahlia','plumeria'];for(const k of quantities){const x=Number(o[k]||0);if(!Number.isInteger(x)||x<0||x>(k==='crowns'?20:50))throw Error('Check your add-on quantities.');}
 const base=Object.hasOwn(prices,n)?prices[n]:null;
 const lines=[];if(base!==null)lines.push([`${n} ribbon roses`,base]);
 for(const [k,label,rate] of [['crowns','Crowns',3],['butterflies','Butterflies',1],['dahlia','Dahlia flowers',5],['plumeria','Plumeria flowers',5]])if(+o[k])lines.push([`${label} × ${+o[k]}`,+o[k]*rate]);
 if(o.writing)lines.push(['Writing',5]);if(o.glitter)lines.push([`Glitter × ${n} roses`,n*.75]);if(o.gems)lines.push([`Gems × ${n} roses`,n*.5]);
 return {lines,total:base===null?null:lines.reduce((sum,x)=>sum+x[1],0),extras:lines.reduce((sum,x)=>sum+x[1],0)-(base||0),flowers:n+(+o.dahlia||0)+(+o.plumeria||0)};
}
function describe(o){return [`${o.roses} ribbon roses; ${o.primary}${o.secondary?' + '+o.secondary:''}`,o.glitter?'Glitter on roses':'',o.gems?'Gems on roses':'',o.writing?`Writing: ${o.message||'To confirm'}`:'',...['crowns','butterflies','dahlia','plumeria'].filter(k=>+o[k]).map(k=>`${k}: ${o[k]}`),o.area?`Delivery area: ${o.area}`:'',o.notes||''].filter(Boolean).join('\n');}
function monthCells(month){if(!/^\d{4}-\d{2}$/.test(month))throw Error('Choose a valid month.');const [y,m]=month.split('-').map(Number);if(m<1||m>12||y<1000||y>9999)throw Error('Choose a valid month.');const start=new Date(y,m-1,1).getDay(),days=new Date(y,m,0).getDate();return Array.from({length:Math.ceil((start+days)/7)*7},(_,i)=>i<start||i>=start+days?null:`${month}-${String(i-start+1).padStart(2,'0')}`);}
root.Rose={prices,colours,money,esc,today,dateValid,estimate,describe,monthCells};
})(typeof window==='undefined'?globalThis:window);
