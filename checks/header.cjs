// Run with a path to index.html or from the project root. The synthetic targets
// are local to a fresh browser context and never enter the Android app.
const {chromium}=require('playwright')
const {PNG}=require('pngjs')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const url=pathToFileURL(resolve(process.argv[2]||'app/src/main/assets/index.html')).href

function compare(a,b,scale,top,bottom,left=0,right=a.width/scale){
  assert.equal(a.width,b.width)
  assert.equal(a.height,b.height)
  let sum=0,peak=0,count=0
  for(let y=Math.round(top*scale);y<Math.round(bottom*scale);y++){
    for(let x=Math.round(left*scale);x<Math.round(right*scale);x++){
      const offset=4*(y*a.width+x)
      for(let i=offset;i<offset+3;i++){
        const d=Math.abs(a.data[i]-b.data[i])
        sum+=d
        peak=Math.max(peak,d)
        count++
      }
    }
  }
  assert.ok(count>0)
  return {mean:+(sum/count).toFixed(3),peak}
}
async function run(browser,width,height,colorScheme,scale){
  const p=await browser.newPage({viewport:{width,height},locale:'zh-CN',colorScheme,deviceScaleFactor:scale,
    hasTouch:true,isMobile:true,reducedMotion:width===320?'reduce':'no-preference'})
  p.setDefaultTimeout(4000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  try{
    await p.goto(url)
    const {bar,left,right}=await p.evaluate(async()=>{
      cards=[{id:'fixture',carrier:'Test',name:'Test SIM',phone:'',last_action_date:today(),cycle_days:90,remind_days:14,history:[]}]
      go(0)
      const pattern=document.createElement('div')
      pattern.style.cssText='height:2000px;position:relative;background:repeating-linear-gradient(#ff00ff 0px 160px,#00ff00 160px 320px)'
      main.replaceChildren(pattern)
      await document.fonts.ready
      const r=pattern.getBoundingClientRect()
      return {bar:document.querySelector('header').offsetHeight,left:r.left+10,right:r.right-10}
    })
    assert.equal(await p.evaluate(()=>document.body.classList.contains('day')),colorScheme==='light')
    assert.equal(await p.locator('.header-sky').count(),1)
    const positions=()=>p.evaluate(()=>[...document.querySelectorAll('header,.brand,header button')].map(el=>{
      const r=el.getBoundingClientRect()
      if(el.matches('button')){
        for(const [dx,dy] of [[0,0],[10,0],[-10,0],[0,10],[0,-10]]){
          const hit=document.elementFromPoint(r.left+r.width/2+dx,r.top+r.height/2+dy)
          if(!el.contains(hit))throw Error('Top control covered: '+el.getAttribute('aria-label'))
        }
      }
      return [r.x,r.y,r.width,r.height]
    }))
    const fixed=await positions()
    assert.equal(fixed.length,4)
    const capture=async top=>{
      await p.evaluate(async y=>{
        main.scrollTop=y
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        if(Math.abs(main.scrollTop-y)>1)throw Error('Unexpected scroll position')
      },top)
      assert.deepEqual(await positions(),fixed)
      return PNG.sync.read(await p.screenshot({clip:{x:0,y:0,width,height:bar+80}}))
    }
    const start=await capture(0),magenta=await capture(76),green=await capture(236),back=await capture(0)
    const header=compare(magenta,green,scale,0,bar)
    const before=compare(start,green,scale,0,bar)
    const returned=compare(start,back,scale,0,bar)
    const ramp=[0,4,8,12,16,20,24,30,40].map(y=>compare(magenta,green,scale,bar+y,bar+y+3,left,right).mean)
    // Repeat with a single high-contrast text line. Compare against the exact
    // same composition with the line hidden. The wallpaper itself is unchanged.
    await p.evaluate(()=>{
      const fixture=main.firstElementChild
      fixture.style.background='none'
      const text=document.createElement('div')
      text.style.cssText='position:absolute;inset:200px 0 auto;white-space:nowrap;overflow:hidden;font:bold 18px/24px sans-serif;color:rgb(var(--ink))'
      text.textContent='滚动内容 12345  HELLO  ABCDEFG  消失'
      text.style.visibility='hidden'
      fixture.append(text)
    })
    const empty=await capture(200)
    await p.evaluate(()=>main.firstElementChild.firstElementChild.style.visibility='visible')
    const text=[]
    for(const offset of [-26,-10,0,10,36]){
      const frame=await capture(200-offset)
      text.push(compare(empty,frame,scale,bar+offset,bar+offset+24,left,right).mean)
    }
    console.log(JSON.stringify({width,colorScheme,bar,header,before,returned,ramp,text}))
    assert.ok([header,before,returned].every(diff=>diff.mean<1&&diff.peak<8),'Header changed while scrolling')
    assert.ok(ramp[0]<6 && ramp.at(-1)>245,'Incorrect fade endpoints')
    assert.ok(ramp.every((v,i)=>!i||v>=ramp[i-1]-1),'Non-monotonic header fade')
    assert.ok(ramp[3]>40 && ramp[4]<220,'Missing smooth edge')
    assert.ok(text[0]<1 && text[4]>10 && text[1]<text[4]*.25,'Text leaked into header or vanished too early')
    assert.ok(text.every((v,i)=>!i||v>text[i-1]),'Text did not fade as it crossed the header')
    for(const [idx,selector] of [[2,'#query'],[3,'aside section #dialog-title']]){
      const [x,y,w,h]=fixed[idx]
      await p.touchscreen.tap(x+w/2,y+h/2)
      await p.locator(selector).waitFor({state:'visible'})
      await p.keyboard.press('Escape')
      await p.locator('aside').waitFor({state:'hidden'})
    }
    assert.deepEqual(errors,[])
  }finally{await p.context().close()}
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const tests=[]
    for(const scheme of ['dark','light']){
      tests.push(run(browser,320,640,scheme,2),run(browser,360,744,scheme,3.5))
    }
    const failures=(await Promise.allSettled(tests)).filter(r=>r.status==='rejected')
    if(failures.length)throw new AggregateError(failures.map(r=>r.reason),'Header regression')
    console.log('All header checks passed')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
