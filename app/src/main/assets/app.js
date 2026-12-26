const $=s=>document.querySelector(s),main=$('main'),sheet=$('section'),native=window.Native
const paths={
...glyphs,
bell:'M5 10a7 7 0 0 1 14 0c0 5 2 6 2 8H3c0-2 2-3 2-8M10 21q2 2 4 0',
plus:'M12 5v14M5 12h14',
home:'M3 10l9-7 9 7v10H3zM9 20v-7h6v7',
cal:'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M8 15h2M14 15h2',
set:'M3 7h4m6 0h8M3 17h9m6 0h3M7 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0M12 17a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
sim:'M5 5q0-2 2-2h7l5 5v11q0 2-2 2H7q-2 0-2-2zM9 11h6v6H9zM12 11v6M9 14h6',
x:'M6 6l12 12M6 18L18 6',sort:'M7 4v16l-4-4M17 20V4l4 4',
history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2',
more:'M9 6l6 6-6 6',check:'M4 12l5 5L20 6'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
const getPlans=()=>[['giffgaff',180,30,t('发短信、打电话、使用流量或充值')],['Vodafone DE',90,14,t('拨打付费电话、发短信或充值')],['ClubSIM',180,14,t('发短信、打电话或使用流量')],['One NZ',360,30,t('充值')],['Google Voice',90,14,t('主动拨打电话或发短信')],['Talkatone',30,7,t('在应用内外呼或发短信')]]
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const today=()=>{let d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
const shift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
const due=c=>shift(c.last_action_date,c.cycle_days),start=c=>shift(due(c),-c.remind_days),days=c=>(Date.parse(due(c))-Date.parse(today()))/86400000
const md=d=>fmtDate(d,{month:'short',day:'numeric'}),uid=()=>Date.now()+'-'+Math.random().toString(36).slice(2)
let unreadable=null
let cards=loadCards(),page=0,sort=Number(localStorage.sort==='1'),undo,timer,callback,mask=localStorage.mask!=='no'
let reminderMinute=native?.reminderMinute?.()??Number(localStorage.reminderMinute??540)
if(!Number.isInteger(reminderMinute)||reminderMinute<0||reminderMinute>=1440)reminderMinute=540
function toast(s,reverse){
 clearTimeout(timer);let o=$('output');o.hidden=false;o.innerHTML=esc(s)+(reverse?'<button onclick="revert()">' + t('撤销') + '</button>':'')
 timer=setTimeout(()=>o.hidden=true,4800)
}
const layer=$('aside')
const pageTouches=watchPageTouches(main,layer)
const controls=watchControls()
const motionOK=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches && !!sheet.animate
function finishExit(){
 if(!layer.classList.contains('leaving'))return
 // A captured root cannot be hit-tested. Retire its snapshot before the
 // controls under the sheet become available, including on rapid reopen.
 transition?.skipTransition()
 transition=null
 layer.hidden=true
 clearSearchRoom()
 viewBlocks.pause($('.sheet-body'))
 dialogMotion.reset()
 if(plusMotion.isPlus())plusMotion.clear()
 layer.classList.remove('leaving','searching')
 sheet.replaceChildren()
 sheet.classList.remove('editor','prompt','searching','nested')
 releaseFocus()
 if(pendingInbox)queueMicrotask(showPendingInbox)
}
function exitDialog(){
 const animate=motionOK()
 // Read the card bounds before changing the hit testing of every child.
 // The add animation can finish synchronously and needs the flag first.
 if(animate&&!plusMotion.isPlus())dialogMotion.close()
 layer.classList.add('leaving')
 if(!animate)return finishExit()
 if(plusMotion.isPlus()){
  dialogMotion.reset()
  plusMotion.close()
 }
}
function setSheetMode(editor,prompt,searching){
 sheet.classList.toggle('editor',editor)
 sheet.classList.toggle('prompt',prompt)
 sheet.classList.toggle('searching',searching)
 sheet.classList.toggle('nested',stack.length>0)
 layer.classList.toggle('searching',searching)
}
function currentPlan(){
 const fields=$('#number-form').elements
 return getPlans().findIndex(([name,cycle])=>fields.carrier.value===name&&+fields.cycle_days.value===cycle)
}
function presetPicker(){
 const selected=currentPlan(),options=[[t('自定义')],...getPlans()]
 show(t('运营商预设'),options.map(([name,n],i)=>
  `<button class="line" aria-pressed="${selected===i-1}" onclick="pickPlan(${i-1})">${esc(name)}<span>${n?durationText(n)+' ':''}${selected===i-1?icon('check'):''}</span></button>`
 ).join(''))
}
function pickPlan(i){
 dismiss()
 // Reselecting an item must never reset a hand-edited reminder or method.
 if(i===currentPlan())return
 const form=$('#number-form'),fields=form.elements
 const plan=getPlans()[i]||['',90,14,'']
 if(fields.namedItem('name').value===fields.carrier.value)fields.namedItem('name').value=''
 for(const [j,key] of ['carrier','cycle_days','remind_days','action'].entries())fields[key].value=plan[j]
 form.dispatchEvent(new Event('input'))
}
let shownMonth,selectedDate
function datePicker(){
 selectedDate=$('form').elements.last_action_date.value||today()
 shownMonth=selectedDate.slice(0,7)
 show(t('上次保号日期'),'<div id="month"></div>','','',()=>drawMonth(false))
}
function moveMonth(step){
 const before=sheet.offsetHeight
 const d=new Date(shownMonth+'-01T00:00:00Z')
 d.setUTCMonth(d.getUTCMonth()+step)
 shownMonth=d.toISOString().slice(0,7)
 drawMonth()
 animateMonth($('.dates'),step)
 dialogMotion.resizeCard(before)
}
function drawMonth(sync=true){
 const [y,m]=shownMonth.split('-').map(Number),now=today()
 const offset=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7
 const count=new Date(Date.UTC(y,m,0)).getUTCDate()
 let cells=Array.from({length:7},(_,i)=>fmtDate('2024-01-0'+(i+1),{weekday:'narrow'})).map(x=>'<span>'+x+'</span>').join('')+'<i></i>'.repeat(offset)
 for(let i=1;i<=count;i++){
  const date=shownMonth+'-'+String(i).padStart(2,'0')
  cells+=`<button class="${date===now?'today':''}" aria-label="${date}" aria-pressed="${date===selectedDate}" ${date>now?'disabled':''} onclick="chooseDate('${date}')">${i}</button>`
 }
 $('#month').innerHTML=`<div class="month-row"><button aria-label="${t('上月')}" onclick="moveMonth(-1)" ${shownMonth==='1900-01'?'disabled':''}>${icon('more')}</button><button onclick="yearList()">${fmtDate(shownMonth+'-01',{year:'numeric',month:'short'})}${icon('more')}</button><button aria-label="${t('下月')}" onclick="moveMonth(1)" ${shownMonth>=now.slice(0,7)?'disabled':''}>${icon('more')}</button></div><div class="dates">${cells}</div><button class="big" onclick="chooseDate(today())">${t('今天')}</button>`
 if(sync)syncSheet()
}
function yearList(){
 let buttons=''
 for(let y=Number(today().slice(0,4));y>=1900;y--)buttons+=`<button class="${shownMonth.startsWith(y)?'primary':''}" onclick="chooseYear(${y})">${y}</button>`
 show(t('选择年份'),'<div class="years">'+buttons+'</div>')
 const scroller=$('.sheet-body')
 scroller.scrollTop=Math.max(0,$('.years .primary').offsetTop-scroller.clientHeight/2)
}
function chooseYear(y){
 dismiss()
 shownMonth=[y+shownMonth.slice(4),today().slice(0,7)].sort()[0]
 drawMonth()
}
function chooseDate(d){
 dismiss()
 $('form').dataset.autoDate='no'
 $('form').elements.last_action_date.value=d
 $('#dateValue').textContent=fmtDate(d)
 $('form').elements.last_action_date.dispatchEvent(new Event('input',{bubbles:true}))
}

// Keep one lens mounted across renders, so its movement survives a tab switch.
const dock=$('nav')
const lens=makeTabLens(dock)
let drag=null,blockTap=false
// Only the glyphs animate. The tab rail and hit targets retain their geometry.
function tabGlyph(i){
 const svg=icon(['home','cal','history','set'][i])
 const parts=[
  '<path class="roof" d="M2.4 10.8 L10.6 4 Q12 2.8 13.4 4 L21.6 10.8"/><path d="M4.5 9.2V18.2Q4.5 20.6 6.9 20.6H17.1Q19.5 20.6 19.5 18.2V9.2"/><path class="door" pathLength="1" d="M9.3 20.5V14.9Q9.3 13.2 11 13.2H13Q14.7 13.2 14.7 14.9V20.5"/>',
  '<path d="M3 5h18v16H3zM3 10h18M8 3v4M16 3v4"/><path class="dates-mark" d="M8 15h2M14 15h2"/><path class="tick" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" d="M8.5 15l2.5 2.5 4.8-5"/>',
  '<rect x="4.25" y="2.9" width="15.5" height="18.2" rx="3.6"/><path class="entry" d="M8.3 8.1H15.7"/><path class="entry" d="M8.3 12H15.7"/><path class="entry" d="M8.3 15.9H13.2"/>',
  '<path class="upper" d="M3 7H7M13 7H21"/><path class="lower" d="M3 17H12M18 17H21"/><circle class="left-knob" cx="10" cy="7" r="3"/><circle class="right-knob" cx="15" cy="17" r="3"/>'
 ]
 return svg.replace(/<path .*?\/>/,parts[i])
}
function playGlyph(i){
 if(!motionOK())return
 const svg=dock.querySelector('[data-ink="'+i+'"] svg')
 if(!svg)return
 if((i===0||i===2)&&svg.getAnimations({subtree:true}).some(a=>!a.transitionProperty&&a.playState==='running'))return
 for(const a of svg.getAnimations({subtree:true}))if(!a.transitionProperty)a.cancel()
 const play=(selector,frames,duration=440)=>{
  const target=selector?svg.querySelector(selector):svg
  target.animate(frames,{duration,easing:'cubic-bezier(.26,.62,.36,1)'})
 }
 if(i===0){
  // Flex the roof around the two wall joints, then trace the doorway.
  const roof=svg.querySelector('.roof')
  const rest='path("'+roof.getAttribute('d')+'")'
  roof.animate([
   {d:rest,easing:'ease-in-out'},
   {d:'path("M2 10.8 L10.6 5 Q12 4 13.4 5 L22 10.8")',offset:.2,easing:'cubic-bezier(.25,0,.22,1)'},
   {d:'path("M2.7 10.9 L10.6 2.3 Q12 .9 13.4 2.3 L21.3 10.9")',offset:.54,easing:'cubic-bezier(.34,0,.23,1)'},
   {d:rest}
  ],{duration:540})
  svg.querySelector('.door').animate([
   {strokeDashoffset:'0',easing:'ease-in-out'},
   {strokeDashoffset:'1',offset:.36,easing:'cubic-bezier(.28,0,.2,1)'},
   {strokeDashoffset:'0'}
  ],{duration:540})
 }else if(i===1){
  play(null,{transform:['none','perspective(80px) rotateX(-28deg) scale(.94)','perspective(80px) rotateX(12deg) scale(1.06)','none']},360)
  play('.dates-mark',{opacity:[1,0,0,1],offset:[0,.12,.87,1]},670)
  play('.tick',{strokeDashoffset:['1','1','0','0','-1'],offset:[0,.12,.48,.76,1]},670)
 }else if(i===2){
  // Keep the page still. Reveal each line from its own left endpoint.
  svg.querySelectorAll('.entry').forEach((line,k)=>{
   line.animate([
    {transform:'scaleX(1)',opacity:1,easing:'ease-in-out'},
    {transform:'scaleX(.14)',opacity:.36,offset:.32,easing:'cubic-bezier(.21,.62,.25,1)'},
    {transform:'scaleX(1)',opacity:1}
   ],{duration:415,delay:k*72})
  })
 }else if(i===3){
  for(const [side,dir,track,x,y] of [['left',1,'upper',10,7],['right',-1,'lower',15,17]]){
   const pos=[0,dir*5,dir*-.8,0]
   play('.'+side+'-knob',{transform:pos.map(v=>'translateX('+v+'px)')},520)
   play('.'+track,{d:pos.map(v=>`path("M3 ${y}H${x+v-3}M${x+v+3} ${y}H21")`)},520)
  }
 }
}


function syncDock(){
 if(!dock.children.length){
  const labels=[t('首页'),t('日程'),t('记录'),t('设置')]
  const contents=labels.map((s,i)=>tabGlyph(i)+'<span>'+esc(s)+'</span>')
  dock.innerHTML='<i aria-hidden="true" class="lens"></i>'+
   '<div class="tabs">'+contents.map((s,i)=>'<button data-tab="'+i+'">'+s+'</button>').join('')+'</div>'+
   '<div class="chosen" aria-hidden="true">'+contents.map((s,i)=>'<div class="ink" data-ink="'+i+'">'+s+'</div>').join('')+'</div>'+
   '<button class="create" aria-haspopup="dialog" aria-label="'+t("添加号码")+'" aria-expanded="false" onclick="openFromPlus(this)">'+icon('plus')+'</button>'
  if(plusMotion.isPlus())dock.querySelector('.create').setAttribute('aria-expanded','true')
  lens.mount(page)
 }
 dock.querySelectorAll('[data-tab]').forEach((el,i)=>el.setAttribute('aria-current',page===i?'page':'false'))
 if(!drag)lens.select(page)
}
function selectTab(index){
 $('output').hidden=true
 playGlyph(index)
 if(index===page){
  lens.select(index)
  main.scrollTo({top:0,behavior:motionOK()?'smooth':'instant'})
 }else go(index)
}
dock.addEventListener('click',e=>{
 const item=e.target.closest('[data-tab]')
 if(!item||!layer.hidden)return
 if(blockTap&&e.detail){blockTap=false;return}
 selectTab(+item.dataset.tab)
})
dock.addEventListener('pointerdown',e=>{
 const item=e.target.closest('[data-tab]')
 if(!item||!layer.hidden||!e.isPrimary||e.button!==0)return
 const second=dock.querySelector('[data-tab="1"]').getBoundingClientRect()
 blockTap=false
 drag={origin:+item.dataset.tab,id:e.pointerId,x:e.clientX,y:e.clientY,start:second.left-second.width/2,w:second.width,index:+item.dataset.tab,moving:false}
 item.setPointerCapture(e.pointerId)
 dock.classList.add('held')
 lens.press(drag.index,page)
})
dock.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return
 if(!drag.moving&&Math.abs(e.clientX-drag.x)<6)return
 drag.moving=true
 dock.classList.add('tracking')
 drag.index=Math.max(0,Math.min(3,Math.round((e.clientX-drag.start)/drag.w)))
 lens.drag(drag.origin+(e.clientX-drag.x)/drag.w)
})
// A notification can open while the dock still owns a captured finger.
// Discard that gesture even if the dialog closes before the finger lifts.
function cancelTabDrag(){
 if(!drag)return
 drag=null
 blockTap=true
 dock.classList.remove('tracking','held')
 lens.mount(page)
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)cancelTabDrag()
})
function releaseLens(e){
 if(!drag||e.pointerId!==drag.id)return
 const state=drag
 drag=null
 dock.classList.remove('tracking','held')
 const cancel=e.type!=='pointerup'||Math.abs(e.clientY-state.y)>62
 // Android may suppress click after a long press. Only a drag can
 // commit on pointerup. A tap selects its tab in the click handler.
 lens.release(cancel||!state.moving?page:state.index,cancel)
 if(cancel||state.moving){
  blockTap=true
  if(!cancel)selectTab(state.index)
 }
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])dock.addEventListener(event,releaseLens)


