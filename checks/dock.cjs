// Run from the project root, or supply the path to index.html as argv[2].
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const path = require('node:path')
const {chromium} = require('playwright')
const {PNG} = require('pngjs')
const url = pathToFileURL(path.resolve(process.argv[2] || 'app/src/main/assets/index.html')).href

function delta(a,b) {
  assert.equal(a.width,b.width)
  assert.equal(a.height,b.height)
  let diff=0, n=0
  // The inner rectangle stays clear of the rounded corners and outer shadow.
  const inset=Math.ceil(Math.min(a.height/2,a.width*.2))
  for(let y=Math.ceil(a.height*.12);y<a.height*.88;y++) for(let x=inset;x<a.width-inset;x++){
    const i=(y*a.width+x)*4
    for(let c=i;c<i+3;c++) diff+=Math.abs(a.data[c]-b.data[c])
    n+=3
  }
  assert.ok(n>0)
  return +(diff/n).toFixed(3)
}
async function exercise(browser,width,height,scheme,reducedMotion,scale){
  const p = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,
    locale:'zh-CN',colorScheme:scheme,reducedMotion,deviceScaleFactor:scale})
  try {
    p.setDefaultTimeout(4000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await p.goto(url)
    await p.evaluate(()=>{
      cards = Array.from({length:24},(_,i)=>({id:String(i),name:i%2?'Test SIM '+i:'W',carrier:'Example',
        phone:'',last_action_date:shift(today(),-10),cycle_days:20+i,remind_days:2,history:[today()]}))
      go(0)
    })
    assert.equal(await p.evaluate(()=>document.body.classList.contains('day')),scheme==='light')
    const coords=()=>p.evaluate(()=>[...document.querySelectorAll('nav,nav [data-tab],nav .create')].map(el=>{
      const {x,y,width,height}=el.getBoundingClientRect()
      return {x,y,width,height}
    }))
    const rects=await coords()
    assert.equal(rects.length,6)
    for (const r of rects){
      assert.ok(r.x>=0 && r.y>=0 && r.x+r.width<=width+.01 && r.y+r.height<=height+.01)
      assert.ok(r.width>=40 && r.height>=40)
    }
    const rail=rects[0]
    const clip={x:rail.x,y:rail.y,width:Math.floor(rects[4].x+rects[4].width-rail.x),height:rail.height}
    async function sample(y,area=clip){
      await p.evaluate(top=>document.querySelector('main').scrollTop=top,y)
      await p.waitForTimeout(reducedMotion==='reduce'?90:550)
      assert.deepEqual(await coords(),rects)
      return PNG.sync.read(await p.screenshot({clip:area}))
    }
    const first=await sample(218), next=await sample(256), back=await sample(218)
    const rows=delta(first,next), drift=delta(first,back)
    assert.ok(rows>0,'Underlying rows do not affect the dock')
    assert.ok(drift<2,'Dock did not settle after scrolling back: '+drift)
    // A wider test pattern detects transmission independently of the contrast of real rows.
    await p.evaluate(()=>{
      const test=document.createElement('div')
      test.style.cssText='height:2400px;background:repeating-linear-gradient(#080808 0px 160px,#eee 160px 320px)'
      document.querySelector('main').replaceChildren(test)
    })
    const sampleY=await p.evaluate(()=>{
      const main=document.querySelector('main'), nav=document.querySelector('nav').getBoundingClientRect()
      return main.scrollTop+main.firstElementChild.getBoundingClientRect().top+1040-nav.top-nav.height/2
    })
    const pattern=delta(await sample(sampleY),await sample(sampleY+160))
    const add=delta(await sample(sampleY,rects[5]),await sample(sampleY+160,rects[5]))
    console.log({width,height,scheme,reducedMotion,scale,rows,drift,pattern,add})
    assert.ok(pattern>3,'Underlying pattern no longer visible')
    assert.ok(add>3,'Underlying pattern no longer visible behind +')
    await p.evaluate(()=>{
      main.firstElementChild.style.background='repeating-linear-gradient(#000 0 16px,#fff 16px 32px)'
    })
    const map=p.locator('#dock-glass feDisplacementMap')
    const original=await map.getAttribute('scale')
    assert.ok(+original>0)
    const capture=async()=>{
      await p.waitForTimeout(100)
      return PNG.sync.read(await p.screenshot({clip}))
    }
    const bent=await capture()
    await map.evaluate(el=>el.setAttribute('scale',0))
    const flat=await capture()
    await map.evaluate((el,s)=>el.setAttribute('scale',s),original)
    const band=(img,y,h)=>{
      const result=new PNG({width:img.width,height:Math.round(h*scale)})
      PNG.bitblt(img,result,0,Math.round(y*scale),result.width,result.height,0,0)
      return result
    }
    const diff=y=>delta(band(bent,y,9),band(flat,y,9))
    const edge=(diff(1)+diff(clip.height-10))/2, center=diff((clip.height-9)/2)
    console.log({width,edge,center})
    assert.ok(edge>3 && center<3 && edge>center*3,'Expected a refracting edge and stable center')
    await p.evaluate(()=>go(0))
    const tab=i=>p.locator('[data-tab="'+i+'"]')
    const active=async i=>{
      assert.equal(await p.locator('[data-tab][aria-current="page"]').count(),1)
      assert.equal(await tab(i).getAttribute('aria-current'),'page')
      assert.equal(await p.evaluate(()=>page),i)
      assert.equal(await p.locator('nav.held,nav.tracking').count(),0)
    }
    const input=await p.context().newCDPSession(p)
    const at=i=>({x:rects[i+1].x+rects[i+1].width/2,y:rail.y+rail.height/2})
    const touch=async(type,...touchPoints)=>input.send('Input.dispatchTouchEvent',{type,touchPoints})
    const lensRect=()=>p.locator('nav .lens').boundingBox()
    const rest=await lensRect()
    await touch('touchStart',at(0))
    await p.waitForSelector('nav.held')
    if(reducedMotion!=='reduce')await p.waitForFunction(()=>Number(dock.style.getPropertyValue('--up'))>.95)
    const held=await lensRect()
    if(reducedMotion==='reduce')assert.deepEqual(held,rest)
    else assert.ok(held.width>rest.width+14 && held.height>rest.height+14 && held.y<rail.y)
    await touch('touchEnd')
    await p.waitForFunction(()=>!dock.classList.contains('held')&&Number(dock.style.getPropertyValue('--up'))===0)
    assert.deepEqual(await lensRect(),rest)
    await tab(3).tap()
    await active(3)
    const swipe=async(from,to,cancel)=>{
      const start=at(from),end=at(to)
      await touch('touchStart',start)
      for(let s=1;s<=7;s++){
        await touch('touchMove',{x:start.x+(end.x-start.x)*s/7,y:start.y})
      }
      await touch(cancel?'touchCancel':'touchEnd')
      await p.waitForTimeout(80)
    }
    await swipe(3,1,false)
    await active(1)
    await swipe(1,3,true)
    await active(1)
    await tab(0).tap()
    await active(0)
    await p.evaluate(()=>main.scrollTop=280)
    await tab(0).tap()
    await p.waitForFunction(()=>main.scrollTop===0)
    await p.locator('.create').tap()
    await p.locator('#number-form').waitFor({state:'visible'})
    assert.ok(await p.evaluate(()=>document.querySelector('nav').inert))
    await p.locator('.sheet-head button').tap()
    await p.locator('aside').waitFor({state:'hidden'})
    assert.equal(await p.evaluate(()=>document.querySelector('nav').inert),false)
    await p.evaluate(()=>chooseLanguage('en'))
    await tab(2).tap()
    await active(2)
    assert.deepEqual(await coords(),rects)
    if(reducedMotion==='reduce')
      assert.equal(await p.evaluate(()=>document.querySelector('nav').getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0)
    assert.deepEqual(errors,[])
  } finally { await p.context().close() }
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const results=await Promise.allSettled([
      exercise(browser,360,744,'dark','no-preference',3.5),
      exercise(browser,320,640,'light','reduce',2),
      exercise(browser,690,360,'dark','reduce',1)
    ])
    for(const result of results)if(result.status==='rejected')throw result.reason
    console.log('All dock checks passed')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
