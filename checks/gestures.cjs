// Touch cancellation, non-clicking fling stops, multi-touch, and modal races.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const entry=require('node:url').pathToFileURL('app/src/main/assets/index.html').href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:360,height:744},locale:'zh-CN',isMobile:true,
   timezoneId:'Asia/Shanghai',hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const run=(fn,arg)=>p.evaluate(fn,arg)
  await p.goto(entry)
  await run(()=>{
   cards=Array.from({length:65},(_,i)=>({
    name:'Travel '+i,carrier:'Test',phone:'202555'+(1000+i),id:'sample-'+i,
    action:'',note:'',cycle_days:90,remind_days:14,last_action_date:shift(today(),i-92),history:[]
   }))
   go(0)
   window.hitLog=[]
   document.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(button)hitLog.push(button.outerHTML.slice(0,30))
   },true)
  })
  const wait=ms=>p.waitForTimeout(ms)
  const reset=async()=>{
   await run(()=>{
    if(!layer.hidden){closeSheet();finishExit()}
    if(page)go(0)
    window.hitLog=[]
   })
   await wait(180)
  }
  // Some Android WebViews send the touch sequence while consuming the
  // compatibility click to stop momentum. Reproduce that exact sequence.
  const simulate=(sel,mode)=>run(([sel,mode])=>{
   main.scrollTop=main.scrollTop===302?374:302
   main.dispatchEvent(new Event('scroll'))
   const node=$(sel)
   const r=node.getBoundingClientRect()
   const x=r.left+r.width/2,y=r.top+r.height/2
   const event=(type,properties={})=>node.dispatchEvent(new PointerEvent(type,{
    bubbles:true,clientX:x,clientY:y,pointerType:'touch',pointerId:5,isPrimary:true,...properties
   }))
   // Avoid native pointer capture: a simulated pointer has no browser ID.
   const capture=node.setPointerCapture
   node.setPointerCapture=()=>{}
   try{
    event('pointerdown')
    if(mode==='move')event('pointermove',{clientY:y+15})
    if(mode==='multi')event('pointerdown',{isPrimary:false,pointerId:6})
    if(mode==='menu')node.dispatchEvent(new Event('contextmenu',{bubbles:true}))
    if(mode==='cancel')event('pointercancel')
    else event('pointerup')
    if(mode==='click')node.click()
    if(mode==='notify')openReminderList()
   }finally{node.setPointerCapture=capture}
  },[sel,mode])
  for(const sel of ['.create','.tools button','.tools button:last-child','[data-tab="2"]']){
   for(const mode of ['lost','click']){
    await reset()
    await simulate(sel,mode)
    await wait(95)
    assert.deepEqual(await run(()=>[hitLog.length,stack.length,layer.hidden,page]),
      sel.includes('tab')?[1,0,true,2]:[1,0,false,0],mode+' '+sel)
   }
  }
  for(const mode of ['move','multi','menu','cancel','notify']){
   await reset()
   await simulate('.create',mode)
   await wait(95)
   assert.deepEqual(await run(()=>[hitLog.length,stack.length,layer.hidden,!!$('#inbox')]),
     [0,0,mode!=='notify',mode==='notify'],'False activation after '+mode)
  }
  await reset()
  await simulate('.sim-row','lost')
  await wait(105)
  assert.equal(await run(()=>layer.hidden&&hitLog.length===0),true,'List tap was replayed on a moving row')
  // A notification can take focus in the middle of a captured tab drag.
  // Releasing the old pointer must neither navigate nor dismiss the reminder.
  const input=await p.context().newCDPSession(p)
  const touch=(type,x)=>input.send('Input.dispatchTouchEvent',{
   type,touchPoints:x?[{x,y:700,id:10}]:[]
  })
  for(const when of ['before-move','while-moving','after-dismiss']){
   await reset()
   await run(()=>main.scrollTop=705)
   await wait(180)
   await touch('touchStart',56)
   if(when==='before-move')await run(()=>openReminderList())
   await touch('touchMove',215)
   if(when!=='before-move')await run(()=>openReminderList())
   await wait(300)
   if(when==='after-dismiss'){
    await run(()=>goBack())
    await wait(250)
   }
   await touch('touchEnd')
   await wait(320)
   const open=when!=='after-dismiss'
   assert.deepEqual(await run(()=>[page,!!drag,!!dock.matches('.held,.tracking'),!!$('#inbox'),
    main.inert,main.scrollTop,hitLog.length]),[0,false,false,open,open,705,0],when)
  }
  await reset()
  const frozen=await run(async()=>{
   main.scrollTop=489
   const start=main.scrollTop
   openReminderList()
   const samples=[]
   for(let i=0;i<8;i++){
    // The compositor can deliver queued positions after the dialog opens.
    main.scrollTop=start+27*(i+1)
    await new Promise(requestAnimationFrame)
    samples.push(main.scrollTop)
   }
   const locked=main.inert&&dock.inert
   closeSheet()
   await new Promise(done=>setTimeout(done,300))
   const after=main.scrollTop
   main.scrollTop=start+300
   await new Promise(requestAnimationFrame)
   return [samples.every(y=>y===start),locked,after===start,main.scrollTop===start+300,
     !main.classList.contains('paused')&&!main.inert&&!dock.inert]
  })
  assert.deepEqual(frozen,[true,true,true,true,true])
  await reset()
  // With a normal Android tap, compatibility click must remain the only action.
  await run(()=>main.scrollTop=600)
  await p.touchscreen.tap(309,702)
  await wait(420)
  assert.deepEqual(await run(()=>[hitLog.length,layer.hidden,stack.length,!!$('#number-form')]),[1,false,0,true])
  await p.touchscreen.tap(309,702)
  await wait(340)
  assert.deepEqual(await run(()=>[hitLog.length,layer.hidden,main.scrollTop,main.inert]),[2,true,600,false])
  // Open a detail row under the exact location of the incoming Delete
  // command. A second real tap on the moving surface must not activate it.
  await run(()=>{main.scrollTop=122;window.hitLog=[]})
  await wait(180)
  const point=await run(()=>{
   const node=[...main.querySelectorAll('.sim-row')].find(e=>{
    const r=e.getBoundingClientRect()
    return r.top<606&&r.bottom>606
   })
   if(!node)throw Error('No row under moving target')
   return [+node.dataset.card,180,606]
  })
  await p.touchscreen.tap(point[1],point[2])
  const moving=await run(()=>{
   for(const a of layer.getAnimations({subtree:true})){a.pause();a.currentTime=70}
   const btn=$('.danger'),r=btn.getBoundingClientRect()
   return [r.left+r.width/2,r.top+r.height/2,btn.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))]
  })
  assert.equal(moving[2],false,'A moving destructive command accepted a hit')
  await p.touchscreen.tap(moving[0],moving[1])
  assert.deepEqual(await run(()=>[stack.length,+$('.identity').dataset.index,cards.length,hitLog.length]),[0,point[0],65,1])
  await run(()=>layer.getAnimations({subtree:true}).forEach(a=>a.play()))
  await wait(330)
  await p.locator('section .danger').tap()
  await wait(340)
  assert.equal(await run(()=>stack.length===1&&sheet.classList.contains('prompt')),true)
  await p.locator('.sheet-head button').tap()
  await wait(330)
  assert.equal(await run(()=>stack.length),0)
  assert.deepEqual(errors,[])
  console.log('Single actions after a fling, cancellation, multi-touch, queued scroll and gesture recovery passed')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
