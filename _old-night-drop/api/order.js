import {get,set,raw,incr,products,tg,cfg,slots,bestDisc,useDisc,setStatus,fmt,SITE,HIDDEN,notifyAdmin} from './store.js';
const rnd=n=>Array.from({length:n},()=>'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random()*31)]).join('');
const r2=n=>Math.round(n*100)/100;
async function limited(req,key,max,sec){const ip=String(req.headers['x-forwarded-for']||'x').split(',')[0].trim(),k='rl:'+key+':'+ip,n=await raw(['INCR',k]);if(n===1)await raw(['EXPIRE',k,sec]);return n>max}
const pub=o=>({id:o.id,st:o.st,t:o.t,sub:o.sub,pct:o.pct,fee:o.fee||0,method:o.method||'pickup',addr:o.addr||'',items:o.items.map(i=>({n:i.n,q:i.q})),slot:o.slot,linked:!!o.uid,ts:o.ts});
const feeOf=(C,method,afterDisc)=>method==='delivery'?((+C.dFree>0&&afterDisc>=+C.dFree)?0:(+C.dFee||0)):0;
export default async function h(req,res){
 res.setHeader('Cache-Control','no-store');
 const err=(m,c)=>res.status(c||400).json({error:m});
 if(req.method==='GET'){
  if(req.query.link){const L=await get('lnk:'+String(req.query.link).replace(/\W/g,''));return res.json({linked:!!(L&&L.uid)})}
  const o=(await get('orders',[])).find(x=>x.id===+req.query.id);
  if(!o||!o.web||o.web.key!==String(req.query.key))return err('not found',404);
  return res.json(pub(o))}
 const b=req.body||{};
 if(b.a==='link'){const t=String(b.token||'').replace(/\W/g,'');if(t.length<8||t.length>24)return err('bad');if(await limited(req,'lk',20,600))return err('Слишком много попыток',429);await set('lnk:'+t,{ts:Date.now(),uid:null});return res.json({ok:1})}
 if(b.a==='quote'){const C=await cfg(),P=await products();let sub=0;for(const it of (b.items||[]).slice(0,20)){const p=P.find(x=>x.id==it.id),q=Math.floor(+it.q);if(p&&q>0)sub+=p.eur*q}
  let bd=null;if(b.link){const L=await get('lnk:'+String(b.link).replace(/\W/g,''));if(L&&L.uid)bd=await bestDisc(L.uid)}
  const pct=bd?bd.pct:0,after=r2(sub*(100-pct)/100),fee=feeOf(C,b.method,after);return res.json({sub,pct,type:bd?bd.type:'',fee,total:r2(after+fee)})}
 if(b.a==='cancel'){const o=(await get('orders',[])).find(x=>x.id===+b.id);
  if(!o||!o.web||o.web.key!==String(b.key))return err('not found',404);
  if(!['new','acc'].includes(o.st))return err('Этот заказ уже нельзя отменить');
  await setStatus(o.id,'cx');await notifyAdmin('Клиент отменил заказ №'+o.id,'o'+o.id);return res.json({ok:1})}
 if(b.a==='create'){
  if(b.hp)return res.json({ok:1,id:0,key:'x'});
  if(await limited(req,'cr',6,900))return err('Слишком много попыток, попробуй чуть позже',429);
  const C=await cfg(),contact=String(b.contact||'').trim().slice(0,80),method=b.method==='delivery'?'delivery':'pickup';
  let uid=null,u='Клиент';if(b.link){const L=await get('lnk:'+String(b.link).replace(/\W/g,''));if(L&&L.uid){uid=L.uid;u=L.u||u}}
  if(!uid&&contact.length<3)return err('Укажи Telegram или телефон для связи, либо привяжи Telegram');
  if(!b.age)return err('Нужно подтвердить, что тебе есть 18 лет');
  let place,addr='';
  if(method==='delivery'){if(!C.delivery)return err('Доставка пока недоступна');addr=String(b.addr||'').trim().slice(0,200);if(addr.length<6)return err('Укажи адрес доставки');place='Доставка'}
  else{place=C.places[+b.place];if(!place)return err('Выбери точку выдачи')}
  const date=String(b.date||''),time=String(b.time||''),hrs=method==='delivery'?{open:C.dOpen,close:C.dClose}:null;
  if(!(await slots(date,hrs)).includes(time))return err('Это время уже занято, выбери другое');
  const P=await products(),items=[];let t=0;
  for(const it of (b.items||[]).slice(0,20)){const p=P.find(x=>x.id==it.id),q=Math.floor(+it.q);
   if(!p||HIDDEN.includes(p.cat)||!(q>0))return err('В корзине есть недоступный товар');
   if(p.qty<q)return err(`${p.brand} ${p.name}: столько нет в наличии`);
   items.push({id:p.id,n:p.brand+' '+p.name,q,eur:p.eur});t+=p.eur*q;p.qty-=q}
  if(!items.length)return err('Корзина пуста');
  if(method==='delivery'&&+C.dMin>0&&t<+C.dMin)return err(`Минимальная сумма для доставки: ${fmt(C.dMin)} €`);
  const bd=uid?await bestDisc(uid):null,pct=bd?bd.pct:0,sub=r2(t),after=r2(t*(100-pct)/100),fee=feeOf(C,method,after),total=r2(after+fee);
  const oid=await incr('oc'),key=rnd(12),o={id:oid,uid,u,web:{name:'',contact,email:'',key},items,t:total,sub,pct,fee,dtype:bd?bd.type:'',slot:{place,date,time},st:'new',method,addr,comment:String(b.comment||'').trim().slice(0,200),src:'web',ts:Date.now()};
  const os=await get('orders',[]);os.unshift(o);await set('orders',os.slice(0,300));await set('products',P);if(bd)await useDisc(uid,bd);
  await notifyAdmin('Новый заказ №'+oid,'o'+oid);
  if(P.some(p=>p.qty<=2&&items.some(i=>i.id===p.id)))await notifyAdmin('Заканчиваются товары','products');
  if(uid&&(await cfg()).tgNotify)await tg('sendMessage',{chat_id:uid,text:`Заказ №${oid} принят. Статус: ${SITE()}/order.html?id=${oid}&key=${key}`});
  return res.json({ok:1,id:oid,key,total})}
 return err('bad')}
