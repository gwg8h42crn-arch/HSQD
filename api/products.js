const L=require('./_lib');
const nk=p=>String(p.b||'').toLowerCase().replace(/[^a-z0-9а-яё]/g,'')+'|'+String(p.n||'').toLowerCase().replace(/[^a-z0-9а-яё]/g,'');
const slug=p=>(p.b+'-'+p.n).toLowerCase().replace(/[^a-z0-9а-яё]+/g,'-');
async function h(req,res){
const u=L.auth(req),adm=!!(u&&L.isAdmin(u.id));
if(req.method=='GET'){let ps=null,err;try{ps=await L.get('products');if(ps)ps.forEach(p=>{if(!p.k||p.k=='undefined'){p.k=slug(p);if(p.u&&p.i)delete p.u}})}catch(e){err=e.message}if(ps&&L.U&&!err){try{if(!(await L.get('migr15'))){const seen=new Map();ps=ps.filter(p=>{const k=nk(p);const o=seen.get(k);if(o){if(!o.u&&!o.i&&(p.u||p.i)){o.u=p.u;o.i=p.i}return false}seen.set(k,p);return true});ps.forEach(p=>{p.p=15});await L.set('products',ps);await L.set('migr15',1)}}catch(e){}}
if(ps&&L.U&&!err){try{if(!(await L.get('migcat1'))){const CAT=require('./catalog.js'),by=new Map(ps.map(p=>[nk(p),p]));
ps=CAT.map(c=>{const o=by.get(nk(c));if(o){o.p=15;if(!c.v)o.v='';return o}return{k:slug(c),b:c.b,n:c.n,p:15,s:3,v:c.v,h:0}});await L.set('products',ps);await L.set('migcat1',1)}}catch(e){}}
if(ps&&L.U&&!err)try{if(!(await L.get('migprice2'))){const PR={'POD':25,'КАРТРИДЖИ':5,'SNUS':10};let ch=0;ps.forEach(p=>{const v=PR[String(p.b||'').toUpperCase()];if(v&&p.p!=v){p.p=v;ch=1}});if(ch)await L.set('products',ps);await L.set('migprice2',1)}if(!(await L.get('migstock1'))){let c3=0;ps.forEach(p=>{if(!(+p.s>0)){p.s=5;c3=1}});if(c3)await L.set('products',ps);await L.set('migstock1',1)}}catch(e){}
return res.json({products:ps,admin:adm,db:!!L.U&&!err,error:err})}
if(!adm)return res.status(403).json({error:'Нет доступа (ваш Telegram ID не указан в ADMIN_IDS)'});
if(!L.U)return res.status(500).json({error:'Не подключена база Upstash Redis'});
const b=req.body||{};let ps=(await L.get('products'))||b.seed||[];
ps.forEach(p=>{p.k=p.k||slug(p)});
if(b.del)ps=ps.filter(p=>p.k!=b.del);
else if(b.patch){const p=ps.find(x=>x.k==b.patch.k);if(p)p.s=Math.max(0,Math.floor(+b.patch.s)||0)}
else if(b.bulk){const stamp=Date.now().toString(36);let n=0;
for(const x of (Array.isArray(b.bulk)?b.bulk:[]).slice(0,300)){let p=x.k&&ps.find(q=>q.k==x.k);
if(!p){p={k:'n'+stamp+(n++)};ps.push(p);Object.assign(p,{b:String(x.b||'').slice(0,24).toUpperCase(),n:String(x.n||'').slice(0,60),p:+x.p||0,v:String(x.v==null?'':x.v).slice(0,12),h:0})}
else if(+x.p>0)p.p=+x.p;
p.s=Math.max(0,Math.floor(+x.s)||0)}
(Array.isArray(b.zero)?b.zero:[]).forEach(k=>{const p=ps.find(q=>q.k==k);if(p)p.s=0})}
else if(b.save){const x=b.save;let p=x.k&&ps.find(q=>q.k==x.k);if(!p){p={k:'n'+Date.now().toString(36)};ps.push(p)}
Object.assign(p,{b:String(x.b||'').slice(0,20).toUpperCase()||'ELFLIQ',n:String(x.n||'').slice(0,60),s:Math.max(0,Math.floor(+x.s)||0),p:+x.p||15,v:String(x.v==null?'':x.v).slice(0,12),h:x.h?1:0});
if(/^#[0-9a-f]{6}$/i.test(x.c||''))p.c=x.c;
if(b.clearimg&&p.k){await L.redis(['DEL','img:'+p.k]);delete p.u}
if(b.image&&String(b.image).length<950000&&/^data:image\/(png|webp);base64,/.test(b.image)){await L.redis(['SET','img:'+p.k,b.image]);p.u=Date.now()}}
await L.set('products',ps);
const chk=await L.get('products');if(!chk||chk.length!==ps.length)throw new Error('База не подтвердила сохранение');
res.json({products:ps})}
module.exports=async(req,res)=>{res.setHeader('Cache-Control','no-store');try{await h(req,res)}catch(e){res.status(500).json({error:String(e.message||e)})}};
