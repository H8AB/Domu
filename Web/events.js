'use strict'
let lastTap={time:0},spacePan=false,composing=false,ghost=null
function textCommand(a){
 if(a==='paste')post('paste')
 else document.execCommand(a==='all'?'selectAll':a)
}
function isField(el){return el?.matches('input,textarea,select')}
function act(event){
 const el=event.target.closest('[data-act]')
 if(el&&!el.disabled){
   event.preventDefault();event.stopPropagation()
   if(event.shiftKey&&el.dataset.act.startsWith('mark:')){toggleMarker(el.dataset.act.slice(5),true);popup.hidden=true;return}
   command(el.dataset.act,el)
 }
}
document.addEventListener('click',act)
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('#popup'))popup.hidden=true
 if(e.target===$('shade'))dismiss()
 if(!isField(e.target)&&e.target.closest('button'))e.preventDefault()
},true)
$('dialog').onsubmit=e=>{
 e.preventDefault();const hook=boxHook
 if(hook&&hook(Object.fromEntries(new FormData(e.target)))!==false&&hook===boxHook)dismiss()
}
panel.oninput=e=>{
 if(e.target.id==='query'){matchText=e.target.value;drawResults();handles()}
}
panel.onchange=e=>{
 const t=e.target,k=t.dataset.field
 if(!k)return
 let v=t.type==='checkbox'?t.checked:t.type==='number'?clamp(+t.value,+t.min,+t.max):t.value
 if(k==='s.columns')v=Math.round(v)
 if(k.startsWith('s.')){edit(s=>s[k.slice(2)]=v);if(k==='s.layout')fit()}
 else if(k==='imgW'&&selection()?.image){const n=selection();changeAll({imgW:v,imgH:v*n.imgH/n.imgW})}
 else changeAll({[k]:v})
}
editor.onblur=()=>finish()
editor.oninput=()=>{
 sizeEditor()
 if(editing){
   const n=selection()
   if(n){const old=n.title;n.title=editor.value.trim()||old;notifyChange();n.title=old}
 }
}
editor.addEventListener('compositionstart',()=>{composing=true})
editor.addEventListener('compositionend',()=>{composing=false})
editor.addEventListener('blur',()=>{composing=false})
function textFocus(){return isField(document.activeElement)}
function keyboard(e){
 if(e.isComposing||composing||e.keyCode===229)return
 const k=e.key,cmd=e.metaKey||e.ctrlKey
 const stop=()=>{e.preventDefault();e.stopPropagation()}
 if(textFocus()){
   if(editing&&cmd&&['b','i','u'].includes(k.toLowerCase())){
     stop()
     const style={b:['fo:font-weight','bold'],i:['fo:font-style','italic'],u:['fo:text-decoration','underline']}
     rangeStyle(...style[k.toLowerCase()]);return
   }
   if(k==='Escape'){stop();if(editing){finish(false)}else if(!$('shade').hidden)dismiss();else stage.focus()}
   else if(editing&&k==='Enter'&&!e.shiftKey){stop();finish()}
   else if(editing&&k==='Tab'){stop();finish();command(e.shiftKey?'outdent':'child')}
   else if(k==='Enter'&&e.target.id==='query'){stop();const first=$('results').querySelector('button');if(first)command(first.dataset.act)}
   return
 }
 if(k==='Escape'){
   stop();if(regionTool){exitRegion();return}if(!popup.hidden){popup.hidden=true;selectedRel=-1}else command('escape');return
 }
 if(!$('shade').hidden)return
 if(mode==='present'){
   if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Enter',' '].includes(k)){stop();command(['ArrowLeft','ArrowUp'].includes(k)?'prev':'next')}
   return
 }
 if(cmd){
   let a=({s:e.shiftKey?'saveAs':'save',a:'all',o:'open',n:'new',c:'copy',v:'paste',x:'cut',f:'find',z:e.shiftKey?'redo':'undo',d:'duplicate','/':'fold','+':'zoomIn','=':'zoomIn','-':'zoomOut','0':'actual','1':'fit',b:'toggle:bold',i:'toggle:italic',u:'toggle:underline',k:'link','Enter':'parent'})[k]
   if(a){stop();command(a)}return
 }
 if(mode==='gantt')return
 if(e.altKey&&k.startsWith('Arrow')){stop();command(({ArrowLeft:'outdent',ArrowRight:'indent',ArrowUp:'up',ArrowDown:'down'})[k]);return}
 if(k.startsWith('Arrow')){
    stop();const arr=scene.boxes,cur=scene.byId.get(H.sel[0])||scene.root
    const sign=['ArrowLeft','ArrowUp'].includes(k)?-1:1
    if(mode==='outline'){
      const b=arr[clamp(arr.indexOf(cur)+sign,0,arr.length-1)]
      select(b.id,false);document.querySelector('[data-row="'+b.id+'"]')?.scrollIntoView({block:'nearest'});return
    }
    const horizontal=k==='ArrowLeft'||k==='ArrowRight'
    let best=Infinity,target
    for(let b of arr){
      let x=b.x-cur.x,y=b.y-cur.y
      let main=(horizontal?x:y)*sign,across=Math.abs(horizontal?y:x)
      if(main<=1)continue
      const score=main+across*2.4
      if(score<best){target=b;best=score}
    }
    if(target||!selection()){select(target?.id||cur.id,false);ensureVisible()}
    return
 }
 let action=({Tab:e.shiftKey?'outdent':'child',Enter:e.shiftKey?'before':'sibling',Delete:e.shiftKey?'promote':'delete',Backspace:e.shiftKey?'promote':'delete',F2:'rename',' ':'rename',Home:'center'})[k]
 if(action){stop();if(k===' '&&!selection())spacePan=true;else command(action);return}
 if(selection()&&!e.altKey&&k.length===1){stop();startEdit(H.sel[0],k)}
 if(selection()&&['Process','Unidentified'].includes(k))startEdit()
}
document.addEventListener('keydown',keyboard)
document.addEventListener('keyup',e=>{if(e.key===' ')spacePan=false})
stage.addEventListener('compositionstart',e=>{if(!editing&&selection())startEdit()})
function getNodeAt(x,y){
 const p=projectPoint(x,y)
 return [...scene.boxes].reverse().find(b=>Math.abs(b.x-p.x)<=b.w/2+3&&Math.abs(b.y-p.y)<=b.h/2+3)
}
function down(e){
 if(e.ctrlKey||e.button===2||e.target.closest('#editbox,button,#view,input,textarea')||mode!=='map')return
 if(editing)finish()
 stage.focus({preventScroll:true});e.preventDefault()
 if(regionTool){drag={kind:'region',x:e.clientX,y:e.clientY};stage.setPointerCapture(e.pointerId);return}
 const zone=e.target.closest('[data-zone]')
 if(zone&&e.target.tagName.toLowerCase()==='text'){zoneDialog(+zone.dataset.zone);return}
 const fold=e.target.closest('[data-fold]'),rel=e.target.closest('[data-rel]')
 if(fold){H.sel=[fold.dataset.fold];command('fold');return}
 const group=e.target.closest('[data-group]'),cell=e.target.closest('[data-cell]'),resize=e.target.closest('[data-resize]')
 if(group){
   const g=scene.groups[+group.dataset.group]
   if(g.record)groupDialog(g.p.n,g.record)
   else{H.sel=[g.b.id];command(g.kind)}
   return
 }
 if(cell)return insertCell(scene.cells[+cell.dataset.cell])
 if(resize)return beginDirect(e,'resize',{b:scene.byId.get(resize.dataset.resize)})
 if(rel){
   const index=+rel.dataset.rel,l=scene.links.find(v=>v.r===H.s.relations[index])
   if(l)beginDirect(e,'link',{index,l})
   return
 }
 const x=e.clientX,y=e.clientY,b=getNodeAt(x,y),now=Date.now()
 const twice=now-lastTap.time<390&&Math.hypot(x-lastTap.x,y-lastTap.y)<7
 if(twice&&!e.shiftKey&&!e.metaKey){
   let id=lastTap.id;lastTap.time=0
   if(id&&scene.byId.has(id))startEdit(id)
   else if(!b){cursorXY=projectPoint(x,y);command('free')}
   return
 }
 if(linking&&b){addRelation(linking,b.id);return}
 let v=view()
 drag={x,y,ox:v.x,oy:v.y,b,kind:spacePan||e.button===1?'pan':b?'node':e.shiftKey?'box':'pan',move:false,multi:e.metaKey||e.shiftKey,alt:e.altKey,now}
 stage.setPointerCapture(e.pointerId)
}
function movePointer(e){
 if(!drag)return
 if(drag.kind==='region'){selectRegion(e);return}
 const t=drag,dx=e.clientX-t.x,dy=e.clientY-t.y
 if(!t.move&&Math.hypot(dx,dy)<5)return
 t.move=true;lastTap.time=0
 if(t.kind==='link'||t.kind==='resize')return updateDirect(t,dx,dy)
 if(t.kind==='pan'||t.b?.n===H.s.root){
    view().x=t.ox+dx;view().y=t.oy+dy;stage.style.cursor='grabbing';transform();return
 }
 const r=stage.getBoundingClientRect()
 if(t.kind==='box'){
   const left=Math.min(t.x,e.clientX)-r.x,top=Math.min(t.y,e.clientY)-r.y,w=Math.abs(dx),h=Math.abs(dy)
   H.sel=scene.boxes.filter(b=>{const o=pos(b);return o.x>=left&&o.x<=left+w&&o.y>=top&&o.y<=top+h}).map(b=>b.id)
   handles();$('handles').insertAdjacentHTML('beforeend',`<div class="dragbox" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px"></div>`);return
 }
 const hit=getNodeAt(e.clientX,e.clientY)
 document.querySelector('.target')?.classList.remove('target')
 const p=projectPoint(e.clientX,e.clientY),b=t.b
 t.keys??=B.topKeys(H.s,H.sel.includes(b.id)?H.sel:[b.id])
 t.over=hit&&hit!==b?hit:null
 t.invalid=t.over&&(t.keys.includes(hit.id)||B.ancestors(B.index(H.s),hit.id).some(a=>t.keys.includes(a.id)))
 if(t.invalid)t.over=null
 t.where='inside'
 if(t.over){
    t.horizontal=['org','up','matrix','timeline','fish','grid'].includes(hit.parent?.mode)
    const delta=t.horizontal?p.x-hit.x:p.y-hit.y
    if(hit.d&&hit.parent&&Math.abs(delta)>(t.horizontal?hit.w:hit.h)*.28)t.where=delta<0?'before':'after'
    document.querySelector('[data-node="'+hit.id+'"]')?.firstElementChild.classList.add('target')
 }
 let tip=t.invalid?L('不能移入自身分支'):t.over?{inside:L('移为子主题'),before:L('移到之前'),after:L('移到之后')}[t.where]:B.index(H.s).get(b.id)?.group===H.s.free?L('移动自由主题'):e.altKey?L('转为自由主题'):b.d===1?L('调整分支位置'):L('拖到目标主题上')
 $('handles').innerHTML=insertionPreview(t)+`<div class="pill quick" style="pointer-events:none;left:${e.clientX-r.x}px;top:${e.clientY-r.y+12}px;padding:0 14px">${t.keys.length>1?t.keys.length+L(' 个分支'):esc(b.n.title.slice(0,16))}　<small>${tip}</small></div>`
}
function upPointer(e){
 if(!drag)return
 if(drag.kind==='region'){selectRegion(e);finishRegion();return}
 const t=drag,{b,x,y,over,where}=t
 drag=null;stage.style.cursor=''
 if(t.kind==='link'||t.kind==='resize'){
   if(t.props)edit(()=>Object.assign(t.l?.r||t.b.n,t.props))
   else if(t.kind==='link')editRelation(t.index)
   return
 }
 if(!t.move){
    lastTap={x,y,time:t.now,id:b?.id}
    if(b){
      if(t.multi)select(H.sel.includes(b.id)?H.sel.filter(k=>k!==b.id):[...H.sel,b.id])
      else if(b.n.todo!=null&&projectPoint(x,y).x<b.x-b.w/2+38){H.sel=[b.id];command('done')}
      else {select(b.id);ensureVisible()}
    }else {linking='';select([],false)}
    return
 }
 if(t.kind!=='node'||b.n===H.s.root){render();return}
 dropNodes(t,e)
}
stage.onpointerdown=down;stage.onpointermove=movePointer;stage.onpointerup=upPointer
stage.onpointercancel=()=>{drag=null;stage.style.cursor='';render()}
stage.addEventListener('wheel',e=>{
 if(mode!=='map'||editing)return
 e.preventDefault()
 if(e.ctrlKey||e.metaKey||e.altKey)zoom(view().z*Math.exp(-e.deltaY*.009),e.clientX-stage.offsetLeft,e.clientY-stage.offsetTop)
 else {view().x-=e.deltaX+(e.shiftKey?e.deltaY:0);if(!e.shiftKey)view().y-=e.deltaY;transform()}
},{passive:false})
document.addEventListener('contextmenu',e=>{
 e.preventDefault();const x=e.clientX,y=e.clientY,tab=e.target.closest('.tab')
 if(tab){
   setPage(+tab.dataset.act.split(':')[1]);menu([['nameSheet',L('重命名画布')],['cloneSheet',L('复制画布')],['prevSheet',L('向左移')],['nextSheet',L('向右移')],['sheet',L('新画布')],...(H.data.sheets.length>1?[['removeSheet',L('删除画布')]]:[])],x,y,true);return
 }
 if(!e.target.closest('#stage')||mode!=='map')return
 const rel=e.target.closest('[data-rel]')
 if(rel){selectedRel=+rel.dataset.rel;menu([['deleteRelation:'+selectedRel,L('删除联系')]],x,y);return}
 const zone=e.target.closest('[data-zone]');if(zone){zoneDialog(+zone.dataset.zone);return}
 const b=getNodeAt(x,y)
 if(b){
   if(!H.sel.includes(b.id))select(b.id,false)
   let n=b.n
   menu([['assist',L('AI 工作台'),'⌘J'],['rename',L('编辑主题'),L('空格')],['child',L('添加子主题'),'Tab'],['sibling',L('添加同级'),'↩'],['parent',L('添加上级')],['insert',L('更多插入…')],null,['style',L('样式')],['fold',n.fold?L('展开'):L('折叠'),'⌘/'],['focus',L('仅显示该分支')],['fromTopic',L('从主题新建画布')],['shot',L('导出分支图片')],...(n.link?[['goLink',L('打开网页 ↗')]]:[]),...(n.target?[['goTarget',L('跳转主题')]]:[]),...(n.attachment?[['extract',L('另存附件')]]:[]),null,['up',L('上移'),'⌥↑'],['down',L('下移'),'⌥↓'],['flip',L('切换左右')],['copy',L('拷贝'),'⌘C'],['paste',L('粘贴'),'⌘V'],['duplicate',L('复制'),'⌘D'],['promote',L('仅删除本主题')],['delete',L('删除分支'),'⌫']],x,y)
 }else{
   cursorXY=projectPoint(x,y);menu([['paste',L('粘贴')],['zone',L('创建专区')],['free',L('插入自由主题')],['relation',L('插入联系')],['expand',L('展开所有分支')],['center',L('前往中心主题')],['all',L('全选')],['canvas',L('画布设置')],['fit',L('适应画布')]],x,y)
 }
})
$('view').onclick=e=>{
 if(e.target.closest('button'))return
 const k=e.target.closest('[data-row]')?.dataset.row
 if(k){if(e.detail>1||lastTap.id===k&&Date.now()-lastTap.time<390)startEdit(k);else select(k,false);lastTap={id:k,time:Date.now()}}
}
$('pages').addEventListener('click',e=>{
 const t=e.target.closest('.tab');if(!t)return
 const now=Date.now()
 if(lastTap.page===t.dataset.act&&now-lastTap.time<400){e.stopPropagation();command('nameSheet')}
 lastTap={page:t.dataset.act,time:now}
})
$('mini').onclick=e=>{
 const svg=$('mini').firstElementChild,p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
 view().x=-p.x*view().z;view().y=-p.y*view().z;transform()
}
window.addEventListener('resize',()=>{if(scene)transform()})
