// Android WebView may stop a fling on touch and omit the click even when
// the tap is on a fixed control. Let normal clicks win and recover only a
// short, stationary, single-finger tap on that same control.
function watchPageTouches(main,layer){
 let lastScroll=-Infinity,held=null,pending=null
 const moving=()=>performance.now()-lastScroll<135
 function cancel(){pending=null}
 function hold(){
  cancel()
  held=main.scrollTop
  if(moving())main.classList.add('paused')
 }
 function release(){
  held=null
  main.classList.remove('paused')
 }
 main.addEventListener('scroll',()=>{
  if(held===null){lastScroll=performance.now();return}
  // A compositor may have queued several more fling frames before inert.
  const top=Math.min(held,main.scrollHeight-main.clientHeight)
  if(Math.abs(main.scrollTop-top)>.5){
   main.classList.add('paused')
   main.scrollTop=top
  }
 },{passive:true})
 document.addEventListener('pointerdown',e=>{
  cancel()
  if(!layer.hidden||!moving()||e.pointerType!=='touch'||!e.isPrimary||e.button!==0)return
  const button=e.target.closest('nav button,header button')
  if(button)pending={button,id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp}
 },true)
 document.addEventListener('pointermove',e=>{
  if(pending&&Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>5)cancel()
 },true)
 for(const event of ['contextmenu','pointercancel','click','visibilitychange'])document.addEventListener(event,cancel,true)
 document.addEventListener('pointerup',e=>{
  const tap=pending
  if(!tap||tap.id!==e.pointerId)return
  const {button,x,y,time}=tap
  if(e.timeStamp-time>350||Math.hypot(e.clientX-x,e.clientY-y)>5)return cancel()
  setTimeout(()=>{
   if(tap!==pending)return
   cancel()
   if(layer.hidden&&button.isConnected&&button.contains(document.elementFromPoint(x,y)))button.click()
  },40)
 },true)
 return {hold,release}
}
