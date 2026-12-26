// Live optical sampling, independent hit boxes and interrupted contacts.
const {chromium}=require('playwright')
const {PNG}=require('pngjs')
const assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL('app/src/main/assets/index.html').href

// Compare the annulus outside the icon, not button text or the cast shadow.
function rim(a,b){
 let diff=0,n=0
 const r=a.width/2
 for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){
  const d=Math.hypot(x-r,y-r)/r
  if(d<.56||d>.96)continue
  const i=4*(y*a.width+x)
  for(let k=i;k<i+3;k++){diff+=Math.abs(a.data[k]-b.data[k]);n++}
 }
 return +(diff/n).toFixed(2)
}
async function exercise(browser,width,colorScheme){
 const p=await browser.newPage({viewport:{width,height:744},deviceScaleFactor:2,
  colorScheme,hasTouch:true,isMobile:true,locale:'zh-CN',reducedMotion:'no-preference'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(3500)
 const run=(f,arg)=>p.evaluate(f,arg)
 const cd=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints})
 const tap=s=>p.locator(s).first().tap()
 const frame=()=>run(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 // CDP sometimes acknowledges touchCancel before dispatching pointercancel.
 // Check at dispatch time, after the app's capture handler, not on a timer.
 async function cancel(){
  await run(()=>{
   window.cleaned=null
   document.addEventListener('pointercancel',()=>{
    window.cleaned=!document.querySelector('[data-press],.sliding')
   },{once:true,capture:true})
  })
  await touch('touchCancel')
  await p.waitForFunction(()=>window.cleaned!==null)
  assert.ok(await run(()=>window.cleaned),'Stale contact at pointercancel')
 }
 const rest=()=>run(()=>!document.querySelector('[data-press],.sliding')&&!main.inert&&layer.hidden)
 try{
  await p.goto(url)
  assert.equal(await p.locator('.tools button').count(),2)
  await run(()=>{
   cards=Array.from({length:18},(_,i)=>({id:'t'+i,name:'Line '+i,carrier:'Example',
    phone:'',last_action_date:shift(today(),i-90),cycle_days:90,remind_days:7,history:[today()]}))
   go(0)
   window.map=document.getElementById('tool-glass')
  })
  const boxes=()=>run(()=>Array.from(document.querySelectorAll('.tools button'),b=>{
   const {x,y,width,height}=b.getBoundingClientRect()
   return {x,y,width,height}
  }))
  const rects=await boxes(),[left,right]=rects
  assert.ok(right.x-left.x-left.width>=6)
  for(const r of rects)assert.ok(r.width>=44&&r.width===r.height)
  assert.ok(await run(()=>{
   const group=getComputedStyle($('.tools'))
   return group.backgroundImage==='none'&&group.backdropFilter==='none'&&map&&
    [...document.querySelectorAll('.tools button')].every(b=>{
     const pane=getComputedStyle(b,'::before')
     return pane.backdropFilter.includes('tool-glass')&&pane.borderRadius==='50%'
    })
  }))
  // Feed a moving target into the protected sky, not the scrolling main.
  const capture=async(css)=>{
   await run(css=>{$('header').style.background=css},css)
   await frame()
   const out=[]
   for(const clip of rects)out.push(PNG.sync.read(await p.screenshot({clip})))
   return out
  }
  const stripes='repeating-linear-gradient(90deg,#111 0 8px,#eee 8px 16px)'
  const a=await capture(stripes),b=await capture(stripes+' 8px 0')
  await run(()=>$('header').classList.remove('refracting'))
  const frost=await capture(stripes)
  await run(()=>{$('header').style.background='';$('header').classList.add('refracting')})
  const scores=a.map((img,i)=>[rim(img,b[i]),rim(img,frost[i])])
  for(const [live,warp] of scores)assert.ok(live>5&&warp>2,'Lens did not sample the backdrop '+scores)
  await frame()
  const at=(box,offset=0)=>({x:box.x+box.width/2+offset,y:box.y+box.height/2})
  await p.touchscreen.tap((left.x+left.width+right.x)/2,at(left).y)
  assert.ok(await rest(),'Gap activated an action')
  await touch('touchStart',at(left,-4))
  await p.waitForTimeout(145)
  const spot=()=>run(()=>parseFloat($('.tools button').style.getPropertyValue('--spot-x')))
  const before=await spot()
  assert.ok(await run(()=>parseFloat(getComputedStyle($('.tools button'),'::before').scale)>1&&
    !$('.tools button:last-child').hasAttribute('data-press')))
  await touch('touchMove',at(left,2))
  await frame()
  assert.ok(await spot()>before)
  assert.deepEqual(await boxes(),rects)
  await p.waitForTimeout(450)
  assert.equal(await run(()=>+getComputedStyle($('.tools button'),'::after').opacity),0)
  await cancel()
  assert.ok(await rest())
  for(const [name,selector] of [['first','#query'],['last','#inbox']]){
   await tap('.tools button:'+name+'-child')
   await p.waitForSelector(selector)
   assert.ok(await run(()=>main.inert&&!document.querySelector('[data-press]')))
   await tap('.sheet-head button')
   await p.waitForSelector('aside[hidden]',{state:'attached'})
   assert.deepEqual(await boxes(),rects)
   assert.ok(await rest())
  }
  await run(()=>{go(3);themeMenu()})
  await p.waitForTimeout(335)
  assert.equal(await p.locator('[data-mode][aria-pressed=true]').count(),1)
  await tap('.sheet-head button')
  await p.waitForSelector('aside[hidden]',{state:'attached'})
  await run(()=>timeMenu())
  assert.ok(await run(()=>getComputedStyle($('.time-wheels'),':after').height==='44px'&&
   [...sheet.querySelectorAll('.wheel')].every(w=>w.querySelector('.selected').offsetHeight===44)))
  await p.waitForTimeout(335)
  const clip=await run(()=>{
   const strip=document.createElement('i')
   strip.style.cssText='position:absolute;top:calc(50% - 22px);left:35px;right:35px;height:44px;'+
    'pointer-events:none;background:repeating-linear-gradient(#000 0 4px,#fff 4px 8px)'
   $('.time-wheels').append(strip)
   const r=strip.getBoundingClientRect()
   return {x:Math.round(r.x)+10,y:Math.round(r.y),width:Math.floor(r.width)-20,height:44}
  })
  const strip=async()=>PNG.sync.read(await p.screenshot({clip}))
  const warped=await strip()
  await run(()=>layer.classList.remove('refracting'))
  const soft=await strip()
  let edge=0,core=0
  for(let y=0;y<soft.height;y++){
   const i=4*(y*soft.width+12)
   const diff=Math.abs(warped.data[i]-soft.data[i])
   const v=(y+.5)/soft.height
   if(v<.15||v>.85)edge+=diff
   if(v>.28&&v<.72)core+=diff
  }
  assert.ok(edge>100&&core<5,'Wheel optics should affect the lips only')
  await run(()=>{layer.classList.add('refracting');closeSheet();finishExit();go(0)})
  await p.waitForTimeout(275)
  // Neither the plus nor the day hit regions should move as their faces flex.
  async function hold(selector){
   const item=p.locator(selector).first(),box=await item.boundingBox()
   await touch('touchStart',at(box))
   await p.waitForTimeout(146)
   assert.equal(await item.getAttribute('data-press'),'down',selector)
   assert.deepEqual(await item.boundingBox(),box)
   assert.equal(await item.evaluate(b=>getComputedStyle(b,'::after').animationName),'finger-light')
   await cancel()
   assert.equal(await p.locator('[data-press]').count(),0)
  }
  await hold('.create')
  await tap('.create')
  await p.waitForSelector('aside:not(.opening) #number-form')
  await hold('.return-plus')
  await hold('[onclick="datePicker()"]')
  await tap('[onclick="datePicker()"]')
  await p.waitForTimeout(285)
  await hold('.dates button:enabled')
  await hold('.month-row button:first-child')
  await hold('.sheet-head button')
  await run(()=>{closeSheet();finishExit()})
  assert.ok(await rest())
  // A root theme snapshot can outlive the modal and invisibly intercept
  // the next tap. Check hit testing in the very first unblocked frame.
  await run(()=>go(3))
  await p.waitForTimeout(260)
  for(const mode of [colorScheme==='dark'?'day':'night','system']){
   await tap('[onclick="themeMenu()"]')
   await p.waitForSelector('section:not(.arriving) [data-mode]')
   await tap('[data-mode="'+mode+'"]')
   const first=await run(async()=>{
    for(let i=0;i<90;i++){
     await new Promise(requestAnimationFrame)
     if(!layer.hidden)continue
     const row=$('[onclick="themeMenu()"]'),box=row.getBoundingClientRect()
     return !main.inert&&row.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))
    }
    return false
   })
   assert.ok(first,'Theme transition captured the settings row after dismissal')
  }
  await p.emulateMedia({reducedMotion:'reduce'})
  await touch('touchStart',at(right))
  await frame()
  assert.equal(await run(()=>getComputedStyle($('.tools button:last-child'),'::before').scale),'none')
  await cancel()
  assert.ok(await run(()=>document.getElementById('tool-glass')===map))
  await cd.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]})
  assert.equal(await run(()=>getComputedStyle($('.tools button'),'::before').backdropFilter),'none')
  assert.deepEqual(errors,[])
  console.log(width,colorScheme,'rim change vs moving input and plain frost',scores)
 }finally{await p.context().close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const [width,mode] of [[360,'dark'],[320,'light']])await exercise(browser,width,mode)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
