// Nightshift • GT graphics. This module deliberately keeps the original
// resize() and render(me, cars) interface. No network or physics changes.
import { clamp, colours, LAP, curve } from './physics.js'

const screen = document.getElementById('track')
const g = screen.getContext('2d', {alpha:false})
const sky = new Image(), sheet = new Image()
sky.src = 'assets/harbour.png'
sheet.src = 'assets/gt.png'

// Tuning: larger carWidth = bigger car. Lower maxHeight if graphics are slow.
const carWidth = 3.35, maxHeight = 1080, maxWidth = 1920
let W, H, F, Y, camera, lastTime, grain
let quality = 1, slowFrames = 0
const cam = 9.4, paintCache = new Map()
const headings = [0]
for(let i=0;i<LAP;i++) headings.push(headings[i]+curve(i))
const mod = (x,n) => ((x%n)+n)%n
function fill(x,y,w,h,c){
  g.fillStyle=c
  g.fillRect(x,y,w,h)
}
function line(x,y,x2,y2,w,c){
  g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2)
  g.lineWidth=w;g.strokeStyle=c;g.stroke()
}
function glow(x,y,rx,ry,c){
  if(rx<.1 || ry<.1 || x+rx<0 || x-rx>W || y+ry<0 || y-ry>H)return
  g.save()
  g.translate(x,y);g.scale(rx,ry)
  const col=g.createRadialGradient(0,0,0,0,0,1)
  col.addColorStop(0,c);col.addColorStop(1,'transparent')
  fill(-1,-1,2,2,col)
  g.restore()
}
function gradient(y0,y1,stops){
  const grad=g.createLinearGradient(0,y0,0,y1)
  for(const [at,c] of stops)grad.addColorStop(at,c)
  return grad
}
export function resize(){
  const w=screen.clientWidth, h=screen.clientHeight
  if(!w || !h)return
  const scale=Math.min(devicePixelRatio || 1,1.5,maxWidth/w,maxHeight/h)*quality
  W=screen.width=Math.round(w*scale)
  H=screen.height=Math.round(h*scale)
  F=Math.min(H, W*.86)
  Y=Math.round(H*(W<H ? .371 : .4))
  screen.style.imageRendering='auto'
  g.imageSmoothingEnabled=true
  g.imageSmoothingQuality='low'
  camera=null
  // Bake one small, repeating asphalt texture instead of recalculating it per frame.
  const tile=document.createElement('canvas')
  tile.width=384;tile.height=320
  const ctx=tile.getContext('2d'), pixels=ctx.createImageData(tile.width,tile.height)
  for(let i=0;i<pixels.data.length;i+=4){
    const value=Math.random()>.71 ? 238 : 0
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value
    pixels.data[i+3]=Math.random()*17
  }
  ctx.putImageData(pixels,0,0)
  grain=g.createPattern(tile,'repeat')
}

// Source rectangles on the sheet: rear, then left turn. Mirror the latter for right.
// Tint the light body panels once for each paint. Preserve glass, lamps and rubber.
function carSprite(paint,turn){
  if(!sheet.naturalWidth)return null
  const key=paint*2+Number(turn)
  if(paintCache.has(key))return paintCache.get(key)
  const img=document.createElement('canvas')
  img.width=640;img.height=384
  const ctx=img.getContext('2d')
  ctx.imageSmoothingQuality='high'
  const rect=turn?[115,625,1050,629]:[122,3,1008,612]
  ctx.drawImage(sheet,...rect,0,0,img.width,img.height)
  if(paint){
    const pixels=ctx.getImageData(0,0,img.width,img.height)
    const data=pixels.data
    const rgb=colours[paint].slice(1).match(/../g).map(n=>parseInt(n,16))
    for(let i=0;i<data.length;i+=4){
      const v=(data[i]+data[i+1]+data[i+2])/3
      if(!data[i+3] || v<62 || data[i]-data[i+1]>68)continue
      const mix=clamp((v-62)/68,0,1)*clamp((255-v)/58,0,1)*.95
      for(let j=0;j<3;j++)data[i+j]=data[i+j]*(1-mix)+v*rgb[j]/215*mix
    }
    ctx.putImageData(pixels,0,0)
  }
  paintCache.set(key,img)
  return img
}
sheet.onload=()=>{carSprite(0,false);carSprite(0,true)}

