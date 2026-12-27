// Deterministic mid-animation checks use only generated rows in a temporary profile.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const entry=pathToFileURL(resolve('app/src/main/assets/index.html')).href

async function check(browser,width,height,compact,colorScheme,reducedMotion){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,
  reducedMotion,colorScheme,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(4000)
 const run=(fn,arg)=>p.evaluate(fn,arg)
 const settle=()=>run(async()=>{
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  const live=document.getAnimations().filter(a=>Number.isFinite(a.effect.getTiming().iterations)&&
   a.playState==='running'&&a.effect.target?.closest?.('aside,main'))
  await Promise.allSettled(live.map(a=>a.finished))
  await new Promise(requestAnimationFrame)
 })
 const resize=async h=>{await p.setViewportSize({width,height:h});await settle()}
 const counts=()=>run(()=>[...document.querySelectorAll('.choices small')].map(node=>Number(node.textContent)))
 const idle=async()=>{
  await settle()
  assert.equal(await run(()=>layer.hidden&&!sheet.childElementCount&&!stack.length&&
   !document.querySelector('.dialog-surface,.switching,[inert]')&&!sheet.style.cssText&&
   !layer.contains(document.activeElement)&&!document.getAnimations().some(a=>a.effect.target?.closest?.('aside'))),true,'Stale overlay after close')
 }
 try{
  await p.addInitScript(()=>{
   const encode=HTMLCanvasElement.prototype.toDataURL
   window.mapBuilds=0
   HTMLCanvasElement.prototype.toDataURL=function(...args){window.mapBuilds++;return encode.apply(this,args)}
  })
  await p.goto(entry)
  await run(()=>{
   mask=true
   cards=Array.from({length:28},(_,i)=>({
    id:'test-'+i,carrier:'Demo',name:'Travel '+i,phone:'+1 202 555 01'+(10+i),action:'',note:'',
    cycle_days:90,remind_days:14,history:[],last_action_date:shift(today(),i%2?-60:-88)
   }))
   go(0)
  })
  await settle()
  const order=await run(()=>{
   const original=Array.from(main.querySelectorAll('.sim-row'))
   const hero=$('.hero'),button=$('.order')
   button.click()
   const sorted=Array.from(main.querySelectorAll('.sim-row')).map(el=>+el.dataset.card)
   const expected=orderedCards().sort(byName).map(card=>cards.indexOf(card))
   button.click()
   return [sorted.join()===expected.join(),$('.hero')===hero,
    original.every((el,i)=>main.querySelectorAll('.sim-row')[i]===el)]
  })
  assert.deepEqual(order,[true,true,true])
  await settle()
  // Check the first layout before auto visibility resolves. A row's
  // vertical padding must not be added on top of its reserved height.
  for(const n of [2,4]){
   const sizes=await run(async count=>{
    const all=cards
    cards=all.slice(0,count)
    findNumber()
    const size=()=>[sheet.offsetHeight,$('.sheet-body').scrollHeight]
    const first=size()
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    const final=size()
    closeSheet()
    cards=all
    return [first,final]
   },n)
   assert.deepEqual(sizes[0],sizes[1],'Search results changed height during entry with '+n+' rows')
   await idle()
  }
  // A finished animation and its 'finish' event can be a frame apart.
  // At the first completed frame the controls must already be interactive.
  const hits=await run(async()=>{
   async function complete(){
    await Promise.resolve()
    const running=layer.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect.getTiming().iterations))
    for(const a of running)a.finish()
    await Promise.allSettled(running.map(a=>a.finished))
   }
   const reachable=selector=>{
    const el=$(selector)
    if(!el)return false
    const b=el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
   }
   const row='#inbox .row'
   alerts()
   const during=reachable(row)
   await complete()
   const inbox=reachable(row)
   $(row).click()
   await complete()
   const details=reachable('section .big.primary')
   dismiss()
   await complete()
   const restored=reachable(row)
   closeSheet()
   await complete()
   const page=layer.hidden&&reachable('.create')
   $('.create').click()
   await complete()
   const editor=reachable('#number-form .picker')
   togglePlus()
   await complete()
   return {during,inbox,details,restored,page,editor,closed:layer.hidden&&!main.inert}
  })
  assert.deepEqual(hits,{during:reducedMotion==='reduce',inbox:true,details:true,restored:true,page:true,editor:true,closed:true})
  await idle()
  const baseline=await run(()=>window.mapBuilds)
  const optics=()=>run(()=>[getComputedStyle($('main .sim-row')).backdropFilter,
   getComputedStyle(dock,'::before').backdropFilter,getComputedStyle($('.header-glass')).backdropFilter])
  const originalOptics=await optics()
  assert.equal(originalOptics[0],'none')
  assert.match(originalOptics[1],/dock-glass/)
  assert.match(originalOptics[2],/header-glass/)
  await p.locator('[onclick="findNumber()"]').tap()
  await settle()
  const top=await run(()=>$('#query').getBoundingClientRect().top)
  assert.ok(top>=10&&top<=32)
  assert.deepEqual(await optics(),originalOptics,'Changed backdrop while inactive')
  assert.equal(await run(()=>document.activeElement===$('#query')&&getComputedStyle($('#query')).boxShadow==='none'),true)
  await resize(compact)
  assert.equal(await run(()=>$('#query').getBoundingClientRect().top),top,'Field moved with the keyboard')
  assert.deepEqual(await counts(),[28,14])
  await p.fill('#query','０１１０')
  assert.deepEqual(await counts(),[1,1])
  await p.fill('#query','2025550110')
  assert.deepEqual(await counts(),[0,0],'Masked search matched the hidden part of a number')
  await settle()
  assert.equal(await p.locator('#matches .search-empty').count(),1)
  await p.locator('.query button').tap()
  assert.equal(await run(()=>document.activeElement===$('#query')&&!$('#query').value),true)
  await p.fill('#query','  tRaVeL  ')
  await p.locator('.choices button:last-child').tap()
  await settle()
  assert.equal(await p.locator('#matches .row').count(),14)
  const scroll=await run(()=>$('.sheet-body').scrollTop=112)
  await run(()=>$('#matches .row:nth-child(3)').click())
  await resize(height)
  assert.equal(await run(()=>!!$('.identity')&&!!$('section.nested')&&stack.length===1),true)
  // Pause on the first frame of the return. The input must be inside the
  // moving card even when the detail and the results have different heights.
  const state=await run(async()=>{
   dismiss()
   await Promise.resolve()
   for(const a of document.getAnimations())if(a.effect.target?.closest?.('aside')){a.pause();a.currentTime=0}
   const box=dialogMotion.current(),field=$('.query').getBoundingClientRect()
   const status=[field.top>=box.top&&field.bottom<=box.bottom,!!$('.dialog-surface')]
   for(const a of document.getAnimations())if(a.playState==='paused')a.play()
   return status
  })
  assert.deepEqual(state,[true,reducedMotion!=='reduce'])
  await settle()
  assert.deepEqual(await run(()=>[$('#query').value,$('.sheet-body').scrollTop,
   $('.choices button:last-child').getAttribute('aria-pressed'),!!$('.dialog-surface')]),['  tRaVeL  ',scroll,'true',false])
  await resize(compact)
  const original=await run(()=>{
   $('#query').focus({preventScroll:true})
   const h=sheet.offsetHeight
   closeSheet()
   for(const a of sheet.getAnimations()){a.pause();a.currentTime=30}
   return h
  })
  await p.setViewportSize({width,height})
  if(reducedMotion!=='reduce'){
   assert.equal(await run(()=>main.inert&&dock.inert&&sheet.offsetHeight),original,'Dialog expanded during dismissal')
   await run(()=>sheet.getAnimations().forEach(a=>a.play()))
  }
  await idle()
  await p.waitForTimeout(125)
  assert.equal(await run(()=>window.mapBuilds),baseline,'Keyboard resized the obscured glass')
  assert.deepEqual(await optics(),originalOptics,'Background optics changed after dismissal')
  await run(()=>$('.create').click())
  await settle()
  assert.equal(await run(()=>{
   const btn=$('.return-plus'),r=btn.getBoundingClientRect(),style=getComputedStyle(btn)
   return r.top>sheet.getBoundingClientRect().bottom&&
    (style.backgroundImage!=='none'||style.backgroundColor!=='rgba(0, 0, 0, 0)')&&
    document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('button')===btn
  }),true,'Missing or covered plus')
  await run(()=>{presetPicker();dismiss();datePicker()})
  await settle()
  const month=await run(()=>shownMonth)
  await run(()=>{moveMonth(-1);moveMonth(-1);moveMonth(1);moveMonth(1)})
  await settle()
  assert.equal(await run(()=>shownMonth),month)
  await run(()=>{yearList();dismiss();dismiss()})
  await settle()
  assert.equal(await run(()=>!!$('#number-form')&&!stack.length&&!$('.dialog-surface')&&
   $('.sheet-foot').getBoundingClientRect().bottom<$('.return-plus').getBoundingClientRect().top),true)
  await run(()=>$('.return-plus').click())
  await idle()
  assert.equal(await run(()=>document.activeElement===$('.create')&&getComputedStyle($('.create')).outlineStyle==='none'),true,'Touch return left a ring on the plus button')
  await p.keyboard.press('Shift+Tab')
  await p.keyboard.press('Tab')
  assert.equal(await run(()=>document.activeElement===$('.create')&&getComputedStyle($('.create')).outlineStyle!=='none'),true,'Keyboard focus is invisible')
  await p.keyboard.press('Enter')
  await settle()
  await p.keyboard.press('Escape')
  await idle()
  assert.equal(await run(()=>document.activeElement===$('.create')&&getComputedStyle($('.create')).outlineStyle!=='none'),true,'Keyboard return lost its focus ring')
  await run(async()=>{findNumber();detail(0);await Promise.resolve();goBack();await Promise.resolve();goBack()})
  await idle()
  await run(()=>{findNumber();closeSheet();alerts()})
  await settle()
  assert.equal(await run(()=>!!$('#inbox')&&!$('.find-tools')&&!layer.hidden&&main.inert),true)
  await run(()=>closeSheet())
  await idle()
  assert.equal(await run(()=>[1,3,0,2,1,0].every(i=>{go(i);return document.documentElement.scrollWidth<=innerWidth})),true)
  await settle()
  assert.deepEqual(errors,[])
 }finally{await p.close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  await check(browser,360,744,451,'dark','no-preference')
  await check(browser,320,640,330,'light','no-preference')
  await check(browser,412,840,482,'light','reduce')
  console.log('Search, keyboard, rapid dismissal, picker navigation and glass reuse passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
