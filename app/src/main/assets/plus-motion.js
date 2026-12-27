// Release hit testing in the completion microtask, before painting the
// last frame. The finish event can arrive a frame later. Keep it as a
// fallback for older WebViews, and ignore callbacks from interrupted runs.
function onSheetMotionEnd(track,done){
 const finish=()=>{
  if(track.onfinish!==finish||track.playState!=='finished')return
  track.onfinish=null
  done()
 }
 track.onfinish=finish
 track.finished?.then(finish,()=>{})
}

// Keep the action accessible within the dialog while the dock is inert.
function openFromPlus(trigger){
 if(unreadable!==null){go(0);toast(t('保留原始数据'));return}
 finishExit()
 layer.classList.add('from-plus')
 const button=layer.querySelector('.return-plus')
 button.setAttribute('aria-label',t('关闭'))
 if(!button.firstChild)button.innerHTML=icon('plus')
 trigger.setAttribute('aria-expanded','true')
 edit()
 origin=trigger
}
function togglePlus(){
 if(!layer.classList.contains('leaving'))return dismiss()
 // A tap during dismissal may reverse an untouched editor. Never revive
 // a submitted form, discarded draft, or nested picker.
 const form=sheet.querySelector('#number-form')
 if(form && form.dataset.original===JSON.stringify([...new FormData(form)])){
  layer.classList.remove('leaving')
  observeSheet()
  plusMotion.open()
 }else openFromPlus(dock.querySelector('.create'))
}

const plusMotion=(()=>{
 const isPlus=()=>layer.classList.contains('from-plus')
 let tracks=[]
 function reset(){
  for(const a of tracks){
   a.onfinish=null
   a.cancel()
  }
  tracks=[]
  layer.classList.remove('opening')
  sheet.style.removeProperty('height')
 }
 function clear(){
  reset()
  layer.classList.remove('from-plus')
  dock.querySelector('.create').setAttribute('aria-expanded','false')
 }
 function build(){
  // One uniformly scaled surface keeps the labels, clipping and form in
  // sync. CSS sets the pivot to the button centre at every viewport size.
  const timing={duration:335,fill:'both'}
  tracks=[
   sheet.animate([
    {transform:'scale(.105)',opacity:0,easing:'cubic-bezier(.23,.34,.56,.74)'},
    {transform:'scale(.51)',opacity:1,offset:.21,easing:'cubic-bezier(.26,.68,.35,1)'},
    {transform:'scale(1.004)',opacity:1,offset:.81,easing:'ease-in-out'},
    {transform:'scale(1)',opacity:1}
   ],timing),
   layer.querySelector('.return-plus svg').animate([
    {transform:'rotate(0) scale(.91)',easing:'cubic-bezier(.18,.65,.28,1)'},
    {transform:'rotate(12deg) scale(1.07)',offset:.42,easing:'cubic-bezier(.27,.8,.46,1)'},
    {transform:'none'}
   ],timing),
   layer.querySelector('.plus-shade').animate([
    {opacity:0,easing:'cubic-bezier(.18,.72,.22,1)'},{opacity:1,offset:.64},{opacity:1}
   ],timing),
   // Delay fine text until the card is large enough to read. The same
   // tracks run backwards on collapse, including on interrupted taps.
   ...[...sheet.children].map(node=>node.animate([
    {opacity:0,offset:0},{opacity:0,offset:.205,easing:'ease-out'},{opacity:1,offset:.49},{opacity:1}
   ],timing))
  ]
 }
 function open(){
  sheet.style.removeProperty('height')
  layer.classList.add('opening')
  if(!tracks.length)build()
  else for(const a of tracks){a.playbackRate=1;a.play()}
  onSheetMotionEnd(tracks[0],()=>{
   if(!layer.classList.contains('leaving'))layer.classList.remove('opening')
  })
 }
 function close(){
  // Retain the current size through adjustResize. A keyboard retracting
  // mid-flight must not stretch the shrinking card back to full height.
  sheet.style.height=sheet.offsetHeight+'px'
  layer.classList.remove('opening')
  if(!tracks.length){
   for(const a of sheet.getAnimations())a.cancel()
   build()
   for(const a of tracks)a.currentTime=a.effect.getTiming().duration
  }
  if(tracks[0].currentTime===0)return finishExit()
  for(const a of tracks){
   a.playbackRate=-1.42
   a.play()
  }
  onSheetMotionEnd(tracks[0],finishExit)
 }
 return {isPlus,open,close,clear,reset}
})()