const stack=[]
let origin=null,originRing=false
function closeSheet(){
 controls.reset()
 if(layer.hidden||layer.classList.contains('leaving'))return
 sheetObserver.disconnect()
 stack.length=0
 exitDialog()
}
function releaseFocus(){
 pageTouches.release()
 $('header').inert=main.inert=dock.inert=false
 const target=origin
 origin=null
 if(!target?.isConnected)return
 // WebView can carry the input's focus-visible state back to a tapped
 // control. Restore focus, but only restore a ring if it was there before.
 if(!originRing&&target.matches('button')){
  target.classList.add('touch-return')
  target.addEventListener('blur',()=>target.classList.remove('touch-return'),{once:true})
 }
 target.focus({preventScroll:true})
}
function dismiss(){
 controls.reset()
 if(layer.hidden||layer.classList.contains('leaving'))return
 const form=sheet.querySelector('#number-form')
 if(form && form.dataset.original!==JSON.stringify([...new FormData(form)])){
   show(t('放弃修改标题'),'<p>' + t('放弃修改提示') + '</p><button class="big primary" onclick="dismiss()">' + t('继续编辑') + '</button><button class="big discard" onclick="stack.pop();dismiss()">' + t('放弃修改') + '</button>')
   return
 }
 if(!stack.length)return closeSheet()
 const previous=dialogMotion.current()
 const last=stack.pop()
 setSheetMode(last.editor,last.prompt,last.searching)
 viewBlocks.pause($('.sheet-body'))
 sheet.replaceChildren(...last.nodes)
 if(last.day!==today())refreshDialogDay()
 const wheels=sheet.querySelectorAll('.wheel')
 wheels.forEach((w,i)=>w.scrollTop=last.wheels[i])
 const body=$('.sheet-body')
 body.scrollTop=last.scroll
 viewBlocks.resume(body)
 callback=last.callback
 observeSheet()
 $('#dialog-title').focus({preventScroll:true})
 if($('#number-form'))previewDates()
 dialogMotion.present(previous,true)
}
function show(title,body,footer='',type='',populate){
 controls.reset()
 finishExit()
 $('output').hidden=true
 const previous=layer.hidden?null:dialogMotion.current()
 if(previous){
   stack.push({searching:sheet.classList.contains('searching'),nodes:[...sheet.childNodes],day:today(),wheels:[...sheet.querySelectorAll('.wheel')].map(w=>w.scrollTop),scroll:$('.sheet-body').scrollTop,editor:sheet.classList.contains('editor'),prompt:sheet.classList.contains('prompt'),callback})
 }else{
  cancelTabDrag()
  pageMotion?.cancel()
  pageTouches.hold()
  origin=document.activeElement
  originRing=!!origin?.matches('button:focus-visible:not(.touch-return)')
 }
 $('header').inert=main.inert=$('nav').inert=true
 setSheetMode(!!footer,body.startsWith('<p>'),type==='search')
 if(type==='search')prepareSearch()
 else clearSearchRoom()
 const nested=stack.length>0
 viewBlocks.pause($('.sheet-body'))
 sheet.innerHTML='<div class="between sheet-head"><h2 id="dialog-title" tabindex="-1">'+esc(title)+'</h2><button type="button" class="round glass" aria-label="'+t(nested?'返回':'关闭')+'" onclick="dismiss()">'+icon(nested?'previous':'x')+'</button></div><div class="sheet-pane"><div class="sheet-body" tabindex="-1">'+body+'</div><div class="edge top" aria-hidden="true"></div><div class="edge bottom" aria-hidden="true"></div></div>'+footer
 populate?.()
 $('aside').hidden=false
 observeSheet()
 $(type==='search'?'#query':'#dialog-title').focus({preventScroll:true})
 dialogMotion.present(previous)
}
function ask(title,body,label,fn){
 const message=esc(body).replace(/\d{1,4}[年月日]/g,part=>'<span class="date-part">'+part+'</span>')
 show(title,'<p>'+message+'</p><button class="big primary" onclick="callback()">'+label+'</button><button class="big" onclick="dismiss()">' + t('取消') + '</button>')
 callback=fn
}
document.addEventListener('keydown',e=>{
 if(e.target?.matches?.('button.touch-return'))e.target.classList.remove('touch-return')
 if(e.key==='Escape'&&!$('aside').hidden){e.preventDefault();dismiss()}
})
// Keep the soft keyboard in place while returning to the add button.
// Otherwise its resize can move the target out from under the pointer.
layer.addEventListener('mousedown',e=>{
 if(e.target.closest('.return-plus,.sheet-head button,.plus-shade,.find-tools button'))e.preventDefault()
})
// A key held during the exit must not submit the draft twice or edit it
// while it is no longer visible. Leave the floating toggle available.
for(const event of ['keydown','beforeinput','click'])sheet.addEventListener(event,e=>{
 if(layer.classList.contains('leaving')){
  e.preventDefault()
  e.stopImmediatePropagation()
 }
},true)
function keepVisible(){
 const el=document.activeElement
 if(el?.id==='query')return
 if(!el?.matches('input,textarea,select'))return
 const scroller=$('.sheet-body')
 if(!scroller)return
 if(layer.classList.contains('leaving'))return
 const box=scroller.getBoundingClientRect(),field=el.getBoundingClientRect()
 const error=el.hasAttribute('aria-invalid')?scroller.querySelector('.error'):null
 const bottom=error?error.getBoundingClientRect().bottom:field.bottom
 const height=bottom-field.top
 const inset=Math.max(0,Math.min(14,(box.height-height)/2))
 const down=bottom-box.bottom+inset,up=field.top-box.top-inset
 // A focus change should only scroll the form by the part that is clipped.
 if(up<-.5||height>box.height)scroller.scrollTop+=up
 else if(down>.5)scroller.scrollTop+=down
}
let focusFrame=0,keyboardPx=0,keyboardHeight=0,searchTimeout
function clearSearchRoom(){
 clearTimeout(searchTimeout)
 layer.classList.remove('expect-keyboard')
 layer.style.removeProperty('--search-room')
}
function prepareSearch(){
 // A focused search immediately requests the Android keyboard. Avoid
 // rasterizing a tall result card only to crop it on the following frame.
 if(!native||keyboardPx||innerHeight<=500)return
 const room=keyboardHeight?innerHeight-keyboardHeight-24:Math.round(innerHeight*.575)
 layer.style.setProperty('--search-room',Math.min(654,Math.max(220,room))+'px')
 layer.classList.add('expect-keyboard')
 // Physical keyboards and floating IMEs may not send a bottom inset.
 searchTimeout=setTimeout(clearSearchRoom,380)
}
function scheduleField(){
 if(!layer.hidden&&!focusFrame)focusFrame=requestAnimationFrame(()=>{
  focusFrame=0
  keepVisible()
 })
}
function setKeyboardInset(px){
 keyboardPx=Math.max(0,Number(px)||0)
 const inset=Math.min(innerHeight,Math.round(keyboardPx/(devicePixelRatio||1)))
 if(inset)keyboardHeight=inset
 clearSearchRoom()
 const visible=innerHeight-inset
 layer.classList.toggle('shallow',visible<230)
 if(layer.classList.contains('searching'))refreshSearchHint()
 layer.style.bottom=inset?inset+'px':''
 layer.classList.toggle('compact',!!inset&&visible<=500)
 layer.classList.toggle('short',!!inset&&visible<=325)
 dialogMotion.viewport()
 scheduleField()
}
layer.classList.toggle('shallow',innerHeight<230)
window.visualViewport?.addEventListener('resize',scheduleField)
window.addEventListener('resize',()=>setKeyboardInset(keyboardPx))
sheet.addEventListener('focusin',scheduleField)

