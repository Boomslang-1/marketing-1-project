export const questions = [
  ['Strategy','How clearly does your first screen describe the offer?',
    ['It’s mostly a name or tagline','It names a service, but no buyer','It names the buyer and service','It names the buyer, result and next step'],
    'Rewrite the first line with a specific buyer and one result. Show it to a potential buyer for five seconds and ask what you sell.'],
  ['Creative','How often does your content show the work?',
    ['We rarely publish','We publish advice without examples','We sometimes show our process','We show a relevant example and invite a next step'],
    'Turn one customer question into a short before-and-after example. End with one invitation to discuss a similar problem.'],
  ['Community','What happens when a prospect asks a question?',
    ['Messages are often missed','We reply when someone is free','Someone owns replies, but follow-up varies','We track replies and agree on the next step'],
    'Choose one inbox owner. Reply to the last three open enquiries and record the next action and date for each.'],
  ['Analytics','What can you trace back to a campaign?',
    ['We don’t track activity','Views and likes','Clicks and enquiries','Qualified calls and paying clients'],
    'Give one campaign a tagged link. Record visits, qualified calls and paid projects for seven days before changing the message.']
];
export function score(answers){
  if(!Array.isArray(answers)||answers.length!==4||!questions.every((_,i)=>Number.isInteger(answers[i])&&answers[i]>=0&&answers[i]<=3))throw Error('Choose one answer for each question.');
  const min=Math.min(...answers);
  return {total:answers.reduce((s,a)=>s+a,0),focus:min===3?[]:questions.filter((q,i)=>answers[i]===min).map(q=>q[0])};
}
export function mountQuiz(el,track){
  let step=0,answers=[],started=false;
  function render(focus=true){
    const [house,q,options]=questions[step];
    el.innerHTML='<div class="quiz-step">'+house+' · '+(step+1)+' of 4</div><progress max="4" value="'+(step+1)+'" aria-label="Question number"></progress><form><fieldset><legend tabindex="-1">'+q+'</legend>'+
      options.map((text,i)=>'<label><input type="radio" name="answer" value="'+i+'" required '+(answers[step]===i?'checked':'')+'>'+text+'</label>').join('')+
      '</fieldset><div class="actions"><button class="link" type="button" '+(step?'':'hidden')+'>Back</button><button type="submit" class="btn">'+(step===3?'See my result':'Next')+'</button></div></form>';
    if(focus)el.querySelector('legend').focus();
    el.querySelector('button').onclick=()=>{step--;render()};
    const form=el.querySelector('form');
    form.onchange=()=>{answers[step]=Number(form.elements.answer.value)};
    form.onsubmit=e=>{
      e.preventDefault();
      answers[step]=Number(new FormData(form).get('answer'));
      if(!started){track('quiz_started');started=true}
      if(++step<4)return render();
      const result=score(answers);
      const all=result.focus.length===4;
      const title=!result.focus.length?'Ready for an experiment':all?'A balanced foundation':result.focus.join(' and ');
      let guidance=!result.focus.length?'You have the basics in place. Test a single change to your booking invitation and compare qualified calls.':all?'The four areas scored equally. Start with the task closest to your next customer conversation.':result.focus.length>1?'These areas tied for the lowest score. Choose one of the actions below for this week.':'This area has your lowest score. Start here this week.';
      el.innerHTML='<div class="quiz-step">Your self-assessment · '+result.total+' / 12</div><h2 tabindex="-1">'+title+'</h2><p>'+guidance+'</p><ul>'+
        questions.map(([name,,,tip],i)=>'<li><b>'+name+' · '+answers[i]+'/3</b>'+(result.focus.includes(name)?'<p>'+tip+'</p>':'')+'</li>').join('')+
        '</ul><p class="fine">Each answer scores 0 to 3, from missing to consistent. This is a planning aid, not a performance forecast.</p><div class="actions"><a class="btn" href="/contact?type=teardown">Get a free page review</a><a class="link" href="/start">Get my $249 page</a><a class="link" href="/audit">Explore the audit</a><button type="button" id="print">Print result</button><button type="button" id="reset" class="link">Retake quiz</button></div>';
      el.querySelector('h2').focus();track('quiz_completed');
      el.querySelector('#print').onclick=()=>window.print();
      el.querySelector('#reset').onclick=()=>{answers=[];step=0;started=false;render()};
    };
  }
  render(false);
}
