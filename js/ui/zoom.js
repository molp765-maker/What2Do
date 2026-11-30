// Calendar zoom: pinch, Ctrl + wheel (trackpad pinch) and +/- move between month, week and day.
// The view follows the fingers live, then springs back or morphs into the next level.
import {C} from '../features/calendar.js';
import {Router, render} from '../router.js';
import {LEVELS, decide, mapRect, nextLevel, rubber, scaleAbout} from '../core/calzoom.js';
import {addD, mon, pd, ymd} from '../core/utils.js';

const DUR=380,SPRING_MS=520,WHEEL_IDLE=140,WHEEL_K=0.01,SWALLOW_MS=400,SAMPLE_MS=80;
const EASE_OUT='cubic-bezier(.22,1,.36,1)';
const FADE_MS=300,EASE_SMOOTH='cubic-bezier(.4,0,.2,1)';
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const spring=()=>{const v=getComputedStyle(document.documentElement).getPropertyValue('--spring').trim();return v||'cubic-bezier(.3,1.25,.6,1)'};
const onCal=()=>document.body.dataset.view==='calendar';
const surface=()=>onCal()?document.querySelector('#main .cal-zoom'):null;
const inSurface=t=>onCal()&&t instanceof Element&&!!t.closest('#main .cal-zoom');
const typing=t=>t instanceof Element&&!!t.closest('input,textarea,select,[contenteditable],dialog');
const tf=m=>`translate(${m.tx}px,${m.ty}px) scale(${m.sx},${m.sy})`;
const box=el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height}};
const union=rs=>{const l=Math.min(...rs.map(r=>r.left)),t=Math.min(...rs.map(r=>r.top)),r=Math.max(...rs.map(r=>r.left+r.width)),b=Math.max(...rs.map(r=>r.top+r.height));return {left:l,top:t,width:r-l,height:b-t}};

let g=null,swallowUntil=0;const pts=new Map();

// Screen region that stands for `date` at the finer level `fine`, inside a view showing the coarser level.
function region(root,coarse,fine,date){if(!root)return null;const k=ymd(date);
if(coarse==='month'){
  if(fine==='day'){const c=root.querySelector(`.cell[data-date="${k}"]`);return c&&box(c)}
  const cs=Array.from({length:7},(_,i)=>root.querySelector(`.cell[data-date="${ymd(addD(mon(date),i))}"]`)).filter(Boolean);
  return cs.length?union(cs.map(box)):null}
if(coarse==='week'){const c=root.querySelector(`.col[data-date="${k}"]`),t=root.querySelector('.tl');if(!c||!t)return null;const a=box(c),b=box(t);return {left:a.left,top:b.top,width:a.width,height:b.height}}
return null}

function cleanup(){document.querySelectorAll('.cal-zoom-ghost').forEach(x=>x.remove());const el=surface();if(el){el.getAnimations().forEach(a=>a.cancel());el.style.transform='';el.style.transformOrigin='';el.classList.remove('zooming')}preview(null)}
function preview(level){document.querySelectorAll('[data-cv][data-preview]').forEach(b=>delete b.dataset.preview);if(level){const b=document.querySelector(`[data-cv="${level}"]`);if(b)b.dataset.preview=''}}

function start(x,y,kind){const el=surface();if(!el)return false;cleanup();const r=box(el);
g={el,kind,ox:x-r.left,oy:y-r.top,x,y,raw:1,s:1,samples:[[performance.now(),1]],timer:0};el.classList.add('zooming');return true}

function update(raw){if(!g)return;g.raw=raw;g.s=rubber(raw,!!nextLevel(C.view,1),!!nextLevel(C.view,-1));
const now=performance.now();g.samples.push([now,g.s]);while(g.samples.length>2&&now-g.samples[0][0]>SAMPLE_MS)g.samples.shift();
if(!reduce())g.el.style.transform=tf(scaleAbout(g.s,g.ox,g.oy)),g.el.style.transformOrigin='0 0';
const d=decide(g.s,0);preview(d==='back'?null:nextLevel(C.view,d==='in'?1:-1))}

