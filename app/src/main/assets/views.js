// Presentation helpers. IDs used in click handlers are local indices or generated ISO dates.
const glyphs={
 find:'M17 10.5a6.5 6.5 0 1 0-13 0 6.5 6.5 0 1 0 13 0M15.5 15.5 21 21',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18',
 appearance:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 3v18M15 4v16M18 6v12',
 shield:'M12 2.5 20 6v5q0 7-8 10.5Q4 18 4 11V6zM9 12l2 2 4-4',
 out:'M12 15V2m-4 4 4-4 4 4M7 10H5q-2 0-2 2v7q0 2 2 2h14q2 0 2-2v-7q0-2-2-2h-2',
 in:'M12 2v13m-4-4 4 4 4-4M5 10q-2 0-2 2v7q0 2 2 2h14q2 0 2-2v-7q0-2-2-2',
 list:'M8 5h12M8 12h12M8 19h12M3 5h.5M3 12h.5M3 19h.5',
 archive:'M5 4q0-1 1-1h12q1 0 1 1v16q0 1-1 1H6q-1 0-1-1zM9 8h6M9 12h6M9 16h3',
 filter:'M4 6h16M7 12h10M10 18h4',
 previous:'M15 6l-6 6 6 6',
 edit:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
 ring:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6'
}
const two=x=>String(x).padStart(2,'0')
const monthLabel=d=>fmtDate(d.slice(0,7)+'-01',{year:'numeric',month:'long'})
const dayLabel=d=>fmtDate(d,{month:'long',day:'numeric',weekday:'short'})
const asDigits=value=>(value||'').normalize('NFKC').replace(/\D/g,'')
function timeText(minutes=reminderMinute){return two(Math.floor(minutes/60))+':'+two(minutes%60)}
function iconAction(glyph,label,fn,extra=''){
 return `<button class="round ${extra}" aria-label="${esc(label)}" onclick="${fn}">${icon(glyph)}${extra==='dot'?'<i aria-hidden="true"></i>':''}</button>`
}
function toolbar(amount){
 const bell=iconAction('bell',t('提醒'),'alerts()',amount?'dot':'')
 return `<div class="brand"><img src="mark.svg" alt="">ATunio</div><div class="tools">${unreadable===null?iconAction('find',t('搜索号码'),'findNumber()'):''}${bell}</div>`
}
function symbol(k){
 return `<div class="orbit" aria-hidden="true"><i></i><i></i><div>${icon(k)}</div></div>`
}
function blank(k,text){
 return `<div class="panel glass quiet">${symbol(k)}<p>${text}</p></div>`
}
function welcome(){
 if(unreadable!==null)return `<div class="glass empty panel recovery" role="alert">${symbol('archive')}
 <h2>${t('数据读取失败')}</h2><p>${t('保留原始数据')}</p>
 <button class="big primary" onclick="backup()">${icon('out')} ${t('导出原始文件')}</button>
 <button class="big import" onclick="read()">${icon('in')} ${t('恢复备份')}</button></div>`
 return `<div class="hero intro-hero"><div class="mini">${dayLabel(today())}</div><strong class="intro">${t('保号倒计时')}</strong></div>
 <div class="glass empty panel">${symbol('sim')}<h2>${t('添加第一个号码')}</h2>
 <p>${t('添加引导')}</p>
 <button class="big primary" onclick="edit()">${icon('plus')} ${t('添加号码')}</button>
 <button class="big import" onclick="read()">${icon('in')} ${t('导入备份')}</button></div>`
}
function dial(c,n){
 const percent=Math.min(100,Math.max(0,n/c.cycle_days*100))
 return `<div class="dial" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.7">
 <circle cx="24" cy="24" r="21" opacity=".12"/><circle cx="24" cy="24" r="21" pathLength="100" stroke-linecap="round" stroke-dasharray="${percent} 100" opacity="${percent?1:0}" transform="rotate(-90 24 24)"/></svg>${icon(n<=0?'clock':'sim')}</div>`
}
function numberList(prefix,list,estimate){
 const blocks=viewBlocks.create(),ids=new Map(cards.map((card,i)=>[card,i]))
 return blocks.view(prefix+blocks.rows(list,part=>part.map(c=>row(c,ids.get(c))).join(''),estimate))
}
function row(c,i){
 const n=days(c)
 const status=n<0?t('逾期'):n===0?t('今天到期'):n<=c.remind_days?t('临期'):''
 return `<button class="row glass sim-row" data-card="${i}" onclick="detail(${i})">
 ${dial(c,n)}<div class="grow"><b>${esc(c.name)}</b><small>${esc(phone(c))}</small></div>
 <div class="time-left"><div class="days">${status?'<span class="state">'+status+'</span>':''}${n?Math.abs(n)+' <span>'+unit(n)+'</span>':''}</div><small class="deadline">${dueLabel(c)}</small></div>
 </button>`
}
function home(list){
 if(!list.length)return welcome()
 const c=list[0],n=days(c)
 const hero=`<button class="hero" onclick="detail(${cards.indexOf(c)})"><div class="mini">${icon('cal')} ${n<0?t('已逾期'):n===0?t('保号截止日'):t('距离最近到期')}</div>
 <strong>${n===0?t('今天'):Math.abs(n)+'<em>'+unit(n)+'</em>'}</strong>
 <div class="hero-caption"><span class="cut">${esc(c.name)}</span><span>· ${dueLabel(c)}</span>${icon('more')}</div></button>`
 if(sort)list.sort(byName)
 return numberList(hero+`<div class="title"><div class="flex">${t('我的号码')} <span class="count">${cards.length}</span></div>
 <button class="order" onclick="changeOrder(this)">${icon('sort')} ${sort?t('按名称'):t('按到期日')}</button></div>`,list,96)
}
const collators=new Map()
const byName=(a,b)=>{
 if(!collators.has(locale))collators.set(locale,new Intl.Collator(locale))
 return collators.get(locale).compare(a.name,b.name)
}
function changeOrder(button){
 if(main.querySelector('[data-block]')){
  sort=1-sort
  localStorage.sort=String(sort)
  render()
  return
 }
 const nodes=Array.from(main.querySelectorAll(':scope > .sim-row'))
 const item=node=>cards[+node.dataset.card]
 const byCard=new Map(nodes.map(node=>[item(node),node]))
 const positions=new Map()
 const animate=motionOK()&&nodes.length<=100
 if(animate){
  for(const node of nodes)positions.set(node,node.getBoundingClientRect().top)
 }
 sort=1-sort
 localStorage.sort=String(sort)
 button.innerHTML=icon('sort')+' '+t(sort?'按名称':'按到期日')
 const ordered=orderedCards()
 if(sort)ordered.sort(byName)
 // Reuse cards and keep the toolbar, focus and scroll position intact.
 main.append(...ordered.map(card=>byCard.get(card)))
 if(!animate)return
 const moves=[]
 for(const row of nodes){
  const box=row.getBoundingClientRect(),dy=positions.get(row)-box.top
  if(box.bottom<=0||box.top>=innerHeight||!dy)continue
  moves.push([row,Math.max(-16,Math.min(16,dy))])
 }
 for(const [row,y] of moves)row.animate([
  {opacity:.56,transform:'translateY('+y+'px)'},{opacity:1,transform:'none'}
 ],{duration:230,easing:'cubic-bezier(.23,.78,.24,1)'})
}
function refreshSearchHint(){
 const q=$('#query')
 if(!q)return
 const hint=t(layer.classList.contains('shallow')?'搜索':mask?'名称、运营商或尾号':'名称、运营商或号码')
 if(q.placeholder!==hint)q.placeholder=hint
}
function findNumber(){
 show(t('搜索号码'),'<div id="matches"></div>','','search',prepareResults)
}
// Build the controls and the first results before the sheet is measured.
// Focus goes directly to the field, once the complete sheet is visible.
function prepareResults(){
 const search=document.createElement('div')
 search.className='find-tools'
 const scope=(label,active)=>'<button aria-pressed="'+active+'"><span>'+t(label)+'</span><small></small></button>'
 search.innerHTML=`<div class="query">${icon('find')}<input id="query" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-label="${t('搜索号码')}">${iconAction('x',t('清除'),'resetQuery()')}</div>
 <div class="choices" role="group" aria-label="${t('搜索号码')}">${scope('全部',true)}${scope('待处理',false)}</div>`
 sheet.insertBefore(search,$('.sheet-pane'))
 const q=$('#query'),matches=$('#matches'),choices=search.querySelector('.choices')
 const buttons=[...choices.querySelectorAll('button')],clear=search.querySelector('.round')
 const clean=s=>s.normalize('NFKC').trim().toLocaleLowerCase(locale)
 let pending=false,index=[],indexedDate='',previous
 // Retain the normalized index and only the row markup used in this search.
 function rebuild(){
  indexedDate=today()
  const list=orderedCards()
  const ids=new Map(cards.map((card,i)=>[card,i]))
  index=list.map(card=>({
   name:clean(card.name),carrier:clean(card.carrier),
   digits:mask?asDigits(card.phone).slice(-4):asDigits(card.phone),
   due:start(card)<=indexedDate,card,id:ids.get(card)
  }))
  previous=null
 }
 function filter(scopeChange=false){
  if(!matches.isConnected)return
  const before=previous?sheet.offsetHeight:0
  if(indexedDate!==today())rebuild()
  const query=clean(q.value),digits=/^[0-9+().\s-]+$/.test(query)?asDigits(query):''
  const all=!query?index:index.filter(e=>e.name.includes(query)||e.carrier.includes(query)||(digits&&e.digits.includes(digits)))
  const due=all.filter(entry=>entry.due)
  const result=pending?due:all
  clear.hidden=!q.value
  buttons[0].querySelector('small').textContent=all.length
  buttons[1].querySelector('small').textContent=due.length
  if(previous&&previous.length===result.length&&result.length&&result.every((item,i)=>item===previous[i])){
   if(scopeChange){
    const body=$('.sheet-body')
    body.scrollTop=0
    viewBlocks.resume(body)
   }
   return
  }
  // Materialize the first block at its new scroll position. Drawing at
  // the old offset leaves a blank frame after filtering a long list.
  if(before)$('.sheet-body').scrollTop=0
  previous=result
  if(result.length){
   const blocks=viewBlocks.create()
   const html=blocks.rows(result,part=>part.map(item=>item.markup??=row(item.card,item.id)).join(''),66)
   viewBlocks.write(matches,blocks.view(html))
  }else{
   viewBlocks.pause($('.sheet-body'))
   const empty=pending&&!query
   matches.innerHTML='<div class="search-empty">'+icon(empty?'ring':'find')+
    '<p>'+t(empty?'暂时没有待处理的号码':'没有匹配的号码')+'</p></div>'
  }
  if(before){
   syncSheet()
   dialogMotion.resizeCard(before,scopeChange,pending)
  }
 }
 buttons.forEach((button,i)=>button.onclick=()=>{
  if(pending===!!i)return
  pending=!!i
  buttons.forEach(b=>b.setAttribute('aria-pressed',b===button))
  choices.style.setProperty('--choice',i)
  filter(true)
 })
 q.oninput=()=>filter()
 q.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();q.blur()}}
 filter()
}
function resetQuery(){
 const input=$('#query')
 input.value=''
 input.oninput()
 input.focus({preventScroll:true})
}
// A notification can arrive while a picker, confirmation or draft is open.
// Keep the whole dialog stack intact until the user has finished with it.
let pendingInbox=false
function openReminderList(){
 if($('#inbox')&&!layer.classList.contains('leaving'))return refreshInbox()
 pendingInbox=true
 showPendingInbox()
}
function showPendingInbox(){
 if(!pendingInbox||!layer.hidden||layer.classList.contains('leaving'))return
 pendingInbox=false
 alerts()
}
function inboxContent(){
 const list=orderedCards().filter(c=>days(c)<=c.remind_days)
 const line=`<button class="line" onclick="go(3)">${t('通知设置')}<span>${native?.enabled()?timeText():t('未开启')} ${icon('more')}</span></button>`
 return list.length?numberList(line+'<p>'+t('已进入提醒期')+' · '+list.length+'</p>',list,86):
  line+symbol('ring')+'<p class="center">'+t('暂时没有待处理的号码')+'</p>'
}
function refreshInbox(){
 viewBlocks.write($('#inbox'),inboxContent())
 syncSheet()
}
function alerts(){
 pendingInbox=false
 show(t('保号提醒'),'<div id="inbox"></div>','','',refreshInbox)
}

