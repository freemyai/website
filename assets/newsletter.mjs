const section=document.querySelector('#newsletter'), form=document.querySelector('#newsletter-form');
if(section&&form){
  (async()=>{
    try{
      const response=await fetch('/api/newsletter?op=status',{headers:{Accept:'application/json'},credentials:'same-origin'});
      if(response.ok&&(await response.json()).ready===true)section.hidden=false;
    }catch{/* No collection when the service isn't ready. */}
  })();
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
      if(response.ok)form.reset();
    }catch{
      status.textContent=zh?'暂时无法提交，请稍后重试。':'Unable to submit right now; please try again later.';
    }finally{button.disabled=false;}
  });
}
