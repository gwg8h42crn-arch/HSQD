const crypto=require('crypto');
const E=process.env,F=re=>E[Object.keys(E).find(k=>re.test(k)&&E[k])];
const T=E.BOT_TOKEN,U=F(/REST_API_URL$/)||E.UPSTASH_REDIS_REST_URL,K=F(/REST_API_TOKEN$/)||E.UPSTASH_REDIS_REST_TOKEN;
const ADMINS=(process.env.ADMIN_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
const isAdmin=i=>ADMINS.includes(String(i));
const PFX=process.env.KEY_PREFIX||'hood:';
const redis=async c=>{if(!U)return null;c=[...c];c[1]=PFX+c[1];const r=await fetch(U,{method:'POST',headers:{Authorization:'Bearer '+K},body:JSON.stringify(c)});const j=await r.json();if(j.error)throw new Error('База данных: '+j.error);return j.result};
const get=async k=>{const v=await redis(['GET',k]);try{return v?JSON.parse(v):null}catch(e){return null}};
const set=(k,v)=>redis(['SET',k,JSON.stringify(v)]);
const hget=async(k,f)=>{const v=await redis(['HGET',k,String(f)]);try{return v?JSON.parse(v):null}catch(e){return null}};
const hset=(k,f,v)=>redis(['HSET',k,String(f),JSON.stringify(v)]);
const hall=async k=>{const a=(await redis(['HGETALL',k]))||[],o=[];for(let i=0;i<a.length;i+=2){try{o.push(JSON.parse(a[i+1]))}catch(e){}}return o};
const tg=(m,b)=>T?fetch(`https://api.telegram.org/bot${T}/${m}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json()).catch(()=>({})):Promise.resolve({});
function auth(req){const h=req.headers['x-init']||'';if(!h||!T)return null;const p=new URLSearchParams(h),hash=p.get('hash');p.delete('hash');
const s=[...p.entries()].map(([k,v])=>k+'='+v).sort().join('\n'),sk=crypto.createHmac('sha256','WebAppData').update(T).digest();
if(crypto.createHmac('sha256',sk).update(s).digest('hex')!==hash||Date.now()/1000-Number(p.get('auth_date'))>259200)return null;
try{return JSON.parse(p.get('user'))}catch(e){return null}}
module.exports={U,isAdmin,redis,get,set,hget,hset,hall,tg,auth};
