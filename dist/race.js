import { LAP,FINISH,LAPS,newCar,clamp,drive,STEP,compare,cpu,colours } from './physics.js'
import { render,resize } from './scene.js'
const $=id=>document.getElementById(id)
const mapping={ArrowUp:1,KeyW:1,ArrowDown:2,KeyS:2,ArrowLeft:4,KeyA:4,ArrowRight:8,KeyD:8,Space:16}
const held=new Map()
let engine,ctx,volume
export const audio={
  muted:false,
  init(){
    if(!window.AudioContext)return
    if(ctx){ctx.resume();return}
    ctx=new AudioContext()
    engine=ctx.createOscillator()
    volume=ctx.createGain()
    const filter=ctx.createBiquadFilter()
    filter.frequency.value=340
    engine.type='sawtooth';volume.gain.value=0
    engine.connect(filter).connect(volume).connect(ctx.destination);engine.start()
  },
  click(freq=580,len=.06){
    if(this.muted||!ctx)return
    const beep=ctx.createOscillator(),amp=ctx.createGain()
    beep.type='square';beep.frequency.value=freq
    amp.gain.setValueAtTime(.026,ctx.currentTime)
    amp.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+len)
    beep.connect(amp).connect(ctx.destination);beep.start();beep.stop(ctx.currentTime+len)
  },
  motor(c){
    if(!ctx)return
    const running=!this.muted&&c&&!c.time&&document.visibilityState==='visible'
    volume.gain.setTargetAtTime(running?(c.boost?.078:.047):0,ctx.currentTime,.045)
    if(running)engine.frequency.setTargetAtTime(c.wall?38:48+c.v*.99+(c.v%18)*2.65+(c.boost?28:0),ctx.currentTime,.065)
  }
}
let opts,solo,cars=[],myID,me,t=0,until,loop,last,keys,carry,lastSend,signal,snapshot,arrival
function sendKeys(){
  if(solo||!opts)return
  opts.send({type:'input',keys});lastSend=performance.now()
}
function controls(){
  const prev=keys
  keys=0
  for(const v of held.values())keys|=v
  if(prev!==keys)sendKeys()
}
function clear(){
  held.clear();controls()
  document.querySelectorAll('#touch button').forEach(b=>b.classList.remove('down'))
}
window.addEventListener('keydown',e=>{
  if(!opts||$('modal').open)return
  if(e.code==='Escape'||e.code==='KeyP'){
    e.preventDefault();if(!e.repeat){clear();opts.openMenu()}return
  }
  if(!(e.code in mapping))return
  e.preventDefault()
  if(!e.repeat){held.set(e.code,mapping[e.code]);controls()}
})
window.addEventListener('keyup',e=>{if(held.delete(e.code))controls()})
window.addEventListener('blur',()=>{
  clear()
  if(opts&&solo&&!race.paused)opts.openMenu()
  audio.motor(null)
})
window.addEventListener('resize',()=>{if(opts){resize();render(me,cars)}})
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    held.set(e.pointerId,Number(b.dataset.key));b.classList.add('down');controls()
  }
  b.onlostpointercapture=e=>{held.delete(e.pointerId);b.classList.remove('down');controls()}
  b.oncontextmenu=e=>e.preventDefault()
}
function sync(dt,now){
  const lead=clamp((now-arrival)/1000,0,.12)
  t=snapshot.t+lead;until=snapshot.until
  for(let i=0;i<cars.length;i++){
    const c=cars[i],target=snapshot.cars[i]
    if(c===me&&t>0&&!target.time)drive(c,keys,dt,t)
    else {c.s+=c.v*dt;c.x+=c.dx*dt}
    const weight=Math.min(1,dt*13)
    const smooth=(a,b)=>Math.abs(b-a)>8?b:a+(b-a)*weight
    const nextS=smooth(c.s,target.s+lead*target.v)
    const nextX=smooth(c.x,target.x+lead*target.dx)
    Object.assign(c,target)
    if(!target.time){c.s=nextS;c.x=clamp(nextX,-8.12,8.12)}
  }
  if(now-lastSend>330)sendKeys()
}
function frame(now){
  if(!opts)return
  const dt=clamp((now-last)/1000,0,.15)
  last=now
  if(!race.paused){
    if(solo){
      carry+=dt
      while(carry>=STEP){
        carry-=STEP;t+=STEP
        if(t>0){
          drive(me,keys,STEP,t)
          for(let i=1;i<cars.length;i++)cpu(cars[i],i,STEP,t)
        }
      }
      if(me.time||t>=until){
        const done=opts.results
        // Predict the computer finish times for the results board.
        for(let i=1;i<cars.length;i++)for(let n=1;!cars[i].time&&n<9000;n++)cpu(cars[i],i,STEP,t+n*STEP)
        race.stop();done(cars);return
      }
    }else sync(dt,now)
    const mark=t<0?Math.ceil(-t):0
    if(signal!==mark){audio.click(mark?465:940,mark?.14:.42);signal=mark}
    audio.motor(me)
    render(me,cars)
    hud()
  }else audio.motor(null)
  loop=requestAnimationFrame(frame)
}
function hud(){
  const ranking=cars.slice().sort(compare),elapsed=Math.max(0,me.time||t)
  $('position').textContent=ranking.indexOf(me)+1+'/'+cars.length
  $('lap').textContent=clamp(1+Math.floor(me.s/LAP),1,LAPS)+'/'+LAPS
  $('timer').textContent=Math.floor(elapsed/60)+':'+(Math.floor(elapsed*100)%6000/100).toFixed(2).padStart(5,'0')
  $('km').textContent=Math.round(me.v*3.6)
  $('fuel').style.width=100*me.tank+'%'
  $('count').textContent=t<0?Math.ceil(-t):t<.85?'GO!':me.time?'FINISHED\n'+Math.max(0,Math.ceil(until-t))+'s':until-t<15?Math.max(0,Math.ceil(until-t))+'s':''
  $('hints').hidden=t>5
  for(let i=0;i<cars.length;i++){
    const b=$('progress').children[i],c=cars[i]
    b.hidden=!!c.out;b.style.left=clamp(100*c.s/FINISH,0,100)+'%'
  }
}
export const race={
  paused:false,
  start(o){
    opts=o;solo=o.kind==='solo';myID=solo?'me':o.id
    snapshot=o.data;arrival=last=lastSend=performance.now();t=-3;carry=keys=0;signal=null;until=210;this.paused=false
    if(solo){
      cars=[newCar('me',o.name,o.paint,0)]
      const tags=['Rin','Axel','Nova','Zed','Mira']
      for(let i=1;i<=5;i++){
        const b=newCar(i,tags[i-1],(o.paint+i)%6,i);b.s=i*6;cars.push(b)
      }
    }else cars=o.data.cars.map(c=>({...c}))
    me=cars.find(c=>c.id===myID)
    $('progress').replaceChildren()
    for(const c of cars){
      const dot=document.createElement('b');dot.style.backgroundColor=colours[c.paint]
      if(c===me){dot.style.zIndex=1;dot.style.boxShadow='0 0 0 2px #fff'}
      $('progress').append(dot)
    }
    $('track').hidden=$('hud').hidden=false
    resize();hud();render(me,cars)
    loop=requestAnimationFrame(frame)
  },
  update(m){snapshot=m;arrival=performance.now()},
  stop(){
    cancelAnimationFrame(loop)
    opts=null;this.paused=false;clear();audio.motor(null)
    $('hud').hidden=$('track').hidden=true
  }
}
