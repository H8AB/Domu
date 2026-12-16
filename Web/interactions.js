'use strict'
function rangeGroup(kind){
 const m=B.index(H.s),items=H.sel.map(id=>m.get(id)).sort((a,b)=>a.i-b.i),p=items[0].p
 if(!p||items.some(t=>t.p!==p)||items.at(-1).i-items[0].i!==items.length-1)return toast(L('请选择连续的同级主题'))
 if(H.s.layout==='map'&&p===H.s.root&&items.some(x=>x.side!==items[0].side))return toast(L('请选择同一侧的分支'))
 const members=items.map(e=>e.n.id),old=p.groups?.find(g=>g.kind===kind&&g.members.join()===members.join())
 if(old)return groupDialog(p,old)
 const add=title=>edit(()=>{(p.groups??=[]).push({kind,members,title})})
 if(kind==='boundary')add('')
 else ask(L('为 ')+members.length+L(' 个主题添加概要'),'',text=>{if(text)add(text)},true)
}
function groupDialog(p,g){
 const key=g.kind==='boundary'?L('外框'):L('概要')
 dialog(L('编辑')+key,`<textarea name="title" rows="3" placeholder="${L('输入')}${key}${L('标题')}">${esc(g.title)}</textarea><label class="row">${L('移除此')}${key}<input name="remove" type="checkbox"></label>`,f=>edit(()=>{
   if(f.remove)p.groups=p.groups.filter(v=>v!==g);else g.title=f.title.trim()
 }))
}
function editRelation(i){
 selectedRel=i
 const r=H.s.relations[i]
 if(!r)return
 dialog(L('编辑联系'),`<input name="title" value="${esc(r.title)}">${row(L('线条颜色'),`<input type="color" name="color" value="${D.col(r.color,'#8290ad')}">`)}${row(L('使用虚线'),`<input type="checkbox" name="dash" ${r.dash===false?'':'checked'}>`)}${row(L('显示箭头'),`<input type="checkbox" name="arrow" ${r.arrow===false?'':'checked'}>`)}${row(L('恢复自动位置'),'<input name="reset" type="checkbox">')}${word('dropLink:'+i,L('删除联系'),'light gap')}`,f=>{
   edit(()=>{Object.assign(r,{title:f.title,color:f.color,dash:!!f.dash,arrow:!!f.arrow});if(f.reset){delete r.dx;delete r.dy}})
   selectedRel=-1
 })
}
function insertCell(cell){
 let item
 edit(s=>{
   while(cell.c.n.children.length<=cell.index)item=B.add(s,cell.c.id,'child',B.node(L('待填写')))
   if(item)H.sel=[item.id]
 },true)
 if(item)startEdit()
}
function beginDirect(e,kind,data){
 drag={kind,x:e.clientX,y:e.clientY,...data}
 stage.setPointerCapture(e.pointerId)
}
function updateDirect(t,dx,dy){
 const z=view().z
 if(t.kind==='resize'){
   const b=t.b,size=clamp(b.iw+2*dx/z,24,Math.min(640,550*b.iw/b.ih))
   t.props={imgW:Math.round(size),imgH:Math.round(size*b.ih/b.iw)}
   const p=pos(b),w=size*z,h=t.props.imgH*z
   $('handles').innerHTML=`<div class="dragbox" style="left:${p.x-w/2}px;top:${p.y-b.h*z/2}px;width:${w}px;height:${h}px">${t.props.imgW} × ${t.props.imgH}</div>`
 }else{
   const l=t.l,x=l.x+dx/z,y=l.y+dy/z
   t.props={dx:(l.r.dx||0)+dx/z,dy:(l.r.dy||0)+dy/z}
   const g=$('world').querySelector('[data-rel="'+t.index+'"]')
   for(const el of g.querySelectorAll('path'))el.setAttribute('d',`M${l.sx} ${l.sy} Q${l.cx+2*dx/z} ${l.cy+2*dy/z} ${l.ex} ${l.ey}`)
   for(const el of g.querySelectorAll('text,rect'))el.setAttribute('transform',`translate(${x-l.x} ${y-l.y})`)
 }
}
function dropNodes(t,e){
 const p=projectPoint(e.clientX,e.clientY),{b,over,where,x,y}=t
 const keys=t.keys||[b.id],dx=(e.clientX-x)/view().z,dy=(e.clientY-y)/view().z
 edit(s=>{
   const m=B.index(s),items=keys.map(k=>m.get(k))
   if(t.invalid)return
   if(over){
     const side=where==='inside'&&over===scene.root?(p.x<over.x?-1:1):0
     B.moveMany(s,keys,over.id,where,side)
   }else if(e.altKey||items.every(i=>!i.p)){
     for(const item of items){
       const box=scene.byId.get(item.n.id)
       if(item.p){item.group.splice(item.group.indexOf(item.n),1);s.free.push(item.n)}
       item.n.x=box.x+dx;item.n.y=box.y+dy
     }
   }else if(items.every(i=>i.p===s.root)){
     if(s.loose)for(const {n} of items){n.offsetX=(n.offsetX||0)+dx;n.offsetY=(n.offsetY||0)+dy}
     else{
       const side=s.layout==='map'?(p.x<0?-1:1):0
       const peers=scene.root.children.filter(z=>!keys.includes(z.id)&&(!side||z.side===side))
       const horizontal=['org','up','timeline','fish','matrix','grid'].includes(s.layout)
       const next=peers.find(z=>horizontal?z.x>p.x:z.y>p.y)
       if(next||peers.length)B.moveMany(s,keys,(next||peers.at(-1)).id,next?'before':'after',side)
       else if(side)items.forEach(i=>i.n.side=side)
     }
   }
   H.sel=keys
 },true)
}
function insertionPreview(t){
 if(!t.over||t.where==='inside')return ''
 const b=pos(t.over),d=t.where==='before'?-1:1
 return `<div class="insertLine" style="${t.horizontal?`left:${b.x+d*(b.w/2+5)}px;top:${b.y-b.h/2}px;width:3px;height:${b.h}px`:`left:${b.x-b.w/2}px;top:${b.y+d*(b.h/2+5)}px;width:${b.w}px;height:3px`}"></div>`
}