function skyLine(s){
  const d=Math.floor(s)
  const yaw=headings[mod(d,LAP)]+headings[LAP]*Math.floor(d/LAP)+curve(d)*(s-d)
  const w=Math.max(Y*4.12,W),top=Y-w*.244
  const shift=mod(-yaw*F*.44-(w-W)*.46,2*w)-2*w
  fill(0,0,W,H,'#121932')
  if(sky.naturalWidth){
    for(let n=0;shift+n*w<W;n++){
      const x=shift+n*w
      if(x+w<0)continue
      g.save();g.translate(x+(n%2?w:0),top)
      if(n%2)g.scale(-1,1)
      g.drawImage(sky,0,0,w+.8,w/3);g.restore()
    }
  }
  fill(0,Y,W,H-Y,gradient(Y,Y+w*.09,[[0,'#0a0a1900'],[.9,'#111226e6'],[1,'#111226']]))
  fill(0,0,W,Y,gradient(0,Y,[[0,'#05091bd6'],[.6,'#130d2800'],[1,'#ff925715']]))
}

function lamp(x,y,p,side){
  if(x<W*-.25 || x>W*1.25)return
  const t=Math.max(.7,p*.105),high=y-p*7.5
  const tip=x-side*p*2.1
  line(x,y,x,high,t*1.5,'#0c0f18')
  line(x+t*.4,y,x+t*.4,high,t*.35,'#878098')
  line(x,high,tip,high-p*.37,t,'#10101e')
  const u=tip+side*p*.29,v=high-p*.31
  glow(u,v,p*2.15,p*2.15,'#ffb47e55')
  glow(u,v,p*.96,p*.4,'#ffd89dd9')
  line(tip,v,tip+side*.71*p,v,p*.12,'#fffad7')
}
function board(x,y,p,dir){
  line(x,y,x,y-p*2,p*.14,'#232435')
  const s=p*.87,cy=y-p*2.3
  fill(x-s,cy-s,2*s,2*s,'#111527')
  g.lineWidth=p*.035;g.strokeStyle='#efce91'
  g.strokeRect(x-s,cy-s,2*s,2*s)
  for(const i of [-.23,.29]){
    const cx=x+i*s*dir
    line(cx-.22*s*dir,cy-.53*s,cx+.13*s*dir,cy,s*.2,'#ffb85d')
    line(cx-.22*s*dir,cy+.53*s,cx+.13*s*dir,cy,s*.2,'#ffb85d')
  }
}
function gate(x,y,p){
  // Compact finish truss. Position the sign high enough to see the turn behind it.
  const w=9.57*p, top=y-7.55*p
  for(const side of [-1,1]){
    const at=x+side*w
    fill(at-p*.21,top,p*.42,y-top,'#202337')
    fill(at-p*.025,top,p*.05,y-top,'#fb9459')
  }
  fill(x-w,top,2*w,p*1.28,'#101225')
  for(const sign of [0,1.24])fill(x-w,top+sign*p,2*w,p*.04,'#ffac6c')
  for(const side of [-1,1]){
    for(let i=0;i<10;i++)for(let j=0;j<3;j++)if((i+j)%2)
      fill(x+side*(4.5+i*.3)*p-p*.15,top+(.18+j*.3)*p,p*.3,p*.3,'#e3efff')
  }
  g.fillStyle='#fff';g.font='italic '+Math.max(1,p*.86)+'px Russo'
  g.textAlign='center';g.fillText('N E O N   B A Y',x,top+.95*p)
}

function drawCar(c,x,y,p,player,self){
  const steer=player?camera.turn:c.dx
  const turning=Math.abs(steer)>5.8
  const car=carSprite(c.paint,turning)
  const gridScale=.82+.18*clamp(c.s/55,0,1)
  const w=p*carWidth*gridScale*(turning?1.04:1),h=w*(turning?.568:.595)
  if(x+w<0||x-w>W||!car)return
  g.save()
  if(!player&&Math.abs(c.s-self.s)<4&&Math.abs(c.x-self.x)<2.8)g.globalAlpha=.45
  // A small dark contact patch anchors the tyres and a wider shadow softens the edge.
  glow(x,y-h*.04,w*.72,w*.15,'#01030de6')
  glow(x,y-h*.013,w*.54,w*.058,'#03030aff')
  for(const side of [-1,1]){
    glow(x+w*side*.385,y,w*.175,w*.035,'#03040aea')
    glow(x+w*side*.288,y+w*.028,w*.122,w*.17,c.brake?'#f2152a86':'#fa1a3f36')
  }
  g.translate(x,y)
  if(turning&&steer>0)g.scale(-1,1)
  g.drawImage(car,-w/2,-h,w,h)
  if(w>22)for(const side of [-1,1]){
    const lampX=(side*.279+(turning?.064:0))*w
    glow(lampX,-h*.467,w*.19,w*.077,c.brake?'#ff2207ed':'#ff1c2369')
    if(c.brake)glow(lampX,-h*.467,w*.12,w*.02,'#ffebae')
    if(c.boost){
      const ex=(side*.233+(turning?.068:0))*w,ey=-h*.153
      const flame=w*(.13+.03*Math.sin(c.s*8))
      glow(ex,ey,w*.11,w*.115,'#30e2ffcf')
      glow(ex,ey+flame*.35,w*.04,flame,'#3f7affed')
      glow(ex,ey,w*.025,flame*.5,'white')
    }
  }
  g.restore()
  if(!player&&w>F*.048){
    const size=clamp(w*.098,Math.max(11,H*.0145),Math.max(16,H*.022))
    g.font='700 '+size+'px Space';g.textAlign='center'
    const width=g.measureText(c.name).width+size*1.45,top=y-h-2.25*size
    fill(x-width/2,top,width,size*1.55,'#06091bc4')
    fill(x-width/2,top,size*.22,size*1.55,colours[c.paint])
    g.fillStyle='white';g.fillText(c.name,x,top+size*1.1)
  }
}