function syncReminders(){
 if(!native?.sync||unreadable!==null)return true
 try{
  native.sync(JSON.stringify(cards.map(start)))
  localStorage.removeItem('pendingSync')
  return true
 }catch{return false}
}
function save(next,msg,rev=true,recover=false){
 if(unreadable!==null&&!recover){toast(t('保留原始数据'));return false}
 try{
  const json=JSON.stringify(next)
  if(next.length>CARD_LIMIT||new Blob([json]).size>2000000)throw Error()
  // A process exit between saving and updating Android must be recoverable.
  if(native?.sync)localStorage.pendingSync='1'
  localStorage.atunio=json
 }catch{toast(t('本地空间不足，请先备份'));return false}
 unreadable=null
 undo=rev?cards:null
 cards=next
 const synced=syncReminders()
 closeSheet()
 // Settings have no record list. Preserve all controls when importing or
 // adding from this tab; only the search and notification indicators change.
 if(page===3)refreshToolbar(cards)
 else render()
 toast(synced?msg:t('提醒稍后同步'),rev)
 return true
}
function revert(){if(undo)save(undo,t('已撤销'),false)}
function goBack(){if(layer.classList.contains('leaving'))return;if(!$('aside').hidden)dismiss();else if(page)go(0);else native?.leave()}
let pageMotion
function go(n){
 controls.reset()
 cancelTabDrag()
 pageTouches.release()
 const previous=page
 const switching=n!==page&&layer.hidden
 if(n===1&&page!==1)resetCalendar()
 if(previous!==n)$('output').hidden=true
 page=n
 closeSheet()
 main.scrollTop=0
 render(true)
 pageMotion?.cancel()
 if(switching&&motionOK()){
  pageMotion=main.animate([
   {opacity:.78,transform:'translateX('+(n>previous?11:-11)+'px)'},
   {opacity:1,transform:'none'}
  ],{duration:205,easing:'cubic-bezier(.22,.77,.24,1)'})
 }
}
const phone=c=>c.phone?(mask?'•••• '+(asDigits(c.phone)||c.phone).slice(-4):c.phone):durationText(c.cycle_days)
const dueLabel=c=>due(c).slice(0,4)===today().slice(0,4)?md(due(c)):fmtDate(due(c))
const modes=()=>({system:t("跟随系统"),day:t("白"),night:t("黑")})
function orderedCards(){
 return cards.map(card=>({card,date:due(card)}))
  .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0).map(entry=>entry.card)
}
let lastToolbar
function refreshToolbar(list){
 const now=today()
 const tools=toolbar(list.some(c=>start(c)<=now))
 if(tools!==lastToolbar){
  $('header').innerHTML=tools
  lastToolbar=tools
 }
}
function render(atTop=false){
 applyTheme()
 const list=page===0?orderedCards():cards
 refreshToolbar(list)
 main.classList.toggle('secondary',page!==0)
 viewBlocks.write(main,[home,agenda,journal,settings][page](list))
 // No need to force a layout of every new row just to discover that
 // a fresh tab starts at zero. A later scroll updates only the top strip.
 if(atTop)topEdge.style.setProperty('--above','0')
 else syncEdges()
 syncDock()
}
function toggle(){if(native)native.enable(!native.enabled());else toast(t('本地通知需要安装 Android 版'))}
function previewDates(){
 const form=$('#number-form')
 if(!form)return
 const d=form.elements.last_action_date.value,n=form.elements.cycle_days,r=form.elements.remind_days
 const preview=$('#preview')
 preview.hidden=!d||!n.validity.valid||!r.validity.valid||+r.value>=+n.value
 if(preview.hidden)return
 preview.innerHTML=[[t('提醒日'),shift(d,+n.value-r.value)],[t('到期日'),shift(d,+n.value)]].map(([key,date])=>'<div><small>'+key+'</small><b>'+fmtDate(date)+'</b></div>').join(icon('more'))
}
function detail(i){
 show(t('号码详情'),detailContent(i))
}
function detailContent(i){
 let c=cards[i],line=(a,b)=>`<div class="line">${a}<span>${esc(b)}</span></div>`
 return `<div class="identity" data-index="${i}">${dial(c,days(c))}<div class="grow"><strong>${esc(c.name)}</strong><p>${c.carrier===c.name?"":esc(c.carrier)+" · "}${esc(phone(c))}</p></div></div>${line(t('上次保号'),fmtDate(c.last_action_date))}${line(t('保号周期'),durationText(c.cycle_days))}${line(t('开始提醒'),fmtDate(start(c)))}${line(t('截止日期'),fmtDate(due(c)))}${line(t('保号方式'),c.action||t('按运营商要求操作'))}${c.note?line(t('备注'),c.note):''}
 <button class="big primary" onclick="done(${i})" ${c.last_action_date===today()?'disabled':''}>${c.last_action_date===today()?t('今天已保号'):t('确认已保号')}</button>
 <div class="flex"><button class="big" onclick="edit(${i})">${icon("edit")} ${t('编辑')}</button><button class="big" onclick="calendar(${i})">${icon("cal")} ${t('导出日历')}</button></div>
 <button class="big danger" onclick="removeCard(${i})">${t('删除号码')}</button>`
}
function done(i){
 let c=cards[i],d=today()
 ask(t('确认保号标题'),t('完成提示',c.name,fmtDate(shift(d,c.cycle_days))),t('确认完成'),()=>{
  if(d!==today()){dismiss();done(i);return}
  save(cards.map((x,k)=>k===i?{...c,last_action_date:d,history:[...new Set([...c.history,d])]}:x),t('已更新保号周期'))
 })
}
function removeCard(i){ask(t('删除号码标题'),t('删除提示',cards[i].name),t('确认删除'),()=>save(cards.filter((_,k)=>k!==i),t('已删除')))}
function edit(i=-1){
 if(unreadable!==null){toast(t('保留原始数据'));return}
 let c=cards[i]||{},field=(l,k,attr='',val='')=>`<label>${l}<input autocomplete="off" name="${k}" value="${esc(c[k]??val)}" ${attr}></label>`
 show(i<0?t('添加号码'):t('编辑号码'),`<form id="number-form" novalidate><div class="picker-title">${t('运营商预设')}</div><button type="button" class="picker" aria-haspopup="dialog" onclick="presetPicker()"><span id="presetValue">${esc(getPlans().find(p=>p[0]===c.carrier&&p[1]===c.cycle_days)?.slice(0,2).map((v,i)=>i?durationText(v):v).join(' · ')||t('自定义'))}</span>${icon('more')}</button>
 ${field(t('运营商'),'carrier','required maxlength="60" placeholder="'+t("选择预设或手动填写")+'"')}
 <div class="flex">${field(t('卡片名称'),'name','maxlength="40" placeholder="'+t("同运营商")+'"')}${field(t('号码（选填）'),'phone','type="tel" maxlength="32"')}</div>
 <div class="picker-title">${t('上次保号日期')}</div><input type="date" hidden required name="last_action_date" min="1900-01-01" max="${today()}" value="${esc(c.last_action_date||today())}"><button type="button" class="picker" aria-haspopup="dialog" onclick="datePicker()"><span id="dateValue">${fmtDate(c.last_action_date||today())}</span>${icon('cal')}</button>
 <div class="flex">${field(t('周期（天）'),'cycle_days','type="number" min="1" max="3650" required',90)}${field(t('提前提醒（天）'),'remind_days','type="number" min="0" max="3649" required',14)}</div>
 <div id="preview" aria-live="polite"></div>
 ${field(t('保号方式'),'action','maxlength="180" placeholder="'+t("如发短信、充值")+'"')}<label>${t('备注（选填）')}<textarea rows="2" maxlength="400" name="note">${esc(c.note)}</textarea></label>
 <p>${t('周期参考说明')}</p></form>`,'<div class="sheet-foot"><button type="submit" form="number-form" class="big primary">' + t('保存号码') + '</button></div>','',previewDates)
 const form=$('form')
 form.dataset.original=JSON.stringify([...new FormData(form)])
 form.dataset.autoDate=i<0?'yes':'no'
 function clearError(){
   form.querySelector('.error')?.remove()
   const invalid=form.querySelector('[aria-invalid]')
   invalid?.removeAttribute('aria-invalid')
   invalid?.removeAttribute('aria-describedby')
 }
 form.oninput=e=>{
   const key=e.target.name,changedPlan=e.target===form
   const invalid=form.querySelector('[aria-invalid]')
   if(invalid){
    const date=invalid.contains($('#dateValue'))
    if(date?key==='last_action_date':changedPlan||key===invalid.name||
      (invalid.name==='remind_days'&&key==='cycle_days'&&form.elements.remind_days.validity.valid&&
       +form.elements.remind_days.value<+form.elements.cycle_days.value))clearError()
   }
   if(changedPlan||key==='carrier'||key==='cycle_days'){
    const p=getPlans()[currentPlan()]
    $('#presetValue').textContent=p?p[0]+' · '+durationText(p[1]):t('自定义')
   }
   if(changedPlan||['cycle_days','remind_days','last_action_date'].includes(key))previewDates()
 }
 function invalid(key,msg){
   const field=key==='last_action_date'?$('#dateValue').parentElement:form.elements.namedItem(key)
   field.setAttribute('aria-invalid','true')
   const hint=document.createElement('span')
   hint.className='error';hint.id='field-error';hint.setAttribute('role','alert');hint.textContent=msg
   field.setAttribute('aria-describedby',hint.id)
   const pair=field.closest('.flex')
   const block=pair&&getComputedStyle(pair).display!=='block'?pair:field
   block.after(hint)
   field.focus({preventScroll:true})
   requestAnimationFrame(()=>field.matches('input')?keepVisible():field.scrollIntoView({block:'center'}))
 }
 form.onsubmit=e=>{
 e.preventDefault()
 if(layer.hidden||layer.classList.contains('leaving')||!form.isConnected)return
 let x=Object.fromEntries(new FormData(e.target))
 x.carrier=x.carrier.trim();x.name=x.name.trim()||x.carrier
 clearError()
 previewDates()
 if(!x.carrier)return invalid('carrier',t('请选择预设或填写运营商'))
 if(!form.elements.last_action_date.validity.valid)return invalid('last_action_date',t('请输入有效日期，不能晚于今天'))
 if(!form.elements.cycle_days.validity.valid)return invalid('cycle_days',t('周期须为 1 至 3650 的整数'))
 if(!form.elements.remind_days.validity.valid)return invalid('remind_days',t('请输入 0 至 3649 的整数'))
 x.cycle_days=+x.cycle_days;x.remind_days=+x.remind_days
 if(x.remind_days>=x.cycle_days)return invalid('remind_days',t('须小于保号周期'))
 x.phone=x.phone.trim()
 x.id=c.id||uid();x.history=c.history||[]
 const digits=asDigits(x.phone)
 const same=digits&&digits!==asDigits(c.phone)&&cards.find((v,k)=>i!==k&&digits===asDigits(v.phone))
 if(same){
  ask(t('相同号码'),t('重复说明',same.name),t('仍然保存'),()=>commit(x))
  return
 }
 commit(x)
 }
 function commit(x){
 if(layer.hidden||layer.classList.contains('leaving'))return
 if(!save(i<0?[...cards,x]:cards.map((v,k)=>k===i?x:v),t('号码已保存')))return
 if(i<0&&native&&!native.enabled()&&cards.length===1)ask(t('开启通知标题'),t('通知询问',timeText()),t('开启通知'),()=>{closeSheet();toggle()})
 }
}
function file(name,data,type){
 if(native)return native.save(name,data)
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function read(){
 if(native)return native.read()
 let f=document.createElement('input');f.type='file';f.onchange=async()=>{if(f.files[0])restore(await f.files[0].text())};f.click()
}
let day=today()
function refreshDay(){
 if(!calendarFilter)resetCalendar()
 const now=today()
 // A nested picker temporarily detaches the editor, but it is still live.
 const editors=[$('#number-form'),...stack.map(entry=>entry.nodes.map(n=>n.querySelector?.('#number-form')).find(Boolean))]
 for(const form of editors.filter(Boolean)){
  const date=form.elements.last_action_date
  date.max=now
  if(form.dataset.autoDate==='yes'&&date.value===day){
   date.value=now
   form.querySelector('#dateValue').textContent=fmtDate(now)
   const original=JSON.parse(form.dataset.original)
   original.find(pair=>pair[0]==='last_action_date')[1]=now
   form.dataset.original=JSON.stringify(original)
   if(selectedDate===day&&$('#month')){selectedDate=now;shownMonth=now.slice(0,7)}
  }
 }
 refreshDialogDay()
 day=now
}
function refreshDialogDay(){
 const identity=$('.identity[data-index]')
 if(identity){
  $('.sheet-body').innerHTML=detailContent(+identity.dataset.index)
  syncSheet()
 }
 if($('#month'))drawMonth()
 if($('#number-form'))previewDates()
 if($('#matches'))$('#query').oninput()
 if($('#inbox'))refreshInbox()
}
function refreshApp(){
 const languageChanged=currentLanguage()!==locale,dayChanged=day!==today()
 if(languageChanged)updateLanguage()
 if(dayChanged)refreshDay()
 if(localStorage.pendingSync)syncReminders()
 if(languageChanged||dayChanged)render()
 else{
  applyTheme()
  refreshSettings()
 }
}
setInterval(()=>{if(day!==today())refreshApp()},30000)

function applyTheme(){
 const mode=['day','night'].includes(localStorage.theme)?localStorage.theme:'system'
 const night=mode==='night'||(mode==='system'&&(native?native.systemNight():matchMedia('(prefers-color-scheme: dark)').matches))
 if(activeNight===night)return
 const animated=activeNight!==undefined&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 activeNight=night
 const update=()=>{
  document.body.classList.toggle('day',!activeNight)
  native?.bars(!activeNight,animated)
 }
 // Only use a document snapshot while a modal already owns input.
 // System appearance changes keep the current page interactive.
 if(animated&&document.startViewTransition&&layer.classList.contains('leaving')){
  transition?.skipTransition()
  transition=document.startViewTransition(update)
  transition.ready.catch(()=>{})
 }else{
  if(animated){
   document.body.classList.add('fading')
   clearTimeout(fadeTimer)
   fadeTimer=setTimeout(()=>document.body.classList.remove('fading'),205)
  }
  update()
 }
}
function themeMenu(){
 const mode=localStorage.theme||'system'
 show(t('外观模式'),Object.entries(modes()).map(([id,label])=>'<button class="line" onclick="setTheme(this.dataset.mode)" data-mode="'+id+'" aria-pressed="'+(id===mode)+'">'+label+'<span>'+(id===mode?icon("check"):"")+'</span></button>').join(''))
}
function setTheme(mode){localStorage.theme=mode;closeSheet();applyTheme();refreshSettings()}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme)


