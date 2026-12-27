// Импорт каталога (вкусы + фото) из другого мини-аппа (Дракула / Роза) через его публичные /api/products и /api/img.
const L=require('./_lib');
const BAD=/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[|.*\.local$)/i;
const slug=p=>(p.b+'-'+p.n).toLowerCase().replace(/[^a-z0-9а-яё]+/g,'-');
const key=p=>String(p.b||'').toLowerCase().replace(/[^a-z0-9а-яё]/g,'')+'|'+String(p.n||'').toLowerCase().replace(/[^a-z0-9а-яё]/g,'');
module.exports=async(req,res)=>{res.setHeader('Cache-Control','no-store');
try{const u=L.auth(req);if(!u||!L.isAdmin(u.id))return res.status(403).json({error:'Нет доступа'});
 if(!L.U)return res.status(500).json({error:'Не подключена база Upstash Redis'});
 let base;try{base=new URL(String((req.body||{}).url||'').trim())}catch(e){return res.status(400).json({error:'Неверная ссылка'})}
 if(base.protocol!='https:'||BAD.test(base.hostname))return res.status(400).json({error:'Нужна ссылка вида https://сайт.vercel.app'});
 const origin=base.origin,T=n=>AbortSignal.timeout(n);
 const r=await fetch(origin+'/api/products',{signal:T(9000),headers:{'User-Agent':'Mozilla/5.0'}});if(!r.ok)return res.status(502).json({error:'Источник не ответил ('+r.status+')'});
 const j=await r.json();const src=Array.isArray(j.products)?j.products:null;
 if(!src)return res.status(422).json({error:'В источнике нет сохранённого каталога в базе (он ещё не редактировался в админке)'});
 const mine=(await L.get('products'))||(req.body||{}).seed||[];
 // ремонт: у каталога из заготовки нет ключей k; из-за этого фото могли склеиться в одно (img:undefined)
 let fixed=0;for(const p of mine){if(!p.k||p.k=='undefined'){p.k=slug(p)}if(p.u&&p.i){delete p.u;fixed++}}
 try{await L.redis(['DEL','img:undefined'])}catch(e){}
 const have=new Map(mine.map(p=>[key(p),p]));let added=0,imgs=0,skipped=0,fail=0,why='';const todo=[];
 for(const x of src.slice(0,400)){if(!x||!x.n)continue;const k=key(x);let p=have.get(k);
  if(!p){p={k:x.k||slug(x),b:String(x.b||'ELFLIQ').slice(0,24).toUpperCase(),n:String(x.n).slice(0,60),p:+x.p||15,v:String(x.v==null?'':x.v).slice(0,12),h:x.h?1:0,s:3};if(/^#[0-9a-f]{6}$/i.test(x.c||''))p.c=x.c;
   if(typeof x.i=='string'&&/^[\w.-]{1,60}\.webp$/.test(x.i))p.i=x.i;
   if(mine.some(q=>q.k==p.k))p.k=p.k+'-'+Date.now().toString(36)+added;mine.push(p);have.set(k,p);added++}
  else skipped++;
  if(!p.i&&!p.u)todo.push([x.k||slug(x),p])}
 for(let i=0;i<todo.length;i+=8)await Promise.all(todo.slice(i,i+8).map(async([sk,p])=>{try{
  const ir=await fetch(origin+'/api/img?id='+encodeURIComponent(sk),{signal:T(9000)});if(!ir.ok){fail++;why=why||('фото '+ir.status);return}
  const ct=(ir.headers.get('content-type')||'').split(';')[0];if(!/^image\/(png|webp|jpeg)$/.test(ct)){fail++;why=why||('тип '+ct);return}
  const b=Buffer.from(await ir.arrayBuffer()),d='data:'+ct+';base64,'+b.toString('base64');if(d.length>=950000){fail++;why=why||'фото больше 700 КБ';return}
  await L.redis(['SET','img:'+p.k,d]);p.u=Date.now();imgs++}catch(e){fail++;why=why||String(e.message||e)}}));
 await L.set('products',mine);
 res.json({ok:true,found:src.length,added,skipped,images:imgs,noimg:fail,why,fixed,total:mine.length})
}catch(e){res.status(500).json({error:String(e.message||e)})}};