// Draw a ribbon between two lateral offsets on the projected road.
function band(points,a,b,colour){
  g.beginPath()
  for(let i=0;i<points.length;i++){
    const r=points[i];g.lineTo(r.x+r.p*a,r.y)
  }
  for(let i=points.length-1;i>=0;i--){
    const r=points[i];g.lineTo(r.x+r.p*b,r.y)
  }
  g.closePath();g.fillStyle=colour;g.fill()
}
function road(me,project){
  const near=project(-3.55),far=project(282), path=[near]
  for(let z=0;z<282;z+=3)path.push(project(z))
  path.push(far)
  const asphalt=gradient(Y,H,[[0,'#685268'],[.11,'#4b4152'],[.39,'#302e3b'],[1,'#191b27']])
  band(path,-9.9,9.9,asphalt)
  for(let i=-3;i<=3;i+=2){
    const center=i*2.225
    for(const side of [-1,1]){
      const wheel=center+side*.85
      band(path,wheel-.28,wheel+.28,'#02021416')
      band(path,wheel-.12,wheel+.14,'#0808180a')
      band(path,wheel+.30,wheel+.315,'#eff5ff08')
    }
    band(path,center-.28,center+.28,'#ffcdac08')
  }
  // Lane markings are anchored to track distance. Their width shrinks towards the horizon.
  for(let z=-mod(me.s,12)-12;z<255;z+=12){
    if(z+4<-3.55)continue
    const pair=[project(Math.max(-3.55,z)),project(z+4)]
    for(const i of [-4.45,0,4.45])band(pair,i-.069,i+.069,'#d8d9e2bd')
  }
  for(const side of [-1,1]){
    band(path,8.38*side,8.51*side,'#f3daaa')
    band(path,9.02*side,9.78*side,'#101422')
  }
  for(let z=-mod(me.s,8)-8;z<222;z+=8){
    if(z+8<-3.55)continue
    const pair=[project(Math.max(-3.55,z)),project(z+8)]
    const split=project(Math.max(-3.55,z+4))
    for(const side of [-1,1]){
      band(pair,8.59*side,9.1*side,'#c2b7bb')
      band([pair[0],split],8.59*side,9.1*side,'#b62f44')
    }
  }
  const finish=LAP-mod(me.s,LAP)
  const gateZ=finish>LAP-4 ? finish-LAP : finish
  if(gateZ<195&&gateZ>-6&&me.s>12){
    for(let i=0;i<3;i++){
      const start=gateZ+i*.56
      if(start+.56<-3.55)continue
      const pair=[project(Math.max(-3.55,start)),project(start+.56)]
      for(let j=-15;j<15;j++)band(pair,j*.56,(j+1)*.56,(i+j)&1?'#edebed':'#171622')
    }
  }
  // Street lamps and headlights illuminate the track surface only.
  band(path,-9.48,9.48,'transparent')
  g.save();g.clip()
  for(let z=-mod(me.s,32);z<122;z+=32)if(z>-7){
    const pos=project(z)
    for(const side of [-1,1]){
      glow(pos.x+side*pos.p*7.3,pos.y,4.9*pos.p,1.2*pos.p,'#ffb66c51')
      glow(pos.x+side*pos.p*7.3,pos.y,.85*pos.p,3.2*pos.p,'#ffd8a323')
    }
  }
  const beam=project(8)
  for(const side of [-1,1]){
    glow(beam.x+(me.x+side*1.48)*beam.p,beam.y,4*beam.p,H*.111,'#dcf3ff27')
  }
  g.translate(0,mod(me.s*21,320))
  fill(0,Y-320,W,H-Y+320,grain)
  g.restore()
  band(path,-9.45,9.45,gradient(Y,Y+.16*H,[[0,'#ae849bbd'],[1,'#ee969600']]))
}

