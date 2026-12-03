const form=document.querySelector('#newsletter-confirm');
if(form){
  const token=window.location.hash.slice(1);
  const zh=document.documentElement.lang.toLowerCase().startsWith('zh');
  // Remove the fragment before any navigation or user action. It is never
  // sent in a URL, and the form is submitted only by the explicit button.
  history.replaceState(null,'',location.pathname+location.search);
  if(/^[A-Za-z0-9_-]{43}$/.test(token)){
    form.querySelector('#newsletter-token').value=token;
    form.querySelector('button[type="submit"]').disabled=false;
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=form.querySelector('button[type="submit"]'),status=form.querySelector('#newsletter-confirm-status');
      if(button.disabled)return;
      button.disabled=true;
      status.textContent=zh?'正在确认…':'Confirming…';
      try{
        // CORS-mode same-origin fetch retains Origin even with no-referrer.
        // A navigational form POST may serialize Origin as null in Chromium.
        const response=await fetch(form.action,{method:'POST',mode:'cors',credentials:'same-origin',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(form))});
        const data=await response.json();
        status.textContent=typeof data.message==='string'?data.message:(zh?'请稍后重试。':'Please try again later.');
        if(response.ok){form.querySelector('#newsletter-token').value='';return;}
      }catch{status.textContent=zh?'确认暂不可用，请稍后重试。':'Confirmation is temporarily unavailable. Please try again.';}
      button.disabled=false;
    });
  }else{
    form.querySelector('#newsletter-confirm-status').textContent=zh?'链接无效或已失效，请重新订阅。':'This link is invalid. Please request a new confirmation email.';
  }
}
