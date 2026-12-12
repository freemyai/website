const section=document.querySelector('#newsletter'), form=document.querySelector('#newsletter-form');
if(section&&form){
  const follow=section.closest('[data-follow]'),feedback=follow?.querySelector('[data-follow-feedback]');
  let pending=false;
  async function check(){
    if(pending||!section.hidden||(follow&&!follow.open))return;
    pending=true;
    try{
      const response=await fetch('/api/newsletter?op=status',{headers:{Accept:'application/json'},credentials:'same-origin'});
      if(response.ok&&(await response.json()).ready===true)section.hidden=false;
    }catch{/* Keep the form hidden if status could not be checked. */}
    finally{
      pending=false;
      if(feedback){
        feedback.hidden=!section.hidden;
        if(section.hidden)feedback.textContent=document.documentElement.lang.startsWith('zh')?'邮件订阅暂不可用，仍可使用 RSS。':'Email updates are temporarily unavailable. You can still use RSS.';
      }
    }
  }
  follow?.addEventListener('toggle',check);
  check();
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(section.hidden)return;
    const button=form.querySelector('button[type="submit"]'), status=form.querySelector('#newsletter-status');
    if(!button||button.disabled)return;
    const zh=document.documentElement.lang.toLowerCase().startsWith('zh');
    button.disabled=true;
    status.textContent=zh?'正在提交…':'Submitting…';
    try{
      const response=await fetch(form.action,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(form)),credentials:'same-origin'});
      const data=await response.json();
      status.textContent=typeof data.message==='string'?data.message:(zh?'请稍后重试。':'Please try again later.');
      if(response.ok){form.reset();document.dispatchEvent(new Event('freemy:newsletter-request'));}
    }catch{
      status.textContent=zh?'暂时无法提交，请稍后重试。':'Unable to submit right now; please try again later.';
    }finally{button.disabled=false;}
  });
}