function railing(a,b,side){
  const x=a.x+side*9.67*a.p, x2=b.x+side*9.67*b.p
  const strip=(lo,hi,col)=>{
    g.fillStyle=col;g.beginPath()
    g.moveTo(x,a.y-a.p*lo);g.lineTo(x2,b.y-b.p*lo)
    g.lineTo(x2,b.y-b.p*hi);g.lineTo(x,a.y-a.p*hi)
    g.closePath();g.fill()
  }
  strip(0,.72,'#222333');strip(.05,.11,'#0d101d')
  strip(.17,.62,'#333646');strip(.62,.72,'#766576')
  strip(.73,.93,'#151527');strip(.92,.99,'#b3918e')
  fill(x-a.p*.045,a.y-1.03*a.p,a.p*.09,a.p,'#242030')
  fill(x-a.p*.072,a.y-.8*a.p,a.p*.144,a.p*.13,'#ffbe71')
  glow(x,a.y-.74*a.p,a.p*.35,a.p*.30,'#ff86297f')
}

const offset=new Float32Array(291)
export function render(me,cars){
  if(!W)return
  const now=performance.now(), dt=Math.min(.1,(now-lastTime)*.001)
  lastTime=now
  // Leave the HUD at native CSS resolution on a slower device.
  if(camera && !document.hidden && quality>.62 && H>510){
    slowFrames=dt>.042 ? slowFrames+1 : Math.max(0,slowFrames-1)
    if(slowFrames>=20){
      quality*=.78
      slowFrames=0
      resize()
    }
  }
  if(!camera)camera={x:me.x,turn:me.dx,boost:0}
  else {
    camera.x+=(me.x-camera.x)*(1-Math.exp(-dt*14))
    camera.turn+=(me.dx-camera.turn)*(1-Math.exp(-dt*16))
    camera.boost+=(Number(me.boost)-camera.boost)*(1-Math.exp(-dt*5))
  }
  const shake=me.wall&&me.v>15?Math.sin(me.s*3.4)*F*.003:0
  const eye=me.x*.66+camera.x*.20+camera.turn*.018
  const mid=W*.5+shake
  const focal=F*(1.045-.00075*me.v-.055*camera.boost)
  const height=(W<H?3.78:3.94)*H
  skyLine(me.s)
  let angle=0
  for(let i=1;i<=290;i++){
    angle+=curve(me.s+i)
    offset[i]=offset[i-1]+angle
  }
  function project(z){
    const k=clamp(z,0,289),i=Math.floor(k)
    const bend=offset[i]+(offset[i+1]-offset[i])*(k-i)
    const p=focal/(cam+z)
    return {z,p,x:mid+(bend-eye)*p,y:Y+height/(cam+z)}
  }
  road(me,project)
  const objects=[]
  for(let s=Math.ceil((me.s-8)/8)*8;s<me.s+266;s+=8){
    objects.push({z:s-me.s,s})
  }
  for(const c of cars)if(c!==me&&!c.out&&!c.time){
    let z=c.s-me.s
    z-=Math.round(z/LAP)*LAP
    if(z>-3&&z<208)objects.push({z,c})
  }
  objects.sort((a,b)=>b.z-a.z)
  for(const {z,c,s} of objects){
    const a=project(z),{p,x,y}=a
    if(c){drawCar(c,x+c.x*p,y,p,false,me);continue}
    const b=project(z+8),turn=curve(s+16)
    for(const side of [-1,1]){
      if(s%32===0)lamp(x+side*10.63*p,y,p,side)
      if(Math.abs(turn)>.003&&side*turn<0&&s%16===0)board(x+side*10.1*p,y,p,-side)
      railing(a,b,side)
    }
    if(s%LAP===0&&s>0)gate(x,y,p)
  }
  const px=mid+(me.x-eye)*focal/cam,py=Y+height/cam
  drawCar(me,px,py,focal/cam,true,me)
  if(me.wall)for(let n=0;n<26;n++){
    const f=Math.random(),x=px+Math.sign(me.x)*F*.155+F*.045*(Math.random()-.5),y=py+f*F*.12
    line(x,y,x+Math.random()*6-3,y+f*15,1.5,n%2?'#ffb450':'#fff7bf')
  }
  fill(0,H*.73,W,H*.27,gradient(H*.73,H,[[0,'#070b1700'],[1,'#0306149f']]))
  if(!sheet.naturalWidth){
    g.font=Math.round(H*.027)+'px Space';g.textAlign='center';g.fillStyle='#fff'
    g.fillText(sheet.complete?'Check assets/gt.png':'Loading car…',W/2,H*.76)
  }
}
