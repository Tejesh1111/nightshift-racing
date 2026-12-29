import test from 'node:test'
import assert from 'node:assert/strict'
import {newCar,STEP,drive,FINISH,curve,compare} from '../dist/physics.js'
import WebSocket from 'ws'

function steer(car) {
  const bend=curve(car.s+4)
  const side=car.x+car.dx*.09-bend*car.v*car.v*.034
  return 1|(side>.3?4:side<-.3?8:0)|(Math.abs(bend)<.001?16:0)
}

test('three complete laps with steering, braking and boost',()=>{
  const a=newCar(1,'a',0,0),b=newCar(2,'b',1,1)
  for(let i=1;i<90/STEP;i++){
    drive(a,steer(a),STEP,i*STEP)
    drive(b,1,STEP,i*STEP)
  }
  assert.equal(a.s,FINISH);assert(a.best>10);assert(a.time>45&&a.time<80)
  assert(compare(a,b)<0)
  const before=b.v
  drive(b,2,STEP,91)
  assert(b.v<before)
})

const host=process.env.TEST_WS||'ws://localhost:3000/play'
async function driver(t){
  const ws=new WebSocket(host)
  t.after(()=>ws.terminate())
  const queue=[]
  ws.on('message',d=>queue.push(JSON.parse(d.toString())))
  const wait=async(type,fn=()=>true,timeout=3000)=>{
    const end=Date.now()+timeout
    while(Date.now()<end){
      const i=queue.findIndex(m=>m.type===type&&fn(m))
      if(i!==-1)return queue.splice(i,1)[0]
      await new Promise(resolve=>setTimeout(resolve,10))
    }
    throw Error('Missing '+type)
  }
  const {id}=await wait('hello')
  return {id,ws,wait,send:(type,data)=>ws.send(JSON.stringify({type,...data}))}
}
test('room creation, private joins, host transfer, live movement and disconnection',async t=>{
  const a=await driver(t),b=await driver(t),c=await driver(t)
  a.send('create',{name:'Host'})
  const {code}=await a.wait('room')
  assert.equal(code.length,5)
  b.send('join',{name:'Guest',code:'00000'});await b.wait('error')
  b.send('join',{name:'Guest',code});await b.wait('room')
  c.send('join',{name:'Other',code});await c.wait('room')
  a.send('leave')
  await b.wait('room',m=>m.players[0].id===b.id)
  b.send('start');await b.wait('error')
  c.send('ready');await b.wait('room',m=>m.players[1]?.ready)
  b.send('start');await c.wait('start');await b.wait('start')
  await b.wait('tick',m=>m.t>-.3,5000)
  b.send('input',{keys:1})
  const tick=await c.wait('tick',m=>m.t>.7)
  assert(tick.cars[0].s>3);assert.equal(tick.cars[1].s,0)
  c.ws.close()
  await b.wait('tick',m=>m.cars[1].out)
})
test('two clients finish a full online race and return to their room',{skip:!process.env.LONG_TEST,timeout:115000},async t=>{
  const a=await driver(t),b=await driver(t)
  a.send('create',{name:'One'})
  const {code}=await a.wait('room')
  b.send('join',{name:'Two',code});await b.wait('room')
  b.send('ready');await a.wait('room',m=>m.players[1]?.ready);a.send('start')
  await a.wait('start');await b.wait('start')
  for(const [i,p] of [a,b].entries())p.ws.on('message',data=>{
    const m=JSON.parse(data.toString())
    if(m.type==='tick')p.send('input',{keys:steer(m.cars[i])})
  })
  const m=await a.wait('finish',()=>true,110000)
  const n=await b.wait('finish')
  assert.deepEqual(m,n);assert(m.cars.every(c=>c.time>0))
  await a.wait('room',u=>u.phase==='lobby'&&u.players.length===2&&!u.players[1].ready)
})
