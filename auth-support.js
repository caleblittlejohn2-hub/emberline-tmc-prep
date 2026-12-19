/* Emberline auth support — review build. Public Turnstile site key only. */
(function(){
  'use strict';
  const SITE_KEY = ''; // Set to the configured public Cloudflare site key before merging.
  const recoveryRequested = new URLSearchParams(location.search).get('mode')==='recovery' || new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';
  let loading, busy=false;
  const style=document.createElement('style');
  style.textContent='dialog.ember-auth{color:#e9f3ff;background:#101a2b;border:1px solid #40566f;border-radius:16px;max-width:440px;width:calc(100% - 32px);padding:24px;font:16px/1.5 system-ui,sans-serif;z-index:99999}dialog.ember-auth::backdrop{background:#000b}dialog.ember-auth h2{font:700 23px system-ui;margin:0 0 12px;color:#fff}dialog.ember-auth p{margin:0 0 14px;color:#c7d4e5}dialog.ember-auth input{display:block;width:100%;padding:12px;border-radius:8px;border:1px solid #56708c;background:#071320;color:white;font:16px system-ui;margin:6px 0 16px;box-sizing:border-box}dialog.ember-auth button{padding:11px 16px;color:#081420;background:#6bdfdc;border:0;border-radius:8px;font:600 16px system-ui;cursor:pointer;margin:8px 4px 0 0}dialog.ember-auth button:disabled{opacity:.5;cursor:default}dialog.ember-auth a{color:#6bdfdc}dialog.ember-auth .widget{max-width:100%;overflow:auto;min-height:70px}';
  document.head.append(style);
  function modal(title,body){
    const d=document.createElement('dialog');d.className='ember-auth';d.setAttribute('aria-label',title);const h=document.createElement('h2');h.textContent=title;const p=document.createElement('p');p.textContent=body;d.append(h,p);document.body.append(d);d.addEventListener('keydown',e=>e.stopPropagation());d.showModal();return d;
  }
  function ensureTurnstile(){
    if(window.turnstile)return Promise.resolve();
    if(loading)return loading;
    loading=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.defer=true;script.onload=()=>window.turnstile?resolve():reject(new Error('Verification unavailable. Please reload.'));script.onerror=()=>reject(new Error('Could not load verification. Check your connection and retry.'));document.head.append(script)}).catch(e=>{loading=null;throw e});
    return loading;
  }
  async function verify(){
    if(!SITE_KEY)throw new Error('Security verification is not configured yet. Contact Emberline support.');
    if(busy)throw new Error('Verification is already open.');
    busy=true;
    try{await ensureTurnstile();return await new Promise((resolve,reject)=>{
      const d=modal('Security verification','Complete the security check to continue.');const w=document.createElement('div');w.className='widget';const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';d.append(w,cancel);
      let widget,settled=false;const finish=(err,token)=>{if(settled)return;settled=true;if(widget!==undefined)try{window.turnstile.remove(widget)}catch(_){}d.close();d.remove();err?reject(err):resolve(token)};
      cancel.onclick=()=>finish(new Error('Verification cancelled.'));
      d.addEventListener('cancel',e=>{e.preventDefault();finish(new Error('Verification cancelled.'))});
      try{widget=window.turnstile.render(w,{sitekey:SITE_KEY,theme:'dark',size:'flexible',callback:token=>finish(null,token),'expired-callback':()=>finish(new Error('Verification expired. Please retry.')),'error-callback':()=>finish(new Error('Verification failed. Please retry.')),'timeout-callback':()=>finish(new Error('Verification timed out. Please retry.'))});}catch(e){finish(new Error('Unable to initialize verification. Please try again.'))}
    });}finally{busy=false}
  }
  async function request(call){try{return await call(await verify())}catch(e){return {error:e}}}
  let recoveryShown=false;
  function installRecovery(sb){
    if(!sb)return;
    sb.auth.onAuthStateChange((event,session)=>{
      if(event!=='PASSWORD_RECOVERY'||!session||recoveryShown)return;
      recoveryShown=true;
      setTimeout(()=>{
        const d=modal('Choose a new password','Your email recovery link was verified. Enter and confirm a new password.');d.addEventListener('cancel',e=>e.preventDefault());
        const form=document.createElement('form');
        const make=(label,id)=>{const l=document.createElement('label');l.htmlFor=id;l.textContent=label;const input=document.createElement('input');input.id=id;input.type='password';input.autocomplete='new-password';input.required=true;input.minLength=8;form.append(l,input);return input};
        const pass=make('New password','ember-new-password'), confirm=make('Confirm password','ember-confirm-password');
        const status=document.createElement('p');status.setAttribute('role','status');
        const btn=document.createElement('button');btn.type='submit';btn.textContent='Update password';
        form.append(status,btn);d.append(form);
        form.onsubmit=async e=>{e.preventDefault();if(pass.value!==confirm.value){status.textContent='Passwords do not match.';return}if(pass.value.length<8){status.textContent='Use at least eight characters.';return}btn.disabled=true;status.textContent='Updating…';try{const {error}=await sb.auth.updateUser({password:pass.value});if(error)throw error;pass.value='';confirm.value='';status.textContent='Password updated. Continuing to your account…';location.replace('app.html')}catch(err){status.textContent=err.message||'Password update failed. Please retry.';btn.disabled=false}};
      },0);
    });
    if(recoveryRequested)setTimeout(()=>{if(!recoveryShown){const d=modal('Recovery link unavailable','This recovery link may be expired or invalid. Request a fresh link from the sign-in page.');const link=document.createElement('a');link.href='auth.html';link.textContent='Return to sign-in';d.append(link)}},6500);
  }
  window.EmberAuth={request,installRecovery,recoveryRequested};
})();