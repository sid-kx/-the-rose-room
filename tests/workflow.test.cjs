// Deterministic controller tests with lightweight DOM doubles; not a rendering test.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map();
class Element{constructor(){this.value='';this.hidden=false;this.disabled=false;this.textContent='';this.innerHTML='';this.listeners={};this.dataset={};}addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)}emit(name,event={}){for(const fn of this.listeners[name]||[])fn({target:this,currentTarget:this,preventDefault(){},...event})}showModal(){this.open=true}close(){this.open=false;this.emit('close')}reset(){for(const x of fields.values())x.value='';fields.get('status').value='Confirmed';fields.get('fulfillment').value='Pickup'}setAttribute(){} }
const get=s=>{if(!elements.has(s))elements.set(s,new Element());return elements.get(s)};
const fields=new Map(['id','submissionId','customer','date','time','price','phone','instagram','fulfillment','status','occasion','notes'].map(k=>[k,new Element()]));get('#editor-form').elements={namedItem:n=>fields.get(n)};
let store=null;const document={querySelector:get,querySelectorAll:()=>[],addEventListener(){}};
const ctx={console,Intl,Date,document,localStorage:{getItem:()=>store,setItem:(k,v)=>store=v},crypto:{randomUUID:()=> 'order-'+Math.random()},setTimeout:()=>1,clearTimeout(){},FormData:class{constructor(){return fields.entries().map?fields.entries():Object.entries(Object.fromEntries([...fields].map(([k,v])=>[k,v.value])))[Symbol.iterator]()}},};
// Return string field values, like native FormData.
ctx.FormData=class{*[Symbol.iterator](){for(const [k,v] of fields)yield [k,v.value]}};
ctx.window=ctx;ctx.addEventListener=()=>{};let printed=false;ctx.print=()=>printed=true;vm.createContext(ctx);
for(const name of ['model','app'])vm.runInContext(fs.readFileSync(__dirname+'/../js/'+name+'.js','utf8'),ctx);
const R=ctx.Rose,month=R.today().slice(0,7),date=month+'-15';
R.store.update(d=>d.submissions.push({id:'request-1',customer:'Example <Customer>',phone:'5551234567',date,roses:7,primary:'Red',secondary:'Gold',occasion:'Birthday',fulfillment:'Pickup',estimate:20,estimatedExtras:0,createdAt:new Date().toISOString(),notes:'Ribbon & butterfly'}));
vm.runInContext(fs.readFileSync(__dirname+'/../js/dashboard.js','utf8'),ctx);
assert.equal(get('#stat-submissions').textContent,1);assert.match(get('#submission-list').innerHTML,/Example &lt;Customer&gt;/);
get('#new-order').emit('click');assert.equal(get('#order-editor').open,true);
for(const [k,v] of Object.entries({customer:'Sample owner order',date,price:'42.50',status:'Confirmed',fulfillment:'Pickup',submissionId:'request-1',notes:'<script>example</script>'}))fields.get(k).value=v;
get('#editor-form').emit('submit');assert.equal(R.store.read().orders.length,1);assert.equal(R.store.read().orders[0].price,42.5);assert.equal(get('#stat-submissions').textContent,0);assert.equal(get('#order-editor').open,false);
get('#new-order').emit('click');for(const [k,v] of Object.entries({customer:'Duplicate',date,price:'20',submissionId:'request-1'}))fields.get(k).value=v;get('#editor-form').emit('submit');assert.equal(R.store.read().orders.length,1);assert.match(get('#editor-status').textContent,/already has/);
get('#print-calendar').emit('click');assert.equal(printed,true);assert.match(get('#print-area').innerHTML,/Sample owner order/);assert.match(get('#print-area').innerHTML,/&lt;script&gt;/);
get('#next-month').emit('click');assert.equal(get('#stat-orders').textContent,0);get('#print-calendar').emit('click');assert.doesNotMatch(get('#print-area').innerHTML,/Sample owner order/);
get('#prev-month').emit('click');assert.equal(get('#stat-orders').textContent,1);
// Editing by ID updates rather than duplicates.
fields.get('id').value=R.store.read().orders[0].id;fields.get('price').value='50';get('#editor-form').emit('submit');assert.equal(R.store.read().orders.length,1);assert.equal(R.store.read().orders[0].price,50);
get('#delete-order').emit('click');get('#confirm-delete').emit('click');assert.equal(R.store.read().orders.length,0);assert.equal(R.store.read().submissions.length,1);assert.equal(get('#stat-submissions').textContent,1);
console.log('Passed: owner add/edit/delete, submission linking, duplicate prevention, monthly summaries, print month selection, escaped user content, preserving original submissions.');
