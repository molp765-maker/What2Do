// Hash router and the render loop
import {Cloud} from './storage/cloud.js';
import {authView} from './features/auth.js';
import {storageStatus} from './features/settings.js';
import {Friends} from './features/friends.js';
import {C, enterCalendar} from './features/calendar.js';
import {Sch} from './features/schedule.js';
import {homeAfter} from './features/home.js';
import {renderNav, renderFab, renderOverlay} from './ui/shell.js';
import {Views} from './views.js';
import {getLayout} from './features/dashboard.js';
import {NAV} from './core/config.js';

// Motion: a page entrance runs for ~600ms; a re-render inside that window resumes it (via --el) instead of snapping.
let enterAt=-1e9,calAt=-1e9;const navIdx=k=>NAV.findIndex(([x])=>x===k);

export const Router={cur:'home',calDir:null,go(){let h=location.hash.slice(1);if(h==='tasks'){Sch.tab='tasks';h='schedule'}this.cur=Cloud.signedIn&&Views[h]&&h!=='auth'?h:Cloud.signedIn?'home':'auth';render()}};
export function render(){let v=Router.cur;if(!Cloud.signedIn)v='auth';else if(v==='auth')v='home';Router.cur=v;
const entering=Router.last!==v,m=document.getElementById('main');
if(entering){if(v==='calendar')enterCalendar();else if(v==='schedule'&&Sch.tab!=='tasks')C.view=Sch.tab}
if(v==='schedule'&&Sch.tab!=='tasks')C.view=Sch.tab;
document.body.dataset.view=v;m.innerHTML=v==='auth'?authView():Views[v]();if(entering)m.scrollTop=0;
motion(m,entering,Router.last,v);Router.last=v;
if(v==='friends'||v==='calendar'||(v==='home'&&getLayout().includes('friends')))Friends.refresh();
renderNav(v);renderFab(v);renderOverlay(v);
if(v==='home')homeAfter(entering);
if(v==='settings')storageStatus()}

function motion(m,entering,from,to){const now=performance.now();
if(entering){enterAt=now;const a=navIdx(from),b=navIdx(to);m.dataset.dir=a>=0&&b>=0&&a!==b?(b>a?'1':'-1'):'0';Router.calDir=null}
const el=now-enterAt;if(el<600){m.classList.add('entering');m.style.setProperty('--el',Math.round(el)+'ms')}else{m.classList.remove('entering');m.style.removeProperty('--el')}
if(Router.calDir!==null){calAt=now;m.dataset.calDir=String(Router.calDir);Router.calDir=null}
const cel=now-calAt;if(cel<400)m.style.setProperty('--cel',Math.round(cel)+'ms');else{delete m.dataset.calDir;m.style.removeProperty('--cel')}}
