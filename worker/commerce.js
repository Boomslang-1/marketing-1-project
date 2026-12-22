async function provider(env,path,body){
  const result=await fetch('https://api.paystack.co/transaction/'+path,{
    method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+env.PAYSTACK_SECRET_KEY,'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
  const data=await result.json().catch(()=>null);
  expect(result.ok&&data?.status===true&&data.data,502,'Paystack could not confirm this request. If charged, check your order email before retrying.');
  return data.data;
}
const mailRow=(env,kind,item,created=epoch(),id=kind+'-'+item)=>queryDB(env,
  'INSERT OR IGNORE INTO mail(id,kind,item,created) VALUES(?,?,?,?)',id,kind,item,created);
async function deliverMail(env,job){
  if(!mailEnabled(env))return false;
  const claim=await run(env,'UPDATE mail SET attempts=attempts+1, next_try=? WHERE id=? AND sent IS NULL AND next_try<=?',epoch()+Math.min(3600,60*2**Math.min(job.attempts,6)),job.id,epoch());
  if(!claim.meta.changes)return false;
  const isLead=job.kind==='lead';
  const row=isLead?await one(env,'SELECT * FROM leads WHERE id=?',job.item):await findOrder(env,job.item);
  const buyer=['receipt','approved','recover'].includes(job.kind);
  if(!row||!isLead&&(row.state!=='paid'||modeOf(env)!==row.mode))return false;
  const to=buyer?row.email:env.OWNER_EMAIL;
  let subject,text;
  if(buyer){
    const token=await signAccess(env,row.reference,'email',job.created+7*86400);
    const url=base(env)+'/receipt#'+token;
    subject=job.kind==='approved'?'Your landing page balance':'Your Four Houses order';
    const intro=job.kind==='approved'?'Thanks for approving your preview. Use the order page to pay the remaining $124.50 before handover.':
      row.product==='deposit'?'Your deposit is confirmed. Download the included audit below. We will email you to confirm your brief and preview date.':
      row.product==='audit'?'Your audit is ready. Save the PDF and Markdown file using the private link below.':
      'Your balance has been received. We will contact you to arrange deployment and handover.';
    text=[intro,prices[row.product]+' USD. Reference '+row.reference+'.','Private order link (expires in seven days)',url,
      'For a new link, use your reference and purchase email at '+base(env)+'/receipt.','Four Houses · hello@fourhouses.casa'].join('\n\n');
  }else{
    subject=isLead?'New Four Houses enquiry · '+row.type:'Payment received · '+prices[row.product];
    text=[row.id||row.reference,row.parent?'Original order '+row.parent:'',row.name,row.email,row.profile,row.message||row.brief,'Source '+row.source].filter(Boolean).join('\n\n');
  }
  if(row.mode==='test')subject='[TEST] '+subject;
  const res=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':job.id},
    body:JSON.stringify({from:'Four Houses <'+env.EMAIL_FROM+'>',to:[to],reply_to:buyer?env.OWNER_EMAIL:row.email,subject,text})
  });
  if(res.ok){await run(env,'UPDATE mail SET sent=? WHERE id=?',epoch(),job.id);return true}
  return false;
}
async function flush(env,item=null){
  if(!mailEnabled(env))return;
  const rs=await queryDB(env,'SELECT * FROM mail WHERE sent IS NULL AND next_try<=? AND attempts<20 AND created>?'+(item?' AND item=?':'')+' ORDER BY created LIMIT 6',epoch(),epoch()-86400*5,...(item?[item]:[])).all();
  for(const job of rs.results)try{await deliverMail(env,job)}catch{console.warn('Queued mail deferred')}
}
function defer(ctx,promise){ctx.waitUntil(promise.catch(()=>console.warn('Background job deferred')))}
async function saveLead(env,data,ctx){
  expect(['page','audit','sprint','teardown','contact'].includes(data.type));
  const p=identity(data),id=makeId(),time=epoch();
  await env.DB.batch([
    queryDB(env,'INSERT INTO leads(id,created,name,email,profile,message,type,source) VALUES(?,?,?,?,?,?,?,?)',id,time,p.name,p.email,p.profile,p.brief,data.type,p.source),
    mailRow(env,'lead',id,time)
  ]);
  defer(ctx,flush(env,id));
  return response({message:'Thanks, your request is saved. We’ll use the email you provided to follow up.'},201);
}
async function initialize(env,p,product,parent=null){
  const ref=makeId(),amount=price[product],mode=modeOf(env);
  const created=await run(env,
    "INSERT INTO orders(reference,product,parent,email,name,profile,brief,amount,mode,created,policy_version,source) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(parent) DO NOTHING",
    ref,product,parent,p.email,p.name,p.profile||'',p.brief||'',amount,mode,epoch(),policyVersion,p.source);
  if(!created.meta.changes){
    const prev=await one(env,'SELECT * FROM orders WHERE parent=?',parent);
    expect(prev?.state==='pending'&&prev.authorization_url&&prev.mode===mode,409,'This balance is already paid or in progress. Check the order before retrying.');
    return response({url:prev.authorization_url},200,await cookie(env,prev.reference));
  }
  const d=await provider(env,'initialize',{reference:ref,amount:String(amount),currency:'USD',email:p.email,
    callback_url:base(env)+'/receipt',metadata:JSON.stringify({product})});
  const url=new URL(d.authorization_url);
  expect(d.reference===ref&&url.origin==='https://checkout.paystack.com'&&!url.username&&!url.password,502,'Invalid checkout response. Please contact us.');
  await run(env,"UPDATE orders SET authorization_url=?,verify_after=created+900 WHERE reference=? AND state='pending'",url.href,ref);
  return response({url:url.href},201,await cookie(env,ref));
}
async function confirmPayment(env,order,ctx){
  if(order.state!=='pending')return order;
  const d=await provider(env,'verify/'+encodeURIComponent(order.reference));
  if(d.status!=='success')return order;
  expect(d.reference===order.reference&&d.currency===order.currency&&d.currency==='USD'&&
    d.amount===order.amount&&order.amount===price[order.product]&&d.domain===order.mode&&order.mode===modeOf(env)&&
    d.customer?.email?.trim().toLowerCase()===order.email,409,'Payment details did not match this order. Contact us before paying again.');
  if(order.parent){
    const parent=await findOrder(env,order.parent);
    expect(parent?.state==='paid'&&parent.product==='deposit'&&parent.approved_at&&parent.email===order.email,409,'This project is under review.');
  }
  const now=epoch();
  // Callback and webhook races share one transition and one set of notification IDs.
  await env.DB.batch([
    queryDB(env,"UPDATE orders SET state='paid',paid_at=?,authorization_url=NULL,verify_after=NULL WHERE reference=? AND state='pending'",now,order.reference),
    ...['receipt','owner'].map(kind=>queryDB(env,"INSERT OR IGNORE INTO mail(id,kind,item,created) SELECT ?,?,reference,? FROM orders WHERE reference=? AND state='paid'",kind+'-'+order.reference,kind,now,order.reference))
  ]);
  defer(ctx,flush(env,order.reference));
  return findOrder(env,order.reference);
}
async function webhook(req,env,ctx){
  expect(payments(env),503,'Payments are not configured.');
  const raw=await rawBody(req,128*1024);
  expect(await authenticWebhook(env,req,raw),401,'Invalid signature.');
  const {event,data}=parse(raw);
  const ref=event==='charge.success'?data?.reference:data?.transaction?.reference||data?.transaction_reference||data?.reference;
  if(!validId(ref))return response({received:true});
  const order=await findOrder(env,ref);
  if(order&&order.mode===modeOf(env)){
    if(event==='charge.success'){
      const checked=await confirmPayment(env,order,ctx);
      expect(checked.state!=='pending',503,'Confirmation pending.');
    }else if(['refund.processed','charge.dispute.create'].includes(event)){
      // Suspend related entitlements for manual reconciliation. Never re-enable on a repeated charge event.
      const root=order.parent||ref;
      await run(env,"UPDATE orders SET state='revoked',authorization_url=NULL WHERE reference=? OR parent=?",root,root);
    }
  }
  return response({received:true});
}
async function statusOf(env,req,data,ctx){
  const {order,headers}=await authorize(env,req,data);
  const current=await confirmPayment(env,order,ctx);
  if(current.state!=='paid')return response({paid:false},200,headers);
  let message=prices[order.product]+' confirmed.';
  let balance=false;
  if(order.product==='deposit'){
    const child=await one(env,'SELECT state FROM orders WHERE parent=?',order.reference);
    balance=Boolean(current.approved_at&&(!child||child.state==='pending'));
    message+=child?.state==='paid'?' Your page is fully paid. We’ll arrange handover.':
      balance?' Preview approved. The final $124.50 is due before handover.':' We’ll confirm your brief by email. The balance is due after preview approval.';
  }else if(order.product==='balance')message+=' We’ll arrange deployment and handover by email.';
  return response({paid:true,balance,files:order.product!=='balance',message},200,headers);
}
async function download(env,req,data){
  const {order}=await authorize(env,req,data);
  expect(order.state==='paid'&&['deposit','audit'].includes(order.product),403,'A confirmed purchase is required.');
  expect(Object.hasOwn(assets,data.file),404,'File unavailable.');
  const [filename,mime]=assets[data.file],file=await env.BUCKET.get(objectKey(env,filename));
  expect(file,503,'File temporarily unavailable. Contact us with your order reference.');
  return new Response(file.body,{headers:{'Content-Type':mime,'Content-Disposition':'attachment; filename="'+filename+'"','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
}
async function recover(env,req,data,ctx){
  const email=field(data.email,6,200).toLowerCase(),id=field(data.reference,3,50);
  expect(validId(id)&&emailPattern.test(email),400,'Check your email and the FH- reference from your order.');
  await limit(env,req,'recover-item',3,3600,id);
  const row=await findOrder(env,id);
  if(row?.email===email&&row.mode===modeOf(env)&&row.state==='paid'){
    await mailRow(env,'recover',id,epoch(),'recover-'+makeId()).run();defer(ctx,flush(env,id));
  }
  return response({message:'If these details match a paid order, we’ll email a private link. Check your spam folder too.'});
}
// Recover paid checkouts even if the buyer closes the tab and a webhook is delayed.
async function reconcile(env,ctx){
  if(!payments(env))return;
  const now=epoch();
  const pending=await queryDB(env,"SELECT * FROM orders WHERE state='pending' AND verify_after<=? AND verify_tries<3 AND mode=? ORDER BY verify_after LIMIT 4",now,modeOf(env)).all();
  for(const row of pending.results){
    const next=[3600,86400,172800][row.verify_tries];
    const claim=await run(env,"UPDATE orders SET verify_tries=verify_tries+1,verify_after=? WHERE reference=? AND state='pending' AND verify_tries=?",row.created+next,row.reference,row.verify_tries);
    if(!claim.meta.changes)continue;
    try{await confirmPayment(env,row,ctx)}catch{console.warn('Verification deferred for manual review')}
  }
}
async function maintain(env,ctx){
  const now=epoch();
  await env.DB.batch([
    queryDB(env,'DELETE FROM limits WHERE expires<?',now),
    queryDB(env,'DELETE FROM leads WHERE created<?',now-365*86400),
    queryDB(env,"UPDATE orders SET profile='',brief='' WHERE paid_at<? AND (profile<>'' OR brief<>'')",now-365*86400),
    queryDB(env,"DELETE FROM orders WHERE state='pending' AND created<? AND parent IS NULL AND NOT EXISTS(SELECT 1 FROM orders b WHERE b.parent=orders.reference)",now-30*86400),
    queryDB(env,'DELETE FROM mail WHERE sent IS NOT NULL AND sent<?',now-30*86400)
  ]);
  await reconcile(env,ctx);
  await flush(env);
}
