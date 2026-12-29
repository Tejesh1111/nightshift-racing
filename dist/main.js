import { colours,names,LIMIT,compare } from './physics.js'
import { race, audio } from './race.js'

const $=id=>document.getElementById(id)
const icons={
  plus:'M6 1H10V6H15V10H10V15H6V10H1V6H6Z',
  enter:'M7 1H15V15H7V13H13V3H7Z M5 4H7V6H9V7H11V9H9V10H7V12H5V10H6V9H0V7H6V6H5Z',
  edit:'M11 1H13V2H14V3H15V5H13V4H12V3H11Z M9 3H11V5H13V7L6 14H2V10ZM1 15H15V16H1Z',
  sound:'M1 6H4V5H5V4H6V3H8V13H6V12H5V11H4V10H1Z M10 5H11V6H12V10H11V11H10Z M12 2H13V3H14V5H15V11H14V13H13V14H12V12H13V10H14V6H13V4H12Z',
  silent:'M1 6H4V5H5V4H6V3H8V13H6V12H5V11H4V10H1Z M10 5H12V7H14V5H16V7H14V9H16V11H14V9H12V11H10V9H12V7H10Z',
  expand:'M1 1H7V3H3V7H1ZM9 1H15V7H13V3H9ZM1 9H3V13H7V15H1ZM13 9H15V15H9V13H13Z',
  shrink:'M1 5H5V1H7V7H1ZM9 1H11V5H15V7H9ZM1 9H7V15H5V11H1ZM9 9H15V11H11V15H9Z',
  pad:'M3 3H13V4H14V6H15V9H16V13H12V12H11V11H5V12H4V13H0V9H1V6H2V4H3Z M4 5V7H2V8H4V10H5V8H7V7H5V5Z M9 7V9H11V7Z M11 5V7H13V5Z',
  flag:'M1 1H3V2H15V11H3V15H1ZM3 2V5H6V2ZM6 5V8H9V5ZM9 2V5H12V2ZM12 5V8H15V5ZM3 8V11H6V8ZM9 8V11H12V8Z',
  signal:'M0 11H3V15H0ZM4 8H7V15H4ZM8 5H11V15H8ZM12 2H15V15H12Z',
  pin:'M5 1H11V2H13V4H14V9H13V10H12V11H11V12H10V13H9V15H7V13H6V12H5V11H4V10H3V9H2V4H3V2H5ZM6 4V8H10V4Z',
  copy:'M2 1H11V3H4V11H2ZM6 5H15V15H6ZM8 7V13H13V7Z',
  close:'M2 4L4 2L8 6L12 2L14 4L10 8L14 12L12 14L8 10L4 14L2 12L6 8Z',
  pause:'M3 2H7V14H3ZM9 2H13V14H9Z',
  bolt:'M8 0H14L9 6H14L3 16L6 9H2Z',
  left:'M7 1H10L5 7H15V10H5L10 15H7L0 8Z',right:'M9 1H6L11 7H1V10H11L6 15H9L16 8Z'
}
function icon(k){return '<svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor" fill-rule="evenodd" shape-rendering="crispEdges"><path d="'+icons[k]+'"/></svg>'}
function helmet(c){
  return '<svg viewBox="0 0 20 20" aria-hidden="true" fill="'+colours[c]+'" shape-rendering="crispEdges"><path d="M5 2h9v1h2v2h2v3H9v2h2v2h8v5h-5v1H3v-2H2v-2H1V8h1V6h1V4h2z"/><path fill="#ff649e" d="M6 2h3v1H7v2H5v2H4v6H2V7h1V5h1V4h2z"/><path fill="#9e6ad8" d="M2 14h2v2h6v-1h8v2h-4v1H3v-2H2z"/><path fill="#7cecfc" d="M11 9h7v2h-5v-1h-2z"/><path fill="#241331" d="M6 9h2v2H6z"/></svg>'
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const read=k=>{try{return localStorage.getItem('ns.'+k)}catch{return null}}
const save=(k,v)=>{try{localStorage.setItem('ns.'+k,v)}catch{}}
let name=read('name')||'Driver'+Math.floor(100+Math.random()*900),paint=+read('paint')||0
let id,room,socket,online=false,mode='',retry=800,pending=false,view='',timer
const modal=$('modal'),content=$('content')
const clock=t=>Math.floor(Math.round(t*100)/6000)+':'+((Math.round(t*100)%6000)/100).toFixed(2).padStart(5,'0')
function showProfile(){
  $('helmet').innerHTML=helmet(paint);$('driver').textContent=name
  save('name',name);save('paint',paint)
}
function mute(){
  $('mute').innerHTML=icon(audio.muted?'silent':'sound')
  $('mute').title=audio.muted?'Turn sound on':'Turn sound off'
  $('mute').setAttribute('aria-label',$('mute').title)
}
audio.muted=read('mute')==='1';mute();showProfile()
document.addEventListener('pointerdown',()=>audio.init(),{once:true})
document.addEventListener('keydown',()=>audio.init(),{once:true})
document.addEventListener('click',e=>{if(e.target.closest('button')&&!e.target.closest('#touch'))audio.click()})
$('mute').onclick=()=>{audio.muted=!audio.muted;save('mute',+audio.muted);mute()}
if(!document.fullscreenEnabled)$('expand').hidden=true
$('expand').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{notify('Fullscreen unavailable in this browser.')}
}
document.onfullscreenchange=()=>$('expand').innerHTML=icon(document.fullscreenElement?'shrink':'expand')
function notify(text){
  if(modal.open&&$('feedback')){$('feedback').textContent=text;return}
  $('toast').textContent=text;$('toast').hidden=false;clearTimeout(timer)
  timer=setTimeout(()=>$('toast').hidden=true,3600)
}
function dialog(k,h,html,closable=true){
  view=k;$('heading').textContent=h;$('close').hidden=!closable
  content.innerHTML=html+'<p role="alert" id="feedback"></p>'
  if(!modal.open)modal.showModal()
}
function close(){modal.close();view='';content.replaceChildren()}
$('close').onclick=close
modal.oncancel=e=>{e.preventDefault();if(!$('close').hidden)close();else if(view==='menu')resume()}
$('profile').onclick=()=>{
  dialog('profile','Your driver','<form><label>Driver name<input id="name" maxlength="14" required autocomplete="nickname"></label><label>Car colour</label><div id="paints"></div><p id="best">'+icon('flag')+'Best lap　'+(+read('best')?clock(+read('best')):'—')+'</p><button class="big gold">Save driver</button></form>')
  $('name').value=name
  let choice=paint
  function pick(i){
    choice=i
    Array.from($('paints').children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  }
  colours.forEach((c,i)=>{
    const b=document.createElement('button');b.type='button';b.className='paint';b.title=names[i];b.setAttribute('aria-label',names[i])
    b.style.setProperty('--paint',c);b.innerHTML=helmet(i);b.onclick=()=>pick(i);$('paints').append(b)
  })
  pick(paint)
  content.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const n=$('name').value.trim()
    if(!/^[\p{L}\p{N} _.-]{1,14}$/u.test(n))return notify('Use letters, numbers, spaces, dots, dashes or underscores.')
    name=n;paint=choice;showProfile();close()
  }
}
$('help').onclick=()=>{
  dialog('help','How to play',`<p>Finish three laps of Neon Bay first. Create a room for 2–6 friends or race five computer drivers solo.</p>
    <div class="row">Accelerate<span>↑ or W</span></div><div class="row">Steer<span>← → or A / D</span></div><div class="row">Brake<span>↓ or S</span></div><div class="row">Turbo<span>Space</span></div><div class="row">Race menu<span>Esc or P</span></div>
    <p>On touchscreens, hold GAS and tap the steering buttons. Hold the lightning bolt for turbo.</p>
    <p>Steer into bends to avoid the barriers. Cars can pass through each other. Save turbo for the straights and release it to recharge.</p>
    <button class="big gold" id="got">Got it</button>`)
  $('got').onclick=close
}
function send(data){if(socket?.readyState===1)socket.send(JSON.stringify(data))}
function connect(){
  socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play')
  socket.onclose=()=>{
    online=false;pending=false
    $('status').classList.remove('up');$('status').lastElementChild.textContent='Reconnecting'
    if(room||mode==='online'){home();notify('Connection lost. You can rejoin if the room is still open.')}
    setTimeout(connect,retry);retry=Math.min(6000,retry*1.8)
  }
  socket.onmessage=e=>{
    const m=JSON.parse(e.data)
    if(m.type==='hello'){
      id=m.id;online=true;retry=800
      $('status').classList.add('up');$('status').lastElementChild.textContent='Online'
    }
    if(m.type==='error'){pending=false;notify(m.text)}
    if(m.type==='room'&&(pending||room)){
      room=m
      if(pending){pending=false;close()}
      if(!mode&&view!=='results')lobby()
    }
    if(!room)return
    if(m.type==='start'){start('online',m)}
    if(m.type==='tick'&&mode==='online')race.update(m)
    if(m.type==='finish'&&mode==='online'){race.stop();results(m.cars)}
  }
}
connect()
function request(type,code){
  if(!online)return notify('Waiting for the race server. Try again in a moment.')
  if(pending)return
  pending=true;send({type,name,paint,code})
}
$('create').onclick=()=>request('create')
function join(code=''){
  dialog('join','Join room','<form><label>5-character room code<input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" required maxlength="5" minlength="5" placeholder="ABCDE"></label><button class="big lilac">Join room</button></form>')
  $('code').value=code;$('code').focus()
  $('code').oninput=()=>{$('code').value=$('code').value.toUpperCase().replace(/[^A-Z0-9]/g,'')}
  content.querySelector('form').onsubmit=e=>{e.preventDefault();request('join',$('code').value.toUpperCase())}
}
$('join').onclick=()=>join()
const invite=new URLSearchParams(location.search).get('room')
if(invite&&/^[A-Z0-9]{5}$/i.test(invite)){join(invite.toUpperCase());history.replaceState(null,'',location.pathname)}
function row(parent,p,tag,cls='',rank=''){
  const el=document.createElement('div')
  el.className='row'+(p.id===id||p.id==='me'?' active':'')
  el.innerHTML=rank+helmet(p.paint)+'<span></span><span></span>'
  const last=el.lastElementChild
  last.previousElementSibling.textContent=p.name+(p.id===id||p.id==='me'?' (you)':'')
  last.textContent=tag;last.className=cls;parent.append(el)
}
function menu(on){$('home').hidden=!on;document.querySelector('header').hidden=!on;document.querySelector('footer').hidden=!on}
function lobby(){
  menu(false);$('lobby').hidden=false
  const players=room.players,host=players[0].id===id,ready=$('ready'),me=players.find(p=>p.id===id)
  $('roomCode').textContent=room.code
  $('size').textContent=players.length+' / '+LIMIT+' DRIVERS'
  $('drivers').replaceChildren()
  players.forEach((p,i)=>row($('drivers'),p,i===0?'Host':p.ready?'Ready':'Waiting',p.ready?'ok':''))
  const enough=players.length>1,all=players.slice(1).every(p=>p.ready)
  $('waiting').textContent=!enough?'Share the code or invite link with a friend.':!all?'Waiting for drivers to ready up.':host?'Everyone is ready!':'Waiting for the host to start.'
  ready.textContent=host?'Start race':me.ready?'Cancel ready':'Ready up'
  ready.disabled=host&&(!all||!enough)
  ready.onclick=()=>send({type:host?'start':'ready'})
}
$('copy').onclick=async()=>{
  const link=location.origin+location.pathname+'?room='+room.code
  try{await navigator.clipboard.writeText(link);notify('Invite link copied!')}
  catch{dialog('invite','Invite friends','<label>Copy this link<input id="link" readonly></label>');$('link').value=link;$('link').select()}
}
function home(){
  if(room)send({type:'leave'})
  close();room=null;pending=false;mode='';race.stop()
  $('lobby').hidden=true;menu(true)
}
$('exit').onclick=home
$('solo').onclick=()=>start('solo')
function start(kind,data){
  if(pending)return
  close();menu(false);$('lobby').hidden=true;$('toast').hidden=true;mode=kind
  race.start({kind,data,id,name,paint,results,send,openMenu})
}
function resume(){close();race.paused=false}
function openMenu(){
  if(!mode||modal.open)return
  const solo=mode==='solo'
  race.paused=solo
  dialog('menu',solo?'Paused':'Race menu',`<p>${solo?'Neon Bay • 3 laps':'The live race continues while this menu is open.'}</p>
  <button class="big gold" id="continue">Resume</button>
  <button id="audio" class="text"></button><br><button class="text" id="quit">${solo?'End solo race':'Leave room'}</button>`,false)
  $('continue').onclick=resume
  const label=()=>$('audio').textContent=audio.muted?'Enable sound':'Mute sound'
  label();$('audio').onclick=()=>{$('mute').onclick();label()}
  $('quit').onclick=home
}
$('pause').onclick=openMenu
function results(cars){
  const solo=mode==='solo',me=cars.find(c=>c.id===(solo?'me':id))
  mode='';cars.sort(compare)
  const record=me.best&&(!+read('best')||me.best<+read('best'))
  if(record)save('best',me.best)
  dialog('results',!me.time?'Time up':cars[0]===me?'Victory!':'Race results',`<div id="board"></div><p>${me.best?(record?'New best lap! ':'Best lap ')+clock(me.best):'Race finished'}</p>
    <button class="big gold" id="again">${solo?'Race again':'Back to room'}</button><button class="text" id="quit">${solo?'Main menu':'Leave room'}</button>`,false)
  cars.forEach((c,i)=>row($('board'),c,c.time?clock(c.time):c.out?'Left':'DNF','',String(i+1)))
  $('again').onclick=()=>{close();if(solo)start('solo');else lobby()}
  $('quit').onclick=home
}
