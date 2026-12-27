// The blur stays on the stationary shade. Only the card and its contents move.
// A transient background interpolates the old and new bounds during navigation,
// keeping text at its natural scale even for large changes in height.
const dialogMotion=(()=>{
 const ease='cubic-bezier(.22,.78,.2,1)'
 const surface=document.createElement('div')
 surface.className='dialog-surface'
 surface.setAttribute('aria-hidden','true')
 const shade=()=>layer.querySelector('.plus-shade')
 const swaps=[],content=[]
 let entrance=[],exit=[],heightTrack,resultTrack,route=0
 let startTransform='',pivot='',lastTap
 const stop=tracks=>{
  for(const a of tracks){a.onfinish=null;a.cancel()}
  tracks.length=0
 }
 function resetSwap(){
  stop(swaps)
  surface.remove()
  sheet.classList.remove('switching')
 }
 function clearResults(){
  if(heightTrack){heightTrack.onfinish=null;heightTrack.cancel();heightTrack=null}
  resultTrack?.cancel()
  resultTrack=null
 }
 function reset(){
  route++
  stop(entrance)
  sheet.classList.remove('arriving')
  stop(exit)
  stop(content)
  resetSwap()
  clearResults()
  sheet.style.removeProperty('transform-origin')
  sheet.style.removeProperty('height')
  sheet.style.removeProperty('width')
  sheet.style.removeProperty('top')
  sheet.style.removeProperty('left')
  sheet.style.removeProperty('position')
 }
 function current(){
  return (surface.isConnected?surface:sheet).getBoundingClientRect()
 }
 document.addEventListener('click',e=>{
  if(!e.target.closest('main button,header button'))return
  lastTap=e.target.closest('button')?.getBoundingClientRect()
  setTimeout(()=>lastTap=null,0)
 },true)
 function present(previous,back=false){
  const source=lastTap
  reset()
  if(previous&&plusMotion.isPlus())plusMotion.reset()
  if(!motionOK())return
  if(!previous&&plusMotion.isPlus())return plusMotion.open()
  if(previous){
   // Finish updating the month grid and restoring scroll before measuring.
   const ticket=route
   queueMicrotask(()=>{
    if(ticket===route&&!layer.hidden&&!layer.classList.contains('leaving'))swap(previous,back)
   })
   return
  }
  const search=sheet.classList.contains('searching')
  const box=sheet.getBoundingClientRect()
  const x=source?source.left+source.width/2-box.left:box.width/2
  const y=source?source.top+source.height/2-box.top:box.height/2
  const limit=(v,m)=>Math.min(.9*m,Math.max(.1*m,v))
  // Anchor to the actual circular action in both narrow and wide layouts.
  pivot=search?limit(x,box.width)+'px 22px':limit(x,box.width)+'px '+limit(y,box.height)+'px'
  sheet.style.transformOrigin=pivot
  startTransform=search?'translateY(-6px) scale(.936)':'scale(.923)'
  sheet.classList.add('arriving')
  entrance=[
   shade().animate({opacity:[0,1]},{duration:160,easing:ease}),
   sheet.animate({opacity:[0,1]},{duration:86,easing:ease}),
   sheet.animate([
    {transform:startTransform,easing:'cubic-bezier(.19,.64,.28,.97)'},
    {transform:'scale(1.002)',offset:.76,easing:'ease-out'},
    {transform:'none'}
   ],{duration:search?245:275})
  ]
  onSheetMotionEnd(entrance[2],()=>sheet.classList.remove('arriving'))
  // Give the surface a head start so its text never doubles up with the list.
  const ticket=route
  queueMicrotask(()=>{
   if(ticket!==route)return
   for(const el of sheet.children)content.push(el.animate([
    {opacity:0},{opacity:0,offset:.24,easing:'ease-out'},{opacity:1}
   ],{duration:175}))
  })
 }
 function swap(from,back,resizing=false){
  const to=sheet.getBoundingClientRect()
  if(!to.width||!to.height||!from.height)return
  const sx=from.width/to.width,sy=from.height/to.height
  const dx=from.x-to.x,dy=from.y-to.y
  const radius=parseFloat(getComputedStyle(sheet).borderTopLeftRadius)||26
  const timing={duration:230,easing:ease}
  surface.style.cssText='left:'+to.x+'px;top:'+to.y+'px;width:'+to.width+'px;height:'+to.height+'px;border-radius:'+radius+'px'
  layer.insertBefore(surface,sheet)
  sheet.classList.add('switching')
  // Keep the corner mask on its cached layer. Animating border radius here
  // forces WebView to repaint the entire shadow on every transition frame.
  const panel=surface.animate([
   {transform:'translate('+dx+'px,'+dy+'px) scale('+sx+','+sy+')'},
   {transform:'none'}
  ],timing)
  swaps.push(panel)
  // Move the leading edge with the surface. Cropping a stationary sheet
  // from the top would slice the search field and the back button in half.
  const crop=Math.max(0,(to.width-from.width)/2)
  const bottom=Math.max(0,to.height-from.height)
  const shift=dx+(from.width-to.width)/2
  const frame={transform:'translate('+shift+'px,'+dy+'px)'}
  const finish={transform:'none'}
  if(bottom||crop){
   frame.clipPath='inset(0px '+crop+'px '+bottom+'px round '+radius+'px)'
   finish.clipPath='inset(0px round '+radius+'px)'
  }
  swaps.push(sheet.animate([frame,finish],timing))
  const foot=sheet.querySelector('.sheet-foot')
  if(foot&&bottom){
   const pane=sheet.querySelector('.sheet-pane')
   swaps.push(pane.animate({clipPath:['inset(0 0 '+bottom+'px)','inset(0 0 0px)']},timing))
   swaps.push(foot.animate({transform:['translateY('+(-bottom)+'px)','none']},timing))
  }
  if(!resizing){
   for(const el of sheet.children){
    if(foot===el){
     content.push(el.animate({opacity:[.4,1]},timing))
    }else{
     content.push(el.animate([
      {opacity:.4,transform:'translateX('+(sheet.classList.contains('searching')?0:back?-7:7)+'px)'},
      {opacity:1,transform:'none'}
     ],{duration:195,easing:ease}))
    }
   }
  }
  onSheetMotionEnd(panel,resetSwap)
 }
 function close(){
  if(surface.isConnected){
   // A quick second back press can arrive while the shared card is moving.
   // Let it finish under a fade instead of jumping to its destination.
   exit.push(layer.animate({opacity:[1,0]},{duration:135,fill:'both',easing:'ease-out'}))
   onSheetMotionEnd(exit[0],finishExit)
   return
  }
  const transform=getComputedStyle(sheet).transform
  const opacity=getComputedStyle(sheet).opacity
  const dim=getComputedStyle(shade()).opacity
  const alpha=Array.from(sheet.children,el=>[el,getComputedStyle(el).opacity])
  // Freeze the layout rectangle before Android removes the keyboard.
  const box={x:sheet.offsetLeft,y:sheet.offsetTop,w:sheet.offsetWidth,h:sheet.offsetHeight}
  reset()
  Object.assign(sheet.style,{position:'fixed',left:box.x+'px',top:box.y+'px',
   width:box.w+'px',height:box.h+'px',transformOrigin:pivot||'center'})
  const timing={duration:165,fill:'both',easing:'cubic-bezier(.36,0,.5,1)'}
  exit=[sheet.animate([{transform,opacity},{transform:startTransform||'scale(.955)',opacity:0}],timing),
    shade().animate({opacity:[dim,0]},timing)]
  for(const [el,value] of alpha)exit.push(el.animate({opacity:[value,0]},{duration:120,fill:'both',easing:'ease-in'}))
  onSheetMotionEnd(exit[0],finishExit)
 }
 function resizeCard(before,scopeChange=false,pending=false){
  clearResults()
  if(!motionOK()||!before||surface.isConnected)return
  const after=sheet.offsetHeight
  const duration=185
  if(Math.abs(before-after)>1){
   heightTrack=sheet.animate({height:[before+'px',after+'px']},{duration,easing:ease})
   onSheetMotionEnd(heightTrack,()=>{heightTrack=null;syncSheet()})
  }
  if(scopeChange){
   resultTrack=$('#matches').animate([
    {opacity:.52,transform:'translateX('+(pending?9:-9)+'px)'},{opacity:1,transform:'none'}
   ],{duration,easing:ease})
  }
 }
 function viewport(){
  if(!surface.isConnected||layer.classList.contains('leaving'))return
  // A keyboard can fold away halfway through a search → detail transition.
  const from=current()
  resetSwap()
  if(!layer.hidden&&motionOK())swap(from,false,true)
 }
 return {present,close,reset,current,resizeCard,viewport}
})()
