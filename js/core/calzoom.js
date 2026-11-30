// Calendar zoom: pure rules for moving between month, week and day (no DOM, unit tested)
import {mon} from './utils.js';

export const LEVELS=['month','week','day'];
export const HOUR_PX={day:64,week:48};
export const ZOOM_IN=1.35,ZOOM_OUT=0.75,FLICK=0.004,RESIST=0.35;

export function nextLevel(view,dir){const i=LEVELS.indexOf(view)+dir;return i>=0&&i<LEVELS.length?LEVELS[i]:null}

// The anchor date is the day under the fingers (zooming in) or the current date (zooming out).
export function zoomTarget(view,dir,anchor){const v=nextLevel(view,dir);return v?{view:v,date:new Date(anchor)}:null}

// velocity: change in scale per ms over the last ~80ms of the gesture
export function decide(scale,velocity){
if(scale>=ZOOM_IN||velocity>FLICK&&scale>1)return 'in';
if(scale<=ZOOM_OUT||velocity<-FLICK&&scale<1)return 'out';
return 'back'}

export function rubber(s,canIn,canOut){
if(s>1&&!canIn)return 1+(s-1)*RESIST;
if(s<1&&!canOut)return 1-(1-s)*RESIST;
return s}

export function monthRows(year,month0){const first=new Date(year,month0,1),days=new Date(year,month0+1,0).getDate();
const lead=Math.round((first-mon(first))/864e5);return Math.ceil((lead+days)/7)}

// Transform (origin at the element's top-left) that moves screen region `from` onto region `to`
// for an element laid out at `box`. Rects are {left, top, width, height} in viewport pixels.
export function mapRect(box,from,to){const sx=to.width/from.width,sy=to.height/from.height;
return {tx:to.left-box.left-(from.left-box.left)*sx,ty:to.top-box.top-(from.top-box.top)*sy,sx,sy}}

// scale(s) around (ox, oy) in the element's own pixels, rewritten for a top-left origin
export function scaleAbout(s,ox,oy){return {tx:ox*(1-s),ty:oy*(1-s),sx:s,sy:s}}
