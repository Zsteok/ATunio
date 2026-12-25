// Integration checks use a fresh file origin and a fake native bridge.
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const {pathToFileURL} = require('node:url')
const url = pathToFileURL('app/src/main/assets/index.html').href

;(async () => {
  const browser = await chromium.launch({channel:'chrome'})
  try {
    const p = await browser.newPage({locale:'en', timezoneId:'Asia/Shanghai',
      viewport:{width:360,height:744}, reducedMotion:'reduce', hasTouch:true, isMobile:true})
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.addInitScript(() => {
      window.Native = {
        enabled:()=>true, systemNight:()=>true, bars(){},
        save(name,data){ window.exported = {name,data} },
        sync(dates){
          if(window.simulateFailure) throw Error('Unavailable')
          localStorage.dates=dates
        }
      }
    })
    await p.clock.setFixedTime(new Date('2028-02-29T21:10:00+08:00'))
    await p.goto(url)
    const run = fn => p.evaluate(fn)
    const fixture = await run(() => {
      const card={name:'Example',carrier:'Test',phone:'',cycle_days:31,remind_days:7,
        last_action_date:today(),history:['2028-01-29'],note:'A',action:'Call'}
      cards=[{...card,id:'one'},{...card,id:'two',note:'B',cycle_days:60},
             {...card,id:'three'},{...card,id:'four',name:'自定义 🙂',phone:'+1 202 555 0100'}]
      backup()
      cards=[]
      restore('\uFEFF'+exported.data)
      callback()
      return {raw:JSON.parse(exported.data),restored:cards,dates:JSON.parse(localStorage.dates)}
    })
    assert.deepEqual(fixture.raw.cards,fixture.restored)
    assert.deepEqual(fixture.dates,['2028-03-24','2028-04-22','2028-03-24','2028-03-24'])
    await p.reload()
    assert.equal(await run(()=>cards.length),4)
    assert.equal(await run(()=>{
      backup()
      restore(exported.data)
      return layer.hidden&&cards.length===4
    }),true)
    const legacy = await run(()=>{
      const data=cards.map(({id,...c})=>c)
      restore(JSON.stringify(data))
      const before=layer.hidden
      data.push({...data[0],cycle_days:'75',remind_days:'0',note:'Later'})
      restore(JSON.stringify(data))
      callback()
      const after=cards.length
      restore(JSON.stringify(data))
      return [before,after,layer.hidden,cards.at(-1).cycle_days,cards.at(-1).remind_days]
    })
    assert.deepEqual(legacy,[true,5,true,75,0])

    const wrapped=await run(()=>{
      const data={app:'TTSERD',version:2,cards:[{...cards[0],name:'From previous app'}]}
      restore(JSON.stringify(data))
      callback()
      const result=[cards.length,cards.at(-1).name,cards.at(-1).id!==data.cards[0].id]
      restore(JSON.stringify(data))
      result.push(layer.hidden)
      revert()
      result.push(cards.length)
      return result
    })
    assert.deepEqual(wrapped,[6,'From previous app',true,true,5])

    // All malformed batches must be rejected atomically, with no native write.
    const invalid = await run(()=>{
      const good={...cards[0],name:'New record'}
      const original=localStorage.atunio,dates=localStorage.dates
      const tests=[
        null, [], {}, {cards:[good],app:'ATunio',version:99},
        [good,{...good,last_action_date:'2027-02-29'}],
        [good,{...good,last_action_date:'2032-02-29'}],
        [good,{...good,remind_days:true}],[good,{...good,cycle_days:1.5}],
        [good,{...good,remind_days:31}],[good,{...good,cycle_days:' '}],
        [good,{...good,history:['2028-02-30']}],[good,{...good,phone:42}],
        [good,{...good,name:'  '}],{app:'ATunio',version:1,cards:[good,good]}
      ]
      return tests.map(data=>{
        restore(JSON.stringify(data))
        return layer.hidden&&original===localStorage.atunio&&localStorage.dates===dates
      })
    })
    assert.ok(invalid.every(Boolean))

    const ics=await run(()=>{
      cards[0].name='示例🙂'.repeat(9)+',x;y\\z\nnext'
      cards[0].last_action_date='2028-01-01'
      reminderMinute=540
      calendar(0)
      return exported.data
    })
    assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line,'utf8')<=75))
    assert.match(ics,/DTSTART:20280301T090000\r\n/)
    assert.ok(ics.replace(/\r\n /g,'').includes('示例🙂'.repeat(9)+'\\,x\\;y\\\\z\\nnext'))
    assert.equal(ics.split('BEGIN:VEVENT').length,2)
    assert.ok(ics.endsWith('END:VCALENDAR\r\n'))

    await p.reload()
    const saved=await run(()=>{
      window.simulateFailure=true
      const ok=save(cards.slice(1),'Saved')
      return [ok,cards.length,localStorage.pendingSync,layer.hidden]
    })
    assert.deepEqual(saved,[true,4,'1',true])
    await p.reload()
    assert.equal(await run(()=>!localStorage.pendingSync&&JSON.parse(localStorage.dates).length===4),true)
    const protectedRecord = await run(()=>{
      const initial=localStorage.atunio
      const ok=save([{...cards[0],note:'x'.repeat(2000001)}],'Saved')
      return !ok&&localStorage.atunio===initial&&cards.length===4
    })
    assert.ok(protectedRecord)

    await run(()=>{localStorage.atunio='[damaged';localStorage.language='xx-invalid'})
    await p.reload()
    assert.ok(await run(()=>!!$('.recovery')&&!!$('.create')&&unreadable==='[damaged'))
    await run(()=>{$('.create').click();backup()})
    assert.deepEqual(await run(()=>[layer.hidden,exported.data,localStorage.atunio]),[true,'[damaged','[damaged'])
    await p.evaluate(raw=>restore(JSON.stringify(raw)),fixture.raw)
    await run(()=>dismiss())
    assert.equal(await run(()=>localStorage.atunio),'[damaged')
    await p.evaluate(raw=>{restore(JSON.stringify(raw));callback()},fixture.raw)
    assert.deepEqual(await run(()=>[unreadable,cards.length,!!$('.recovery')]),[null,4,false])
    assert.deepEqual(errors,[])
    console.log('Backup identity, legacy imports, Unicode calendar, atomic rejection, sync retry and recovery passed')
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
