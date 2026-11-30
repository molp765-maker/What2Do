import {emit} from '../core/bus.js';
import {esc} from '../core/utils.js';
import {Cloud} from '../storage/cloud.js';

let mode='signin',email='';

const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const EYE=svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
const EYE_OFF=svg('<path d="M10.6 5.1A9.9 9.9 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.6 3.5M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/>');

// Show or hide the password; keeps the cursor where it was so typing can carry on.
function togglePw(btn){
  const input=btn.parentElement.querySelector('input');if(!input)return;
  const show=input.type==='password',s=input.selectionStart,e=input.selectionEnd;
  input.type=show?'text':'password';
  btn.setAttribute('aria-pressed',String(show));btn.setAttribute('aria-label',show?'Hide password':'Show password');
  input.focus();try{input.setSelectionRange(s,e)}catch{}
}

export function authView(){
  const signup=mode==='signup',configured=Cloud.configured;
  return `<div class="auth-page"><div class="auth-shell">
<img class="auth-logo" src="assets/images/logo.png" alt="What 2 Do">
<section class="auth-card" aria-labelledby="auth-title">
<p class="auth-eyebrow">${signup?'GET STARTED':'WELCOME BACK'}</p>
<h1 id="auth-title">${signup?'Create your account':'Sign in'}</h1>
<p class="auth-copy">${signup?'Create an account to keep your planner in sync across devices.':'Sign in to pick up where you left off on any device.'}</p>
<form id="cloud-form">
<label class="f"><span>Email</span><input class="in" type="email" name="email" value="${esc(email)}" autocomplete="username" required></label>
<label class="f"><span>Password</span><span class="pw"><input class="in" type="password" name="password" autocomplete="${signup?'new-password':'current-password'}" minlength="8" required><button class="pw-eye" type="button" data-pw-toggle aria-label="Show password" aria-pressed="false">${EYE}${EYE_OFF}</button></span></label>
<button class="btn pri auth-submit" type="submit" name="cloud-action" value="${signup?'signup':'signin'}" ${configured?'':'disabled'}>${signup?'Create account':'Sign in'}</button>
<div class="err auth-status" data-cloud-status role="status">${esc(Cloud.status)}</div>
</form>
${configured?'':`<div class="auth-unavailable" role="status"><b>Accounts aren’t connected yet</b><span>Copy <code>js/core/cloud-config.example.js</code> to <code>js/core/cloud-config.local.js</code> and add your Supabase project URL and publishable key to enable sign-in.</span></div>`}
<p class="auth-switch">${signup?'Already have an account?':'New to What 2 Do?'} <button type="button" data-auth-mode="${signup?'signin':'signup'}">${signup?'Sign in':'Create an account'}</button></p>
</section>
<p class="auth-note">Your account keeps your events, tasks, and diary private and synced.</p>
</div></div>`;
}

export function bindAuth(){
  // Hide the password again before the form submits, so browsers save it as a password
  document.addEventListener('submit',event=>{
    if(event.target.id!=='cloud-form')return;
    const b=event.target.querySelector('[data-pw-toggle][aria-pressed="true"]');if(b)togglePw(b);
  },true);
  document.addEventListener('click',event=>{
    const eye=event.target.closest('[data-pw-toggle]');
    if(eye){event.preventDefault();togglePw(eye);return}
    const button=event.target.closest('[data-auth-mode]');
    if(!button)return;
    const input=document.querySelector('#cloud-form [name="email"]');
    if(input)email=input.value;
    mode=button.dataset.authMode;
    emit('render');
  });
}
