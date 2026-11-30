// Task-complete celebration: confetti shoots up from the bottom of the screen and falls back down,
// with a short (~1s) synthesized party sound. No assets: the sound is built with Web Audio.
const COLORS=['#efe3b8','#e0aaf0','#8a2a78','#f6c453','#ff7aa8','#7fd8c7','#fbf4d8'];
const COUNT=150,GRAVITY=1500,MAX_MS=4500;
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let ac=null,canvas=null,parts=[],raf=0,last=0,started=0;

export function celebrate(){
  try{playSound()}catch{}
  if(!reduce())burst();
}

// ---------- Confetti ----------
function burst(){
  const W=innerWidth,H=innerHeight;
  if(!canvas){
    canvas=document.createElement('canvas');canvas.className='confetti';canvas.setAttribute('aria-hidden','true');
    document.body.append(canvas);
  }
  const dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=W*dpr;canvas.height=H*dpr;canvas.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
  for(let i=0;i<COUNT;i++){
    // Peak somewhere between 55% and 95% of the way up the screen
    const peak=H*(.55+Math.random()*.4),vy=-Math.sqrt(2*GRAVITY*peak);
    const x=W*(.05+Math.random()*.9);
    parts.push({x,y:H+10+Math.random()*30,vx:(W/2-x)*.15+(Math.random()-.5)*260,vy:vy*(.9+Math.random()*.1),
      w:6+Math.random()*6,h:8+Math.random()*8,rot:Math.random()*Math.PI,vr:(Math.random()-.5)*12,
      tilt:Math.random()*Math.PI*2,vt:4+Math.random()*6,color:COLORS[i%COLORS.length],round:Math.random()<.25,
      delay:Math.random()*.18})
  }
  started=performance.now();
  if(!raf){last=started;raf=requestAnimationFrame(frame)}
}

function frame(now){
  const dt=Math.min((now-last)/1000,.05);last=now;
  const ctx=canvas.getContext('2d'),W=innerWidth,H=innerHeight;
  ctx.clearRect(0,0,W,H);
  parts=parts.filter(p=>{
    if(p.delay>0){p.delay-=dt;return true}
    p.vy+=GRAVITY*dt;
    // Air drag: strong on the way down so pieces flutter instead of dropping like stones
    const drag=p.vy>0?3.2:.35;p.vx-=p.vx*drag*dt;if(p.vy>0)p.vy-=p.vy*drag*dt*.9;
    p.x+=(p.vx+(p.vy>0?Math.sin(p.tilt)*40:0))*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;p.tilt+=p.vt*dt;
    if(p.y>H+40&&p.vy>0)return false;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.scale(1,Math.cos(p.tilt));ctx.fillStyle=p.color;
    if(p.round){ctx.beginPath();ctx.arc(0,0,p.w/2,0,Math.PI*2);ctx.fill()}else ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);
    ctx.restore();return true
  });
  if(parts.length&&now-started<MAX_MS){raf=requestAnimationFrame(frame);return}
  raf=0;parts=[];canvas.remove();canvas=null;
}

// ---------- Sound ----------
function playSound(){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  ac??=new AC();if(ac.state==='suspended')ac.resume();
  const t0=ac.currentTime+.02,out=ac.createGain();out.gain.value=.28;out.connect(ac.destination);

  // Party-popper "pop": a short burst of filtered noise
  const len=Math.floor(ac.sampleRate*.12),buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3);
  const n=ac.createBufferSource(),bp=ac.createBiquadFilter(),ng=ac.createGain();
  n.buffer=buf;bp.type='bandpass';bp.frequency.value=1800;bp.Q.value=.8;ng.gain.value=.9;
  n.connect(bp).connect(ng).connect(out);n.start(t0);

  // Rising major arpeggio (C5 E5 G5 C6), the last note held as the "ta-da"
  [[523.25,.06,.35],[659.25,.16,.35],[783.99,.26,.4],[1046.5,.36,.64]].forEach(([f,at,dur])=>tone(f,t0+at,dur,.5,out));
  // Soft chord under the final note for warmth
  [523.25,659.25,783.99].forEach(f=>tone(f,t0+.36,.64,.12,out,'sine'));
  // Sparkles on top
  for(let i=0;i<6;i++)tone(2000+Math.random()*2200,t0+.4+i*.08,.12,.08,out,'sine');
}

function tone(freq,at,dur,vol,out,type='triangle'){
  const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=freq;
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol,at+.012);g.gain.exponentialRampToValueAtTime(.0008,at+dur);
  o.connect(g).connect(out);o.start(at);o.stop(at+dur+.02);
}
