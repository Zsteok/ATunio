// A seeded mix of clicks, Back, resume and incoming reminders, without a real phone.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({locale:'zh-CN',viewport:{width:320,height:520},
    reducedMotion:'reduce',isMobile:true,hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
   window.Native={
    language:()=>localStorage.lang,setLanguage:l=>localStorage.lang=l,
    systemLanguage:()=>'en',systemNight:()=>false,enabled:()=>true,reminderMinute:()=>540,
    bars(){},setReminderMinute(){},sync(){},save(){},read(){},leave(){},enable(){}
   }
  })
  await p.clock.setFixedTime(new Date('2028-02-15T12:00:00Z'))
  await p.goto(pathToFileURL('app/src/main/assets/index.html').href)
  for(const [width,height] of [[320,520],[350,740],[760,330],[384,832],[280,430]]){
   await p.setViewportSize({width,height})
   const result=await p.evaluate(([w,h])=>{
    let seed=w*h+7579
    const rand=n=>{seed=(seed*48271)%2147483647;return seed%n}
    const demo={carrier:'Demo',phone:'1',last_action_date:shift(today(),-30),
      remind_days:7,note:'Test',history:[],action:''}
    closeSheet()
    cards=Array.from({length:4},(_,k)=>({...demo,id:'key-'+k,name:'Card '+k,cycle_days:31+k}))
    go(0)
    const trace=[]
    for(let i=0;i<350;i++){
     let step
     if(!layer.hidden&&rand(11)===0){step='Back';goBack()}
     else if(!layer.hidden&&rand(23)===0){step='Reminder';openReminderList()}
     else if(rand(18)===0){step='Resume';refreshApp()}
     else {
      const scope=layer.hidden?'main button,nav button,header button':'aside button'
      const buttons=[...document.querySelectorAll(scope)].filter(x=>
        !x.disabled&&x.offsetWidth&&x.getClientRects().length&&!x.closest('[hidden]'))
      if(!buttons.length)throw Error('No reachable buttons at step '+i)
      const b=layer.hidden&&i%17===0?$('.create'):buttons[rand(buttons.length)]
      step=b.getAttribute('aria-label')||b.innerText.slice(0,24)
      b.click()
     }
     if($('#number-form')&&rand(4)===0){
      const field=$('form').elements.carrier
      field.value='Demo'
      field.dispatchEvent(new Event('input',{bubbles:true}))
     }
     trace.push(step)
     const fail=msg=>{throw Error([w+'x'+h,i,msg,trace.slice(-6).join(' → ')].join(' '))}
     if(!layer.hidden&&(!sheet.firstChild||!$('#dialog-title')||!main.inert))fail('Broken sheet')
     if(layer.hidden&&(main.inert||dock.inert||stack.length))fail('Blocked navigation')
     if(document.querySelectorAll('nav [aria-current=page]').length!==1)fail('Active tab')
     if(!layer.hidden&&sheet.scrollWidth>sheet.clientWidth+2)fail('Dialog overflow')
     if(main.scrollWidth>main.clientWidth+2)fail('Page overflow')
    }
    closeSheet()
    return trace.length
   },[width,height])
   assert.equal(result,350)
   assert.deepEqual(errors,[])
  }
  console.log('1750 navigation steps passed across five viewports')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
