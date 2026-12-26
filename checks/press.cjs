// Run from the project root with node checks/press.cjs [path-to-index.html].
const {chromium}=require('playwright')
const {PNG}=require('pngjs')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const url=pathToFileURL(resolve(process.argv[2]||'app/src/main/assets/index.html')).href

async function exercise(browser,colorScheme){
  const p=await browser.newPage({viewport:{width:360,height:744},deviceScaleFactor:2,isMobile:true,
    hasTouch:true,colorScheme,locale:'zh-CN',reducedMotion:'no-preference'})
  const errors=[]
  p.setDefaultTimeout(4000)
  p.on('pageerror',e=>errors.push(e.message))
  try{
    const input=await p.context().newCDPSession(p)
    const touch=(type,...touchPoints)=>input.send('Input.dispatchTouchEvent',{type,touchPoints})
    const center=async (selector,fraction=.5)=>{
      const r=await p.locator(selector).first().boundingBox()
      return {x:Math.round(r.x+r.width*fraction),y:Math.round(r.y+r.height/2)}
    }
    // Sample empty pixels between label and trailing value, away from scaling glyphs.
    async function hold(selector,fraction=.6){
      // Compare the same page position on both sides of the press. A tab
      // change can still be translating the page when its click returns.
      await p.locator('main').evaluate(async main=>{
        await Promise.allSettled(main.getAnimations().map(a=>a.finished))
        await new Promise(requestAnimationFrame)
      })
      const el=p.locator(selector).first()
      const point=await center(selector,fraction)
      assert.ok(await el.evaluate((node,{x,y})=>node.contains(document.elementFromPoint(x,y)),point),'Target is obscured')
      const style=()=>el.evaluate(node=>{
        const css=getComputedStyle(node),after=getComputedStyle(node,'::after')
        const overlay=after.content==='none'||+after.opacity===0?null:[after.opacity,after.backgroundImage,after.backgroundColor]
        return [css.backgroundColor,css.backgroundImage,overlay]
      })
      const pixels=async()=>PNG.sync.read(await p.screenshot({clip:{x:point.x-10,y:point.y-7,width:20,height:14}})).data
      const before=await style(),a=await pixels()
      await touch('touchStart',point)
      try{
        await p.waitForTimeout(650)
        const b=await pixels()
        let change=0
        for(let i=0;i<a.length;i++)if(i%4!==3)change+=Math.abs(b[i]-a[i])
        const mean=change/(a.length*.75)
        console.log(colorScheme,selector,'mean RGB change',mean.toFixed(2))
        assert.ok(mean<3,'Long press changed the surface under the finger')
        assert.deepEqual(await style(),before,'Long press added a fill or a highlight')
        assert.equal(await p.locator('.lit-surface').count(),0)
      }finally{await touch('touchCancel')}
    }
    await p.goto(url)
    await hold('.glass.empty',.06)
    await p.evaluate(()=>{
      cards=[{id:'sample',name:'Test',carrier:'Test',phone:'',last_action_date:today(),cycle_days:90,remind_days:7,history:[]}]
      go(0)
    })
    assert.equal(await p.evaluate(()=>document.body.classList.contains('day')),colorScheme==='light')
    await hold('.sim-row')
    await p.locator('[data-tab="3"]').tap()
    await hold('.setting')
    const text=p.locator('.help').first()
    const box=await text.boundingBox()
    await touch('touchStart',{x:box.x+14,y:box.y+9})
    await p.waitForTimeout(650)
    assert.equal(await p.evaluate(()=>getSelection().toString()),'','Long press selected ordinary text')
    await touch('touchCancel')
    await p.mouse.move(box.x+4,box.y+8)
    await p.mouse.down()
    await p.mouse.move(box.x+box.width-12,box.y+8,{steps:10})
    await p.mouse.up()
    assert.equal(await p.evaluate(()=>getSelection().toString()),'','Static text was selectable')
    const from=await center('[data-tab="3"]'),to=await center('[data-tab="1"]')
    const lens=()=>p.locator('nav .lens').boundingBox()
    const rest=await lens()
    await touch('touchStart',to)
    await p.waitForTimeout(1000)
    const held=await lens()
    const offset=Math.max(...Object.keys(rest).map(k=>Math.abs(held[k]-rest[k])))
    console.log(colorScheme,'lens drift after 1s',offset.toFixed(3))
    assert.ok(offset<1,'Stationary press left the lens raised or displaced')
    assert.equal(await p.locator('[aria-current=page]').getAttribute('data-tab'),'3')
    await touch('touchCancel')
    await touch('touchStart',from)
    for(let i=1;i<=8;i++)await touch('touchMove',{x:from.x+(to.x-from.x)*i/8,y:from.y})
    await touch('touchEnd')
    await p.waitForSelector('[data-tab="1"][aria-current=page]')
    await p.locator('.create').click()
    await p.waitForSelector('aside:not(.opening) #number-form')
    for(const name of ['carrier','note']){
      const field=p.locator('[name="'+name+'"]')
      await field.fill('Sample text')
      await field.press('Control+a')
      assert.equal(await field.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'Sample text')
      await p.keyboard.type('Edited')
      assert.equal(await field.inputValue(),'Edited')
    }
    assert.deepEqual(errors,[])
  }finally{await p.context().close()}
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const jobs=await Promise.allSettled(['dark','light'].map(color=>exercise(browser,color)))
    for(const run of jobs)if(run.status==='rejected')throw run.reason
    console.log('Long press, selection, editing and tab drag passed')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
