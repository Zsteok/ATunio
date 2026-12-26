// Real touch, mid-animation and pixel checks of everything under the dialog.
// All numbers and history entries are generated for this temporary profile.
const {chromium}=require('playwright')
const {PNG}=require('pngjs')
const assert=require('node:assert/strict')
const entry=require('node:url').pathToFileURL('app/src/main/assets/index.html').href

function compare(a,b,stage){
 assert.deepEqual([b.width,b.height],[a.width,a.height])
 let count=0,worst=0,left=a.width,right=0,top=a.height,bottom=0
 for(let k=0;k<a.data.length;k+=4){
  let delta=0
  for(let c=k;c<k+3;c++)delta=Math.max(delta,Math.abs(a.data[c]-b.data[c]))
  if(delta<=2)continue
  const x=k/4%a.width,y=Math.floor(k/4/a.width)
  count++
  worst=Math.max(worst,delta)
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
 }
 assert.ok(count<=8&&worst<=8,stage+' changed '+count+' pixels, max '+worst+' within '+[left,top,right,bottom])
 return count
}

async function exercise(browser,width,height,colorScheme){
 const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,
  locale:'zh-CN',timezoneId:'Asia/Shanghai',colorScheme})
 const errors=[]
 p.on('pageerror',error=>errors.push(error.message))
 p.setDefaultTimeout(4000)
 const run=(fn,...args)=>p.evaluate(fn,...args)
 const cdp=await p.context().newCDPSession(p)
 const wait=()=>run(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
 const shot=async()=>PNG.sync.read(await p.screenshot({caret:'hide'}))
 const state=()=>run(()=>window.underlay())
 let base,reference,id,frames=0,checks=0,changed=0,touches=0
 async function start(which,y=558){
  id=which
  await run(([index,y])=>{
   go(index)
   main.scrollTop=y
   for(const a of document.getAnimations())if(a.effect.target?.closest?.('main,nav'))a.finish()
  },[id,y])
  await wait()
  // The spring advances with requestAnimationFrame outside Web Animations.
  await p.waitForFunction(()=>getComputedStyle(dock).getPropertyValue('--up').trim()==='0.0000'&&
   Math.abs($('.lens').getBoundingClientRect().left-dock.getBoundingClientRect().left-
    4-page*$('[data-tab="1"]').getBoundingClientRect().width)<.05)
  await wait()
  base=await state()
  reference=await shot()
 }
 async function verify(stage,visual=false){
  const label=[width,colorScheme,id,stage].join('/')
  assert.deepEqual(await state(),base,label+' changed the background state')
  const good=await run(()=>[main,dock,$('header')].every(e=>e.inert===!layer.hidden)&&
   (!layer.hidden||(!sheet.childElementCount&&!stack.length&&!$('.dialog-surface')&&
    !layer.contains(document.activeElement)&&!dock.classList.contains('held')&&!drag)))
  assert.ok(good,label+' inconsistent focus or hit testing')
  checks++
  if(visual){
   // Keep the entire stack mounted, with the same inert state, keyboard
   // and scroll geometry. Only hide its paint to expose the original layer.
   await run(()=>document.documentElement.classList.add('inspect'))
   await wait()
   const current=await shot()
   await run(()=>document.documentElement.classList.remove('inspect'))
   changed+=compare(reference,current,label)
   frames++
  }
 }
 async function tap(sel,freeze=false){
  const [x,y]=await run(([sel,freeze])=>{
   const el=$(sel)
   if(!el||el.closest('[inert]')||el.disabled)throw Error('No active target '+sel)
   const v=el.closest('.sheet-body')
   if(v&&!el.matches('.sheet-body')){
    const b=el.getBoundingClientRect(),r=v.getBoundingClientRect()
    if(b.bottom>r.bottom-2||b.top<r.top+2)v.scrollTop+=(b.top+b.bottom-r.top-r.bottom)/2
   }
   const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
   if(!el.contains(document.elementFromPoint(x,y)))throw Error('Obscured '+sel+' at '+[x,y])
   window.hit=false
   window.addEventListener('click',e=>{
    window.hit=el.contains(e.target)&&e.isTrusted||e.composedPath().includes(el)&&e.isTrusted
    if(freeze)queueMicrotask(()=>{
     for(const a of layer.getAnimations({subtree:true})){
      a.pause()
      a.currentTime=a.effect.getTiming().duration*.39
     }
    })
   },{once:true})
   return [x,y]
  },[sel,freeze])
  await p.touchscreen.tap(x,y)
  assert.equal(await run(()=>window.hit),true,'Untrusted or incorrect hit '+sel)
  touches++
  if(freeze)assert.ok(await run(()=>layer.getAnimations({subtree:true}).some(a=>a.playState==='paused')),'No running transition for '+sel)
  else await settle()
 }
 async function settle(){
  await run(async()=>{
   const live=layer.getAnimations({subtree:true}).filter(a=>a.playState==='running'||a.playState==='paused')
   for(const a of live)if(a.effect.getTiming().iterations!==Infinity)a.finish()
   await Promise.allSettled(live.map(a=>a.finished))
  })
  await wait()
 }
 async function swipe(x,from,to){
  for(let i=0;i<=6;i++){
   await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y:from+(to-from)*i/6}]})
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await wait()
 }
 const ime=async inset=>{
  await run(n=>setKeyboardInset(n*devicePixelRatio),inset)
  await wait()
 }
 const back='.sheet-head button'
 const suspended=async(sel,stage)=>{
  await tap(sel,true)
  await verify(stage,true)
  await settle()
 }
 try{
  await p.clock.setFixedTime(new Date('2026-12-07T08:35:00+08:00'))
  await p.goto(entry)
  await p.addStyleTag({content:`
   html.inspect body aside{opacity:0!important}
   /* The foreground toggle intentionally replaces the dock's add glyph. */
   html.inspect nav .create[aria-expanded=true]{opacity:1!important}
  `})
  await run(()=>{
   mask=true
   cards=Array.from({length:27},(_,i)=>({
    name:'旅行卡 '+i,carrier:'Demo',phone:'+1 202 555 01'+(10+i),id:'test-'+i,
    action:'',note:'',cycle_days:90,remind_days:14,last_action_date:shift(today(),i-92),
    history:[shift(today(),-10-i),shift(today(),-43-i)]
   }))
   const rect=el=>{
    const r=el.getBoundingClientRect()
    return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*100))
   }
   window.underlay=()=>({
    page,active:$('nav [aria-current=page]')?.dataset.tab,side:[calendarMonth,calendarFilter,mask,sort,reminderMinute],
    storage:JSON.stringify(localStorage),records:JSON.stringify(cards),
    scroll:[scrollX,scrollY,main.scrollTop,main.scrollHeight],
    controls:[...document.querySelectorAll('header,header button,main>*,nav,nav button,.lens,.header-glass,.dock-fade')].map(rect),
    labels:[$('header').textContent,main.textContent,dock.textContent],
    filters:[getComputedStyle(dock,'::before').backdropFilter,getComputedStyle($('.header-glass')).backdropFilter]
   })
  })
  for(const index of [0,1,2,3]){
   await start(index)
   await suspended('.tools button','search entering')
   const top=await run(()=>$('#query').getBoundingClientRect().top)
   assert.ok(top>=12&&top<=30)
   await ime(276)
   await verify('search keyboard',true)
   assert.deepEqual(await run(()=>[document.activeElement===$('#query'),$('#query').getBoundingClientRect().top]),[true,top])
   await p.fill('#query','旅行')
   await tap('.choices button:last-child')
   await verify('search scope')
   await tap('#matches .row',true)
   await ime(0)
   await settle()
   await verify('search detail',true)
   await tap(back)
   assert.equal(await run(()=>$('#query').value),'旅行')
   await suspended(back,'search returning')
   await verify('search closed',true)
   await suspended('.create','add entering')
   await swipe(4,height*.71,90)
   await p.mouse.move(4,height/2)
   await p.mouse.wheel(0,570)
   await verify('scroll over dimmed page')
   await tap('[name=carrier]')
   await ime(272)
   await verify('editor keyboard',true)
   const resumed=await run(()=>{
    const focus=document.activeElement,first=main.firstElementChild,bar=$('header').firstElementChild
    const input=$('[name=carrier]')
    refreshApp()
    return focus===input&&focus===document.activeElement&&first===main.firstElementChild&&bar===$('header').firstElementChild
   })
   assert.ok(resumed,'App resume rebuilt the page or moved field focus')
   await verify('resume during keyboard',true)
   await tap('[name=note]')
   await wait()
   const reachable=await run(()=>{
    const btn=$('.return-plus').getBoundingClientRect(),card=sheet.getBoundingClientRect()
    const pane=$('.sheet-body').getBoundingClientRect(),note=$('textarea').getBoundingClientRect()
    return btn.top>card.bottom&&btn.bottom<=layer.getBoundingClientRect().bottom&&
     note.top>=pane.top-1&&note.bottom<=pane.bottom+1
   })
   assert.ok(reachable,'Keyboard covered the field or action')
   await ime(0)
   await tap('[onclick="datePicker()"]')
   await tap('[onclick="yearList()"]')
   await verify('nested date picker',true)
   await tap(back);await tap(back)
   await tap('.return-plus',true)
   await verify('add returning',true)
   // Attempt to use the notification button, a tab and a list row during
   // collapse. None may consume the touch while the scene is inert.
   for(const [x,y] of [[width-39,30],[54,height-42],[84,190]])await p.touchscreen.tap(x,y)
   await verify('taps through exit')
   await settle()
   await verify('add closed',true)
   await tap('.tools button:last-child')
   await tap('#inbox .row')
   await verify('reminder detail')
   await tap(back)
   await tap(back)
   await verify('reminders closed',true)
   if(index!==3){
    const visible=await run(()=>{
     const list=[...main.querySelectorAll('.event,.sim-row')]
     const node=list.find(el=>{
      const r=el.getBoundingClientRect()
      return r.top>105&&r.bottom<innerHeight-100
     })
     if(!node)return false
     node.setAttribute('data-tap','')
     return true
    })
    assert.ok(visible,'Missing visible test row')
    await tap('[data-tap]')
    await tap('[onclick^="edit("]')
    await p.fill('[name=note]','Local draft')
    await tap(back)
    await verify('discard prompt',true)
    await tap('.discard')
    await tap(back)
    await verify('draft discarded',true)
   }else{
    await start(index,0)
    for(const item of ['themeMenu','languageMenu','timeMenu']){
     await tap('[onclick="'+item+'()"]')
     await verify(item+' open',true)
     await tap(back)
     await verify(item+' closed',true)
    }
   }
  }
  assert.deepEqual(errors,[])
  console.log(width,colorScheme,checks,'underlay checks,',frames,'pixel comparisons,',changed,'changed pixels,',touches,'target taps')
 }finally{
  await p.close()
 }
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  await exercise(browser,360,744,'dark')
  await exercise(browser,320,590,'light')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
