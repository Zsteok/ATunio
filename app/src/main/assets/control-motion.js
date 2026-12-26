// The hit box stays still. Only the glass, glyph and local finger light move.
// Keep at most one contact and its spring alive, even across a sheet change.
function watchControls(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const passive={passive:true,capture:true}
 let contact=null,frame=0,timer=0,consumed=null,tapTimer=0,lastSlide=-Infinity
 const clamp=(x,limit)=>Math.min(limit,Math.max(0,x))
 function clearLight(){
  cancelAnimationFrame(frame)
  frame=0
  clearTimeout(timer)
  if(!contact)return
  const {button,track}=contact
  if(contact.box){
   delete button.dataset.press
   for(const key of ['--spot-x','--spot-y','--pull-x','--pull-y'])button.style.removeProperty(key)
  }
  if(track)clearTrack(track)
  contact=null
 }
 function clearTrack(track){
  track.style.removeProperty('--thumb-x')
  track.style.removeProperty('--fill')
  track.classList.remove('sliding')
 }
 function light(){
  frame=0
  if(!contact||!contact.down)return
  const {button,box,x,y}=contact
  const u=x===undefined ? .5 : clamp((x-box.left)/box.width,1)
  const v=y===undefined ? .5 : clamp((y-box.top)/box.height,1)
  button.style.setProperty('--spot-x',(u*100).toFixed(1)+'%')
  button.style.setProperty('--spot-y',(v*100).toFixed(1)+'%')
  button.style.setProperty('--pull-x',((u-.5)*3.8).toFixed(2)+'px')
  button.style.setProperty('--pull-y',((v-.5)*3.8).toFixed(2)+'px')
 }
 function release(){
  if(!contact||!contact.down)return
  contact.down=false
  const {button,track}=contact
  if(track)clearTrack(track)
  if(!contact.box||reduced.matches||!button.isConnected)return clearLight()
  button.dataset.press='spring'
  timer=setTimeout(clearLight,420)
 }
 function reset(){
  clearTimeout(tapTimer)
  if(contact?.track&&contact.down)consumed=contact.button
  clearLight()
 }
 function reveal(){
  if(!contact?.down)return
  if(!contact.button.isConnected)return reset()
  contact.box=contact.button.getBoundingClientRect()
  light()
  contact.button.dataset.press='down'
 }
 function start(button,e){
  const track=e?.target.closest('.switch')
  const x=e?.clientX,y=e?.clientY
  contact={button,track,down:true,id:e?.pointerId,x,y,fromX:x,fromY:y}
  if(track){
   // Pan-y remains native. Capture the thumb, not the entire settings row.
   contact.travel=track.offsetWidth-track.offsetHeight
   contact.time=e.timeStamp
   contact.on=button.getAttribute('aria-checked')==='true'
   if(e.isTrusted)track.setPointerCapture(e.pointerId)
  }
  // Wait out the touch slop on scrollable content. A fling should neither
  // measure a row nor rasterize a highlight on its first frame.
  if(e?.pointerType==='touch'&&!track&&button.closest('main,.sheet-body'))timer=setTimeout(reveal,56)
  else reveal()
 }
 function move(e){
  const c=contact
  if(!c?.down||c.id!==e.pointerId)return
  const dx=e.clientX-c.fromX,dy=e.clientY-c.fromY
  if(c.track){
   if(Math.abs(dy)>32||(!c.sliding&&Math.abs(dy)>6&&Math.abs(dy)>Math.abs(dx)))return reset()
   if(c.sliding||Math.abs(dx)>5){
    c.sliding=true
    c.pos=clamp(dx+(c.on?c.travel:0),c.travel)
    c.track.classList.add('sliding')
    c.track.style.setProperty('--thumb-x',c.pos+'px')
    c.track.style.setProperty('--fill',String(c.pos/c.travel))
   }
  }else if(Math.abs(dx)>13||Math.abs(dy)>10){
   // Get the light off a list immediately when a touch turns into a fling.
   return reset()
  }
  c.x=e.clientX
  c.y=e.clientY
  if(c.box&&!frame)frame=requestAnimationFrame(light)
 }
 document.addEventListener('pointerdown',e=>{
  reset()
  if(!e.isPrimary||e.button!==0)return
  consumed=null
  const button=e.target.closest('button')
  if(!button||button.disabled||button.closest('[data-tab],[inert],.leaving,.opening'))return
  // WebView enlarges touch targets by snapping a tap in the gap to a
  // nearby icon. The original pointer coordinate is still unadjusted here.
  if(e.pointerType==='touch'&&button.closest('.tools')&&
     document.elementFromPoint(e.clientX,e.clientY)===button.parentElement){
   consumed=button.parentElement
   return
  }
  start(button,e)
 },passive)
 document.addEventListener('pointermove',move,passive)
 document.addEventListener('pointerup',e=>{
  if(!contact?.down||contact.id!==e.pointerId)return
  const c=contact
  if(c.track)move(e)
  if(c!==contact)return
  release()
  if(!c.sliding){
   // A fast horizontal drag can suppress the next compatibility click.
   // Give a normal click priority and only recover a stationary thumb tap.
   if(!c.track||e.pointerType!=='touch'||e.timeStamp-lastSlide>400||
      e.timeStamp-c.time>350||Math.hypot(c.x-c.fromX,c.y-c.fromY)>5)return
   tapTimer=setTimeout(()=>{
    if(c.button.contains(document.elementFromPoint(c.x,c.y))&&
       (c.button.getAttribute('aria-checked')==='true')===c.on){
     consumed=c.button
     c.button.click()
    }
   },40)
   return
  }
  lastSlide=e.timeStamp
  consumed=c.button
  // A full drag may produce no browser click. Commit through the existing
  // action once, only when the final position changes the original value.
  if(c.button.isConnected&&!c.button.closest('[inert]')&&
     (c.pos>c.travel/2)!==(c.button.getAttribute('aria-checked')==='true'))c.button.click()
 },passive)
 document.addEventListener('click',e=>{
  clearTimeout(tapTimer)
  if(consumed&&e.detail&&consumed.contains(e.target)){
   e.preventDefault()
   e.stopImmediatePropagation()
  }
 },true)
 for(const type of ['pointercancel','lostpointercapture']){
  document.addEventListener(type,e=>{
   if(contact?.down&&contact.id===e.pointerId)reset()
  },passive)
 }
 document.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||![' ','Enter'].includes(e.key))return
  const button=e.target.closest('button')
  if(!button||button.disabled||button.closest('[data-tab],[inert],.leaving,.opening'))return
  reset()
  start(button)
 },true)
 document.addEventListener('keyup',e=>{
  if(contact&&contact.id===undefined&&[' ','Enter'].includes(e.key))release()
 },true)
 window.addEventListener('blur',reset)
 document.addEventListener('visibilitychange',reset)
 document.addEventListener('contextmenu',reset,true)
 return {reset}
}
