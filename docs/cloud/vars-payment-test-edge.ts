
const origin="https://meloyshin6-commits.github.io";
const returnUrl=origin+"/the-city-is-silent.-dexp-launcher/visual-lab/0.4.30/payment-test.html";
const packs:Record<string,number>={"12":49,"30":99,"70":199,"200":499,"450":999,"1000":1999};
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
const respond=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const env=(k:string)=>Deno.env.get(k)||"";
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const netPack=(r:any)=>r.status==="succeeded"?Math.floor(r.pack*(r.price*100-Number(r.refunded_kopecks||0))/(r.price*100)):0;
const safeOrder=(r:any)=>({id:r.id,pack:r.pack,price:r.price,status:r.status,confirmation_url:r.status==="pending"?r.confirmation_url:null,credited_at:r.credited_at,refunded_kopecks:Number(r.refunded_kopecks||0),net_pack:netPack(r)});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return respond({error:"method"},405);
 const url=env("SUPABASE_URL"), service=env("SUPABASE_SERVICE_ROLE_KEY");
 const shop=env("YOOKASSA_TEST_SHOP_ID"), key=env("YOOKASSA_TEST_SECRET_KEY");
 if(shop!=="1562434"||!key.startsWith("test_")||!url||!service)return respond({error:"test_configuration"},503);
 const token=req.headers.get("Authorization")||"";
 const webhook=new URL(req.url).pathname.endsWith("/webhook");
 if(!webhook&&!token.startsWith("Bearer "))return respond({error:"auth"},401);
 const db=async(path:string,method="GET",data?:unknown)=>{
  const r=await fetch(url+"/rest/v1/"+path,{method,headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"return=representation"},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error("database_"+r.status);return await r.json();
 };
 const provider=async(path:string,method="GET",data?:unknown,idem?:string)=>{
  const h:Record<string,string>={Authorization:"Basic "+btoa(shop+":"+key),"Content-Type":"application/json"};if(idem)h["Idempotence-Key"]=idem;
  const r=await fetch("https://api.yookassa.ru/v3/"+path,{method,headers:h,body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error("provider_"+r.status);return await r.json();
 };
 const reconcileRefund=async(p:any,row:any)=>{
  if(p.status!=="succeeded"||p.paid!==true||p.test!==true||p.id!==row.provider_id||String(p.recipient?.account_id)!==shop||p.amount?.value!==Number(row.price).toFixed(2)||p.amount?.currency!=="RUB"||p.metadata?.order_id!==row.id)throw Error("test_payment_mismatch");
  const a=p.refunded_amount;if(!a)return;
  if(a.currency!=="RUB"||typeof a.value!=="string"||!/^\d+\.\d{2}$/.test(a.value))throw Error("refund_amount");
  const [rub,kop]=a.value.split(".").map(Number);const k=rub*100+kop;
  if(!Number.isSafeInteger(k)||k<0||k>row.price*100)throw Error("refund_amount");
  if(k>0&&!(await db("rpc/vars_test_record_refund","POST",{p_provider:row.provider_id,p_kopecks:k})))throw Error("refund_record");
 };
 try{
  if(webhook){
   if(Number(req.headers.get("content-length")||0)>16384)return respond({error:"body"},413);
   const raw=await req.text();if(raw.length>16384)return respond({error:"body"},413);
   let n:any;try{n=JSON.parse(raw)}catch{return respond({error:"body"},400)}
   if(n?.type!=="notification"||!["payment.succeeded","payment.canceled","refund.succeeded"].includes(n.event)||!uuid(n.object?.id))return respond({ok:true});
   const lookupId=n.event==="refund.succeeded"?n.object.payment_id:n.object.id;
   if(!uuid(lookupId))return respond({error:"payment_id"},400);
   const live=(await db("vars_live_orders?provider_id=eq."+lookupId+"&select=id"))[0];
   if(live){
    const result=await fetch(url+"/functions/v1/vars-payment-live/webhook",{method:"POST",headers:{"Content-Type":"application/json"},body:raw,signal:AbortSignal.timeout(25000)});
    console.info("legacy_webhook_forward",result.status);
    return respond({ok:result.ok},result.ok?200:503);
   }
   if(n.event==="refund.succeeded"){
    if(!uuid(n.object?.payment_id))return respond({error:"payment_id"},400);
    const row=(await db("vars_test_orders?provider_id=eq."+n.object.payment_id))[0];if(!row||row.status!=="succeeded")return respond({error:"unknown_order"},503);
    const refund=await provider("refunds/"+n.object.id);
    if(refund.status!=="succeeded"||refund.id!==n.object.id||refund.payment_id!==row.provider_id)throw Error("refund_mismatch");
    await reconcileRefund(await provider("payments/"+row.provider_id),row);
    return respond({ok:true});
   }
   const pid=n.object.id;
   const filter="vars_test_orders?provider_id=eq."+pid;
   const row=(await db(filter))[0];
   if(!row)return respond({error:"unknown_order"},503);
   if(row.status==="succeeded"||row.status==="canceled")return respond({ok:true});
   const p=await provider("payments/"+pid);
   if(p.test!==true||p.id!==row.provider_id||String(p.recipient?.account_id)!==shop||p.amount?.value!==Number(row.price).toFixed(2)||p.amount?.currency!=="RUB"||p.metadata?.order_id!==row.id)throw Error("test_payment_mismatch");
   if((p.status==="succeeded"&&p.paid===true)||p.status==="canceled"){
    const done=p.status==="succeeded";
    await db(filter+"&status=eq.pending","PATCH",{status:done?"succeeded":"canceled",credited_at:done?new Date().toISOString():null});
    return respond({ok:true});
   }
   return respond({error:"not_final"},503);
  }
  const auth=await fetch(url+"/auth/v1/user",{headers:{apikey:service,Authorization:token},signal:AbortSignal.timeout(10000)});
  if(!auth.ok)return respond({error:"auth"},401);
  const user=await auth.json();if(!uuid(user.id)||user.is_anonymous||!user.email_confirmed_at)return respond({error:"confirmed_account_required"},403);
  if(Number(req.headers.get("content-length")||0)>2048)return respond({error:"body"},413);
  const raw=await req.text();if(raw.length>2048)return respond({error:"body"},413);const b=JSON.parse(raw);
  const query="vars_test_orders?user_id=eq."+user.id;
  if(b.action==="list"){
   const rows=await db(query+"&select=id,pack,price,status,confirmation_url,credited_at,refunded_kopecks&order=created_at.desc&limit=100");
   return respond({test:true,orders:rows.map(safeOrder),balance:rows.reduce((a:number,r:any)=>a+netPack(r),0)});
  }
  if(!uuid(b.id))return respond({error:"order_id"},400);
  const filter=query+"&id=eq."+b.id;
  let row:any;
  if(b.action==="create"){
   if(!Number.isInteger(b.pack)||!Object.hasOwn(packs,String(b.pack)))return respond({error:"pack"},400);
   const price=packs[String(b.pack)];
   const rows=await db("rpc/vars_test_begin","POST",{p_id:b.id,p_user:user.id,p_pack:b.pack,p_price:price});row=rows[0];if(!row)return respond({error:"order_conflict"},409);
   if(!row.provider_id){
    if(Date.now()-Date.parse(row.created_at)>20*60*60*1000)return respond({error:"expired_order"},409);
    const p=await provider("payments","POST",{amount:{value:price.toFixed(2),currency:"RUB"},capture:true,confirmation:{type:"redirect",return_url:returnUrl},description:"TEST The City Is Silent: "+b.pack+" crystals",metadata:{order_id:row.id}} ,row.id);
    if(p.test!==true||!uuid(p.id)||String(p.recipient?.account_id)!==shop||p.amount?.currency!=="RUB"||p.amount?.value!==price.toFixed(2)||p.metadata?.order_id!==row.id)throw Error("test_payment_mismatch");
    const c=p.confirmation?.confirmation_url;
    if(p.status==="pending"&&(!c||new URL(c).protocol!=="https:"||!["yookassa.ru","yoomoney.ru"].some(x=>new URL(c).hostname===x||new URL(c).hostname.endsWith("."+x))))throw Error("confirmation_url");
    if(!["pending","succeeded","canceled","waiting_for_capture"].includes(p.status))throw Error("provider_status");
    const done=p.status==="succeeded"&&p.paid===true;
    const updated=await db(filter+"&status=eq.creating","PATCH",{provider_id:p.id,confirmation_url:c||null,status:done?"succeeded":p.status==="canceled"?"canceled":"pending",credited_at:done?new Date().toISOString():null});
    row=updated[0]||(await db(filter))[0];
   }
  }else if(b.action==="refund_test"){
   row=(await db(filter))[0];if(!row)return respond({error:"not_found"},404);
   if(row.status!=="succeeded"||!row.provider_id)return respond({error:"not_paid"},409);
   const payment=await provider("payments/"+row.provider_id);
   await reconcileRefund(payment,row);
   row=(await db(filter))[0];
   if(row.refunded_kopecks===row.price*100)return respond({test:true,order:safeOrder(row),refund_status:"succeeded"});
   if(row.refunded_kopecks!==0)return respond({error:"partial_refund_exists"},409);
   const refund=await provider("refunds","POST",{payment_id:row.provider_id,amount:{value:Number(row.price).toFixed(2),currency:"RUB"}}, "test-refund-"+row.id);
   if(!uuid(refund.id)||refund.payment_id!==row.provider_id||refund.amount?.currency!=="RUB"||refund.amount?.value!==Number(row.price).toFixed(2)||!["pending","succeeded","canceled"].includes(refund.status))throw Error("refund_mismatch");
   if(refund.status==="succeeded"){
    await reconcileRefund(await provider("payments/"+row.provider_id),row);
    row=(await db(filter))[0];
   }
   return respond({test:true,order:safeOrder(row),refund_status:refund.status});
  }else if(b.action==="status"){
   row=(await db(filter))[0];if(!row)return respond({error:"not_found"},404);
   if(row.status==="succeeded"&&row.provider_id){
    await reconcileRefund(await provider("payments/"+row.provider_id),row);row=(await db(filter))[0];
   }else if(row.status==="pending"&&row.provider_id){
    const p=await provider("payments/"+row.provider_id);
    if(p.test!==true||p.id!==row.provider_id||String(p.recipient?.account_id)!==shop||p.amount?.value!==Number(row.price).toFixed(2)||p.amount?.currency!=="RUB"||p.metadata?.order_id!==row.id)throw Error("test_payment_mismatch");
    if((p.status==="succeeded"&&p.paid===true)||p.status==="canceled"){
     const done=p.status==="succeeded";const updated=await db(filter+"&status=eq.pending","PATCH",{status:done?"succeeded":"canceled",credited_at:done?new Date().toISOString():null});row=updated[0]||(await db(filter))[0];
    }
   }
  }else return respond({error:"action"},400);
  return respond({test:true,order:safeOrder(row)});
 }catch(e){const m=e instanceof Error?e.message:"unknown";console.error("payment-test",/^(database|provider)_\d+$/.test(m)?m:"request_failed");return respond({error:"test_request_failed"},502);}
});