// Read only the two distances to the ends. Never move the controls with scroll.
let activeNight,transition,fadeTimer
function edges(scroller,host,range){
 const end=Math.max(0,scroller.scrollHeight-scroller.clientHeight)
 const y=Math.max(0,Math.min(end,scroller.scrollTop))
 const strength=d=>{
  // Fractional WebView scroll offsets can leave a residual glass seam
  // after an upward rebound, even when the first row is back at rest.
  if(scroller===main&&d<=1)return '0'
  const t=Math.min(1,d/Math.min(range,Math.max(1,end)))
  return (t*t*(3-2*t)).toFixed(3)
 }
 host.style.setProperty('--above',strength(y))
 if(scroller!==main)host.style.setProperty('--below',strength(end-y))
}
const topEdge=$('.header-glass')
function syncEdges(){edges(main,topEdge,12)}
function syncSheet(){
 if(layer.hidden)return
 const pane=$('.sheet-pane')
 if(pane)edges(pane.firstElementChild,pane,54)
}
const sheetObserver=new ResizeObserver(syncSheet)
function observeSheet(){
 sheetObserver.disconnect()
 if(layer.classList.contains('searching'))refreshSearchHint()
 const scroller=$('.sheet-body')
 scroller.onscroll=syncSheet
 sheetObserver.observe(scroller)
 if($('form'))sheetObserver.observe($('form'))
 // The first observer delivery measures the final layout before paint.
}
main.addEventListener('scroll',syncEdges,{passive:true})
new ResizeObserver(syncEdges).observe(main)
window.addEventListener("load",syncEdges)
updateLanguage()
if(localStorage.pendingSync)syncReminders()
render(true)