function end(){if(!g)return;const G=g;g=null;clearTimeout(G.timer);preview(null);
const [a,b]=[G.samples[0],G.samples[G.samples.length-1]],v=b[0]>a[0]?(b[1]-a[1])/(b[0]-a[0]):0;
const d=decide(G.s,v),next=d==='back'?null:nextLevel(C.view,d==='in'?1:-1);
if(!next){springBack(G);return}
let date=C.d;if(d==='in'){const hit=document.elementFromPoint(G.x,G.y)?.closest('[data-date],[data-day]');const k=hit?.dataset.date||hit?.dataset.day;if(k)date=pd(k)}
zoomTo(next,date,G)}

function springBack(G){const el=G.el;if(!el.isConnected||reduce()){cleanup();return}
const anim=el.animate([{transform:el.style.transform||'none'},{transform:'none'}],{duration:SPRING_MS,easing:easing(spring())});
el.style.transform='';anim.finished.then(()=>{el.style.transformOrigin='';el.classList.remove('zooming')},()=>{})}
function easing(e){try{document.body.animate([],{easing:e}).cancel();return e}catch{return 'cubic-bezier(.3,1.25,.6,1)'}}

// Move the calendar to `view` on `date`, morphing from the current view. `live` is the gesture's state, if any.
export function zoomTo(view,date,live){if(!view)return;const from=C.view;
const old=surface(),go=()=>{C.d=new Date(date);C.view=view;C.cv=view;Router.calDir=null;render()};
if(!old||view===from){cleanup();go();return}
const dir=LEVELS.indexOf(view)>LEVELS.indexOf(from)?1:-1;
document.querySelectorAll('.cal-zoom-ghost').forEach(x=>x.remove());
const liveM=live&&!reduce()?scaleAbout(live.s,live.ox,live.oy):null;
old.getAnimations().forEach(a=>a.cancel());old.style.transform='';old.style.transformOrigin='';old.classList.remove('zooming');
const ob=box(old),inRegion=dir>0?region(old,from,view,date):null;
const ghost=old.cloneNode(true);ghost.classList.add('cal-zoom-ghost');ghost.setAttribute('aria-hidden','true');ghost.inert=true;
Object.assign(ghost.style,{left:ob.left+'px',top:ob.top+'px',width:ob.width+'px',height:ob.height+'px',transformOrigin:'0 0',transform:liveM?tf(liveM):'none'});
document.body.append(ghost);
go();
const neu=surface();if(!neu){ghost.remove();return}
const nb=box(neu),r=dir>0?inRegion:region(neu,view,from,date);
let cur=neu,mo=null,keys,opts,origin,ga;
const done=()=>{mo?.disconnect();ghost.remove();cur.style.transformOrigin=''};
if(reduce()){const f=ghost.animate([{opacity:1},{opacity:0}],{duration:180,easing:EASE_OUT,fill:'forwards'});neu.animate([{opacity:0},{opacity:1}],{duration:180,easing:EASE_OUT});f.finished.then(done,done);return}
if(!live||!r){
  // Tab click or +/- key: a soft crossfade with a barely-there scale hint, no stretching and no overshoot.
  const s=dir>0?.985:1.015;origin='50% 0';opts={duration:FADE_MS,easing:EASE_SMOOTH};
  ghost.style.transformOrigin=origin;
  // The old view is gone by 60% of the way; the animation runs the full length so `done` waits for the new view.
  ga=ghost.animate([{transform:'none',opacity:1},{transform:`scale(${2-s})`,opacity:0,offset:.6},{transform:`scale(${2-s})`,opacity:0}],{...opts,fill:'forwards'});
  keys=[{transform:`scale(${s})`,opacity:0},{transform:'none',opacity:1}];
}else{
  // Pinch: morph from the fingers' position into the next level.
  const gEnd=dir>0?mapRect(ob,r,ob):mapRect(ob,ob,r),nStart=dir>0?mapRect(nb,nb,r):mapRect(nb,r,ob);
  origin='0 0';opts={duration:DUR,easing:EASE_OUT};
  ga=ghost.animate([{transform:ghost.style.transform,opacity:1},{opacity:dir>0?0:.6,offset:.55},{transform:tf(gEnd),opacity:0}],{...opts,fill:'forwards'});
  keys=[{transform:tf(nStart),opacity:0},{opacity:1,offset:.45},{transform:'none',opacity:1}];
}
neu.style.transformOrigin=origin;let na=neu.animate(keys,opts);
// A re-render during the animation (sync, friends refresh) replaces the view: carry the animation over to the new one.
mo=new MutationObserver(()=>{const s=surface();if(!s||s===cur)return;const t=na.currentTime;cur=s;s.style.transformOrigin=origin;na=s.animate(keys,opts);if(t!=null)na.currentTime=t});
mo.observe(document.getElementById('main'),{childList:true,subtree:true});
ga.finished.then(done,done)}

