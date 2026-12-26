// Exercise real hit targets with touch events. Native interactions go to an
// in-memory Android bridge so saving, permissions and recovery use test data.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const entry=pathToFileURL('app/src/main/assets/index.html').href
async function exercise(browser,width,height,scheme){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,
  colorScheme:scheme,locale:'zh-CN',timezoneId:'Asia/Shanghai',reducedMotion:'reduce'})
 p.setDefaultTimeout(2500)
 const errors=[],visited=new Set(),available=new Set()
 let step='',total=0
 p.on('pageerror',e=>errors.push(e.message))
 await p.clock.setFixedTime(new Date('2026-12-07T08:35:00+08:00'))
 await p.addInitScript(()=>{
  const bridge=window.testBridge={reads:0,files:[],notices:0,syncs:[],input:null,enabled:false}
  window.Native={
   systemNight:()=>matchMedia('(prefers-color-scheme:dark)').matches,bars(){},
   language:()=>localStorage.lang||'system',systemLanguage:()=>'zh-CN',setLanguage:id=>localStorage.lang=id,
   reminderMinute:()=>Number(localStorage.testMinute??540),setReminderMinute:n=>localStorage.testMinute=n,
   enable:on=>{bridge.notices++;bridge.enabled=on;queueMicrotask(()=>refreshApp())},
   enabled:()=>bridge.enabled,sync:dates=>bridge.syncs.push(JSON.parse(dates)),
   save:(name,data)=>bridge.files.push({name,data}),read:()=>{
    bridge.reads++
    if(bridge.input)queueMicrotask(()=>restore(bridge.input))
   }
  }
  const kind=el=>{
   if(el.matches('input,textarea'))return 'field/'+(el.name||el.id)
   if(el.matches('.return-plus,.plus-shade'))return el.className
   if(el.hasAttribute('data-step'))return el.parentElement.matches(':first-child')?'hour':'minute'
   if(el.hasAttribute('data-tab'))return 'tab/'+el.dataset.tab
   if(el.hasAttribute('data-lang'))return 'language/'+el.dataset.lang
   if(el.hasAttribute('data-mode'))return 'mode/'+el.dataset.mode
   if(el.closest('.choices'))return el.previousElementSibling?'due':'all'
   if(el.matches('[type=submit]'))return 'save'
   if(el.id==='save-time')return 'set/time'
   if(el.matches('.sheet-head .round'))return el.closest('.nested')?'back':'close'
   const action=el.getAttribute('onclick')||''
   const part=action.split('(')[0]
   const host=el.closest('#matches,#inbox,.empty,.recovery,.prompt')
   if(el.matches('.sim-row'))return 'row/'+(host?.id||'home')
   if(el.matches('.event'))return 'event/'+page
   if(el.matches('.hero'))return 'hero'
   if(el.matches('.recovery button'))return 'recovery/'+part
   if(el.matches('.empty button'))return 'welcome/'+part
   if(action.startsWith('chooseYear('))return 'year'
   if(action.startsWith("chooseDate('"))return 'day'
   if(action.startsWith("selectAgenda('"))return 'date'
   if(/^(edit|done|removeCard|calendar)\(/.test(action))return part
   return action||el.id||el.className
  }
  window.trace={seen:new Set(),hit:[],scan(){
   const host=layer.hidden?document:layer
   for(const el of host.querySelectorAll('button,.plus-shade,[data-step],input,textarea')){
    if(el.disabled||el.closest('[hidden],[inert]')||!el.getClientRects().length)continue
    this.seen.add(kind(el))
   }
  }}
  // Capture the background without the overlay, focus ring or pointer state.
  // Verify a specific allowlist of side effects for each trusted click.
  const box=el=>[el.offsetLeft,el.offsetTop,el.offsetWidth,el.offsetHeight]
  trace.scene=()=>({
   page,tab:$('[aria-current="page"]')?.dataset.tab,
   scroll:main.scrollTop,body:[scrollX,scrollY],fixed:[$('header'),dock,...dock.querySelectorAll('button')].map(box),
   header:$('header').textContent,alerts:!!$('header .dot'),
   content:main.textContent,layout:[...main.children].map(box),order:sort,
   cards:JSON.stringify(cards),stored:localStorage.atunio,notices:bridge.notices,
   saved:bridge.files.length,read:bridge.reads,syncs:bridge.syncs.length,
   enabled:bridge.enabled,minute:reminderMinute,mask,preference,theme:localStorage.theme,
   calendar:[calendarMonth,calendarFilter]
  })
  trace.before=el=>{
   trace.state=trace.scene()
   trace.kind=kind(el)
  }
  trace.effects=()=>{
   const before=trace.state,now=trace.scene(),action=trace.kind,allow=new Set()
   const permit=keys=>keys.split(' ').forEach(key=>allow.add(key))
   if(action.startsWith('tab/')||action==='go(3)')permit('page tab scroll content layout calendar')
   if(action==='changeOrder(this)')permit('order content layout')
   if(action==='date'||action.startsWith('moveAgenda')||action.includes('selectAgenda'))permit('calendar content layout scroll')
   if(action.startsWith('mode/'))permit('theme content layout')
   if(action.startsWith('language/'))permit('preference content layout header scroll')
   if(action==='toggleMask()')permit('mask')
   if(action==='toggle()')permit('notices enabled content layout')
   if(action==='set/time')permit('minute content layout')
   if(action==='calendar'||action.endsWith('backup()')||action.endsWith('/backup'))permit('saved')
   if(action==='read()'||action.endsWith('/read'))permit('read')
   if(action==='callback()'&&before.notices!==now.notices)permit('notices enabled content layout')
   if(['save','callback()','revert()'].includes(action)&&before.cards!==now.cards)
    permit('cards stored syncs content layout alerts scroll')
   const changed=Object.keys(now).filter(k=>!allow.has(k)&&JSON.stringify(before[k])!==JSON.stringify(now[k]))
   const result=changed.map(k=>[k,String(before[k]).slice(0,120),String(now[k]).slice(0,120)])
   if(now.tab!==String(now.page))result.push(['Wrong tab',now.tab,now.page])
   if([main,dock,$('header')].some(el=>el.inert===layer.hidden))result.push(['Wrong background hit state'])
   return {action,result}
  }
  document.addEventListener('click',e=>{
   const button=e.target.closest('button,.plus-shade,[data-step],input,textarea')
   if(button&&e.isTrusted){
    trace.reached=button===trace.target
    trace.hit.push(kind(button))
   }
  },true)
 })
 const run=(fn,arg)=>p.evaluate(fn,arg)
 const collect=async()=>{
  const {seen,hit}=await run(()=>({seen:[...trace.seen],hit:trace.hit}))
  for(const x of seen)available.add(x)
  for(const x of hit)visited.add(x)
  total+=hit.length
 }
 async function tap(sel){
  step=sel
  const {x,y,before}=await run(async sel=>{
   await new Promise(requestAnimationFrame)
   trace.scan()
   const e=$(sel)
   if(!e||e.disabled||e.closest('[inert]'))throw Error('Missing or disabled '+sel)
   if(!e.matches('.plus-shade')){
    const scroller=e.closest('.sheet-body,main')
    if(scroller&&!e.hasAttribute('data-step')){
     const b=e.getBoundingClientRect(),v=scroller.getBoundingClientRect()
     const top=scroller===main?$('header').getBoundingClientRect().bottom+3:v.top+2
     const bottom=scroller===main?$('nav').getBoundingClientRect().top-4:v.bottom-2
     if(b.top<top||b.bottom>bottom)scroller.scrollTop+=(b.top+b.bottom-top-bottom)/2
    }
   }
   const r=e.getBoundingClientRect()
   const x=e.matches('.plus-shade')?4:r.x+r.width/2,y=e.matches('.plus-shade')?14:r.y+r.height/2
   const front=document.elementFromPoint(x,y)
   if(!front||!e.contains(front))throw Error('Obscured '+sel+' at '+[x,y]+' by '+front?.className)
   trace.target=e
   trace.before(e)
   return {x,y,before:trace.hit.length}
  },sel)
  await p.touchscreen.tap(x,y)
  const ok=await run(n=>trace.hit.length>n&&trace.reached,before)
  assert.ok(ok,'Tap did not reach '+sel)
  const {action,result}=await run(()=>trace.effects())
  assert.deepEqual(result,[],'Unrelated changes after '+action+' '+JSON.stringify(result))
 }
 const field=async(name,value)=>{
  const sel='[name="'+name+'"]'
  await tap(sel)
  await p.fill(sel,value)
 }
 const tab=async i=>{await tap('[data-tab="'+i+'"]');assert.equal(await run(()=>page),i)}
 const order=sel=>'[onclick="'+sel+'"]'
 const close=()=>tap('.sheet-head button')
 const plus='.create',backPlus='.return-plus',submit='button[form="number-form"]'
 const confirm='section.prompt .primary',cancel='section.prompt .big:last-child',undo='output button'
 const search=()=>tap(order('findNumber()'))
 const data=()=>run(()=>cards)
 async function toastGuard(){
  const before=await run(()=>trace.scene())
  const [x,y,above,covered]=await run(()=>{
   const o=$('output'),r=o.getBoundingClientRect(),nav=dock.getBoundingClientRect()
   const x=r.left+21,y=r.top+r.height/2
   return [x,y,r.bottom<nav.top,document.elementFromPoint(x,y)===o]
  })
  assert.ok(above&&covered,'Status message lost its hit area or overlapped navigation')
  await p.touchscreen.tap(x,y)
  await checkClosed()
  assert.deepEqual(await run(()=>trace.scene()),before,'Tapping feedback changed the page')
  assert.equal(await p.locator('output button:visible').count(),1)
 }
 const checkClosed=async()=>assert.equal(await run(()=>layer.hidden&&!stack.length&&!main.inert&&!dock.inert),true)
 const first='.sim-row',row='main .sim-row'
 try{
  await p.goto(entry)
  await tap('.empty .import')
  assert.equal(await run(()=>testBridge.reads),1)
  await tap('.empty .primary')
  await tap(submit)
  assert.equal(await run(()=>document.activeElement.name),'carrier')
  await close()
  await tap(plus)
  await tap('.plus-shade')
  await checkClosed()
  await tap(plus)
  for(const i of [0,1,2,3,4,5,-1]){
    await tap(order('presetPicker()'))
    await tap(order('pickPlan('+i+')'))
    assert.equal(await run(i=>i===-1?true:$('[name=carrier]').value===getPlans()[i][0],i),true)
  }
  const formValues=()=>run(()=>[...new FormData($('#number-form'))])
  await tap(order('presetPicker()'))
  await tap(order('pickPlan(1)'))
  await field('remind_days','18')
  await field('action','Keep this custom method')
  const customized=await formValues()
  await tap(order('presetPicker()'))
  await tap(order('pickPlan(1)'))
  assert.deepEqual(await formValues(),customized)
  await field('carrier','Example Mobile')
  await field('name','Weekend')
  await field('phone','+1 202 555 0114')
  await field('action','Send a message')
  await field('note','Test note')
  const manual=await formValues()
  await tap(order('presetPicker()'))
  await tap(order('pickPlan(-1)'))
  assert.deepEqual(await formValues(),manual)
  await tap(order('datePicker()'))
  await tap(order('moveMonth(-1)'))
  await tap(order('moveMonth(1)'))
  await tap(order('yearList()'))
  await tap(order('chooseYear(1900)'))
  await tap(order('yearList()'))
  await tap(order('chooseYear(2026)'))
  await tap(order('chooseDate(today())'))
  await tap(order('datePicker()'))
  await tap('.dates [aria-label="2026-12-01"]')
  assert.equal(await run(()=>$('[name=last_action_date]').value),'2026-12-01')
  await field('cycle_days','0')
  await tap(submit)
  assert.equal(await run(()=>$('[aria-invalid=true]').name),'cycle_days')
  await field('note','Updated other field')
  assert.equal(await run(()=>$('[aria-invalid=true]')?.name),'cycle_days')
  await tap(order('datePicker()'))
  await tap('.dates [aria-label="2026-12-01"]')
  assert.equal(await run(()=>$('[aria-invalid=true]')?.name),'cycle_days')
  await field('note','Test note')
  await field('cycle_days','10')
  await field('remind_days','10')
  await tap(submit)
  assert.equal(await run(()=>$('[aria-invalid=true]').name),'remind_days')
  await field('remind_days','4')
  await tap(backPlus)
  await tap(confirm)
  assert.equal(await run(()=>$('textarea').value),'Test note')
  await tap(submit)
  assert.equal((await data()).length,1)
  await tap(confirm)
  await checkClosed()
  assert.equal(await run(()=>testBridge.enabled),true)
  await tap(plus)
  await field('carrier','Discard this draft')
  await tap(backPlus)
  await tap('.discard')
  await checkClosed()
  assert.equal((await data()).length,1)
  await tap(plus)
  await field('carrier','Business')
  await field('phone','12025550114')
  await tap(submit)
  await tap(cancel)
  assert.equal((await data()).length,1)
  await tap(submit)
  await tap(confirm)
  assert.equal((await data()).length,2)
  await tap('.order')
  assert.equal(await run(()=>$('main .grow b').textContent),'Business')
  await tap('.order')
  await tap('.hero')
  await tap(order('calendar(0)'))
  assert.match(await run(()=>testBridge.files.at(-1).data),/^BEGIN:VCALENDAR/)
  await tap(order('edit(0)'))
  await field('note','Changed')
  await tap(submit)
  assert.equal((await data())[0].note,'Changed')
  await tap(undo)
  assert.equal((await data())[0].note,'Test note')
  await tap(row)
  await tap(order('removeCard(0)'))
  await tap(cancel)
  await tap(order('removeCard(0)'))
  await tap(confirm)
  assert.equal((await data()).length,1)
  await toastGuard()
  await tap(undo)
  assert.equal((await data()).length,2)
  await search()
  await tap('#query')
  await p.fill('#query','０１１４')
  assert.equal(await p.locator('#matches .row').count(),2)
  await tap('.choices button:last-child')
  assert.equal(await p.locator('#matches .row').count(),1)
  await tap('#matches .row')
  await close()
  assert.equal(await run(()=>$('#query').value),'０１１４')
  await tap('.choices button:first-child')
  await tap('.query .round')
  assert.equal(await run(()=>$('#query').value),'')
  await p.fill('#query','missing')
  assert.equal(await p.locator('.search-empty').count(),1)
  await p.keyboard.press('Enter')
  await close()
  await tap(order('alerts()'))
  await tap('#inbox .row')
  await close()
  await tap('#inbox button.line')
  assert.equal(await run(()=>page),3)
  await tab(0)
  await tap(row)
  await tap(order('done(0)'))
  await tap(cancel)
  await tap(order('done(0)'))
  await tap(confirm)
  assert.deepEqual((await data())[0].history,['2026-12-07'])
  await tab(2)
  await tap('.event')
  assert.equal(await run(()=>$('.identity').dataset.index),'0')
  await tap(order('edit(0)'))
  await field('note','Edited from history')
  await tap(submit)
  assert.equal(await run(()=>page),2)
  assert.equal((await data())[0].note,'Edited from history')
  await tap(undo)
  assert.equal(await run(()=>page),2)
  await tab(1)
  assert.equal(await run(()=>$('output').hidden),true,'Stale message carried to a different tab')
  await tap(order('moveAgenda(-1)'))
  await tap(order('moveAgenda(1)'))
  await tap('.page-heading .pill')
  await tap('.sub-title .pill')
  await tap('.event')
  await close()
  await tap('.month-grid button.now')
  await tap('.month-grid button.now')
  assert.equal(await run(()=>calendarFilter),'')
  await tab(3)
  await run(()=>trace.originalSettings=[...main.querySelectorAll('button')])
  for(const mode of ['day','night','system']){
   await tap(order('themeMenu()'))
   await tap('[data-mode="'+mode+'"]')
   assert.equal(await run(()=>localStorage.theme),mode)
   assert.ok(await run(()=>trace.originalSettings.every(b=>b.isConnected)))
  }
  for(const lang of await run(()=>Object.keys(languages).reverse())){
   await tap(order('languageMenu()'))
   await tap('[data-lang="'+lang+'"]')
   assert.equal(await run(()=>preference),lang)
  }
  await run(()=>trace.originalSettings=[...main.querySelectorAll('button')])
  for(const enabled of [false,true]){
   await tap(order('toggle()'))
   assert.equal(await run(()=>testBridge.enabled),enabled)
  }
  await tap(order('timeMenu()'))
  await tap('.wheel:first-child [data-step="10"]')
  await tap('.wheel:last-child [data-step="1"]')
  await tap('#save-time')
  assert.equal(await run(()=>timeText()),'10:01')
  await tap(order('timeMenu()'))
  await tap('.wheel:first-child [data-step="9"]')
  await close()
  assert.equal(await run(()=>timeText()),'10:01')
  for(const masked of [false,true]){
   await tap(order('toggleMask()'))
   assert.equal(await run(()=>mask),masked)
  }
  assert.ok(await run(()=>trace.originalSettings.every(b=>b.isConnected)),
   'Changing one setting remounted other controls')
  await tap(order('backup()'))
  assert.deepEqual(await run(()=>JSON.parse(testBridge.files.at(-1).data).cards),await data())
  await run(()=>testBridge.input=JSON.stringify([{...cards[0],name:'Imported',phone:'2025550199'}]))
  await tap(order('read()'))
  await tap(cancel)
  assert.equal((await data()).length,2)
  await tap(order('read()'))
  await tap(confirm)
  assert.equal((await data()).length,3)
  await tap(undo)
  assert.equal((await data()).length,2)
  const original=await data()
  for(const i of [3,2,1,0]){
   await tab(i)
   await run(()=>main.scrollTop=92)
   const y=await run(()=>main.scrollTop)
   await tap(plus)
   await field('carrier','From tab '+i)
   await tap(submit)
   await checkClosed()
   assert.equal((await data()).length,original.length+1)
   assert.deepEqual(await run(()=>[page,main.scrollTop]),[i,y])
   await tap(undo)
   assert.deepEqual(await data(),original)
   assert.deepEqual(await run(()=>[page,main.scrollTop]),[i,y])
  }
  await tab(3)
  await run(()=>testBridge.input='{broken')
  await tap(order('read()'))
  await checkClosed()
  assert.equal((await data()).length,2)
  await collect()
  await run(()=>localStorage.atunio='{broken')
  await p.reload()
  await tap('.recovery .primary')
  assert.equal(await run(()=>testBridge.files.at(-1).data),'{broken')
  await run(()=>testBridge.input=JSON.stringify([{name:'Recovered',last_action_date:'2026-10-11',cycle_days:90}]))
  await tap('.recovery .import')
  await tap(cancel)
  assert.equal(await run(()=>localStorage.atunio),'{broken')
  await tap('.recovery .import')
  await tap(confirm)
  await checkClosed()
  assert.equal((await data())[0].name,'Recovered')
  await collect()
  assert.deepEqual(errors,[])
  const missing=[...available].filter(k=>!visited.has(k))
  assert.deepEqual(missing,[],'Untested controls '+missing)
  console.log(width,scheme,total,'trusted taps across',visited.size,'distinct controls')
 }catch(e){
  console.error('Failed step',step,await run(()=>({page,stack:stack.length,title:$('#dialog-title')?.innerText,focused:document.activeElement.name,last:trace.hit.slice(-6)})))
  throw e
 }finally{await p.close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  await exercise(browser,360,744,'dark')
  await exercise(browser,320,590,'light')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
