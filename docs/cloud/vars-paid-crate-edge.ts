
const origin="https://meloyshin6-commits.github.io";
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
const out=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return out({error:"method"},405);
 const url=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),auth=req.headers.get("Authorization");
 if(!url||!service)return out({error:"configuration"},503);
 if(!auth?.startsWith("Bearer "))return out({error:"auth"},401);
 try{
  const userResponse=await fetch(url+"/auth/v1/user",{headers:{apikey:service,Authorization:auth},signal:AbortSignal.timeout(8000)});
  if(!userResponse.ok)return out({error:"auth"},401);
  const user=await userResponse.json();
  if(!uuid(user.id)||user.is_anonymous||!user.email_confirmed_at)return out({error:"auth"},403);
  if(Number(req.headers.get("content-length")||0)>2048)return out({error:"body"},413);
  const raw=await req.text();if(raw.length>2048)return out({error:"body"},413);
  let b:any;try{b=JSON.parse(raw)}catch{return out({error:"body"},400)}
  if(!b||!uuid(b.id)||!["tactical","weapon","pets"].includes(b.crate)||!Number.isSafeInteger(b.revision)||b.revision<1)return out({error:"invalid_request"},400);
  const r=await fetch(url+"/rest/v1/rpc/vars_paid_crate_redeem",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p_user:user.id,p_id:b.id,p_crate:b.crate,p_revision:b.revision}),signal:AbortSignal.timeout(12000)});
  if(!r.ok)return out({error:"database"},502);
  return out(await r.json());
 }catch{return out({error:"request_failed"},502)}
});
