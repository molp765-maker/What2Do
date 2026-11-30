// Calendar: month, week and day views and the event dialog
import {ic} from '../core/icons.js';
import {TODAY, addD, dShort, esc, hm, mon, t12, today, uid, ymd} from '../core/utils.js';
import {CATS, col} from '../core/config.js';
import {remindField, readRemind, wireRemind} from '../notifications/forms.js';
import {getNP} from '../notifications/prefs.js';
import {S, diaryDays, evOn, tkOn} from '../storage/store.js';
import {catO, chip, dlg, errCard, fld, opts, tchip} from '../ui/components.js';
import {Friends} from './friends.js';
import {HOUR_PX, monthRows} from '../core/calzoom.js';

const dyBtn=k=>`<button class="btn" data-dydate="${k}">${diaryDays().has(k)?'Open diary entry':'Write diary entry'}</button>`;
export const C={view:'month',d:new Date(today)};
// Arriving on the Calendar shows the month, unless something (a notification link) asked for a view just before.
export function enterCalendar(){if(!C.keepView)C.view='month';C.keepView=false}
function friendChip(item,friend,type){
const title=item.title||'Untitled',tag=friend.email.split('@')[0]||friend.email,color=Friends.color(friend.id);
return `<button type="button" class="chip shared-chip ${type==='tasks'?'tk':''} ${item.done?'done':''}" style="--cc:${color}" data-shared-readonly title="Shared by ${esc(friend.email)}: ${esc(title)}" aria-label="Shared by ${esc(friend.email)}: ${esc(title)}"><b>${esc(tag)}</b> · ${type==='events'&&item.start?`<b>${t12(item.start)}</b> `:''}${esc(title)}</button>`;
}
function sharedDiaryDots(items){return items.map(({friend})=>`<i class="shared-dy" style="--friend-color:${Friends.color(friend.id)}" title="Shared diary entry from ${esc(friend.email)}" aria-label="Shared diary entry from ${esc(friend.email)}"></i>`).join('')}
export function calView(){const v=C.d,w=C.view,r=a=>a.toLocaleDateString('en-NZ',{day:'numeric',month:'short'});
const title=w==='month'?v.toLocaleDateString('en-NZ',{month:'long',year:'numeric'}):w==='day'?v.toLocaleDateString('en-NZ',{weekday:'long',day:'numeric',month:'long'}):r(mon(v))+' to '+r(addD(mon(v),6));
return `<div class="page wide"><div class="bar"><div><h1>${title}</h1><p class="sub">Events, due tasks and diary days</p></div><div class="tools"><div class="seg" role="group" aria-label="View">${['day','week','month'].map(x=>`<button data-cv="${x}" aria-pressed="${x===w}">${x[0].toUpperCase()+x.slice(1)}</button>`).join('')}</div><button class="btn" data-cal="-1" aria-label="Previous">${ic('l')}</button><button class="btn" data-cal="0">Today</button><button class="btn" data-cal="1" aria-label="Next">${ic('r')}</button>${w==='day'?dyBtn(ymd(v)):''}</div></div>${Friends.calendarControls()}${S.err?errCard():''}<div class="cal-zoom" data-level="${w}">${w==='month'?monthV():tlV(w==='day'?[v]:Array.from({length:7},(_,i)=>addD(mon(v),i)))}</div></div>`}
function monthV(){const dd=diaryDays(),f=new Date(C.d.getFullYear(),C.d.getMonth(),1),s=mon(f),rows=monthRows(f.getFullYear(),f.getMonth()),lim=rows<6?4:3;
let h=`<div class="month" style="--rows:${rows}">`+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>`<div class="dow">${x}</div>`).join('');
for(let i=0;i<rows*7;i++){const d=addD(s,i),k=ymd(d),shared=Friends.day(k),it=[...evOn(k).map(chip),...tkOn(k).map(tchip),...shared.flatMap(x=>[...x.events.map(e=>friendChip(e,x.friend,'events')),...x.tasks.map(t=>friendChip(t,x.friend,'tasks'))])],sharedDiary=shared.flatMap(x=>x.diary.map(()=>({friend:x.friend})));
h+=`<div class="cell ${i%7>4?'we':''} ${d.getMonth()!==f.getMonth()?'out':''} ${k===TODAY?'today':''}" data-date="${k}"><button class="n" data-day="${k}" aria-label="Open ${dShort(k)}">${d.getDate()}</button>${dd.has(k)?`<button class="dy" data-dydate="${k}" title="Diary entry" aria-label="Open diary entry for ${dShort(k)}"></button>`:''}${sharedDiaryDots(sharedDiary)}${it.slice(0,lim).join('')}${it.slice(lim,5).map(x=>`<span class="ex">${x}</span>`).join('')}${it.length>lim?`<button class="more ${it.length>5?'':'m0'}" data-day="${k}"><span class="ml">+${it.length-lim} more</span><span class="ms">+${it.length-5}</span></button>`:''}</div>`}
return h+'</div>'}
export function tlV(days){const dd=diaryDays(),g=`var(--gut,52px) repeat(${days.length},minmax(0,1fr))`,one=days.length===1,px=one?HOUR_PX.day:HOUR_PX.week;
let h=`<div class="tl ${one?'dv':'wk'}" style="--hour:${px}px"><div class="tlh" style="grid-template-columns:${g}"><div></div>${days.map(d=>{const k=ymd(d),sharedDiary=Friends.day(k).flatMap(x=>x.diary.map(()=>({friend:x.friend})));return `<button class="${k===TODAY?'today':''}" data-day="${k}">${d.toLocaleDateString('en-NZ',{weekday:'short'})}<b>${d.getDate()}</b>${dd.has(k)?'<i class="dyd" title="Diary entry"></i>':''}${sharedDiaryDots(sharedDiary)}</button>`}).join('')}</div>`;
h+=`<div class="tlh ad" style="grid-template-columns:${g}"><div>All day</div>${days.map(d=>{const k=ymd(d),shared=Friends.day(k);return `<div>${evOn(k).filter(e=>!e.start).map(chip).join('')}${tkOn(k).map(tchip).join('')}${shared.flatMap(x=>[...x.events.filter(e=>!e.start).map(e=>friendChip(e,x.friend,'events')),...x.tasks.map(t=>friendChip(t,x.friend,'tasks'))]).join('')}</div>`}).join('')}</div>`;
h+=`<div class="tb" style="grid-template-columns:${g}"><div class="hrs">${Array.from({length:18},(_,i)=>{const l=t12(String(6+i).padStart(2,'0')+':00');return `<div>${i?`<span class="hl">${l}</span><span class="hs">${l.slice(0,-1)}</span>`:''}</div>`}).join('')}</div>`;
days.forEach(d=>{const k=ymd(d),L=[],shared=Friends.day(k),es=[...evOn(k).filter(e=>e.start).map(e=>({e,friend:null})),...shared.flatMap(x=>x.events.filter(e=>e.start).map(e=>({e,friend:x.friend})))].map(x=>({...x,s:hm(x.e.start),f:x.e.end?hm(x.e.end):hm(x.e.start)+1}));
es.forEach(x=>{let i=L.findIndex(z=>z<=x.s);if(i<0){i=L.length;L.push(0)}L[i]=x.f;x.l=i});const n=L.length||1;
h+=`<div class="col ${days.length>1&&(d.getDay()%6===0)?'we':''}" data-date="${k}" data-hour="${px}">`+es.map(x=>{const style=`--cc:${x.friend?Friends.color(x.friend.id):col(x.e)};top:${Math.max(0,(x.s-6)*px)+1}px;height:${Math.max(22,(Math.min(x.f,24)-Math.max(x.s,6))*px-2)}px;left:${x.l/n*100+1}%;width:${100/n-2}%`,label=`${x.friend?esc(x.friend.email)+': ':''}${esc(x.e.title)}`,body=`${x.e.important?'★ ':''}${esc(x.e.title)}<span>${t12(x.e.start)}${x.e.end?' to '+t12(x.e.end):''}${one&&!x.friend&&CATS[x.e.cat]?' · '+esc(CATS[x.e.cat][0]):''}${x.friend?' · '+esc(x.friend.email):''}</span>`;
return x.friend?`<button type="button" class="blk shared-blk" data-shared-readonly style="${style}" aria-label="${label}">${body}</button>`:`<button class="blk" data-ev="${x.e.id}" style="${style}">${body}</button>`}).join('');
if(k===TODAY){const w=new Date(),x=w.getHours()+w.getMinutes()/60;if(x>=6)h+=`<div class="now" style="top:${(x-6)*px}px"></div>`}
h+='</div>'});return h+'</div></div>'}
export function evDlg(id,date,start){const e=S.events.find(x=>x.id===id)||{date:date||TODAY,cat:'personal',remind:id?'':getNP().events.defaultRemind,start:start||'',repeatDays:[]};
const days=[[1,'Mon'],[2,'Tue'],[3,'Wed'],[4,'Thu'],[5,'Fri'],[6,'Sat'],[0,'Sun']];
dlg(`<h3>${id?'Edit event':'New event'}</h3>${fld('Title',`<input name="title" required value="${esc(e.title)}">`)}<div class="two">${fld('Date',`<input type="date" name="date" required value="${e.date}">`)}${fld('Category',`<select name="cat">${opts(catO,e.cat)}</select>`)}</div><div class="two">${fld('Starts',`<input type="time" name="start" value="${e.start||''}">`)}${fld('Ends',`<input type="time" name="end" value="${e.end||''}">`)}</div>${remindField(e.remind)}${fld('Notes',`<textarea name="notes" rows="2">${esc(e.notes)}</textarea>`)}<label class="chk2"><input type="checkbox" name="imp" ${e.important?'checked':''}> Mark as important</label>${fld('Repeat weekly on',`<div class="repeat-days">${days.map(([day,label])=>`<label class="repeat-day"><input type="checkbox" name="repeat${day}" value="${day}" ${e.repeatDays?.includes(day)?'checked':''}> ${label}</label>`).join('')}</div>`)}${fld('Repeat until',`<input type="date" name="repeatUntil" value="${e.repeatUntil||''}">`)}<p class="repeat-hint">Leave all days unchecked for a one-time event. The end date is included.</p>`,
async f=>{if(f.end&&!f.start)return 'Add a start time, or clear the end time.';if(f.end&&f.end<=f.start)return 'End time must be after the start time.';
const rm=readRemind(f);if(rm.err)return rm.err;
const repeatDays=days.filter(([day])=>f[`repeat${day}`]).map(([day])=>day);
if(repeatDays.length&&!f.repeatUntil)return 'Choose an end date for this repeating event.';
if(repeatDays.length&&f.repeatUntil<f.date)return 'Repeat until must be on or after the event date.';
await S.save('events',{...e,id:e.id||uid(),title:f.title.trim(),date:f.date,cat:f.cat,start:f.start,end:f.end,remind:rm.v,notes:f.notes,important:!!f.imp,repeatDays,repeatUntil:repeatDays.length?f.repeatUntil:''})},
id&&(async()=>{await S.remove('events',id);for(const t of S.tasks.filter(t=>t.eventId===id))await S.save('tasks',{...t,eventId:''})}));wireRemind('custom','.rc')}
