import { getStore } from "@netlify/blobs";

const store = getStore("lunyx-tracker");
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const now = () => new Date().toISOString();
const token = () => crypto.randomUUID().replaceAll("-","");
function safeEqual(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0}
function admin(req){const expected=Netlify.env.get("ADMIN_PASSWORD");return !!expected&&safeEqual(req.headers.get("x-admin-password")||"",expected)}
async function read(key){return await store.get(key,{type:"json"})}
async function write(key,value){await store.setJSON(key,value)}
async function sendDiscord({visit,blob}) {
  const hook=Netlify.env.get("DISCORD_WEBHOOK_URL");
  if(!hook)throw new Error("Webhook do Discord não configurado no Netlify.");
  const fd=new FormData();
  fd.set("payload_json",JSON.stringify({content:"Nova captura autorizada no Lunyx Tracker",allowed_mentions:{parse:[]},embeds:[{title:"Captura autorizada",fields:[{name:"Link",value:visit.label||"Link"},{name:"IP",value:visit.ip||"Não disponível"},{name:"Horário",value:visit.createdAt},{name:"Navegador",value:(visit.userAgent||"").slice(0,900)}]}]}));
  fd.set("file",blob,"capture.jpg");
  const r=await fetch(hook,{method:"POST",body:fd});
  if(!r.ok)throw new Error("Discord recusou o envio ("+r.status+").");
}
export default async (req, context) => {
  const url=new URL(req.url), path=url.pathname.replace(/^\/api/,"");
  if(path==="/admin/links"&&req.method==="GET"){
    if(!admin(req))return json({error:"Senha incorreta."},401);
    const listing=await store.list({prefix:"link:"});const links=[];
    for(const item of listing.blobs){const x=await read(item.key);if(x)links.push({...x,visits:(await read("count:"+x.token))?.count||0,url:`${url.origin}/t/${x.token}`})}
    links.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));return json({links});
  }
  if(path==="/admin/links"&&req.method==="POST"){
    if(!admin(req))return json({error:"Senha incorreta."},401);
    const body=await req.json().catch(()=>null),label=String(body?.label||"").trim().slice(0,80);
    if(!label)return json({error:"Informe um nome para o link."},400);
    const id=token(),link={token:id,label,createdAt:now()};await write("link:"+id,link);await write("count:"+id,{count:0});return json({link});
  }
  const del=path.match(/^\/admin\/links\/([a-f0-9]+)$/);
  if(del&&req.method==="DELETE"){
    if(!admin(req))return json({error:"Senha incorreta."},401);
    const id=del[1];await store.delete("link:"+id);await store.delete("count:"+id);return json({ok:true});
  }
  const visitMatch=path.match(/^\/visit\/([a-f0-9]+)$/);
  if(visitMatch&&req.method==="POST"){
    const id=visitMatch[1],link=await read("link:"+id);if(!link)return json({error:"Link inválido ou expirado."},404);
    const body=await req.json().catch(()=>null);if(body?.consent!==true)return json({error:"Consentimento obrigatório."},400);
    const visitId=token(),visit={visitId,token:id,label:link.label,ip:context.ip||"unknown",userAgent:(req.headers.get("user-agent")||"").slice(0,500),createdAt:now(),captured:false};
    await write("visit:"+visitId,visit);const count=await read("count:"+id)||{count:0};count.count++;await write("count:"+id,count);
    return json({visitId});
  }
  const cap=path.match(/^\/capture\/([a-f0-9]+)$/);
  if(cap&&req.method==="POST"){
    const visit=await read("visit:"+cap[1]);if(!visit)return json({error:"Sessão inválida."},404);
    if(visit.captured)return json({error:"Esta sessão já enviou uma foto."},409);
    const form=await req.formData(),file=form.get("photo");
    if(!(file instanceof Blob)||file.size<1||file.size>2*1024*1024||!["image/jpeg"].includes(file.type))return json({error:"Envie uma imagem JPEG de até 2 MB."},400);
    try{await sendDiscord({visit,blob:file});visit.captured=true;visit.capturedAt=now();await write("visit:"+cap[1],visit);return json({ok:true})}
    catch(e){return json({error:e.message||"Falha no envio."},502)}
  }
  return json({error:"Rota não encontrada."},404);
};

export const config = { path: "/api/*" };