// The month grid and the agenda share the same local calendar dates.
let calendarMonth='',calendarFilter=''
function resetCalendar(){
 calendarFilter=''
 calendarMonth=today().slice(0,7)
}
function moveAgenda(step){
 const date=new Date(calendarMonth+'-01T00:00:00Z')
 date.setUTCMonth(date.getUTCMonth()+step)
 calendarMonth=date.toISOString().slice(0,7)
 calendarFilter=calendarMonth
 refreshAgenda(step)
}
function selectAgenda(date){
 if(!date)resetCalendar()
 else{
  calendarMonth=date.slice(0,7)
  calendarFilter=calendarFilter===date?'':date
 }
 refreshAgenda()
}
function animateMonth(grid,step){
 if(!motionOK()||!grid)return
 const direction=Math.sign(step)
 if(!direction){
  grid.querySelector('[aria-pressed=true] span')?.animate(
    {transform:['scale(.88)','scale(1)']},{duration:170,easing:'ease-out'})
  return
 }
 grid.animate([{opacity:.63,transform:'translateX('+(direction*12)+'px)'},{opacity:1,transform:'none'}],
  {duration:200,easing:'cubic-bezier(.22,.77,.24,1)'})
}
function refreshAgenda(step=0){
 const scroll=main.scrollTop
 render()
 main.scrollTop=scroll
 animateMonth($('.month-grid'),step)
}
function monthlyGrid(markers){
 const first=calendarMonth+'-01'
 const d=new Date(first+'T00:00:00Z')
 const offset=(d.getUTCDay()+6)%7
 const n=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
 let out=Array.from({length:7},(_,i)=>'<span>'+fmtDate('2024-01-0'+(i+1),{weekday:'narrow'})+'</span>').join('')
 out+='<i></i>'.repeat(offset)
 for(let i=1;i<=n;i++){
  const date=calendarMonth+'-'+two(i)
  const marks=markers.get(date)||new Set()
  const hint=[...marks].map(x=>t(x?'到期日':'提醒日')).join(' · ')
  out+=`<button class="${date===today()?'now':''}" aria-label="${fmtDate(date)} ${hint}" aria-pressed="${date===calendarFilter}" onclick="selectAgenda('${date}')">
    <span>${i}</span><small>${marks.has(false)?'<i class="faint"></i>':''}${marks.has(true)?'<i></i>':''}</small></button>`
 }
 return out
}
function eventLine(e){
 const c=cards[e.i],d=e.date
 const key=e.done?'ring':e.deadline?'cal':'bell'
 const label=e.done?fmtDate(d,{weekday:'short',day:'numeric',month:'short'}):e.deadline?(d<today()?t('已逾期'):t('到期日')):t('提醒日')
 return `<button class="event" onclick="detail(${e.i})"><i class="event-ico ${e.deadline?'due-ico':''}">${icon(key)}</i>
 <div class="grow"><b>${esc(c.name)}</b><small>${esc(phone(c))}</small></div>
 <span>${label}</span>${icon('more')}</button>`
}
function groups(prefix,events,history=false){
 const grouped=new Map(),blocks=viewBlocks.create()
 for(const e of events){
  const key=history?e.date.slice(0,7):e.date
  if(!grouped.has(key))grouped.set(key,[])
  grouped.get(key).push(e)
 }
 const now=today(),lines=part=>part.map(eventLine).join('')
 function heading(date){
  const label=history?monthLabel(date):date===now?t('今天')+' · '+dayLabel(date):date.slice(0,4)===now.slice(0,4)?dayLabel(date):fmtDate(date)
  return '<div class="group-label">'+label+'</div><div class="glass events">'
 }
 // Keep each date heading with its events. A very busy day can have
 // multiple blocks inside one card without repeating the heading.
 let html=prefix,batch=[],count=0
 function flush(){
  if(!batch.length)return
  const entries=batch
  const draw=()=>entries.map(([date,items])=>heading(date)+lines(items)+'</div>').join('')
  html+=events.length<=viewBlocks.threshold?draw():blocks.block(draw,count*69+entries.length*54)
  batch=[]
  count=0
 }
 for(const [date,items] of grouped){
  if(count+items.length>15)flush()
  if(items.length>viewBlocks.threshold){
   html+=heading(date)+blocks.rows(items,lines,69)+'</div>'
  }else{
   batch.push([date,items])
   count+=items.length
  }
 }
 flush()
 return blocks.view(html)
}
function agenda(){
 if(!calendarMonth)resetCalendar()
 const now=today(),events=[],marks=new Map()
 function add(i,date,deadline){
  events.push({i,date,deadline})
  if(!marks.has(date))marks.set(date,new Set())
  marks.get(date).add(deadline)
 }
 cards.forEach((c,i)=>{
  if(c.remind_days>0&&start(c)>=now)add(i,start(c),false)
  add(i,due(c),true)
 })
 events.sort((a,b)=>a.date.localeCompare(b.date)||Number(b.deadline)-Number(a.deadline))
 const visible=events.filter(e=>e.date.startsWith(calendarFilter))
 const title=calendarFilter.length===7?monthLabel(calendarFilter):calendarFilter?fmtDate(calendarFilter):t('全部日程')
 const month=`<div class="glass calendar-panel">
  <div class="calendar-head"><strong>${monthLabel(calendarMonth)}</strong>
   <div class="month-buttons">${iconAction('previous',t('上月'),'moveAgenda(-1)')}${iconAction('more',t('下月'),'moveAgenda(1)')}</div></div>
  <div class="month-grid">${monthlyGrid(marks)}</div>
  <div class="legend"><span><i class="faint"></i>${t('提醒日')}</span><span><i></i>${t('到期日')}</span></div></div>`
 const prefix=`<div class="page-heading"><h1>${t('保号日程')}</h1><button class="pill glass" onclick="calendarFilter='';selectAgenda(today())">${t('今天')}</button></div>
 ${month}
 <div class="sub-title"><h2>${title}</h2>${calendarFilter?'<button class="pill glass" onclick="selectAgenda()">'+t('全部')+'</button>':'<span class="count">'+visible.length+'</span>'}</div>`
 return visible.length?groups(prefix,visible):prefix+'<div class="glass message">'+(cards.length?t('暂无日程'):t('空日程提示'))+'</div>'
}
function journal(){
 const events=cards.flatMap((c,i)=>c.history.map(date=>({i,date,done:true}))).sort((a,b)=>b.date.localeCompare(a.date))
 const heading=`<h1>${t('保号记录')}</h1>`
 if(!events.length)return heading+blank('archive',t('空记录提示'))
 const since=shift(today(),-6),month=today().slice(0,7)
 const stats=[['过去7天',events.filter(e=>e.date>=since).length],['本月',events.filter(e=>e.date.startsWith(month)).length],['累计',events.length]]
 return groups(heading+`<div class="glass stats">${stats.map(([label,value])=>'<div><strong>'+value+'</strong><span>'+t(label)+'</span></div>').join('')}</div>`,events,true)
}
function panelRow(glyph,label,right,action,checked){
 const toggle=typeof checked==='boolean'
 return `<button class="setting" onclick="${action}" ${toggle?'role="switch" aria-checked="'+checked+'"':''}>
 <i>${icon(glyph)}</i><span>${t(label)}</span>
 ${toggle?'<i class="switch" aria-hidden="true"></i>':'<small>'+esc(right)+'</small>'+icon('more')}</button>`
}
function settings(){
 const on=!!native?.enabled()
 const item=panelRow
 return `<h1>${t('设置')}</h1>
 <div class="glass options">
 ${item('appearance','外观模式',modes()[localStorage.theme||'system'],'themeMenu()')}
 ${item('globe','语言',languageName(preference),'languageMenu()')}</div>
 <div class="glass options">
 ${item('bell','本地通知',t('仅 APK 可用'),'toggle()',native?on:undefined)}
 ${item('clock','提醒时间',timeText(),'timeMenu()')}</div>
 <p class="help reminder-status">${t(on?'提醒说明':'关闭提醒提示',timeText())}</p>
 <div class="glass options">
 ${item('shield','仅显示号码尾号','','toggleMask()',mask)}
 ${item('out','导出 JSON 备份','','backup()')}
 ${item('in','导入备份','','read()')}</div>
 <p class="help">${t('备份说明')}</p>
 <div class="version"><img src="mark.svg" alt="">ATunio 2.1.5</div>`
}
// A permission response or a time change affects only these values. Keep
// focus, scroll anchoring and every other setting on its original node.
function refreshSettings(){
 const inbox=$('#inbox')
 if(page!==3&&!inbox)return
 const on=!!native?.enabled()
 const replace=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value}
 if(inbox){
  const status=inbox.querySelector('button.line span')
  const text=on?timeText():t('未开启')
  if(status&&status.textContent.trim()!==text)status.innerHTML=esc(text)+' '+icon('more')
 }
 if(page!==3)return
 const sw=main.querySelector('[onclick="toggle()"][role=switch]')
 if(sw&&sw.getAttribute('aria-checked')!==String(on))sw.setAttribute('aria-checked',String(on))
 replace(main.querySelector('[onclick="timeMenu()"] small'),timeText())
 replace(main.querySelector('[onclick="themeMenu()"] small'),modes()[localStorage.theme||'system'])
 replace(main.querySelector('.reminder-status'),t(on?'提醒说明':'关闭提醒提示',timeText()))
}
function toggleMask(){
 mask=!mask;localStorage.mask=mask?'yes':'no'
 const sw=$('[onclick="toggleMask()"]')
 if(sw)sw.setAttribute('aria-checked',String(mask))
}
function timeMenu(){
 const wheel=(n,label)=>`<div class="wheel" tabindex="0" role="spinbutton" aria-label="${t(label)}" aria-valuemin="0" aria-valuemax="${n-1}">
 ${Array.from({length:n},(_,i)=>'<div data-step="'+i+'">'+two(i)+'</div>').join('')}</div>`
 show(t('提醒时间'),`<div class="time-wheels">${wheel(24,'小时')}<b>:</b>${wheel(60,'分钟')}</div>
 <button class="big primary" id="save-time">${t('完成')}</button>`)
 const wheels=[...sheet.querySelectorAll('.wheel')]
 const targets=new Map()
 function value(w){return Math.min(w.childElementCount-1,Math.max(0,Math.round(w.scrollTop/44)))}
 wheels.forEach((w,i)=>{
  const select=idx=>{
   const target=Math.max(0,Math.min(idx,w.childElementCount-1))
   targets.set(w,target)
   w.scrollTo({top:target*44,behavior:motionOK()?'smooth':'instant'})
  }
  // Save the intended step even if the user confirms mid-animation.
  // A new direct scroll takes precedence over a prior tap.
  for(const event of ['pointerdown','wheel','touchstart'])w.addEventListener(event,()=>targets.delete(w),{passive:true})
  let highlighted=-1
  function update(){
   const v=value(w)
   if(Math.abs(w.scrollTop-targets.get(w)*44)<0.5)targets.delete(w)
   if(v===highlighted)return
   w.setAttribute('aria-valuenow',v)
   w.children[highlighted]?.classList.remove('selected')
   highlighted=v
   w.children[v].classList.add('selected')
  }
  w.scrollTop=(i?reminderMinute%60:Math.floor(reminderMinute/60))*44
  w.addEventListener('scroll',update,{passive:true})
  w.onclick=e=>{if(e.target.hasAttribute('data-step'))select(+e.target.dataset.step)}
  w.onkeydown=e=>{
   if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
    e.preventDefault()
    select(e.key==='Home'?0:e.key==='End'?w.childElementCount-1:(targets.get(w)??value(w))+(e.key==='ArrowUp'?-1:1))
   }
  }
  update()
 })
 $('#save-time').onclick=()=>{
  const selected=w=>targets.get(w)??value(w)
  reminderMinute=selected(wheels[0])*60+selected(wheels[1])
  if(native?.setReminderMinute)native.setReminderMinute(reminderMinute)
  else localStorage.reminderMinute=reminderMinute
  closeSheet()
  refreshSettings()
 }
}
