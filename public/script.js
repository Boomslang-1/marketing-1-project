import {mountQuiz} from './quiz.js';
const $=s=>document.querySelector(s);
const query=new URLSearchParams(location.search);
const optOut=navigator.globalPrivacyControl||navigator.doNotTrack==='1';
let source='direct';
try{
  if(!optOut && location.pathname!=='/receipt'){
    const utm=query.get('utm_source')?.toLowerCase();
    if(utm) sessionStorage.setItem('fh_source',['x','linkedin','email','referral','instagram'].includes(utm)?utm:'other');
    source=sessionStorage.getItem('fh_source')||source;
  }
}catch{}
async function api(path,data,binary=false){
  const response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(18000)});
  if(binary&&response.ok)return response.blob();
  const object=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(object.error||'The request could not be completed. Please try again.');
  return object;
}
function track(event){
  if(optOut)return;
  fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,source}),keepalive:true}).catch(()=>{});
}
function feedback(el,msg,error=false){
  el.textContent=msg;el.classList.toggle('error',error);el.focus();
}
function problem(e){
  return e.name==='TimeoutError'||e.name==='TypeError'?'Connection interrupted. Check your email before retrying a payment.':e.message;
}
function bind(form,submit){
  const button=form.querySelector('[type=submit]'),notice=form.nextElementSibling;
  form.onsubmit=async e=>{
    e.preventDefault(); if(button.disabled)return;
    const text=button.textContent;
    button.disabled=true;button.textContent='Please wait…';notice.textContent='';
    try{
      const response=await submit({...Object.fromEntries(new FormData(form)),source});
      if(response.url){location.assign(response.url);return}
      form.hidden=true;
      feedback(notice,response.message);
    }catch(err){feedback(notice,problem(err),true);button.disabled=false;button.textContent=text}
  };
}
const menu=$('#menu');
if(menu){
  menu.hidden=false;
  const toggle=open=>{menu.setAttribute('aria-expanded',String(open));menu.textContent=open?'Close':'Menu'};
  menu.onclick=()=>toggle(menu.getAttribute('aria-expanded')!=='true');
  $('#nav').onclick=()=>toggle(false);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){toggle(false);menu.focus()}});
}
if($('[data-gallery]')){
  track('home');
  const cards=[...document.querySelectorAll('.mini')],buttons=[...document.querySelectorAll('[data-example]')];
  buttons.forEach((button,i)=>button.onclick=()=>{
    cards.forEach((card,j)=>{card.hidden=i!==j;buttons[j].setAttribute('aria-pressed',String(i===j))});
    const a=$('#caption a');a.href=cards[i].href;a.textContent='View '+['coaching','operations','career'][i]+' concept';
  });
  if(location.hash==='#audit')location.replace('/quiz');
  if(location.hash==='#offer')location.replace('/sprint');
  if(location.hash==='#contact')location.replace('/contact');
}
if($('.demo-form')){
  track('concept');
  $('.demo-form').onsubmit=e=>{e.preventDefault();feedback(e.target.nextElementSibling,'Demo complete. A live form would send this enquiry to the consultant. No information was sent.');e.target.reset()};
}
if($('#quiz'))mountQuiz($('#quiz'),track);
if(location.pathname==='/audit')track('audit_view');
if(location.pathname==='/sprint')track('sprint_view');
const contact=$('#contact-form');
if(contact){
  const types={
    contact:['Tell us about your offer.','Send your question and a link to your page or social profile if you have one.'],
    teardown:['Get a free 3-point review.','Share a public page and the action you want visitors to take. We’ll email three specific suggestions on your headline, proof and next step.'],
    sprint:['Plan your Growth Sprint.','Tell us your audience, current channels and goal so we can prepare a scope and quote.'],
    page:['Let’s talk about your page.','Tell us about your service, your audience and the action you want them to take.'],
    audit:['Ask about the audit.','Tell us what you want to check or where you need help with your order.']
  };
  const chooser=contact.elements.type;
  if(Object.hasOwn(types,query.get('type')))chooser.value=query.get('type');
  chooser.onchange=()=>{
    const [title,copy]=types[chooser.value];
    $('#contact-title').textContent=title;$('#contact-copy').textContent=copy;
    contact.elements.profile.required=chooser.value==='teardown';
    $('#profile-label span').textContent=contact.elements.profile.required?'(required)':'(optional)';
  };
  chooser.onchange();
  bind(contact,data=>api('lead',data));
}
const order=$('#order');
if(order){
  const audit=query.get('offer')==='audit',product=audit?'audit':'deposit';
  const button=order.querySelector('button'),status=$('#availability');
  if(audit){
    $('#offer-title').textContent='Brand & Growth Audit';
    $('#order-heading').textContent='Delivery details';
    $('#page-summary').hidden=true;$('#audit-summary').hidden=false;$('#brief').hidden=true;
    order.elements.message.required=false;
  }
  track(audit?'audit_start':'page_start');
  (async()=>{
    try{
      const res=await fetch('/api/availability',{cache:'no-store',signal:AbortSignal.timeout(7500)});
      if(!res.ok)throw Error();
      const {ready,mode}=await res.json();
      if(ready){
        status.textContent=mode==='test'?'Test checkout only. Use Paystack test details. No real purchase.':'Pay securely on Paystack. We never receive your card details.';
        button.textContent=(mode==='test'?'Test ':'')+(audit?'Pay $100':'Pay $124.50 deposit');
        bind(order,data=>api('checkout',{...data,product}));
      }else{
        status.textContent='Online payment is currently closed. Send an enquiry and we’ll follow up by email. No payment or reservation is made.';
        $('#email-note').textContent='We’ll only use these details to respond to your enquiry.';$('.consent').hidden=true;order.elements.terms.required=false;
        button.textContent=audit?'Request audit availability':'Send project brief';
        bind(order,data=>api('lead',{...data,type:audit?'audit':'page',message:audit?'Please let me know when I can purchase the audit.':data.message}));
      }
      button.disabled=false;
    }catch{status.textContent='Checkout is unavailable. Reload this page or contact us using the link above.';button.textContent='Checkout unavailable'}
  })();
}
if($('#delivery')){
  let token=location.hash.slice(1);
  let reference=query.get('reference')||query.get('trxref')||token.split('.')[0]||'';
  const out=$('#result'),note=$('#receipt-status'),recover=$('#recover-form');
  if(token)history.replaceState(null,'','/receipt?reference='+encodeURIComponent(reference));
  recover.elements.reference.value=reference;
  bind(recover,data=>api('recover',data));
  async function check(){
    $('#retry').hidden=true;out.classList.remove('error');
    if(!reference){out.textContent='Enter your payment reference and email below to receive a fresh order link.';$('#recover').open=true;return}
    out.textContent='Checking your order with Paystack…';
    try{
      const result=await api('status',{reference,token});
      token='';
      if(!result.paid){out.textContent='Payment has not been confirmed yet. Check again shortly. If you were charged, do not pay again.';$('#retry').hidden=false;return}
      out.textContent=result.message+' Reference '+reference+'.';
      $('#downloads').hidden=!result.files;
      $('#balance').hidden=!result.balance;
    }catch(e){feedback(out,problem(e),true);$('#recover').open=true;$('#retry').hidden=false}
  }
  $('#retry').onclick=check;
  $('#balance').onclick=async e=>{
    const b=e.target;b.disabled=true;
    try{const data=await api('balance',{reference});location.assign(data.url)}
    catch(err){feedback(note,problem(err),true);b.disabled=false}
  };
  for(const b of document.querySelectorAll('[data-download]'))b.onclick=async()=>{
    const file=b.dataset.download;b.disabled=true;note.textContent='Preparing your file…';
    try{
      const blob=await api('download',{reference,file},true);
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file==='pdf'?'Four-Houses-Audit.pdf':'Four-Houses-Audit.md';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);feedback(note,'File ready. Check your downloads.');
    }catch(e){feedback(note,problem(e),true)}finally{b.disabled=false}
  };
  check();
}
