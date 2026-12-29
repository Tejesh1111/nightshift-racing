import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {randomInt,randomUUID} from 'node:crypto'
import {WebSocketServer} from 'ws'
import {drive,newCar,STEP,LIMIT} from './dist/physics.js'

const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',txt:'text/plain'}
const web = createServer(async(req,res)=>{
  try {
    const path=req.url.split('?')[0]
    if(!/^\/(?:assets\/)?[\w.-]*$/.test(path)||!['GET','HEAD'].includes(req.method))throw Error()
    const file=path==='/'?'index.html':path.slice(1)
    const type=types[file.split('.').pop()]
    if(!type) throw Error()
    const data=await readFile(new URL('./dist/'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer','Cache-Control':file.startsWith('assets/')?'public,max-age=3600':'no-cache'})
    res.end(data)
  } catch {res.writeHead(404);res.end('Not found')}
})
const ws=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false})
web.on('upgrade',(req,socket,head)=>{
  try{
    if(req.url!='/play'||ws.clients.size>=500)throw Error()
    const origin=req.headers.origin
    if(origin && new URL(origin).host!==req.headers.host && new URL(origin).host!==req.headers['x-forwarded-host']) throw Error()
    ws.handleUpgrade(req,socket,head,s=>ws.emit('connection',s,req))
  }catch{socket.destroy()}
})
const rooms=new Map(), alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function code(){
  let key
  do{key=Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('')}while(rooms.has(key))
  return key
}
function send(p,m){if(p.readyState===1 && p.bufferedAmount<65536)p.send(JSON.stringify(m))}
function broadcast(r,m){for(const p of r.players)send(p,m)}
function error(p,text){send(p,{type:'error',text})}
function roster(r){
  broadcast(r,{type:'room',code:r.code,phase:r.phase,players:r.players.map(({id,name,paint,ready})=>({id,name,paint,ready}))})
}
function leave(p){
  const r=p.room
  if(!r)return
  p.room=null;p.keys=0;p.ready=false
  r.players.splice(r.players.indexOf(p),1)
  if(!r.players.length){rooms.delete(r.code);return}
  const car=r.cars?.find(c=>c.id===p.id)
  if(car&&!car.time)car.out=true
  roster(r)
}
function snapshot(r,type='tick'){
  broadcast(r,{type,t:r.t,cars:r.cars,until:r.until})
}
function message(p,m){
  if(!m||typeof m.type!=='string')return
  const r=p.room
  switch(m.type){
    case 'leave':leave(p);return
    case 'create':
    case 'join':{
      if(r)return error(p,'Leave your current room first.')
      let name=typeof m.name==='string'?m.name.trim():''
      if(!/^[\p{L}\p{N} _.-]{1,14}$/u.test(name))return error(p,'Choose a driver name first.')
      let room
      if(m.type==='create'){
        room={code:code(),players:[],phase:'lobby'}
        rooms.set(room.code,room)
      } else {
        room=rooms.get(m.code)
        if(!room)return error(p,'Room not found. Check the code and try again.')
        if(room.phase!=='lobby')return error(p,'This room is racing. Try again after the finish.')
        if(room.players.length>=LIMIT)return error(p,'This room is full.')
        const base = name.slice(0,12)
        let suffix = 2
        while(room.players.some(x=>x.name.toLowerCase()===name.toLowerCase()))name = base+' '+suffix++
      }
      p.name=name;p.paint=Number.isInteger(m.paint)&&m.paint>=0&&m.paint<LIMIT?m.paint:0
      while(room.players.some(x=>x.paint===p.paint))p.paint=(p.paint+1)%LIMIT
      p.ready=false;p.room=room;room.players.push(p);roster(room);return
    }
    case 'ready':if(r&&r.phase==='lobby'){p.ready=!p.ready;roster(r)}return
    case 'start':{
      if(!r||p!==r.players[0]||r.phase!=='lobby')return
      if(r.players.length<2||!r.players.slice(1).every(q=>q.ready))return error(p,'Wait for the other drivers to get ready.')
      r.cars=r.players.map((q,i)=>{q.keys=0;q.ready=false;return newCar(q.id,q.name,q.paint,i)})
      r.phase='race';r.t=-3;r.until=210;roster(r);snapshot(r,'start');return
    }
    case 'input':
      if(r?.phase==='race'&&Number.isInteger(m.keys)){p.keys=m.keys&31;p.lastInput=performance.now()}return
  }
}
ws.on('connection',p=>{
  p.id=randomUUID();p.alive=true;p.budget=100;p.refill=performance.now()
  p.on('pong',()=>p.alive=true)
  p.on('error',()=>p.terminate())
  p.on('close',()=>leave(p))
  p.on('message',data=>{
    const now=performance.now()
    p.budget=Math.min(100,p.budget+(now-p.refill)*0.05);p.refill=now
    if(--p.budget<0)return p.close(1008)
    let m
    try{m=JSON.parse(data.toString())}catch{return p.close(1007)}
    message(p,m)
  })
  send(p,{type:'hello',id:p.id})
})
setInterval(()=>{
  for(const p of ws.clients){
    if(!p.alive)p.terminate()
    else {p.alive=false;p.ping()}
  }
},15000).unref()
let prev=performance.now(),carry=0,frame=0
setInterval(()=>{
  const now=performance.now()
  carry+=Math.min((now-prev)/1000,.25);prev=now
  while(carry>=STEP){
    carry-=STEP;frame++
    for(const r of rooms.values()){
      if(r.phase!=='race')continue
      r.t+=STEP
      if(r.t>0){
        for(const p of r.players){
          const car=r.cars.find(c=>c.id===p.id)
          drive(car,now-p.lastInput<1500?p.keys:0,STEP,r.t)
          if(car.time)r.until=Math.min(r.until,car.time+25)
        }
      }
      if(r.t>=r.until||r.cars.every(c=>c.time||c.out)){
        r.phase='lobby';snapshot(r,'finish');roster(r)
      }else if(frame%3===0)snapshot(r)
    }
  }
},1000/60)
const option=process.argv.indexOf('--port')
web.listen(Number(option>0?process.argv[option+1]:process.env.PORT||3000),'0.0.0.0',()=>{
  console.log('Nightshift listening on port '+web.address().port)
})
