const L=require('./_lib');
module.exports=async(req,res)=>{try{const u=L.auth(req);if(!u||!L.isAdmin(u.id))return res.status(403).end();
const url=new URL(String(req.query.u||''));if(!/^https?:$/.test(url.protocol)||/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[|.*\.local$)/i.test(url.hostname))return res.status(400).end();
const r=await fetch(url,{signal:AbortSignal.timeout(9000),headers:{'User-Agent':'Mozilla/5.0'}});if(!r.ok)return res.status(502).end();
const ct=r.headers.get('content-type')||'';if(!ct.startsWith('image/'))return res.status(415).end();
const b=Buffer.from(await r.arrayBuffer());if(b.length>6e6)return res.status(413).end();
res.setHeader('Content-Type',ct);res.setHeader('Cache-Control','no-store');res.end(b)}catch(e){res.status(500).end()}};
