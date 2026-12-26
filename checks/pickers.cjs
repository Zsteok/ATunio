// Check every selectable value, including both ends of the wheels and the
// year picker. These are real touch events inside a temporary browser profile.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const entry=require('node:url').pathToFileURL('app/src/main/assets/index.html').href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:360,height:744},hasTouch:true,isMobile:true,
   locale:'zh-CN',timezoneId:'Asia/Shanghai',reducedMotion:'reduce'})
  const run=(fn,arg)=>p.evaluate(fn,arg)
  const errors=[]
  let taps=0
  p.on('pageerror',e=>errors.push(e.message))
  await p.clock.setFixedTime(new Date('2028-02-29T10:15:00+08:00'))
  await p.goto(entry)
  await run(()=>{
   window.hit=false
   document.addEventListener('click',e=>window.hit=e.isTrusted&&e.composedPath().includes(window.target),true)
   go(3)
   main.scrollTop=50
  })
  async function tap(sel){
   const [x,y]=await run(sel=>{
    const e=document.querySelector(sel)
    if(!e||e.disabled||e.closest('[inert]'))throw Error('Unavailable '+sel)
    const scroll=e.closest('.sheet-body,main,.wheel')
    if(scroll){
     if(scroll.matches('.wheel')){
      const i=+e.dataset.step
      if(Math.abs(scroll.scrollTop/44-i)>1)scroll.scrollTop=i*44
     }else{
      const b=e.getBoundingClientRect(),r=scroll.getBoundingClientRect()
      const top=r.top+(scroll===main?75:0),bottom=r.bottom-(scroll===main?90:0)
      if(b.top<top||b.bottom>bottom)scroll.scrollTop+=(b.top+b.bottom-top-bottom)/2
     }
    }
    const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
    if(!e.contains(document.elementFromPoint(x,y)))throw Error('Obscured '+sel+' at '+[x,y])
    window.hit=false
    window.target=e
    return [x,y]
   },sel)
   await p.touchscreen.tap(x,y)
   assert.ok(await run(()=>window.hit),'Missed '+sel)
   taps++
  }
  const call=expression=>'[onclick="'+expression+'"]'
  const back='.sheet-head button'
  const position=()=>run(()=>[main.scrollTop,page,localStorage.atunio,cards.length,localStorage.reminderMinute])
  await tap(call('timeMenu()'))
  const base=await position()
  for(const [side,max] of [['first',24],['last',60]]){
   for(let i=0;i<max;i++){
    const s='.wheel:'+side+'-child'
    await tap(s+' [data-step="'+i+'"]')
    assert.ok(await run(([s,i])=>Math.abs($(s).scrollTop-i*44)<.55,[s,i]),'Wrong '+side+' value '+i)
    assert.deepEqual(await position(),base)
   }
  }
  await tap('#save-time')
  assert.equal(await run(()=>timeText()),'23:59')
  await tap(call('timeMenu()'))
  for(const side of ['first','last'])await tap('.wheel:'+side+'-child [data-step="0"]')
  await tap(back)
  assert.equal(await run(()=>timeText()),'23:59')
  await tap('.create')
  const original=await position()
  const draft=()=>run(()=>[...new FormData($('#number-form'))].filter(([key])=>key!=='last_action_date'))
  const before=await draft()
  await tap(call('datePicker()'))
  for(let y=1900;y<=2028;y++){
   await tap(call('yearList()'))
   await tap(call('chooseYear('+y+')'))
   assert.equal(await run(()=>shownMonth),y+'-02')
   const leap=y%4===0&&(y%100!==0||y%400===0)
   assert.equal(await run(()=>document.querySelectorAll('.dates button').length),leap?29:28)
   assert.deepEqual(await position(),original)
  }
  await tap(call('moveMonth(-1)'))
  for(const [month,n] of [['01',31],['02',29]]){
   for(let i=1;i<=n;i++){
    const day='2028-'+month+'-'+String(i).padStart(2,'0')
    await tap('.dates [aria-label="'+day+'"]')
    assert.equal(await run(()=>$('#number-form').elements.last_action_date.value),day)
    assert.deepEqual(await draft(),before)
    assert.deepEqual(await position(),original)
    await tap(call('datePicker()'))
   }
   if(month==='01')await tap(call('moveMonth(1)'))
  }
  assert.ok(await run(()=>$('[onclick="moveMonth(1)"]').disabled))
  await tap(back)
  await tap('.return-plus')
  assert.equal(await run(()=>layer.hidden),true)
  await tap('[data-tab="1"]')
  await tap(call('moveAgenda(-1)'))
  for(const [month,n] of [['01',31],['02',29]]){
   for(let i=1;i<=n;i++){
    const day='2028-'+month+'-'+String(i).padStart(2,'0')
    const selector=call("selectAgenda('"+day+"')")
    await tap(selector)
    assert.deepEqual(await run(()=>[calendarFilter,$('.month-grid [aria-pressed=true]').innerText.trim(),cards.length,reminderMinute]),
      [day,String(i),0,1439])
   }
   if(month==='01')await tap(call('moveAgenda(1)'))
  }
  assert.deepEqual(errors,[])
  console.log(taps,'touches, 129 year choices, 60 editor dates, 60 calendar dates, all 24 hours and 60 minutes passed')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
