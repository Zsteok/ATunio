const {chromium}=require('playwright'),assert=require('assert'),url=require('url').pathToFileURL(require('path').resolve("app/src/main/assets/index.html")).href
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:320,height:680},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(url)
 let issues=await p.evaluate(()=>{
 const problems=[]
 const check=(name)=>{
 const root=layer.hidden?document:sheet
 for(const el of root.querySelectorAll('main,button,h1,h2,.sheet-body,.hero,.days,.line,.time-left,.setting small,.month-grid,.event,.sub-title,.stats,.page-heading')){
 const size=el.getBoundingClientRect()
 if(el.clientWidth>0&&(el.scrollWidth>el.clientWidth+2||size.right>innerWidth+1||size.left< -1))problems.push([locale,name,el.className,el.scrollWidth-el.clientWidth,el.innerText.slice(0,25)])
 }
 if(!['zh-CN','zh-TW','ja'].includes(locale)&&/[一-龥]|undefined/.test(root===document?document.body.innerText:root.innerText))problems.push([locale,name,'translation'])
 }
 const data=[-34000,-1,0,1,3,3560].map((x,i)=>({id:''+i,name:'Lång test number #'+i,carrier:'Example operator',phone:'0000 1234 5678',last_action_date:shift(today(),x-3650),cycle_days:3650,remind_days:14,history:[today(),shift(today(),-40)]}))
 for(const id of Object.keys(languages).slice(1)){
 chooseLanguage(id)
 cards=[]
 for(let i=0;i<4;i++){go(i);check('blank'+i)}
 cards=data
 for(let i=0;i<4;i++){go(i);check('data'+i)}
 for(const action of [()=>detail(0),()=>done(0),()=>edit(1),()=>{edit();datePicker()},()=>{edit();presetPicker()},alerts,themeMenu,timeMenu,findNumber]){
 action();check(action.name||'sheet');closeSheet()
 }
 }
 return problems
 })
 assert.deepStrictEqual(errors,[])
 assert.deepStrictEqual(issues,[])
 console.log('Eight languages fit a 320 pixel screen across empty, populated and dialog views')
 }finally{await b.close()}
})()
