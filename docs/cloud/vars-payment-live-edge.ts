
const origin="https://meloyshin6-commits.github.io", game=origin+"/the-city-is-silent.-dexp-launcher/visual-lab/0.4.30/";
const prices:Record<string,number>={"12":49,"30":99,"70":199,"200":499,"450":999,"1000":1999};
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
const out=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers});
const uuid=(x:unknown):x is string=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const env=(k:string)=>Deno.env.get(k)||"";
const order=(r:any)=>({id:r.id,pack:r.pack,price:r.price,status:r.status,confirmation_url:r.status==="pending"?r.confirmation_url:null});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return out({error:"method"},405);
 const url=env("SUPABASE_URL"),service=env("SUPABASE_SERVICE_ROLE_KEY"),shop=env("YOOKASSA_SHOP_ID"),secret=env("YOOKASSA_SECRET_KEY");
 if(!url||!service)return out({error:"configuration"},503);
 const webhook=new URL(req.url).pathname.endsWith("/webhook"),token=req.headers.get("Authorization")||"";
 const db=async(path:string,method="GET",data?:unknown)=>{
  const r=await fetch(url+"/rest/v1/"+path,{method,headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"return=representation"},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error("database_"+r.status);return await r.json();
 };
 const enabled=async()=>{const r=(await db("vars_payment_launch?singleton=eq.true&select=live_enabled,receipts_ready"))[0];return r?.live_enabled===true&&r?.receipts_ready===true&&shop==="1558412"&&secret.startsWith("live_")};
 const provider=async(path:string,method="GET",data?:unknown,idem?:string)=>{
  if(shop!=="1558412"||!secret.startsWith("live_"))throw Error("live_configuration");
  const h:Record<string,string>={Authorization:"Basic "+btoa(shop+":"+secret),"Content-Type":"application/json"};if(idem)h["Idempotence-Key"]=idem;
  const r=await fetch("https://api.yookassa.ru/v3/"+path,{method,headers:h,body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error("provider_"+r.status);return await r.json();
 };
 const validate=(p:any,r:any)=>{if(p.test!==false||!uuid(p.id)||String(p.recipient?.account_id)!==shop||p.amount?.currency!=="RUB"||p.amount?.value!==Number(r.price).toFixed(2)||p.metadata?.order_id!==r.id||(r.provider_id&&p.id!==r.provider_id))throw Error("payment_mismatch")};
 const reconcile=async(r:any,p:any)=>{
  validate(p,r);
  const filter="vars_live_orders?id=eq."+r.id;
  if(!r.provider_id){
   const c=p.confirmation?.confirmation_url;
   if(p.status==="pending"&&(!c||new URL(c).protocol!=="https:"||!["yookassa.ru","yoomoney.ru"].some(x=>new URL(c).hostname===x||new URL(c).hostname.endsWith("."+x))))throw Error("confirmation_url");
   if(!["pending","succeeded","canceled","waiting_for_capture"].includes(p.status))throw Error("payment_status");
   await db(filter+"&status=eq.creating","PATCH",{provider_id:p.id,confirmation_url:c||null,status:p.status==="canceled"?"canceled":"pending"});
   r=(await db(filter))[0];validate(p,r);
  }
  if(p.status==="succeeded"&&p.paid===true){
   if(!await db("rpc/vars_live_settle","POST",{p_id:r.id,p_provider:p.id,p_price:r.price}))throw Error("settle_failed");
   const a=p.refunded_amount;
   if(a){
    if(a.currency!=="RUB"||typeof a.value!=="string"||!/^\d+\.\d{2}$/.test(a.value))throw Error("refund_amount");
    const [rub,kop]=a.value.split(".").map(Number),n=rub*100+kop;
    if(!Number.isSafeInteger(n)||n<0||n>r.price*100)throw Error("refund_amount");
    if(n>0&&!await db("rpc/vars_live_record_refund","POST",{p_provider:p.id,p_kopecks:n}))throw Error("refund_failed");
   }
  }else if(p.status==="canceled")await db(filter+"&status=eq.pending","PATCH",{status:"canceled"});
  return (await db(filter))[0];
 };
 try{
  if(Number(req.headers.get("content-length")||0)>(webhook?16384:2048))return out({error:"body"},413);
  const raw=await req.text();if(raw.length>(webhook?16384:2048))return out({error:"body"},413);
  let b:any;try{b=JSON.parse(raw)}catch{return out({error:"body"},400)}
  if(webhook){
   if(b?.type!=="notification"||!["payment.succeeded","payment.canceled","refund.succeeded"].includes(b.event)||!uuid(b.object?.id))return out({ok:true});
   const pid=b.event==="refund.succeeded"?b.object?.payment_id:b.object.id;
   if(!uuid(pid))return out({error:"payment_id"},400);
   const row=(await db("vars_live_orders?provider_id=eq."+pid))[0];if(!row)return out({error:"unknown_order"},503);
   if(b.event==="refund.succeeded"){const f=await provider("refunds/"+b.object.id);if(f.status!=="succeeded"||f.id!==b.object.id||f.payment_id!==pid)throw Error("refund_mismatch");}
   const p=await provider("payments/"+pid);const r=await reconcile(row,p);
   if(r.status!=="succeeded"&&r.status!=="canceled")return out({error:"not_final"},503);
   return out({ok:true});
  }
  if(b?.action==="availability"&&!token.startsWith("Bearer "))return out({enabled:false,reason:"login_required"});
  if(!token.startsWith("Bearer "))return out({error:"auth"},401);
  const ar=await fetch(url+"/auth/v1/user",{headers:{apikey:service,Authorization:token},signal:AbortSignal.timeout(8000)});
  if(!ar.ok)return out({error:"auth"},401);const u=await ar.json();if(!uuid(u.id)||u.is_anonymous||!u.email_confirmed_at)return out({error:"auth"},403);
  const authorized=async()=>{const a=(await db("vars_manual_checkout_access?user_id=eq."+u.id+"&select=expires_at"))[0];return !!a&&Date.parse(a.expires_at)>Date.now()&&await enabled();};
  if(b.action==="availability"){
   const a=(await db("vars_manual_checkout_access?user_id=eq."+u.id+"&select=expires_at"))[0];
   const allowed=!!a&&Date.parse(a.expires_at)>Date.now();
   const ready=allowed&&await enabled();
   const reason=ready?"ready":allowed?"merchant_configuration_or_sales_closed":"account_not_allowed";
   console.info("checkout_availability",reason);
   return out({enabled:ready,reason});
  }
  const query="vars_live_orders?user_id=eq."+u.id;
  if(b.action==="list"){
   let rows=await db(query+"&order=created_at.desc&limit=100");
   const pending=rows.filter((r:any)=>r.status==="pending"&&r.provider_id).slice(0,3);
   if(pending.length){
    await Promise.allSettled(pending.map(async(r:any)=>{const p=await provider("payments/"+r.provider_id);console.info("live_reconcile",p.status,p.paid===true);await reconcile(r,p);}));
    rows=await db(query+"&order=created_at.desc&limit=100");
   }
   return out({orders:rows.map(order)});
  }
  if(!uuid(b.id))return out({error:"order_id"},400);
  if(b.action==="create"){
   if(!await authorized())return out({error:"checkout_disabled"},503);
   if(!Number.isInteger(b.pack)||!Object.hasOwn(prices,String(b.pack))||b.terms!=="2026-12-09")return out({error:"pack_or_terms"},400);
   const price=prices[String(b.pack)];
   const rows=await db("rpc/vars_live_begin","POST",{p_id:b.id,p_user:u.id,p_pack:b.pack,p_price:price});let r=rows[0];if(!r)return out({error:"order_conflict"},409);
   if(!r.provider_id){
    if(Date.now()-Date.parse(r.created_at)>20*60*60*1000)return out({error:"expired_order"},409);
    const p=await provider("payments","POST",{amount:{value:price.toFixed(2),currency:"RUB"},capture:true,confirmation:{type:"redirect",return_url:game+"?purchase="+r.id},description:"The City Is Silent: "+r.pack+" crystals",metadata:{order_id:r.id,terms:"2026-12-09"}},r.id);
    r=await reconcile(r,p);
   }
   return out({order:order(r)});
  }
  if(b.action==="status"){
   let r=(await db(query+"&id=eq."+b.id))[0];if(!r)return out({error:"not_found"},404);
   if(r.provider_id&&r.status!=="canceled")r=await reconcile(r,await provider("payments/"+r.provider_id));
   return out({order:order(r)});
  }
  return out({error:"action"},400);
 }catch(e){const m=e instanceof Error?e.message:"unknown";console.error("live_checkout",/^(database|provider)_\d+$/.test(m)?m:"request_failed");return out({error:"checkout_failed"},502);}
});
