import {get,set,tg,berlin,products,calcStats,fmt,notifyAdmin,cfg,SITE} from './store.js';
// вызывать каждые 5-10 минут: /api/cron?key=CRON_SECRET
export default async function h(req,res){
 if(!process.env.CRON_SECRET||req.query.key!==process.env.CRON_SECRET)return res.status(403).end();
 const os=await get('orders',[]),n=berlin(),C=await cfg();let ch=false;
 for(const o of os){
  if(!o.slot||['cx','done','ship'].includes(o.st))continue;
  const dd=Math.round((Date.parse(o.slot.date+'T00:00:00Z')-Date.parse(n.date+'T00:00:00Z'))/864e5),[hh,mm]=o.slot.time.split(':'),diff=dd*1440+(+hh*60+ +mm)-n.min;
  if(diff<=0||diff>60)continue;
  if(o.st==='new'&&!o.remA){await notifyAdmin(`Заказ №${o.id} ещё не принят, через ${diff} мин`,'o'+o.id);o.remA=1;ch=true}
  if(o.st==='acc'&&!o.rem&&o.uid&&C.tgNotify){await tg('sendMessage',{chat_id:o.uid,text:`Напоминание: заказ №${o.id}, сегодня в ${o.slot.time}. Статус: ${SITE()}/order.html?id=${o.id}&key=${o.web.key}`});o.rem=1;ch=true}}
 if(ch){const fresh=await get('orders',[]);for(const o of os){const f=fresh.find(x=>x.id===o.id);if(f){if(o.rem)f.rem=1;if(o.remA)f.remA=1}}await set('orders',fresh)}
 // утренний отчёт без названий товаров
 if(Math.floor(n.min/60)===9&&n.min%60<15&&!(await get('rep:'+n.date))){
  await set('rep:'+n.date,1);const cur=await get('orders',[]),S=calcStats(cur,0),y=S.series[S.series.length-2]||{n:0,rev:0},P=await products();
  const td=cur.filter(o=>o.slot&&o.slot.date===n.date&&!['cx','done'].includes(o.st)).length,low=P.filter(p=>p.qty<=2&&p.cat!=='pod').length;
  await notifyAdmin(`Утренний отчёт\nВчера: ${y.n} зак. · ${fmt(y.rev)} €\nСегодня к выдаче и доставке: ${td}${low?'\nЗаканчиваются товары: '+low:''}`,'stats')}
 res.json({ok:1,t:n.date+' '+n.min})}
