// Keep the complete data in memory, but only build controls near the viewport.
// Each block retains its measured height while offscreen, including wrapped text.
const viewBlocks=(()=>{
 const observers=new WeakMap()
 const recipes=new WeakMap()
 const size=12,threshold=32
 function create(){
  const renders=[]
  function block(draw,height){
   const id=renders.push(draw)-1
   return '<div class="list-block" data-block="'+id+'" style="height:'+height+'px"></div>'
  }
  function rows(values,draw,estimate){
   if(values.length<=threshold)return draw(values)
   let out=''
   for(let i=0;i<values.length;i+=size){
    const part=values.slice(i,i+size)
    out+=block(()=>draw(part),part.length*estimate)
   }
   return out
  }
  function view(html){return renders.length?{html,renders}:html}
  return {rows,block,view}
 }
 function pause(root){
  if(!root)return
  observers.get(root)?.disconnect()
  observers.delete(root)
 }
 function fill(node){
  if(node.childElementCount)return
  node.innerHTML=recipes.get(node)()
  node.style.removeProperty('height')
 }
 function resume(root){
  pause(root)
  const blocks=root.querySelectorAll('[data-block]')
  if(!blocks.length)return
  const live=new Set([...blocks].filter(b=>b.childElementCount))
  let last=-Infinity
  // Scroll events run before paint. Resolve large jumps directly instead of
  // waiting an extra frame for an intersection notification from the old page.
  function draw(){
   const y=root.scrollTop
   if(Math.abs(y-last)<280)return
   const viewport=root.getBoundingClientRect()
   if(!viewport.height)return
   const top=viewport.top-520,bottom=viewport.bottom+520
   last=y
   let lo=0,hi=blocks.length
   while(lo<hi){
    const mid=(lo+hi)>>>1
    if(blocks[mid].getBoundingClientRect().bottom<top)lo=mid+1
    else hi=mid
   }
   const next=new Set()
   for(let i=lo;i<blocks.length&&blocks[i].getBoundingClientRect().top<=bottom;i++)next.add(blocks[i])
   // Read all dimensions first. Keep keyboard focus on mounted controls.
   const release=[]
   for(const node of live){
    if(!next.has(node)&&!node.contains(document.activeElement))release.push([node,node.offsetHeight])
   }
   for(const [node,height] of release){
    node.style.height=height+'px'
    node.replaceChildren()
    live.delete(node)
   }
   for(const node of next){
    fill(node)
    live.add(node)
   }
  }
  const observer=new ResizeObserver(()=>{last=-Infinity;draw()})
  observer.observe(root)
  root.addEventListener('scroll',draw,{passive:true})
  observers.set(root,{disconnect(){
   observer.disconnect()
   root.removeEventListener('scroll',draw)
  }})
  draw()
 }
 function write(host,view){
  const root=host.closest('main,.sheet-body')
  pause(root)
  host.innerHTML=view.html??view
  if(!view.renders)return
  const blocks=host.querySelectorAll('[data-block]')
  for(const node of blocks)recipes.set(node,view.renders[+node.dataset.block])
  // A hidden sheet needs content to establish its initial scroll range.
  if(!root.clientHeight)fill(blocks[0])
  resume(root)
 }
 return {create,write,pause,resume,threshold}
})()
