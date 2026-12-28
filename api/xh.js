// Новогодние фишки HOOD: граффити-стена, лут-бокс, ночной дроп 31.12.
// Режим (выкл / тест / для всех) хранится в ключе xh и переключается в Админке. Всё, что можно менять — в блоке CONFIG.
const crypto=require('crypto'),L=require('./_lib');
/* ============ CONFIG ============ */
const TZ='Europe/Berlin';
const START='2026-12-28',DAYS_N=5;               // 28 дек — 1 янв
const DROP_AT=Date.UTC(2026,11,31,23,0,0);        // 00:00 1 января по Мюнхену (зимой UTC+1)
const DROP_WIN_MIN=30;                            // сколько минут после полуночи можно забрать дроп
const DROP_PCT=10;                                // скидка за дроп, %
const CODES_UNTIL=Date.UTC(2027,0,31,22,59,59);   // коды действуют до 31 января 2027
const BOX=[{k:'disc',pct:5,w:12},{k:'disc',pct:10,w:3},{k:'sticker',w:65},{k:'none',w:20}];   // лут-бокс, веса
const MV_W=[[24,46,24,6,0],[22,42,26,8,2],[20,40,28,9,3],[16,36,32,11,5],[14,32,34,13,7]];   // «Движ дня»: веса по дням [пусто, стикер, -5%, -10%, -15%]
const MV_PCT=[0,0,5,10,15],MV_BONUS=10;           // бонус -10% тому, кто сыграл во все 5 дней
const STICKERS=8;                                  // сколько стикеров в коллекции (рисует клиент)
const TAG_MIN=2,TAG_MAX=18,WALL_KEEP=80,WALL_SHOW=48,COLORS=5;
/* ================================ */
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const parts=t=>{const o={};for(const p of fmt.formatToParts(new Date(t)))o[p.type]=+p.value;return o};
const ymdNum=t=>{const p=parts(t);return Date.UTC(p.year,p.month-1,p.day)};
const startUtc=()=>{const [y,m,d]=START.split('-').map(Number);return Date.UTC(y,m-1,d)};
const dayKey=t=>{const p=parts(t);return p.year*10000+p.month*100+p.day};
function when(now){const idx=Math.round((ymdNum(now)-startUtc())/864e5)+1;return idx<1?'before':idx>DAYS_N?'after':'active'}
const dropState=now=>now<DROP_AT?'wait':now<DROP_AT+DROP_WIN_MIN*6e4?'open':'closed';
const getMode=async()=>{const e=(await L.get('xh'))||{};return['off','test','live'].includes(e.mode)?e.mode:'test'};
const clean=t=>String(t||'').replace(/\s+/g,' ').trim();
const BAD=/https?:|t\.me|www\.|@|\.(com|ru|de|net|org|me|io)\b/i;
const AL='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode=async()=>{for(let k=0;k<8;k++){let c='HOOD-';for(let i=0;i<5;i++)c+=AL[crypto.randomInt(AL.length)];if(!(await L.hget('xhc',c)))return c}throw new Error('Не удалось создать код')};
const wallList=async()=>((await L.redis(['LRANGE','wall',0,WALL_KEEP-1]))||[]).map(s=>{try{return JSON.parse(s)}catch(e){return null}}).filter(Boolean);
const wi=a=>{const t=a.reduce((s,x)=>s+x,0);let p=crypto.randomInt(t);for(let i=0;i<a.length;i++){if(p<a[i])return i;p-=a[i]}return a.length-1};
const wght=a=>{const t=a.reduce((s,x)=>s+x.w,0);let p=crypto.randomInt(t);for(const x of a){if(p<x.w)return x;p-=x.w}return a[a.length-1]};
module.exports=async(req,res)=>{res.setHeader('Cache-Control','no-store');
try{const u=L.auth(req),adm=!!(u&&L.isAdmin(u.id));const now=Date.now();
 if(!L.U)return res.json({visible:false,admin:adm,db:false});
 const mode=await getMode(),b=req.method=='POST'?(req.body||{}):{};
 // ---- админ: режим, проверка и погашение кодов, удаление тега
 if(req.method=='POST'&&b.a){if(!adm)return res.status(403).json({error:'Нет доступа'});
  if(b.a=='mode'){if(!['off','test','live'].includes(b.mode))return res.status(400).json({error:'Неверный режим'});await L.set('xh',{mode:b.mode});return res.json({ok:true,mode:b.mode})}
  if(b.a=='code'||b.a=='use'){const c=clean(b.code).toUpperCase(),it=c?await L.hget('xhc',c):null;if(!it)return res.json({found:false});
   if(b.a=='use'&&!it.used&&now<=CODES_UNTIL){it.used=now;await L.hset('xhc',c,it)}
   return res.json({found:true,code:c,pct:it.pct,kind:it.kind,used:it.used||0,expired:now>CODES_UNTIL,who:(it.n||'')+(it.un?' @'+it.un:'')})}
  if(b.a=='wall_del'){const all=(await L.redis(['LRANGE','wall',0,-1]))||[];for(const s of all){try{if(JSON.parse(s).i==b.id){await L.redis(['LREM','wall',0,s]);break}}catch(e){}}return res.json({ok:true})}
  return res.status(400).json({error:'Неизвестное действие'})}
 const vis=mode=='live'||(adm&&mode!='off');
 if(!u||!vis)return res.json({visible:false,admin:adm,db:true,mode:adm?mode:undefined});
 const live=mode=='live',st=when(now),day=dayKey(now);
 let r=await L.hget('xhu',u.id);if(!r)r={id:String(u.id),st:[],cd:[]};
 const save=()=>L.hset('xhu',u.id,r);
 const closed=live&&st!='active'?(st=='before'?'Акция ещё не началась':'Акция завершена'):null;
 const mkCode=async(kind,pct)=>{const code=await newCode();const it={code,kind,pct,uid:String(u.id),n:u.first_name||'',un:u.username||'',at:now};await L.hset('xhc',code,it);r.cd=[{c:code,k:kind,p:pct},...(r.cd||[])].slice(0,20);return code};
 // ---- граффити
 if(req.method=='POST'&&b.tag!=null){if(closed)return res.status(400).json({error:closed});
  const t=clean(b.tag);if(t.length<TAG_MIN)return res.status(400).json({error:'Тег слишком короткий'});
  if(t.length>TAG_MAX)return res.status(400).json({error:`Не больше ${TAG_MAX} символов`});
  if(BAD.test(t))return res.status(400).json({error:'Без ссылок и контактов'});
  if(live&&r.td==day)return res.status(409).json({error:'Сегодня ты уже оставил тег. Приходи завтра'});
  const it={i:crypto.randomBytes(5).toString('hex'),t,c:Math.max(0,Math.min(COLORS-1,Math.trunc(+b.c)||0)),a:crypto.randomInt(-9,10),x:crypto.randomInt(0,100)};
  if(live){r.td=day;await save();await L.redis(['LPUSH','wall',JSON.stringify(it)]);await L.redis(['LTRIM','wall',0,WALL_KEEP-1])}
  return res.json({ok:true,tag:it,preview:!live})}
 // ---- лут-бокс
 if(req.method=='POST'&&b.box=='open'){if(closed)return res.status(400).json({error:closed});
  if(live&&r.bd==day&&r.bx)return res.json({prize:r.bx,again:true});
  const w=wght(BOX);let prize;
  if(w.k=='disc'){prize={k:'disc',pct:w.pct};if(live)prize.code=await mkCode('box',w.pct);else prize.code='HOOD-TEST1'}
  else if(w.k=='sticker'){const have=new Set(r.st||[]),free=[...Array(STICKERS).keys()].filter(i=>!have.has(i)),pool=free.length?free:[...Array(STICKERS).keys()];const id=pool[crypto.randomInt(pool.length)];prize={k:'sticker',id,dup:have.has(id)};if(live&&!have.has(id))r.st=[...(r.st||[]),id]}
  else prize={k:'none'};
  if(live){r.bd=day;r.bx=prize;await save()}
  return res.json({prize,preview:!live,got:(r.st||[]).length})}
 // ---- «Движ дня»: своя игра на каждый день, один раз в день
if(req.method=='POST'&&b.mv=='play'){if(closed)return res.status(400).json({error:closed});
  const today=Math.round((ymdNum(now)-startUtc())/864e5)+1;let d=today;
  if(!live)d=Math.min(DAYS_N,Math.max(1,Math.trunc(+b.d)||Math.min(DAYS_N,Math.max(1,today))));
  else if(today<1||today>DAYS_N)return res.status(400).json({error:'Сегодня движа нет'});
  r.mv=r.mv||{};
  if(live&&r.mv[d])return res.json({prize:r.mv[d].p,tier:r.mv[d].t,again:true,bonus:r.mvb||null});
  const tier=wi(MV_W[d-1]);let prize;
  if(tier>=2){const pct=MV_PCT[tier];prize={k:'disc',pct};prize.code=live?await mkCode('mv'+d,pct):'HOOD-TEST3'}
  else if(tier==1){const have=new Set(r.st||[]),free=[...Array(STICKERS).keys()].filter(i=>!have.has(i)),pool=free.length?free:[...Array(STICKERS).keys()];const id=pool[crypto.randomInt(pool.length)];prize={k:'sticker',id,dup:have.has(id)};if(live&&!prize.dup)r.st=[...(r.st||[]),id]}
  else prize={k:'none'};
  let bonus=null;
  if(live){r.mv[d]={p:prize,t:tier};if(Object.keys(r.mv).length>=DAYS_N&&!r.mvb){r.mvb=await mkCode('mvall',MV_BONUS)}bonus=r.mvb||null;await save()}
  return res.json({prize,tier,preview:!live,bonus,pct:bonus?MV_BONUS:0})}
 // ---- ночной дроп
 if(req.method=='POST'&&b.drop=='claim'){if(closed)return res.status(400).json({error:closed});
  const ds=dropState(now);
  if(live){if(r.dc)return res.json({code:r.dc,pct:DROP_PCT,again:true});
   if(ds=='wait')return res.status(400).json({error:'Дроп ещё не открылся'});if(ds=='closed')return res.status(400).json({error:'Дроп уже закрыт'});
   const code=await mkCode('drop',DROP_PCT);r.dc=code;await save();return res.json({code,pct:DROP_PCT})}
  return res.json({code:'HOOD-TEST2',pct:DROP_PCT,preview:true})}
 // ---- GET: состояние
 const wall=(await wallList()).slice(0,WALL_SHOW);
 res.json({visible:true,admin:adm,mode,test:!live,state:st,serverNow:now,day,dropAt:DROP_AT,dropWin:DROP_WIN_MIN*6e4,dropPct:DROP_PCT,
  wall,tagDone:live&&r.td==day,box:live&&r.bd==day&&r.bx?r.bx:null,stickers:r.st||[],nst:STICKERS,mv:live?Object.fromEntries(Object.entries(r.mv||{}).map(([k,v])=>[k,{p:v.p,t:v.t}])):{},mvDay:Math.round((ymdNum(now)-startUtc())/864e5)+1,mvBonus:r.mvb||null,mvPct:MV_BONUS,start:START,codes:r.cd||[],dropCode:r.dc||null,
  until:CODES_UNTIL,closed})
}catch(e){res.status(500).json({error:String(e.message||e)})}};
