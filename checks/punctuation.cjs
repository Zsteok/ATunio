// Run from the project root with Node and Playwright installed.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const root='app/src/main/'
const messages=JSON.parse(fs.readFileSync(root+'assets/messages.js','utf8').replace(/^const messages=/,''))
const java=fs.readFileSync(root+'java/app/atunio/mobile/Strings.java','utf8')
const native=java.split(/\r?\n/).filter(s=>s.trim().startsWith('{"')).map(s=>JSON.parse(s.trim().replace(/^\{/,'[').replace(/\},?$/,']')))
const pairs={'）':'（',')':'(',']':'[','】':'【','》':'《','」':'「','』':'『','”':'“','’':'‘','»':'«','?':'¿','!':'¡'}
function check(text,source){
 assert.doesNotMatch(text,/[。．.]|<br\b/i,source+' contains a stop or forced break')
 if(source!=='rendered')assert.doesNotMatch(text,/[\r\n]| {2,}/,source+' contains excess spacing')
 for(const row of text.split(/<br>|\n/)){
  const s=row.replace(/\{\d+\}/g,'X').trim()
  const end=s.at(-1)
  if(!s||!/\p{P}/u.test(end))continue
  assert.ok(pairs[end]&&s.includes(pairs[end]),source+' — '+s)
 }
}
const languages=Object.keys(messages['首页'])
assert.equal(languages.length,8)
for(const [key,group] of Object.entries(messages)){
 assert.deepEqual(Object.keys(group),languages)
 for(const [lang,text] of Object.entries(group))check(text,lang+' '+key)
}
assert.equal(native.length,7)
for(const row of native)row.forEach((s,i)=>check(s,languages[i]+' Android'))
assert.deepEqual(native[1],Object.values(messages['通知正文']))
for(const label of ['号码（选填）','备注（选填）','提前提醒（天）','周期（天）']){
 assert.equal(messages[label]['zh-CN'],label)
}
assert.match(messages['添加引导']['zh-CN'],/日期 开启通知/)
assert.match(messages['备份说明']['zh-CN'],/本机 备份.*保管 支持/)
assert.match(messages['重复说明'].es,/¿[^?]+\?$/)
assert.match(messages['重复说明']['zh-CN'],/“\{0\}”/)
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:360,height:744},reducedMotion:'reduce'})
  await p.goto(pathToFileURL(root+'assets/index.html').href)
  const labels=await p.evaluate(langs=>{
   const all=new Set()
   function collect(){
    const scope=layer.hidden?document.body:sheet
    for(const el of scope.querySelectorAll('p,.message,h1,h2')){
     const cs=getComputedStyle(el)
     if(el.querySelector('br')||/balance|pretty/.test(cs.textWrap))throw Error('Premature wrap '+el.textContent)
     if(el.matches('.empty p,.quiet p')&&cs.maxWidth!=='none')throw Error('Restricted paragraph width')
    }
    for(const e of scope.querySelectorAll('p,h1,h2,label,button,.help,.message,.picker-title,[aria-label],[placeholder]')){
     if(!e.getClientRects().length)continue
     for(const s of [e.innerText,e.getAttribute('placeholder'),e.getAttribute('aria-label')])if(s&&/[\p{L}\d]/u.test(s))all.add(s)
    }
   }
   for(const lang of langs){
    chooseLanguage(lang)
    cards=[]
    for(let i=0;i<4;i++){go(i);collect()}
    for(const month of Array.from({length:12},(_,i)=>two(i+1))){
     const d='2026-'+month+'-07'
     for(const value of [fmtDate(d),md(d),monthLabel(d),dayLabel(d),fmtDate(d,{weekday:'short',day:'numeric',month:'short'})])all.add(value)
    }
    cards=[{id:'1',name:'Example',carrier:'Demo',phone:'1234',last_action_date:today(),cycle_days:30,remind_days:7,history:[today()]}]
    for(let i=0;i<4;i++){go(i);collect()}
    for(const action of [()=>edit(),()=>{edit();datePicker()},()=>detail(0),()=>done(0),()=>removeCard(0),alerts,themeMenu,findNumber]){
     action();collect();closeSheet()
    }
   }
   return [...all]
  },languages)
  for(const s of labels)check(s,'rendered')
  console.log('Checked',Object.keys(messages).length*languages.length,'translations,',native.flat().length,'Android strings and',labels.length,'rendered labels and dates')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})