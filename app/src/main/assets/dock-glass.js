// The scrolling WebView is the live input to the filters. Only their geometry
// is rasterized here, once per size, never in a scroll or animation callback.
(()=>{
 const rail=document.querySelector('nav')
 const fade=document.querySelector('.dock-fade')
 const header=document.querySelector('header')
 const topBand=document.querySelector('.header-glass')
 const ns='http://www.w3.org/2000/svg'
 function svg(tag,attributes){
  const node=document.createElementNS(ns,tag)
  for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value)
  return node
 }
 const optics=svg('svg',{width:0,height:0,'aria-hidden':true,class:'dock-optics'})
 document.body.append(optics)
 const supported=CSS.supports('backdrop-filter','url(#dock-glass)') &&
   'SVGFEDisplacementMapElement' in window && 'SVGFEImageElement' in window

 // Telegram-iOS 13.5, LegacyGlassView and MeshTransform. Sample the cubic
 // edge profile by distance. The thin outer lip bends the image most.
 const curve=(u,a,b)=>3*u*(1-u)*((1-u)*a+u*b)+u*u*u
 function bend(depth){
  if(depth>=12)return 0
  let lo=0,hi=1
  for(let pass=0;pass<15;pass++){
   const u=(lo+hi)/2
   if(curve(u,.816137566,.580687831)<1-depth/12)lo=u
   else hi=u
  }
  const edge=Math.max(0,1-depth/2)
  const weight=curve((lo+hi)/2,.205026455,.873015873)
  return 20*(weight>=.997?1:weight)*(1+.5*edge*edge*(3-2*edge))
 }
 // Interpolate between the radii in the source mesh, rather than evaluating
 // a steep cubic per pixel. This keeps moving strokes continuous at the lip.
 function edgeRays(radius){
  const step=(radius-2)/11
  const points=[0,...Array.from({length:12},(_,i)=>2+i*step)]
  const offsets=points.map(bend)
  return depth=>{
   if(depth>=radius)return 0
   const i=depth<2?0:Math.min(11,1+Math.floor((depth-2)/step))
   const f=(depth-points[i])/(points[i+1]-points[i])
   return offsets[i]+f*(offsets[i+1]-offsets[i])
  }
 }
 function displacement(width,height,id){
  const top=id==='header-glass',tool=id==='tool-glass',wheel=id==='wheel-glass'
  const radius=height/2,scale=60,ray=edgeRays(radius)
  const canvas=document.createElement('canvas')
  canvas.width=top||wheel?2:Math.round(width*2)
  canvas.height=Math.round(height*3)
  // This tiny canvas is a CPU-generated lookup table, never a display surface.
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const map=ctx.createImageData(canvas.width,canvas.height)
  for(let row=0,k=0;row<canvas.height;row++){
   const y=(row+.5)*height/canvas.height,dy=y-radius
   for(let col=0;col<canvas.width;col++,k+=4){
    const x=(col+.5)*width/canvas.width
    const dx=x-Math.max(radius,Math.min(width-radius,x))
    const distance=Math.sqrt(dx*dx+dy*dy)
    const depth=top?Math.max(0,y-6):Math.max(0,radius-distance)
    let u=0,v=0
    if(wheel){
     // Two parallel lips. Let the stroke stretch gently as it crosses
     // the focal strip, with a clear unwarped centre between the lips.
     const edge=Math.max(0,1-(radius-Math.abs(dy))/10)
     v=-Math.sign(dy)*3.5*edge*edge
    }else if(depth<15){
     // A narrower lens needs a shorter focal length at the leading edge.
     const travel=ray(depth)*(tool?height/62:1)
     // Keep the sample inside its own bounds, especially on the small button.
     if(top){
      v=Math.min(height-y-.5,travel*.68)
     }else{
      u=Math.max(.5-x,Math.min(width-.5-x,-dx/distance*travel))
      v=Math.max(.5-y,Math.min(height-.5-y,-dy/distance*travel))
     }
    }
    map.data[k]=255*(.5+u/scale)
    map.data[k+1]=255*(.5+v/scale)
    map.data[k+3]=255
   }
  }
  ctx.putImageData(map,0,0)
  return {scale,url:canvas.toDataURL()}
 }

 function filter(id,width,height){
  const {scale,url}=displacement(width,height,id)
  // Explicit user-space extents avoid an offset when WebView calculates
  // the bounds of a backdrop on a pseudo-element at fractional display DPI.
  const box={x:0,y:0,width,height}
  const node=svg('filter',{id,...box,filterUnits:'userSpaceOnUse','color-interpolation-filters':'sRGB'})
  const image=svg('feImage',{...box,preserveAspectRatio:'none',result:'offsets'})
  image.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',url)
  // Soften high-contrast strokes before refraction. A single filtered input
  // keeps the displacement continuous without a second full-resolution layer.
  const sigma={'selection-glass':.85,'tool-glass':1.85,'header-glass':2.15,'wheel-glass':1.15}[id]??2.4
  node.append(
   svg('feGaussianBlur',{in:'SourceGraphic',stdDeviation:sigma,edgeMode:'duplicate',result:'clear'}),
   image,
   svg('feDisplacementMap',{in:'clear',in2:'offsets',scale,xChannelSelector:'R',yChannelSelector:'G'})
  )
  return node
 }

 // Leave two apertures in the bottom fade so it never dulls the glass input.
 function capsule(x,y,w,h){
  const r=h/2,arc='a'+r+' '+r+' 0 0 1 0 '
  return 'M'+(x+r)+' '+y+'H'+(x+w-r)+arc+h+'H'+(x+r)+arc+(-h)+'Z'
 }
 const modal=document.querySelector('aside')
 const geometries=new Map()
 let lastSize='',deferred=false,refreshTimer
 // adjustResize may shrink and restore the viewport within a single route
 // change. Do not rasterize an obscured dock or rebuild filters mid-flight.
 function layout(){
  if(lastSize&&!modal.hidden){
   deferred=true
   return
  }
  deferred=false
  const bar=rail.getBoundingClientRect(),box=fade.getBoundingClientRect()
  const w=parseFloat(getComputedStyle(rail,'::before').width),h=rail.offsetHeight
  if(!(w>=h&&h>0))return
  const x=bar.left-box.left,y=bar.top-box.top
  const holes=capsule(x,y,w,h)+capsule(bar.right-box.left-h,y,h,h)
  const shape='M0 0H'+box.width+'V'+box.height+'H0Z'+holes
  const mask='<svg xmlns="'+ns+'" viewBox="0 0 '+box.width+' '+box.height+'" preserveAspectRatio="none">'+
   '<linearGradient id="g" x2="0" y2="1"><stop stop-color="white" stop-opacity="0"/>'+
   '<stop offset=".12" stop-color="white" stop-opacity=".02"/><stop offset=".25" stop-color="white" stop-opacity=".32"/>'+
   '<stop offset=".35" stop-color="white" stop-opacity=".96"/>'+
   '<stop offset=".6" stop-color="white"/></linearGradient><path fill-rule="evenodd" d="'+shape+'" fill="url(#g)"/></svg>'
  fade.style.maskImage='url("data:image/svg+xml,'+encodeURIComponent(mask)+'")'
  const lensWidth=parseFloat(rail.style.getPropertyValue('--rest-w'))
  // The header can be re-rendered with one action or two. Both circles
  // share one immutable map even if only the bell is present at startup.
  const toolSize=parseFloat(getComputedStyle(header).getPropertyValue('--tool-size'))||46
  const size=[w,h,lensWidth,toolSize,topBand.offsetWidth,topBand.offsetHeight].join('x')
  if(!supported||!lensWidth||lastSize===size)return
  try{
   let filters=geometries.get(size)
   if(!filters){
    filters=[filter('dock-glass',w,h),filter('plus-glass',h,h),filter('selection-glass',lensWidth,h-8),
     filter('header-glass',topBand.offsetWidth,topBand.offsetHeight),filter('tool-glass',toolSize,toolSize),
     filter('wheel-glass',topBand.offsetWidth,44)]
   }
   // Keep only the last three geometries (portrait, compact and landscape).
   geometries.delete(size)
   geometries.set(size,filters)
   if(geometries.size>3)geometries.delete(geometries.keys().next().value)
   optics.replaceChildren(...filters)
   lastSize=size
   for(const host of [topBand,rail,header,modal])host.classList.add('refracting')
  }catch{
   // The CSS-only frost remains available on older or memory-limited WebViews.
   for(const host of [topBand,rail,header,modal])host.classList.remove('refracting')
  }
 }
 new MutationObserver(()=>{
  clearTimeout(refreshTimer)
  // Let the operating system release the keyboard before the last size check.
  if(deferred&&modal.hidden)refreshTimer=setTimeout(layout,90)
 }).observe(modal,{attributes:true,attributeFilter:['hidden']})
 const observer=new ResizeObserver(layout)
 observer.observe(rail)
 observer.observe(fade)
 observer.observe(header)
 layout()
})()