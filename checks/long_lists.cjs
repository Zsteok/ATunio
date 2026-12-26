// Long lists must keep every record reachable without building the entire
// account, inbox, agenda and history on each interaction.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const entry=require('node:url').pathToFileURL('app/src/main/assets/index.html').href
async function check(browser,count){
 const p=await browser.newPage({viewport:{width:360,height:744},hasTouch:true,isMobile:true,
  reducedMotion:'reduce',locale:'zh-CN',timezoneId:'Asia/Shanghai'})
 const errors=[]
 p.setDefaultTimeout(3000)
 p.on('pageerror',e=>errors.push(e.message))
 const run=(fn,arg)=>p.evaluate(fn,arg)
 const tap=s=>p.locator(s).first().tap()
 const back=()=>tap('.sheet-head button')
 try{
  // Keep requestAnimationFrame on the real rendering timeline for scroll tests.
  await p.goto(entry)
  await run(count=>{
   cards=Array.from({length:count},(_,i)=>({
    id:'sample-'+i,carrier:'Sample',name:'Line '+String(count-i).padStart(4,'0'),
    phone:'202555'+String(i).padStart(4,'0'),cycle_days:730,remind_days:30,action:'',note:'',
    last_action_date:shift(today(),i-730-count),
    history:[shift(today(),-i),shift(today(),-60-i)]
   }))
   go(0)
  },count)
  async function traverse(selector,items){
   const stats=await run(async selector=>{
    const scroller=layer.hidden?main:$('.sheet-body')
    const seen=new Set(),buttons=new Map(),issues=[]
    const wait=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    let peak=0
    scroller.scrollTop=0
    for(let turn=0;turn<600;turn++){
     await wait()
     const r=scroller.getBoundingClientRect()
     const nodes=scroller.querySelectorAll(selector)
     peak=Math.max(peak,nodes.length)
     for(const block of scroller.querySelectorAll('[data-block]:empty')){
      const b=block.getBoundingClientRect()
      if(b.bottom>r.top+1&&b.top<r.bottom-1)issues.push([turn,+block.dataset.block])
     }
     for(const el of nodes){
      const value=Number(el.getAttribute('onclick').match(/\d+/)[0])
      const card=cards[value]
      if(!card||el.querySelector('b').textContent!==card.name)issues.push([turn,'wrong label',value])
      const row=el.getBoundingClientRect()
      if(row.top<r.bottom&&row.bottom>r.top){
       seen.add(value)
       const id=el.closest('[data-block]')?.dataset.block
       if(id!==undefined)buttons.set(id,el.closest('[data-block]').childElementCount)
      }
     }
     if(scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-1)break
     scroller.scrollTop+=Math.floor(scroller.clientHeight*.87)
    }
    return {seen:seen.size,issues:issues.slice(0,5),peak,blocks:buttons.size}
   },selector)
   assert.deepEqual(stats.issues,[],selector+' visible rows missing or stale '+JSON.stringify(stats.issues))
   assert.equal(stats.seen,items,'Traversal missed records in '+selector)
   assert.ok(stats.peak<90,selector+' eagerly created '+stats.peak+' elements')
   return stats
  }
  const home=await traverse('.sim-row',count)
  assert.equal(await run(()=>+main.querySelector('.list-block:last-child .sim-row:last-child').dataset.card),count-1)
  const y=await run(()=>main.scrollTop)
  await tap('main [data-card="'+(count-1)+'"]')
  assert.equal(await run(()=>+$('.identity').dataset.index),count-1)
  await back()
  assert.equal(await run(()=>main.scrollTop),y)
  await run(()=>main.scrollTop=0)
  await tap('.order')
  await p.waitForFunction(()=>+main.querySelector('.sim-row')?.dataset.card===cards.length-1)
  assert.equal(await run(()=>sort),1)
  await tap('.tools button')
  assert.equal(await run(()=>+$('.choices small').textContent),count)
  const search=await traverse('#matches .sim-row',count)
  const separators=await run(()=>{
   const rows=[...document.querySelectorAll('#matches .list-block+.list-block>.row:first-child')]
   return rows.length>0&&rows.every(row=>{
    const line=getComputedStyle(row,'::before')
    return line.content!=='none'&&line.height==='1px'&&line.position==='absolute'
   })
  })
  assert.ok(separators,'Missing search separator at a block boundary')
  const pos=await run(()=>$('.sheet-body').scrollTop)
  await tap('#matches [data-card="'+(count-1)+'"]')
  assert.equal(await run(()=>+$('.identity').dataset.index),count-1)
  await back()
  assert.equal(await run(()=>$('.sheet-body').scrollTop),pos)
  // The very first draw after a filter change must contain the top row,
  // including when the two scopes happen to contain the same records.
  const firstRows=await run(async()=>{
   const results=[],body=$('.sheet-body')
   for(const query of ['Line 01','Line 0',null,null]){
    body.scrollTop=body.scrollHeight
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const q=$('#query')
    if(query===null)$('.choices button[aria-pressed=false]').click()
    else{q.value=query;q.oninput()}
    const first=$('#matches [data-block="0"] .sim-row')
    results.push(!!first&&body.scrollTop===0&&
      Math.abs(first.getBoundingClientRect().top-body.getBoundingClientRect().top)<1)
   }
   return results
  })
  assert.deepEqual(firstRows,[true,true,true,true],'First frame of a filtered list was empty')
  await p.fill('#query','Line 0001')
  assert.deepEqual(await run(()=>[$('#matches .sim-row').dataset.card,+$('.choices small').textContent]),[String(count-1),1])
  await p.fill('#query','missing')
  assert.equal(await p.locator('#matches button').count(),0)
  await tap('.query button')
  assert.equal(await run(()=>+$('.choices small').textContent),count)
  await back()
  await tap('.tools button:last-child')
  const inbox=await traverse('#inbox .sim-row',count)
  await back()
  await tap('[data-tab="1"]')
  const agenda=await traverse('.event',count)
  await tap('[data-tab="2"]')
  const history=await traverse('.event',count)
  await run(()=>{
   cards=cards.map(c=>({...c,last_action_date:today(),history:[today()]}))
   go(2)
  })
  const group=await traverse('.event',count)
  assert.equal(await p.locator('main .group-label').count(),1)
  assert.deepEqual(errors,[])
  console.log(count,'records, numbers/search/inbox/agenda/history/single group peak mounted rows',
    [home,search,inbox,agenda,history,group].map(s=>s.peak).join('/'))
 }finally{await p.close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{await check(browser,500)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
