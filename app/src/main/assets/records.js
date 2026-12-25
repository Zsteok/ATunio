// Parse the whole file before offering an import. Never partially apply a backup.
const CARD_LIMIT=20000
const recordId=value=>typeof value==='string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(value)
function integer(value){
 if(typeof value==='string' && /^\d+$/.test(value.trim()))value=Number(value)
 if(!Number.isSafeInteger(value))throw Error('Invalid integer')
 return value
}
function decodeCards(input,local=false){
 const data=JSON.parse(input.replace(/^\uFEFF/,''))
 const list=Array.isArray(data)?data:data?.cards
 const own=local||data?.app==='ATunio'
 if(!Array.isArray(list)||list.length>CARD_LIMIT||(!local&&!list.length))throw Error('Invalid cards')
 // Earlier exports sometimes wrap the same card array with a source name.
 // Only ATunio owns our version numbers and stable record identifiers.
 if(!local&&own&&data.version!=null&&data.version!==1)throw Error('Unknown backup version')
 // Existing dates remain readable after a flight west across midnight.
 const latest=local?'9998-12-31':today()
 const valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1900-01-01'&&d<=latest&&shift(d,0)===d
 const ids=new Set()
 return list.map(c=>{
  let {name,phone='',carrier='',last_action_date,action='',note='',history=[]}=c
  const cycle_days=integer(c.cycle_days)
  const remind_days=integer(c.remind_days??Math.min(7,cycle_days-1))
  if(![name,phone,carrier,action,note].every(v=>typeof v==='string')||!name.trim()||
    !valid(last_action_date)||cycle_days<1||cycle_days>3650||remind_days<0||remind_days>=cycle_days||
    !Array.isArray(history)||!history.every(valid))throw Error('Invalid card')
  name=name.trim()
  carrier=carrier.trim()||name
  phone=phone.trim()
  const id=own&&recordId(c.id)?c.id:uid()
  if(ids.has(id))throw Error('Duplicate card ID')
  ids.add(id)
  return {id,name,phone,carrier,last_action_date,action,note,history,cycle_days,remind_days}
 })
}
function pendingCards(existing,batch){
 // Older versions regenerated IDs on import. Match remaining full records
 // one-to-one, so two distinct lines in a fresh backup both survive.
 const ids=new Set(existing.map(c=>c.id)),incoming=new Set(batch.map(c=>c.id))
 const key=c=>JSON.stringify([c.name,c.phone,c.carrier,c.last_action_date,c.action||'',c.note||'',c.history,c.cycle_days,c.remind_days])
 const unmatched=new Map()
 for(const card of existing){
  if(incoming.has(card.id))continue
  const k=key(card)
  unmatched.set(k,(unmatched.get(k)||0)+1)
 }
 return batch.filter(card=>{
  if(ids.has(card.id))return false
  const k=key(card),count=unmatched.get(k)||0
  if(!count)return true
  unmatched.set(k,count-1)
  return false
 })
}
function loadCards(){
 const raw=localStorage.getItem('atunio')
 if(raw===null)return []
 try{return decodeCards(raw,true)}
 catch{
  // Keep the original bytes available for export until explicitly replaced.
  unreadable=raw
  return []
 }
}
function restore(str){
 try{
  const batch=decodeCards(str)
  const add=pendingCards(cards,batch)
  if(!add.length)return toast(t('没有新号码可导入'))
  const recovery=unreadable!==null
  const text=recovery?t('恢复提示',add.length):t('导入提示',add.length,batch.length-add.length)
  ask(t('导入备份标题'),text,t(recovery?'恢复备份':'合并导入'),()=>{
   save([...cards,...add],t('已导入'),!recovery,recovery)
  })
 }catch{toast(t('备份格式或日期无效，未导入'))}
}
function backup(){
 if(unreadable!==null)return file('ATunio-recovery-'+today()+'.json',unreadable,'application/json')
 file('ATunio-'+today()+'.json',JSON.stringify({app:'ATunio',version:1,cards}),'application/json')
}

// RFC 5545 content lines are at most 75 UTF-8 octets, including the
// continuation space. Never split a code point or lose part of the title.
function foldIcs(line){
 let out='',bytes=0
 for(const ch of line){
  const cp=ch.codePointAt(0),n=cp<128?1:cp<2048?2:cp<65536?3:4
  if(bytes+n>75){out+='\r\n ';bytes=1}
  out+=ch
  bytes+=n
 }
 return out
}
function calendar(i){
 const c=cards[i],now=new Date(),current=today()
 const passed=now.getHours()*60+now.getMinutes()>=reminderMinute
 const earliest=passed?shift(current,1):current
 const d=[earliest,start(c)].sort().pop().replaceAll('-','')
 const title=c.name.replace(/([\\,;])/g,'\\$1').replace(/\r\n|\n|\r/g,'\\n')
 const stamp=now.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
 const lines=[
  'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ATunio//Android//EN','BEGIN:VEVENT',
  'UID:'+c.id+'-'+d+'@atunio','DTSTAMP:'+stamp,
  'DTSTART:'+d+'T'+timeText().replace(':','')+'00','DURATION:PT15M',
  'SUMMARY:'+t('保号提醒')+' · '+title+' · '+due(c),'BEGIN:VALARM',
  'TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+t('保号提醒'),
  'END:VALARM','END:VEVENT','END:VCALENDAR',''
 ]
 file('ATunio-'+d+'.ics',lines.map(foldIcs).join('\r\n'),'text/calendar')
}
