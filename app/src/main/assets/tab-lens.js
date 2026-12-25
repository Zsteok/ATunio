// One spring-driven lens for the full lifetime of the navigation bar.
// The position uses tab units, so rotation never changes the active index.
function makeTabLens(rail){
 const tau=2*Math.PI
 const axis=value=>({value,speed:0})
 const pos=axis(0),lift=axis(0),flex=axis(0)
 let goal=0,restIndex=0,pressed=false,tracking=false,holdUntil=0
 let pitch=0,width=0,height=0,frame=0,last=0,velocity=0,accel=0,direction=0
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
 function spring(axis,target,period,damping,dt){
  const omega=tau/period
  const steps=Math.ceil(dt*240),h=dt/steps
  for(let i=0;i<steps;i++){
   axis.speed+=((target-axis.value)*omega*omega-2*damping*omega*axis.speed)*h
   axis.value+=axis.speed*h
  }
  if(Math.abs(target-axis.value)<.0005&&Math.abs(axis.speed)<.005){
   axis.value=target
   axis.speed=0
  }
 }
 function draw(){
  const up=clamp(lift.value,0,1)
  const f=flex.value*up
  // Anchor the leading edge. On deceleration the tail catches up.
  const stretch=f*(f>0 ? .15 : .25)
  const w=(width+16*up)*(1+stretch)
  const h=(height+16*up)*(1-f*(f>0 ? .25 : .15))
  const x=4+pos.value*pitch+(width-w)/2-direction*stretch*width/2
  const y=4+(height-h)/2
  const set=(key,n,unit='')=>rail.style.setProperty('--'+key,n.toFixed(4)+unit)
  set('lx',x,'px')
  set('ly',y,'px')
  set('lw',w,'px')
  set('lh',h,'px')
  set('sx',w/width)
  set('sy',h/height)
  set('up',up)
 }
 function size(){
  const tab=rail.querySelector('[data-tab="1"]')
  if(!tab)return
  pitch=tab.getBoundingClientRect().width
  if(!pitch)return
  height=rail.offsetHeight-8
  const gap=parseFloat(getComputedStyle(rail).getPropertyValue('--gap'))
  width=pitch+2*(gap-4)
  rail.style.setProperty('--rest-w',width+'px')
  rail.style.setProperty('--rest-h',height+'px')
  draw()
 }
 function settle(){
  cancelAnimationFrame(frame)
  frame=last=velocity=accel=direction=holdUntil=0
  pos.value=goal
  pos.speed=lift.value=lift.speed=flex.value=flex.speed=0
  draw()
 }
 function tick(now){
  const dt=clamp((now-last)*.001,1/240,1/24)
  last=now
  // A stationary hold settles back to the page that is actually visible.
  // Only an active horizontal drag should keep the lens raised.
  const up=tracking||now<holdUntil
  if(pressed&&!up)goal=restIndex
  const old=pos.value
  if(tracking){
   pos.value=goal
   pos.speed=0
  }else spring(pos,goal,.32,.84,dt)
  spring(lift,up?1:0,.25,1,dt)
  // Motion sampling is normalized to 120 Hz; use change in speed, not
  // signed acceleration, to keep left and right gestures symmetric.
  const weight=1-Math.pow(.7,120*dt)
  const v=velocity+((pos.value-old)*pitch/dt-velocity)*weight
  accel+=((Math.abs(v)-Math.abs(velocity))/dt-accel)*weight
  velocity=v
  if(Math.abs(v)>3)direction=Math.sign(v)
  spring(flex,up&&Math.abs(accel)>1 ? Math.tanh(accel/2500) : 0,.5,up ? .9 : 1,dt)
  draw()
  frame=0
  const moving=pos.value!==goal||lift.value!==(up?1:0)||flex.value!==0
  if(moving||Math.abs(velocity)>1||Math.abs(accel)>1||(!tracking&&up))schedule()
  else last=0
 }
 function schedule(){
  if(reduced.matches)return settle()
  if(frame)return
  if(!last)last=performance.now()
  frame=requestAnimationFrame(tick)
 }
 reduced.addEventListener('change',settle)
 new ResizeObserver(size).observe(rail)
 return {
  mount(index){
   goal=index
   pressed=tracking=false
   size()
   settle()
  },
  press(index,current){
   restIndex=current
   pressed=true
   holdUntil=performance.now()+220
   goal=reduced.matches?current:index
   schedule()
  },
  drag(index){
   tracking=true
   goal=clamp(index,0,3)
   schedule()
  },
  release(index,cancel){
   pressed=tracking=false
   goal=index
   if(cancel)holdUntil=0
   schedule()
  },
  select(index){
   if(goal===index)return
   goal=index
   if(!pressed)holdUntil=performance.now()+220
   schedule()
  }
 }
}
