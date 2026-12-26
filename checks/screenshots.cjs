// Documentation images from an isolated browser. The device is never accessed.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {mkdirSync}=require('node:fs')
const root='docs/images'

;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  mkdirSync(root,{recursive:true})
  try{
    for(const lang of ['zh-CN','en']){
      const page=await browser.newPage({locale:lang,timezoneId:'Asia/Shanghai',isMobile:true,
        hasTouch:true,viewport:{width:390,height:832},deviceScaleFactor:2,
        reducedMotion:'reduce',colorScheme:'dark'})
      await page.clock.setFixedTime(new Date('2026-12-07T12:00:00+08:00'))
      await page.goto(pathToFileURL('app/src/main/assets/index.html').href)
      await page.evaluate(()=>{
        const labels=locale==='en'?['UK travel','Spare line','New Zealand','Work','Travel eSIM','Personal']:
          ['英国旅行卡','备用号码','新西兰旅行卡','工作号码','出行 eSIM','个人号码']
        const plans=getPlans()
        cards=[5,10,15,20,24,29].map((remaining,i)=>{
          const [carrier,cycle_days,remind_days,action]=plans[[0,2,3,1,4,5][i]]
          return {id:'demo-'+i,name:labels[i],phone:'+1 202 555 01'+[14,27,38,46,59,63][i],
            carrier,cycle_days,remind_days,action,note:'',history:[],
            last_action_date:shift(today(),remaining-cycle_days)}
        })
        render()
      })
      const snap=async name=>{
        await page.evaluate(async()=>{
          await document.fonts.ready
          await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))
          await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
        })
        await page.screenshot({path:root+'/'+lang+'-'+name+'.jpg',type:'jpeg',quality:94})
      }
      await snap('home')
      await page.evaluate(()=>{setTheme('day');go(1)})
      await snap('agenda')
      await page.evaluate(()=>{setTheme('night');go(0);findNumber()})
      await snap('search')
      await page.evaluate(()=>{
        closeSheet();$('.create').click();presetPicker();pickPlan(0)
      })
      await snap('add')
      await page.close()
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
