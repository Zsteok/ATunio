// From the project root: node checks/popup_stress.cjs [path-to-index.html]
// A temporary Chrome context models WebView adjustResize with a smaller viewport.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const entry=pathToFileURL(path.resolve(process.argv[2]||'app/src/main/assets/index.html')).href
async function run(browser,width,height,keyboard,scale,reduced){
  const p=await browser.newPage({viewport:{width,height},locale:'zh-CN',colorScheme:width===320?'light':'dark',
    reducedMotion:reduced?'reduce':'no-preference',deviceScaleFactor:scale,isMobile:true,hasTouch:true})
  p.setDefaultTimeout(3000)
  const log=(id,info)=>console.log(width,id,JSON.stringify(info))
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const size=h=>p.setViewportSize({width,height:h})
  const click=sel=>p.locator(sel).click()
  const settle=async()=>{
   await p.evaluate(async()=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    await Promise.allSettled(document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getTiming().iterations!==Infinity).map(a=>a.finished))
   })
   await p.waitForFunction(()=>!document.querySelector('aside.opening,aside.leaving'))
  }
  const state=()=>p.evaluate(()=>({
    hidden:layer.hidden,mode:layer.className,stack:stack.length,form:!!document.getElementById('number-form'),
    aria:document.querySelector('.create').getAttribute('aria-expanded'),inert:main.inert,
    title:document.querySelector('#dialog-title')?.innerText,focus:document.activeElement?.name||document.activeElement?.id,
    scroll:document.querySelector('.sheet-body')?.scrollTop
  }))
  const snapField=()=>p.evaluate(()=>{
    const el=document.activeElement,box=el.getBoundingClientRect(),scroller=document.querySelector('.sheet-body')
    const r=scroller.getBoundingClientRect(),hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)
    const err=document.querySelector('.error')?.getBoundingClientRect()
    return {name:el.name||el.id,height:Math.round(r.height),scroll:Math.round(scroller.scrollTop),
      top:Math.round(box.top-r.top),bottom:Math.round(r.bottom-box.bottom),hit:hit===el,
      errorBottom:err?Math.round(r.bottom-err.bottom):undefined,sectionScroll:sheet.scrollTop}
  })
  async function checkField(name,invalid=false){
    const field=await snapField()
    const diagnostic=JSON.stringify(field)
    assert.equal(field.name,name,diagnostic)
    assert.ok(field.hit&&field.top>=-1&&field.bottom>=-1,diagnostic)
    if(invalid)assert.ok(field.errorBottom>=-1,'Clipped validation error '+diagnostic)
    assert.equal(field.sectionScroll,0,'Heading or footer displaced '+diagnostic)
    return field
  }
  async function checkClosed(){
    const result=await state()
    assert.ok(result.hidden&&!result.form&&!result.inert&&result.stack===0&&result.aria==='false',JSON.stringify(result))
    assert.ok(await p.locator('.create').evaluate(el=>el===document.activeElement),'Focus did not return to +')
  }
  async function checkAnchor(){
    const offset=await p.evaluate(()=>{
      const btn=document.querySelector('.return-plus').getBoundingClientRect()
      const rect=sheet.getBoundingClientRect()
      const [x,y]=getComputedStyle(sheet).transformOrigin.split(' ').map(parseFloat)
      return Math.hypot(rect.left+x-btn.left-btn.width/2,rect.top+y-btn.top-btn.height/2)
    })
    assert.ok(offset<1,'Animation pivot displaced by '+offset+'px')
  }
  try{
    await p.goto(entry)
    await settle()
    const plus=await p.locator('nav .create').boundingBox()
    const tap=()=>p.touchscreen.tap(plus.x+plus.width/2,plus.y+plus.height/2)
    await tap()
    await settle()
    await checkAnchor()
    const initial=await state()
    assert.ok(initial.form&&initial.inert&&initial.aria==='true'&&!initial.hidden)
    const effects=await p.evaluate(()=>({
      blur:getComputedStyle(sheet).backdropFilter,
      animations:layer.getAnimations({subtree:true}).map(a=>a.effect.getTiming().duration),
      overflow:document.querySelector('.sheet-body').scrollWidth-document.querySelector('.sheet-body').clientWidth
    }))
    assert.equal(effects.blur,'none','Avoid blurring the backdrop on a scaling card')
    if(reduced)assert.equal(effects.animations.length,0)
    assert.ok(effects.overflow<=1,'Horizontal overflow inside form')

    // Return from the year list and calendar without changing the original scroller.
    await p.evaluate(()=>document.querySelector('.sheet-body').scrollTop=120)
    const scrollState=[await state()]
    for(const action of [()=>datePicker(),()=>yearList(),()=>dismiss(),()=>dismiss()]){
      await p.evaluate(action)
      await settle()
      scrollState.push(await state())
    }
    assert.deepEqual(scrollState.map(s=>s.stack),[0,1,2,1,0])
    assert.ok(scrollState.at(-1).form&&scrollState[0].scroll>0)
    assert.equal(scrollState[0].scroll,scrollState.at(-1).scroll)
    await p.locator('[name=carrier]').focus()
    await size(keyboard)
    await settle()
    await checkAnchor()
    for(const name of ['carrier','name','phone','cycle_days','remind_days','action','note']){
      await p.locator('[name="'+name+'"]').focus()
      await settle()
      await checkField(name)
    }
    await click('[form=number-form]')
    await settle()
    const carrier=await checkField('carrier',true)
    await p.evaluate(()=>{window.previewNode=document.querySelector('#preview').firstElementChild})
    await p.locator('[name=carrier]').fill('A')
    assert.ok(await p.evaluate(()=>window.previewNode&&window.previewNode===document.querySelector('#preview').firstElementChild),
      'Unrelated text entry rebuilt the date preview')
    await p.locator('[name=cycle_days]').fill('0')
    await click('[form=number-form]')
    await settle()
    const cycle=await checkField('cycle_days',true)
    await p.locator('[name=note]').fill('draft')
    await settle()
    await click('.return-plus')
    await size(height)
    await settle()
    await click('.prompt .primary')
    await settle()
    assert.equal(await p.locator('[name=note]').inputValue(),'draft')
    assert.equal(await p.locator('.error').count(),1,'Unrelated notes must not dismiss the error')
    assert.equal(await p.locator('[aria-invalid=true]').getAttribute('name'),'cycle_days')
    await p.locator('[name=cycle_days]').fill('90')
    assert.equal(await p.locator('.error').count(),0,'Correcting that field should clear the warning')
    await click('.return-plus')
    await click('.discard')
    await settle()
    await checkClosed()
    assert.equal(await p.evaluate(()=>cards.length),0)
    if(!reduced){
      await tap()
      await settle()
      await p.locator('[name=phone]').focus()
      await size(keyboard)
      await settle()
      await p.evaluate(()=>{
        window.trace=[]
        const frame=()=>{
          const card=sheet.getBoundingClientRect(),btn=document.querySelector('nav .create').getBoundingClientRect()
          if(card.height)window.trace.push({viewport:innerHeight,height:Math.round(card.height),
            error:Math.round(card.top+card.height/2-btn.top-btn.height/2),opacity:+getComputedStyle(sheet).opacity})
          if(!layer.hidden||layer.classList.contains('leaving'))requestAnimationFrame(frame)
        }
        frame()
      })
      await click('.return-plus')
      await size(height)
      await settle()
      const frames=await p.evaluate(()=>trace)
      assert.equal(frames[0].viewport,keyboard)
      const after=frames.filter(f=>f.viewport===height)
      assert.ok(after.length,'Resize missed the closing animation')
      assert.ok(after.every(f=>f.height<=frames[0].height+4),'Card expanded as keyboard closed '+JSON.stringify(after[0]))
      await checkClosed()
      await tap()
      await settle()
      await p.locator('[name=note]').focus()
      await size(keyboard)
      await settle()
      await size(height)
      await settle()
      await checkField('note')
      await tap()
      await settle()
      for(let i=0;i<8;i++){
        await tap()
        const current=await state()
        if(i%2===0)assert.ok(current.form&&!current.hidden&&!current.mode.includes('leaving'),JSON.stringify(current))
        else assert.ok(current.hidden||current.mode.includes('leaving'),JSON.stringify(current))
      }
      await settle()
      await checkClosed()
      // Sample the opening animation at known instants, independent of host frame rate.
      const earlyHits=await p.evaluate(()=>{
        document.querySelector('.create').click()
        const anims=layer.getAnimations({subtree:true})
        const out=[]
        for(const t of [25,55,85,105,130,180]){
          for(const a of anims){a.pause();a.currentTime=t}
          const visible=[]
          for(const sel of ['.sheet-head button','.picker','[name=carrier]','[name=phone]','[form=number-form]']){
            const el=sheet.querySelector(sel),r=el.getBoundingClientRect()
            const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
            if(el.contains(hit))visible.push(sel)
          }
          if(visible.length)out.push([t,visible])
          const b=document.querySelector('.return-plus').getBoundingClientRect()
          if(!document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('.return-plus'))
            out.push([t,'Return button is blocked'])
        }
        for(const a of anims)a.play()
        return out
      })
      assert.deepEqual(earlyHits,[],'Opening allowed a tap on a moving or invisible field')
      await settle()
      await p.locator('[name=carrier]').fill('test')
      await p.locator('[name=cycle_days]').focus()
      await size(keyboard)
      await settle()
      const jumps=[]
      for(const c of ['','9','90','','180']){
        await p.locator('[name=cycle_days]').fill(c)
        await settle()
        jumps.push((await checkField('cycle_days')).scroll)
      }
      assert.ok(Math.max(...jumps)-Math.min(...jumps)<=1,'Scroll jumped while typing '+jumps)
      await p.locator('[name=note]').fill('draft')
      await settle()
      const beforeReturn=await checkField('note')
      await click('.return-plus')
      await settle()
      await click('.prompt .primary')
      await settle()
      assert.ok(Math.abs(beforeReturn.scroll-(await state()).scroll)<1,'Draft scroll position changed')
      assert.equal(await p.locator('[name=note]').inputValue(),'draft')
      log('keyboard close',{before:frames[0].height,after:after[0].height,peak:Math.max(...after.map(f=>f.height))})
      // Pointer blocking alone does not stop Enter from submitting twice during exit.
      await size(height)
      await settle()
      async function enterTwice(selector,expected){
        await p.locator(selector).focus()
        await p.keyboard.press('Enter')
        await p.keyboard.press('Enter')
        await settle()
        assert.deepEqual(await p.evaluate(()=>cards.map(c=>c.carrier)),expected,'Repeated Enter on '+selector+' submitted twice')
        if(!(await state()).hidden){
          // If focus moved directly to +, the second Enter can open a blank editor.
          assert.equal(await p.locator('[name=carrier]').inputValue(),'','Submitted draft was revived')
          await tap()
          await settle()
        }
        await checkClosed()
      }
      await enterTwice('[form=number-form]',['test'])
      // A duplicate confirmation invokes the commit callback, bypassing submit.
      await p.evaluate(()=>{cards[0].phone='000111'})
      await tap()
      await settle()
      await p.locator('[name=carrier]').fill('second')
      await p.locator('[name=phone]').fill('000111')
      await click('[form=number-form]')
      await settle()
      await enterTwice('.prompt .primary',['test','second'])
    }
    assert.deepEqual(errors,[])
    log('passed',{height,keyboard,validationClearance:[carrier.errorBottom,cycle.errorBottom]})
  }catch(e){log('failed',{message:e.message,state:await state()});process.exitCode=1}
  finally{await p.context().close()}
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    await Promise.all([run(browser,360,744,348,3.5,false),run(browser,320,640,302,2,true),run(browser,744,360,235,1,true)])
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
