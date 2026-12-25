// Use the temporary Chrome context only. Pass index.html or run from the app root.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const entry=pathToFileURL(resolve(process.argv[2]||'app/src/main/assets/index.html')).href

async function exercise(browser,width,height,keyboardHeight,reducedMotion,colorScheme){
  const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',isMobile:true,hasTouch:true,
    reducedMotion,colorScheme,deviceScaleFactor:width===360?3.5:2})
  const errors=[]
  const q=sel=>page.locator(sel)
  page.setDefaultTimeout(3500)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  const rect=async sel=>{
    const box=await q(sel).boundingBox()
    assert.ok(box,'Missing '+sel)
    return {...box,cx:box.x+box.width/2,cy:box.y+box.height/2}
  }
  const wait=async()=>{
    await page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const finite=document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect.getTiming().iterations))
      await Promise.allSettled(finite.map(a=>a.finished))
    })
  }
  const form='#number-form',save='[form="number-form"][type=submit]',add='nav .create'
  const tap=({cx,cy})=>page.touchscreen.tap(cx,cy)
  async function opened(){
    await q(form).waitFor({state:'visible'})
    await wait()
    assert.equal(await q(form).count(),1)
    assert.equal(await q('aside:not([hidden]) section[role=dialog]').count(),1)
    assert.ok(await page.evaluate(()=>!!document.activeElement.closest('aside,nav .create')),'Focus escaped the dialog')
  }
  async function closed(){
    await q('aside').waitFor({state:'hidden'})
    await wait()
    assert.equal(await q(form).count(),0,'Stale form')
    assert.equal(await q('main[inert], nav[inert], header[inert]').count(),0)
    assert.equal(await page.evaluate(()=>!!document.activeElement.closest('aside,[inert]')),false)
  }
  async function checkPosition(reference){
    const panel=await rect('aside section')
    const button=await rect(save)
    const size=page.viewportSize()
    assert.ok(panel.y>=-.5&&panel.x>=-.5&&panel.x+panel.width<=size.width+.5&&panel.y+panel.height<=size.height+.5,'Panel outside viewport')
    assert.ok(button.y>=0&&button.y+button.height<=size.height+.5&&button.height>=34,'Save outside visible area')
    const info=await page.evaluate(({point,button,save})=>{
      const at=(x,y)=>document.elementFromPoint(x,y)?.closest('button')
      const target=at(point.cx,point.cy)
      if(!target||target.disabled||target.closest('[inert]'))return null
      const box=target.getBoundingClientRect()
      return {x:box.x+box.width/2,y:box.y+box.height/2,w:box.width,h:box.height,
        hit:[[0,-12],[0,12],[12,0],[-12,0]].every(([dx,dy])=>at(point.cx+dx,point.cy+dy)===target),
        save:!!at(button.cx,button.cy)?.matches(save)}
    },{point:reference,button,save})
    assert.ok(info?.hit && info.w>=40 && info.h>=40,'Plus is covered or inactive: '+JSON.stringify(info))
    assert.ok(info.save,'Save button covered')
    assert.ok(Math.hypot(info.x-reference.cx,info.y-reference.cy)<1,'Plus moved from anchor')
    const dx=Math.max(panel.x-reference.cx,0,reference.cx-panel.x-panel.width)
    const dy=Math.max(panel.y-reference.cy,0,reference.cy-panel.y-panel.height)
    const gap=Math.hypot(dx,dy)-Math.min(reference.width,reference.height)/2
    assert.ok(gap>=-.5,'Panel overlaps plus by '+(-gap)+'px')
    return {gap:+gap.toFixed(1),sheet:[panel.width,panel.height]}
  }
  try{
    await page.goto(entry)
    await wait()
    const plus=await rect(add)
    await tap(plus)
    if(reducedMotion==='reduce'){
      const moving=await page.evaluate(()=>document.getAnimations().filter(a=>
        a.playState==='running' && a.effect.target?.closest('aside,header,nav .create')).length)
      assert.equal(moving,0,'Dialog movement despite reduced motion')
    }
    await opened()
    const normal=await checkPosition(plus)
    await tap(plus)
    await closed()
    // Rapid taps must not let an old exit callback remove a newly opened form.
    await tap(plus)
    await tap(plus)
    await closed()
    await tap(plus)
    await opened()
    await tap(plus)
    await tap(plus)
    await opened()
    await page.keyboard.press('Escape')
    await closed()
    await q(add).focus()
    await page.keyboard.press('Enter')
    await opened()
    await page.keyboard.press('Escape')
    await closed()
    assert.ok(await q(add).evaluate(el=>el===document.activeElement),'Keyboard focus did not return to +')
    // Establish how the existing button is anchored when the IME reduces the WebView.
    await page.setViewportSize({width,height:keyboardHeight})
    await wait()
    const keyboardPlus=await rect(add)
    await page.setViewportSize({width,height})
    await wait()
    await tap(plus)
    await opened()
    await q('[name=carrier]').fill('Test carrier')
    await page.setViewportSize({width,height:keyboardHeight})
    await wait()
    const keyboard=await checkPosition(keyboardPlus)
    await page.waitForFunction(()=>{
      const input=document.querySelector('[name=carrier]')
      const {x,y,width,height}=input.getBoundingClientRect()
      return document.activeElement===input && document.elementFromPoint(x+width/2,y+height/2)===input
    })
    await tap(keyboardPlus)
    await wait()
    // Dirty edits must trigger a confirmation and survive returning to the editor.
    await q('aside .discard').waitFor()
    await q('aside .primary').tap()
    await opened()
    assert.equal(await q('[name=carrier]').inputValue(),'Test carrier')
    assert.equal(await page.evaluate(()=>cards.length),0)
    await page.setViewportSize({width,height})
    await wait()
    await q('[name=name]').fill('Test line')
    await q('#presetValue').tap()
    await q('[onclick="pickPlan(0)"]').tap()
    await opened()
    assert.equal(await q('[name=carrier]').inputValue(),'giffgaff')
    await q('#dateValue').tap()
    await q('#month .today').tap()
    await opened()
    assert.equal(await q('[name=name]').inputValue(),'Test line')
    await checkPosition(plus)
    await q(save).tap()
    await closed()
    assert.deepEqual(await page.evaluate(()=>cards.map(c=>[c.name,c.carrier])),[['Test line','giffgaff']])
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({width,height,keyboardHeight,reducedMotion,colorScheme,normal,keyboard}))
  }catch(err){
    console.error({width,height,errors,diagnostic:await page.evaluate(()=>({
      focus:document.activeElement?.outerHTML.slice(0,90),
      modal:document.querySelector('aside')?.className,
      title:document.querySelector('#dialog-title')?.textContent
    })).catch(()=>null)})
    throw err
  }finally{await page.context().close()}
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const results=await Promise.allSettled([
      exercise(browser,360,744,348,'no-preference','dark'),
      exercise(browser,320,640,302,'reduce','light'),
      exercise(browser,744,360,235,'reduce','dark')
    ])
    const failed=results.filter(r=>r.status==='rejected')
    if(failed.length)throw new AggregateError(failed.map(r=>r.reason),'Popup regression')
    console.log('All popup checks passed')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
