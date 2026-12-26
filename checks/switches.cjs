// Real touch and key input against a local permission stub. A drag changes
// a switch at most once and leaves the other settings and records alone.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL('app/src/main/assets/index.html').href

async function exercise(browser,reducedMotion){
 const p=await browser.newPage({viewport:{width:360,height:655},hasTouch:true,
  isMobile:true,locale:'zh-CN',reducedMotion})
 const run=(fn,arg)=>p.evaluate(fn,arg)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(2800)
 const cd=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints})
 const maskButton='[onclick="toggleMask()"]',notice='[onclick="toggle()"]'
 try{
  await p.addInitScript(()=>{
   window.calls=[]
   window.allowed=false
   window.Native={
    language:()=>'zh-CN',systemLanguage:()=>'zh-CN',bars(){},systemNight:()=>true,
    reminderMinute:()=>540,enabled:()=>window.allowed,sync(){},
    enable:on=>{calls.push(on);if(!window.reject)window.allowed=on;queueMicrotask(()=>refreshSettings())}
   }
  })
  await p.goto(url)
  await run(()=>{
   cards=[{name:'Test',id:'sample',phone:'5550100',carrier:'Test',action:'',
    last_action_date:today(),cycle_days:90,remind_days:14,history:[]}]
   mask=true;go(3)
   window.original=JSON.stringify(cards)
   window.presses=0
   $('[onclick="toggleMask()"]').addEventListener('click',()=>presses++)
  })
  await p.waitForTimeout(270)
  const center=async sel=>{
   const b=await p.locator(sel+' .switch').boundingBox()
   return {x:b.x+b.width/2,y:b.y+b.height/2}
  }
  async function swipe(sel,from,to,mode='end'){
   const {x,y}=await center(sel)
   const at=d=>({x:x+d,y,id:1})
   await touch('touchStart',at(from))
   await touch('touchMove',at(to))
   assert.ok(await run(()=>!!$('.switch.sliding')),'Thumb did not track')
   if(mode==='blur')await run(()=>window.dispatchEvent(new Event('blur')))
   if(mode==='second')await touch('touchStart',at(to),{x:x-60,y,id:2})
   if(mode==='return')await touch('touchMove',at(from))
   if(mode==='dismiss')await run(()=>themeMenu())
   await touch(mode==='cancel'?'touchCancel':'touchEnd')
   await p.waitForTimeout(65)
   assert.equal(await run(()=>!!$('.switch.sliding')),false,'Stale thumb state')
  }
  async function check(privacy,taps,enabled,calls){
   const result=await run(([a,b])=>[
    mask,presses,$(a).getAttribute('aria-checked'),$(b).getAttribute('aria-checked'),
    window.allowed,window.calls.slice(),page,original===JSON.stringify(cards)
   ],[maskButton,notice])
   assert.deepEqual(result,[privacy,taps,String(privacy),String(enabled),enabled,calls,3,true])
  }
  for(const mode of ['cancel','blur','second','return','dismiss']){
   await swipe(maskButton,10,-11,mode)
   await check(true,0,false,[])
   if(mode==='dismiss')await run(()=>{closeSheet();finishExit()})
  }
  await swipe(maskButton,10,2)
  await check(true,0,false,[])
  await swipe(maskButton,10,-12)
  await check(false,1,false,[])
  await swipe(maskButton,-10,-19)
  await check(false,1,false,[])
  await swipe(maskButton,-10,12)
  await check(true,2,false,[])
  const pos=await center(maskButton)
  await p.touchscreen.tap(pos.x,pos.y)
  await p.waitForTimeout(95)
  await check(false,3,false,[])
  await p.locator(maskButton).press('Space')
  await check(true,4,false,[])
  await p.locator(maskButton).press('Enter')
  await check(false,5,false,[])
  await run(()=>window.reject=true)
  await swipe(notice,-10,10)
  await check(false,5,false,[true])
  await run(()=>window.reject=false)
  await swipe(notice,-10,10)
  await swipe(notice,10,18)
  await check(false,5,true,[true,true])
  await swipe(notice,10,-11)
  await check(false,5,false,[true,true,false])
  await touch('touchStart',pos)
  for(const d of [9,30,65,118])await touch('touchMove',{x:pos.x,y:pos.y-d})
  await touch('touchEnd')
  await p.waitForTimeout(485)
  assert.ok(await run(()=>main.scrollTop>0&&layer.hidden&&!$('[data-press],.sliding')))
  await check(false,5,false,[true,true,false])
  assert.deepEqual(errors,[])
  console.log(reducedMotion,'drag, reversal, cancel, interruption, tap, keyboard, denial and scroll passed')
 }finally{await p.context().close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{for(const m of ['no-preference','reduce'])await exercise(browser,m)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
