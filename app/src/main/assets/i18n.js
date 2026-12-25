const languages={system:'', 'zh-CN':'简体中文','zh-TW':'繁體中文',en:'English',ja:'日本語',de:'Deutsch',es:'Español',fr:'Français',pt:'Português'}
function resolveLanguage(tag){
 if(/^zh/i.test(tag))return /-(Hant|TW|HK|MO)\b/i.test(tag)?'zh-TW':'zh-CN'
 const base=tag.toLowerCase().split('-')[0]
 return Object.prototype.hasOwnProperty.call(languages,base)&&base!=='system'?base:'en'
}
let preference=window.Native?.language?.()||localStorage.language||'system'
if(!Object.prototype.hasOwnProperty.call(languages,preference))preference='system'
function currentLanguage(){
 return preference==='system'?resolveLanguage(window.Native?.systemLanguage?.()||navigator.language):preference
}
let locale=currentLanguage()
const t=(key,...args)=>messages[key][locale].replace(/\{(\d+)\}/g,(_,i)=>args[i])
const unit=n=>t(Math.abs(n)===1?'单日':'天')
const durationText=n=>n+' '+unit(n)
const dateFormats=new Map()
function fmtDate(d,options={year:'numeric',month:'short',day:'numeric'}){
 const key=locale+JSON.stringify(options)
 if(!dateFormats.has(key))dateFormats.set(key,new Intl.DateTimeFormat(locale,{...options,timeZone:'UTC'}))
 // Remove abbreviation dots without joining adjacent date components.
 return dateFormats.get(key).format(new Date(d+'T00:00:00Z')).replace(/[.。．]+(?=\d)/g,' ').replace(/[.。．]/g,'')
}
const languageName=id=>languages[id]||t('跟随系统')
function languageMenu(){
 show(t('语言'),Object.keys(languages).map(id=>`<button class="line" data-lang="${id}" aria-pressed="${id===preference}" onclick="chooseLanguage(this.dataset.lang)"><b lang="${id==='system'?locale:id}">${languageName(id)}</b><span>${id===preference?icon('check'):''}</span></button>`).join(''))
}
function chooseLanguage(id){
 if(!Object.prototype.hasOwnProperty.call(languages,id))return
 localStorage.language=preference=id
 window.Native?.setLanguage?.(id)
 closeSheet()
 $('output').hidden=true
 updateLanguage()
 render()
}
function updateLanguage(){
 locale=currentLanguage()
 document.documentElement.lang=locale
 dock.replaceChildren()
 dock.setAttribute('aria-label',t('主导航'))
}
addEventListener('languagechange',()=>{if(preference==='system')refreshApp()})
