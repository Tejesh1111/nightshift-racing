// Distances are in metres and time is in seconds. Both game modes use this simulation.
export const LAP = 1440, LAPS = 3, FINISH = LAP * LAPS, STEP = 1/60, LIMIT = 6
export const colours = ['#faf4ff','#ff558a','#41eff4','#ffca37','#a780ff','#8af057']
export const names = ['Pearl','Blaze','Frost','Solar','Violet','Lime']
export const clamp = (n,lo,hi) => Math.max(lo,Math.min(n,hi))
export const turns = [[86,235,0.007],[265,417,-0.0072],[457,550,0.0059],
  [566,688,-0.0083],[770,989,0.0069],[1050,1185,-0.0075],[1225,1340,0.0058]]
export function curve(s) {
  const d=(s%LAP+LAP)%LAP
  for (const [a,b,k] of turns) if(d>=a&&d<b) return k*Math.min(1,(d-a)/30,(b-d)/30)
  return 0
}
export function newCar(id,name,paint,slot) {
  return {id,name,paint,x:[-1.4,1.4,-4.2,4.2,-7,7][slot], s:0,
    v:0,dx:0,tank:1,boost:false,brake:false,wall:false,time:0,lapAt:0,best:0}
}
// Keys are a bit mask: gas, brake, left, right, turbo.
export function drive(c,keys,dt,now) {
  if(c.time || c.out) return
  const gas=keys&1, side=Number(!!(keys&8))-Number(!!(keys&4))
  c.brake=!!(keys&2)
  c.boost=!!(keys&16)&&!c.brake&&c.tank>0.006
  c.tank=clamp(c.tank+(c.boost?-0.32:keys&16?0:c.v>8&&!c.wall?0.058:0)*dt,0,1)
  const a=c.brake?-39:c.boost?32:gas?20-0.17*c.v:-11
  c.v=clamp(c.v+(c.v>68&&!c.boost?Math.min(a,-18):a)*dt,0,c.boost?88:Math.max(68,c.v))
  const thrust = side*(7+c.v*0.12)*Math.min(c.v/9,1)
  c.dx+=(thrust-c.dx)*Math.min(1,dt*10)
  const drift = curve(c.s)*c.v*c.v*0.28
  c.x+=(c.dx-drift)*dt
  c.wall=Math.abs(c.x)>=8.12
  if(c.wall) {
    c.x=clamp(c.x,-8.12,8.12)
    c.v=Math.max(0,c.v-Math.max(0,c.v-19)*dt*3.9)
    c.dx*=0.68
  } else if(Math.abs(c.x)>7.45) c.v*=1-dt*0.52
  const old=c.s
  c.s+=c.v*dt
  if(c.s>=LAP&&Math.floor(old/LAP)!==Math.floor(c.s/LAP)){
    const at=now-(c.s%LAP)/Math.max(0.01,c.v)
    c.best=Math.min(c.best||Infinity,at-c.lapAt)
    c.lapAt=at
    if(c.s>=FINISH){c.time=at;c.s=FINISH;c.boost=false}
  }
}
export function compare(a,b) {
  if(a.time&&b.time) return a.time-b.time
  if(!!a.out!==!!b.out) return a.out?1:-1
  return b.s-a.s
}
export function cpu(c,i,dt,now){
  if(c.time)return
  const lane = (i-3)*2.65+Math.sin(now*0.9+i*3)*1.6
  c.dx=clamp((lane-c.x)*2,-8,8)
  c.x+=c.dx*dt
  const target=67-i*2.1+3*Math.sin(i*13+now*.55)-Math.abs(curve(c.s+12))*770
  c.v+=clamp(target-c.v,-19*dt,16*dt)
  c.s+=c.v*dt
  if(c.s>=FINISH){c.time=now;c.s=FINISH}
}