// UTF-16 offsets match textarea selectionStart/End and are independent of SVG line breaks.
function rangeStyle(key,value){
 const n=selection(),lo=editor.selectionStart,hi=editor.selectionEnd
 if(!n||!editing||hi<=lo)return toast(L('先在标题内选择要设置的文字'))
 let text=editor.value
 const segments=n.runs&&text===n.title?n.runs:[{text}]
 const pieces=[];let pos=0
 for(const r of segments){
   const end=pos+r.text.length,from=clamp(lo,pos,end),to=clamp(hi,pos,end)
   if(pos<from)pieces.push({...r,text:text.slice(pos,from)})
   if(from<to){
     const next={...r,text:text.slice(from,to)}
     if(next[key]===value)delete next[key];else next[key]=value
     pieces.push(next)
   }
   if(to<end)pieces.push({...r,text:text.slice(to,end)})
   pos=end
 }
 editing=null;$('editbox').hidden=true;stage.focus()
 edit(()=>{n.title=text;n.runs=pieces})
 toast(L('已应用选中文字的格式'))
}
function spansFor(line,start,runs){
 if(!runs)return esc(line)
 let out='',i=0
 if(start<0)out+=esc(line.slice(0,-start))
 for(const r of runs){
   const end=i+r.text.length,l=Math.max(i,start),h=Math.min(end,start+line.length)
   if(h>l){
     const c=D.col(r['fo:color'],null)
     const style=(r['fo:font-weight']==='bold'?' font-weight="700"':'')+(r['fo:font-style']==='italic'?' font-style="italic"':'')+(r['fo:text-decoration']==='underline'?' text-decoration="underline"':'')+(c?' fill="'+c+'"':'')
     out+=`<tspan${style}>${esc(r.text.slice(l-i,h-i))}</tspan>`
   }
   i=end
 }
 return out
}
function toggleMarker(mark,append=false){
 if(!selection())return
 edit(()=>selected().forEach(n=>{
   if(!mark){delete n.marker;delete n.moreMarkers;return}
   let marks=[n.marker,...(n.moreMarkers||[])].filter(Boolean)
   if(!append)marks=[mark]
   else if(marks.includes(mark))marks=marks.filter(m=>m!==mark)
   else if(marks.length<9)marks.push(mark)
   n.marker=marks[0];n.moreMarkers=marks.slice(1)
 }))
}
