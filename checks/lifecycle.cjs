const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL('app/src/main/assets/index.html').href

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({locale:'zh-CN',timezoneId:'Asia/Shanghai',isMobile:true,
   viewport:{width:360,height:744},hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const run=fn=>p.evaluate(fn)
  const at=local=>p.clock.setFixedTime(new Date(local+'+08:00'))
  await at('2028-02-28T23:58:00')
  await p.goto(url)
  await run(()=>{go(3);timeMenu()})
  await p.locator('.wheel').first().waitFor()
  assert.equal(await run(()=>{
   const [h,m]=document.querySelectorAll('.wheel')
   h.children[11].click()
   m.children[2].click()
   $('#save-time').click()
   return timeText()
  }),'11:02')
  await p.reload()
  assert.equal(await run(()=>timeText()),'11:02')

  await p.emulateMedia({reducedMotion:'reduce'})
  await run(()=>{go(3);timeMenu();alerts();dismiss()})
  assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('.wheel'),w=>w.scrollTop/44)),[11,2])
  await run(()=>{
   const [h,m]=document.querySelectorAll('.wheel')
   h.scrollTop=m.scrollTop=0
   $('#save-time').click()
   go(0)
   $('.create').click()
   presetPicker()
   pickPlan(0)
  })
  assert.equal(await run(()=>timeText()),'00:00')
  await p.fill('[name=carrier]','Demo')
  assert.equal(await run(()=>$('#presetValue').textContent), '自定义')
  await run(()=>datePicker())
  await at('2028-02-29T00:01:00')
  await run(()=>refreshApp())
  assert.ok(await run(()=>!!$('.dates [aria-label="2028-02-29"][aria-pressed=true]:enabled')))
  await run(()=>dismiss())
  assert.deepEqual(await run(()=>{
   const f=$('form').elements
   return [f.last_action_date.max,f.last_action_date.value,f.carrier.value]
  }),['2028-02-29','2028-02-29','Demo'])
  await run(()=>{datePicker();chooseDate('2028-02-28')})
  await at('2028-03-01T00:01:00')
  await run(()=>{refreshApp();openReminderList();openReminderList()})
  assert.deepEqual(await run(()=>[$('form').elements.last_action_date.value, pendingInbox,stack.length]),
   ['2028-02-28',true,0])
  await run(()=>{$('form').requestSubmit()})
  await p.locator('#inbox').waitFor()
  assert.equal(await run(()=>cards.length),1)
  await run(()=>{dismiss();detail(0);done(0);callback();detail(0)})
  assert.ok(await run(()=>$('[onclick^="done("]').disabled))
  await at('2028-03-02T00:01:00')
  await run(()=>refreshApp())
  assert.equal(await run(()=>$('[onclick^="done("]').disabled),false)
  await run(()=>done(0))
  await at('2028-03-03T00:01:00')
  await run(()=>{refreshApp();callback()})
  assert.equal(await run(()=>cards[0].last_action_date),'2028-03-01')
  await run(()=>callback())
  assert.deepEqual(await run(()=>cards[0].history),['2028-03-01','2028-03-03'])
  await run(()=>revert())
  assert.deepEqual(await run(()=>cards[0].history),['2028-03-01'])
  await p.reload()
  assert.equal(await run(()=>timeText()),'00:00')
  assert.deepEqual(errors,[])
  console.log('Fast time selection, clock rollover, picker state, reminders, confirmation and undo passed')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
