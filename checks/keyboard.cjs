// Verify the input, action and background hit targets as a keyboard opens,
// changes size and closes. Use both WebView insets and the old resize path.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const entry=require('node:url').pathToFileURL('app/src/main/assets/index.html').href
const languages=['zh-CN','zh-TW','en','ja','de','es','fr','pt']
async function exercise(browser,width,height,resize){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,
  deviceScaleFactor:2,locale:'zh-CN',timezoneId:'Asia/Shanghai',reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const run=(fn,arg)=>p.evaluate(fn,arg)
 const settle=()=>run(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 const tap=async sel=>{
  const point=await run(sel=>{
   const e=$(sel),r=e.getBoundingClientRect()
   const x=r.left+r.width/2,y=r.top+r.height/2
   if(!e.contains(document.elementFromPoint(x,y)))throw Error('Covered control '+sel)
   return [x,y]
  },sel)
  await p.touchscreen.tap(...point)
 }
 async function keyboard(visible){
  if(resize)await p.setViewportSize({width,height:visible})
  else await run(y=>setKeyboardInset((innerHeight-y)*devicePixelRatio),visible)
  await settle()
 }
 try{
  await p.goto(entry)
  await run(()=>{
   cards=Array.from({length:18},(_,i)=>({
    name:'Trip '+i,id:'item-'+i,phone:'',action:'',note:'',carrier:'Test',
    history:[],cycle_days:90,remind_days:14,last_action_date:today()
   }))
  })
  for(const locale of languages){
   const message=[width,height,locale,resize?'resize':'inset'].join(' ')
   const start=await run(id=>{
    chooseLanguage(id)
    main.scrollTop=234
    window.rows=JSON.stringify(cards)
    return main.scrollTop
   },locale)
   await settle()
   await tap('.create')
   await tap('[name=carrier]')
   await keyboard(118)
   const visible=()=>run(()=>{
    const hit=s=>{
     const element=$(s),r=element.getBoundingClientRect()
     return element.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))&&
       r.top>=0&&r.bottom<=layer.getBoundingClientRect().bottom+1
    }
    const body=$('.sheet-body').getBoundingClientRect()
    const active=document.activeElement
    const field=active.getBoundingClientRect(),bottom=($('.error')||active).getBoundingClientRect().bottom
    return [field.top>=body.top-1,bottom<=body.bottom+1,
     hit('.return-plus'),hit('.sheet-head button'),hit('.sheet-foot button'),
     main.inert&&dock.inert,$('.sheet-body').scrollWidth<=$('.sheet-body').clientWidth+1,
     JSON.stringify(cards)===rows]
   })
   const ok=Array(8).fill(true)
   await tap('.sheet-foot button')
   await settle()
   assert.deepEqual(await visible(),ok,'Carrier validation '+message)
   assert.equal(await run(()=>$('[aria-invalid]')?.name),'carrier')
   await p.fill('[name=carrier]','Sample')
   await p.fill('[name=cycle_days]','3800')
   await tap('.sheet-foot button')
   await settle()
   assert.equal(await run(()=>$('[aria-invalid]')?.name),'cycle_days')
   assert.deepEqual(await visible(),ok,'Cycle validation '+message)
   await p.fill('[name=cycle_days]','80')
   for(const [name,h] of [['phone',146],['action',188],['note',215],['note',118]]){
    await run(name=>$('[name="'+name+'"]').focus({preventScroll:true}),name)
    await keyboard(h)
    assert.deepEqual(await visible(),ok,name+' '+h+' '+message)
   }
   await keyboard(height)
   assert.deepEqual(await visible(),ok,'Keyboard dismissed '+message)
   await tap('.return-plus')
   await tap('.discard')
   assert.ok(await run(()=>layer.hidden&&!main.inert&&!dock.inert))
   await tap('.tools button')
   await keyboard(118)
   assert.ok(await run(()=>document.activeElement===$('#query')&&$('#query').placeholder===t('搜索')&&
    $('.sheet-body').clientHeight>=52&&$('.choices').scrollWidth<=$('.choices').clientWidth+1),message)
   await p.fill('#query','Trip 11')
   assert.equal(await run(()=>$('#matches .row')?.dataset.card),'11')
   await tap('.query .round')
   assert.equal(await run(()=>$('#query').value),'')
   await tap('.choices button:last-child')
   await tap('.choices button:first-child')
   await keyboard(height)
   assert.ok(await run(()=>$('#query').placeholder===t('名称、运营商或尾号')))
   await tap('.sheet-head button')
   assert.deepEqual(await run(()=>[main.scrollTop,page,layer.hidden,main.inert,dock.inert,JSON.stringify(cards)===rows]),
      [start,0,true,false,false,true],message)
  }
  assert.deepEqual(errors,[])
 }finally{await p.close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const [w,h,resize] of [[320,590,false],[360,744,false],[500,320,false],[744,360,false],[744,360,true]]){
   await exercise(browser,w,h,resize)
  }
  console.log('8 languages × 5 viewport configurations passed with keyboard changes, validation, search and background checks')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