export function bindCalZoom(){
// Touch pinch
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!inSurface(e.target))return;if(e.isPrimary&&!g)pts.clear();pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size===2&&!g){const [a,b]=[...pts.values()];if(start((a.x+b.x)/2,(a.y+b.y)/2,'touch'))g.d0=Math.hypot(a.x-b.x,a.y-b.y)||1}});
document.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(g?.kind==='touch'&&pts.size>=2){const [a,b]=[...pts.values()];update(Math.hypot(a.x-b.x,a.y-b.y)/g.d0)}});
// When a pinch ends, forget every finger: committing replaces the view, so the other finger's lift may never arrive.
const lift=e=>{if(!pts.delete(e.pointerId))return;if(g?.kind==='touch'&&pts.size<2){pts.clear();swallowUntil=performance.now()+SWALLOW_MS;end()}};
document.addEventListener('pointerup',lift);document.addEventListener('pointercancel',lift);
// A pinch that started on an event must not open it when the fingers lift
document.addEventListener('click',e=>{if(performance.now()<swallowUntil){swallowUntil=0;e.preventDefault();e.stopPropagation()}},true);
// Two fingers on the calendar belong to the zoom: stop the browser turning a drifting pinch into a scroll
// (which would cancel the pointers mid-gesture). One-finger scrolling is untouched.
document.addEventListener('touchmove',e=>{if(e.touches.length>=2&&inSurface(e.target))e.preventDefault()},{passive:false});
// iOS Safari pinch events
for(const t of ['gesturestart','gesturechange','gestureend'])document.addEventListener(t,e=>{if(inSurface(e.target))e.preventDefault()},{passive:false});
// Trackpad pinch and Ctrl + mouse wheel
document.addEventListener('wheel',e=>{if(!e.ctrlKey||!inSurface(e.target))return;e.preventDefault();
  if(!g&&!start(e.clientX,e.clientY,'wheel'))return;if(g.kind!=='wheel')return;
  update(g.raw*Math.exp(-e.deltaY*WHEEL_K));clearTimeout(g.timer);g.timer=setTimeout(end,WHEEL_IDLE)},{passive:false});
// + and - keys
document.addEventListener('keydown',e=>{if(!onCal()||e.ctrlKey||e.metaKey||e.altKey||typing(e.target))return;
  const dir=e.key==='+'||e.key==='='?1:e.key==='-'?-1:0;if(!dir)return;e.preventDefault();
  const next=nextLevel(C.view,dir);if(next)zoomTo(next,C.d)});
addEventListener('hashchange',()=>{g=null;pts.clear();document.querySelectorAll('.cal-zoom-ghost').forEach(x=>x.remove())});
}
