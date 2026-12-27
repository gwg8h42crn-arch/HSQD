const L=require('./_lib');
module.exports=async(req,res)=>{const d=await L.redis(['GET','img:'+String(req.query.id||'').slice(0,80)]),m=d&&/^data:(image\/[\w+]+);base64,(.+)$/.exec(d);
if(!m)return res.status(404).end();res.setHeader('Content-Type',m[1]);res.setHeader('Cache-Control','public,max-age=31536000,immutable');res.end(Buffer.from(m[2],'base64'))};
