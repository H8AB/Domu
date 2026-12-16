'use strict'
const B=Branch,D=Diagram,$=id=>document.getElementById(id),esc=D.xml,clamp=D.limit,H=new B.History()
const stage=$('stage'),editor=$('editor'),panel=$('panel'),popup=$('popup'),main=$('main')
let scene,editing=null,boxHook=null,mode='map',sideTab='',focusId='',linking='',selectedRel=-1
let savedStyle=null,zen=false,mini=false,labels=false,hidePages=false,views={},lastTitle=L('未命名'),locked=false,dirty=false
let matchText='',playing=0,speaker=false,drag=null,toastTimer,autoSide=true,prevTab='',cursorXY=null
const view=()=>views[H.s.id]??=( {x:0,y:0,z:1} )
const selection=()=>B.index(H.s).get(H.sel[0])?.n
const selected=()=>{let m=B.index(H.s);return H.sel.map(k=>m.get(k)?.n).filter(Boolean)}
const post=(op,value='',data={})=>window.webkit.messageHandlers.branch.postMessage({op,value,...data})
function toast(text){clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,2400)}
function btn(action,title,img='',cls='',text='',disabled=false){
 return `<button type="button" data-act="${esc(action)}" class="${esc(cls)}" aria-label="${esc(title)}" title="${esc(title)}" ${disabled?'disabled':''}>${img?icon(img):''}${text?'<span>'+esc(text)+'</span>':''}</button>`
}
const word=(a,t,cls='')=>btn(a,t,'',cls,t)
function menuAt(content,x,y){
 popup.innerHTML=content;popup.hidden=false
 popup.style.left=clamp(x,8,innerWidth-popup.offsetWidth-8)+'px'
 popup.style.top=clamp(y,8,innerHeight-popup.offsetHeight-8)+'px'
}
function menu(items,x,y,top=false){
 let content=items.map(line=>{
   if(!line)return '<hr>'
   const [k,title,key]=line
   return `<button type="button" data-act="${esc(k)}">${esc(title)}<kbd>${esc(key)}</kbd></button>`
 }).join('')
 menuAt(content,x,y)
 if(top)popup.style.top=Math.max(8,y-popup.offsetHeight)+'px'
}
function dialog(title,html,submit,ok=L('确定'),big=false){
 $('shade').hidden=false;boxHook=submit
 const box=$('dialog');box.className=big?'big':''
 box.innerHTML=`<h2>${esc(title)}</h2>${html}<footer>${word('dismiss',submit?L('取消'):L('关闭'),'light')}${submit?`<button class="primary" type="submit">${esc(ok)}</button>`:''}</footer>`
 const first=box.querySelector('input,textarea,select')
 if(first){first.focus();if(['text','textarea'].includes(first.type))first.select()}
}
function dismiss(){boxHook=null;$('shade').hidden=true;stage.focus({preventScroll:true})}
function ask(title,value,callback,multiline=false){
 dialog(title,multiline?`<textarea name="v" rows="7">${esc(value)}</textarea>`:`<input name="v" value="${esc(value)}" autocomplete="off">`,f=>callback(f.v.trim()))
}
function notifyChange(){
 liveRev=""
 const value=JSON.stringify(H.data);dirty=value!==H.saved
 post('change',value,{dirty})
}
function edit(fn,reveal=false){
 try{
   if(H.edit(fn))notifyChange()
   render()
   if(reveal)ensureVisible()
 }catch(e){toast(e.message);render()}
}
function changeAll(props){if(selection())edit(()=>selected().forEach(n=>Object.assign(n,props)))}
function select(ids,show=true){
 const valid=B.index(H.s)
 H.sel=[...new Set([ids].flat().filter(k=>valid.has(k)))]
 selectedRel=-1
 if(show&&mode==='map'&&H.sel.length&&autoSide&&!sideTab&&!zen&&innerWidth>=1080)sideTab='style'
 if(sideTab==='style'&&!H.sel.length)sideTab='canvas'
 else if(show&&sideTab==='canvas'&&H.sel.length)sideTab='style'
 render()
}
function setPage(i){
 H.page=clamp(i,0,H.data.sheets.length-1);H.sel=[];focusId=linking='';selectedRel=-1
 if(mode==='present')setMode('map')
 render()
}
function toolbar(){
 const n=selection(),no=!n
 const center=[['relation',L('联系'),'relation'],['summary',L('概要'),'summary'],['boundary',L('外框'),'boundary'],['note',L('笔记'),'zone'],['label',L('标签'),'tag'],['task',L('任务'),'task'],['insert',L('插入'),'plus']]
 $('bar').innerHTML=`<div class="left"><div class="pill">${btn('home',L('Domu（多木） · 文件与模板'),'home')}${btn('undo',L('撤销  ⌘Z'),'undo','secondary','',!H.past.length)}${btn('redo',L('重做  ⇧⌘Z'),'redo','secondary','',!H.future.length)}</div>${word('home',(locked?'🔒 ':'')+lastTitle+(dirty?' ·':''),'title')}</div>
 <div class="pill center ${labels?'labels':''}">${center.map(([a,t,k],i)=>btn(a,t,k,(i===1||i===2?'compactHide ':'')+(a==='relation'&&linking?'active':''),labels?t:'',i>0&&i<6&&no)).join('')}</div>
 <div class="right">${word("assist",desk.pending?L("✦ 待审"):"✦ AI","aiButton")}${word("live",liveEnabled?(reviewOnly?L("● 审核"):"● MCP"):"MCP","live"+(liveEnabled?" linked":""))}<div class="pill">${btn('export',L('导出'),'share')}</div><div class="pill">${btn('marker',L('标记与贴纸'),'smile','compactHide','',no)}${btn('panel',L('格式面板'),'panel',sideTab?'active':'')}</div>${word('save',L('保存'),'save')}</div>`
 const tabs=H.data.sheets.map((s,i)=>btn('page:'+i,s.name,'','tab '+(i===H.page?'on':''),s.name)).join('')
 $('pages').hidden=hidePages
 $('pages').innerHTML='<div class="tabs">'+tabs+'</div><hr>'+btn('sheet',L('新画布'),'plus')
 $('pages').querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'})
 controls()
}
function controls(){
 let count=B.index(H.s).size
 $('controls').innerHTML=word('nav',L('主题: ')+(H.sel.length?H.sel.length+' / ':'')+count,'text')+'<hr>'+word('zoom',Math.round(view().z*100)+'% ﹀','text')+'<hr>'+btn('mini',L('缩略导航'),'nav',mini?'active':'')+btn(mode==='map'?'outline':'map',mode==='map'?L('大纲'):L('思维导图'),mode==='map'?'list':'map')+btn('zen',L('ZEN 模式'),'zen')+btn('present',L('演说模式'),'play')
}
const pos=b=>({x:stage.clientWidth/2+view().x+b.x*view().z,y:stage.clientHeight/2+view().y+b.y*view().z,w:b.w*view().z,h:b.h*view().z})
function projectPoint(x,y){const r=stage.getBoundingClientRect(),v=view();return {x:(x-r.left-r.width/2-v.x)/v.z,y:(y-r.top-r.height/2-v.y)/v.z}}
function transform(){
 const v=view(),x=stage.clientWidth/2+v.x,y=stage.clientHeight/2+v.y
 $('world').setAttribute('transform',`translate(${x} ${y}) scale(${v.z})`)
 stage.style.backgroundPosition=`${x}px ${y}px`
 stage.style.backgroundSize=`${20*v.z}px ${20*v.z}px`
 handles();controls()
 $('mini').hidden=!mini||mode!=='map'||zen
 if(mini){
   const e=scene.extent,p=60,r=projectPoint(stage.offsetLeft,stage.offsetTop)
   $('mini').innerHTML=`<svg viewBox="${e.l-p} ${e.t-p} ${e.w+p*2} ${e.h+p*2}">${scene.boxes.map(b=>`<rect x="${b.x-b.w/2}" y="${b.y-b.h/2}" width="${b.w}" height="${b.h}" fill="${b.accent}" rx="8"/>`).join('')}<rect x="${r.x}" y="${r.y}" width="${stage.clientWidth/v.z}" height="${stage.clientHeight/v.z}" stroke="#3397ff" stroke-width="5" fill="#3397ff14"/></svg>`
 }
}
function ring(b,cls='ring'){
 const {x,y,w,h}=pos(b)
 return `<div class="${cls}" style="left:${x-w/2-4}px;top:${y-h/2-4}px;width:${w+8}px;height:${h+8}px"></div>`
}
function handles(){
 let html=''
 if(mode==='map'&&!editing){
   if(matchText)for(const b of scene.boxes)if(b.n.title.toLowerCase().includes(matchText.toLowerCase()))html+=ring(b,'match')
   for(const k of H.sel){let b=scene.byId.get(k);if(b)html+=ring(b)}
   let b=scene.byId.get(H.sel[0])
   if(b&&H.sel.length===1&&!linking&&!drag){
     const {x,y,w,h}=pos(b),dir=b.side||1
     const dot=(a,t,v,u,o,c='')=>`<button type="button" class="dot ${c}" data-act="${a}" title="${t}" aria-label="${t}" style="left:${u}px;top:${o}px">${v}</button>`
     if(b.iw)html+=`<div data-resize="${b.id}" class="imageGrip" title="${L('拖动等比缩放图片')}" style="left:${x+b.iw*view().z/2}px;top:${y-h/2+(b.ih+8)*view().z}px"></div>`
     const kids=b.n.children.length
     if(kids&&!b.n.fold)html+=dot('fold',L('折叠'),'−',x+dir*(w/2+13),y,'fold')
     html+=dot('child',L('添加子主题  Tab'),'+',x+dir*(w/2+(kids?36:18)),y)
     if(b.n!==H.s.root)html+=dot('sibling',L('添加同级主题  Return'),'+',x,y+h/2+18)
     let top=y-h/2-41
     if(sideTab!=='assist'&&top>63&&x>-10&&x<stage.clientWidth+10&&view().z>.38){
       html+=`<div class="pill quick" style="left:${clamp(x,145,stage.clientWidth-145)}px;top:${top}px">${word('assist','✦','aiButton')}${btn('child',L('子主题'),'child','',L('子主题'))}<hr>${btn('relation',L('联系'),'relation')}${btn('link',L('链接'),'globe')}${btn('image',L('图片'),'image')}${btn('note',L('笔记'),'note')}${btn('todo',L('待办'),'check')}<hr>${btn('style',L('样式'),'brush')}</div>`
     }
   }
 }
 $('handles').innerHTML=html
}
function render(){
 const m=B.index(H.s)
 if(focusId&&!m.has(focusId))focusId=''
 H.sel=H.sel.filter(k=>m.has(k))
 document.body.classList.toggle('assisting',sideTab==='assist');document.body.classList.toggle('side',!!sideTab);document.body.classList.toggle('zen',zen)
 scene=D.layout(H.s,focusId)
 stage.style.backgroundColor=D.col(H.s.bg,'#ffffff')
 stage.style.backgroundImage=H.s.dots?'radial-gradient(#9aa6b366 1px,transparent 1.1px)':'none'
 $('world').innerHTML=Paint.draw(scene,true)
 $('water').textContent=H.s.watermark||''
 toolbar();drawPanel();transform()
 $('view').hidden=mode==='map'
 if(mode!=='map')drawView()
 let msg=linking?L('请选择联系的终点'):focusId?L('仅显示当前分支'):zen&&mode!=='present'?L('ZEN 模式'):''
 $('hint').hidden=!msg
 $('hint').innerHTML=msg+word('escape',L('退出  Esc'))
}
function zoom(z,cx=stage.clientWidth/2,cy=stage.clientHeight/2){
 const v=view(),old=v.z
 v.z=clamp(z,.08,5)
 v.x=(v.x+stage.clientWidth/2-cx)*v.z/old+cx-stage.clientWidth/2
 v.y=(v.y+stage.clientHeight/2-cy)*v.z/old+cy-stage.clientHeight/2
 transform()
}
function pinch(m,x,y){if(!editing&&mode==='map')zoom(view().z*(1+m),x-stage.offsetLeft,y-stage.offsetTop)}
function fit(){
 const e=scene.extent,v=view()
 v.z=clamp(Math.min((stage.clientWidth-116)/e.w,(stage.clientHeight-180)/e.h,1.6),.08,5)
 v.x=-(e.l+e.r)*v.z/2;v.y=-(e.t+e.u)*v.z/2;transform()
}
function ensureVisible(center=false){
 const b=scene.byId.get(H.sel[0]);if(!b)return
 const v=view(),p=pos(b)
 if(center){v.x=-b.x*v.z;v.y=-b.y*v.z}
 else{
   const dx=Math.min(p.w/2+45,stage.clientWidth/2),dy=Math.min(p.h/2+95,stage.clientHeight/2)
   v.x+=clamp(p.x,dx,stage.clientWidth-dx)-p.x;v.y+=clamp(p.y,dy,stage.clientHeight-dy)-p.y
 }
 transform()
}
function visit(id){
 const m=B.index(H.s)
 if(!m.has(id))return
 focusId=''
 edit(()=>{H.sel=[id];B.ancestors(m,id).forEach(n=>{if(n.fold)n.fold=false})})
 if(mode==='map')ensureVisible(true)
}
function startEdit(id=H.sel[0],initial=null){
 const b=scene.byId.get(id)
 if(!b)return
 editing=id;H.sel=[id];handles()
 let p=pos(b)
 if(mode==='outline'){
   const row=document.querySelector('[data-row="'+id+'"]')
   if(row){const r=row.getBoundingClientRect(),t=stage.getBoundingClientRect();p={x:r.x-t.x+170,y:r.y-t.y+20,w:310,h:36}}
 }
 const w=clamp(p.w+30,155,stage.clientWidth-30),font=clamp(b.size*view().z,14,48)
 const box=$('editbox')
 box.hidden=false;box.style.width=w+'px'
 box.style.left=clamp(p.x-w/2,10,stage.clientWidth-w-10)+'px'
 box.style.top=clamp(p.y-font*.7-11,68,stage.clientHeight-125)+'px'
 editor.style.font=`${b.weight} ${font}px/1.4 ${b.family}`
 editor.value=initial??b.n.title
 sizeEditor();editor.focus()
 if(initial===null)editor.select()
}
function sizeEditor(){editor.style.height='1px';editor.style.height=editor.scrollHeight+'px'}
function finish(commit=true){
 if(!editing)return
 const id=editing,v=editor.value.trim();editing=null;$('editbox').hidden=true
 const n=B.index(H.s).get(id)?.n
 if(commit&&n&&v&&v!==n.title)edit(()=>n.title=v,true)
 else {handles();notifyChange()}
 stage.focus({preventScroll:true})
}
function historyStep(redo){
 if(H.step(redo)){focusId=linking='';notifyChange();render();ensureVisible()}
}
function addNode(what){
 let n
 if(mode==='gantt'||mode==='present')setMode('map')
 if(focusId&&(what==='free'||H.sel[0]===focusId&&what!=='child'))focusId=''
 edit(s=>{
   if(what==='free'){
     let p=cursorXY||projectPoint(stage.offsetLeft+stage.clientWidth/2,stage.offsetTop+stage.clientHeight/2+175)
     while(scene.boxes.some(b=>Math.abs(b.x-p.x)<b.w/2+58&&Math.abs(b.y-p.y)<b.h/2+36))p.y+=68
     n=B.node(L('自由主题'),{x:p.x,y:p.y});s.free.push(n);cursorXY=null
   }else n=B.add(s,H.sel[0],what)
   H.sel=[n.id]
 },true)
 if(n){if(mode==='outline')document.querySelector('[data-row="'+n.id+'"]')?.scrollIntoView({block:'center'});startEdit(n.id)}
}
function cutCopy(cut){
 const m=B.index(H.s),nodes=selected().filter(n=>!B.ancestors(m,n.id).some(a=>H.sel.includes(a.id)))
 if(!nodes.length)return
 const text=(n,d=0)=>['\t'.repeat(d)+n.title,...n.children.map(c=>text(c,d+1))].join('\n')
 post('copy',nodes.map(n=>text(n)).join('\n'),{nodes:JSON.stringify(B.fragment(H.s,H.sel))})
 if(cut)command('delete')
}
function pasteNodes(nodes){
 edit(s=>{const parent=H.sel[0]||s.root.id;H.sel=B.paste(s,nodes,parent)},true)
}
function setMode(next){
 if(next==='present'){playing=0;zen=true}
 else if(mode==='present')zen=false
 mode=next;render()
}
function closeSide(){autoSide=false;sideTab='';matchText='';render()}
function formatMenu(x,y){
 menu([['export:png',L('PNG 图片')],['export:jpg',L('JPEG 图片')],['export:svg',L('SVG 矢量图')],['export:pdf',L('PDF 文档')],['mapAll',L('多页 PDF · 全部画布')],['crop',L('框选截图')],null,['export:xmind',L('Xmind 交换文件')],['export:md','Markdown'],['export:opml','OPML'],['export:mm','FreeMind'],['export:textpack',L('TextBundle 压缩包')],null,['export:docx',L('Word 大纲')],['export:xlsx',L('Excel 主题表')],['export:pptx',L('PowerPoint 演说')],['export:tasks',L('Excel 任务')],['export:ics',L('日历任务')],['print',L('打印'),'⌘P']],x,y)
}
const styleKeys='color fill ink border borderColor shape width font fontSize bold italic underline strike align curve'.split(' ')
function command(action,anchor=null){
 if(!action)return
 if(regionTool&&action!=='exitRegion')exitRegion()
 const [a,arg]=action.split(':'),n=selection(),s=H.s,m=B.index(s),k=n?.id,entry=m.get(k)
 const r=anchor?.getBoundingClientRect()||{left:innerWidth/2-95,bottom:70,top:innerHeight-62}
 const x=r.left,y=r.bottom+8
 if(editing&&['cut','copy','paste','all','undo','redo'].includes(a)){textCommand(a);return}
 finish()
 popup.hidden=true
 if(['new','tab','open','save','saveAs','password','draft','merge','maps','reload'].includes(a)){post(a,JSON.stringify(H.data));return}
 if(['assist','runAI','structureText'].includes(a)||a.startsWith('ai'))return assistantAction(a,arg)
 if(a==='mcpConfig')return post('mcpConfig')
 if(a==='live')return toggleLive()
 if(['undo','redo'].includes(a))return historyStep(a==='redo')
 if(['sibling','child','parent','before','free'].includes(a))return addNode(a)
 if(['up','down','flip','indent','outdent','front','back'].includes(a)&&n)return edit(()=>B.adjustMany(s,H.sel,a),true)
 if(['boundary','summary'].includes(a)&&H.sel.length>1)return rangeGroup(a)
 if(['note','label','callout','summary','equation','link'].includes(a)&&n){
   return ask({note:L('笔记'),label:L('标签'),callout:L('标注'),summary:L('分支概要'),equation:L('方程文本 · 支持 Unicode 数学符号'),link:L('网页链接')}[a],n[a],v=>{
    if(a==='link'&&v&&!/^(https?:\/\/|mailto:)/i.test(v))v='https://'+v
    changeAll({[a]:v||undefined})
   },a==='note')
 }
 if(['outline','map','gantt'].includes(a))return setMode(mode===a?'map':a)
 if(['style','canvas','nav','notes','tags','find'].includes(a)){
   sideTab=a;matchText='';render();if(a==='find')$('query').focus();return
 }
 switch(a){
 case 'home':menu([['new',L('快速新建'),'⌘N'],['templates',L('从模板新建'),'⇧⌘N'],['open',L('打开本地文件…'),'⌘O'],['maps',L('打开 MCP 目录中的导图…')],['reload',L('从磁盘重新载入')],['save',L('保存'),'⌘S'],['saveAs',L('另存为…'),'⇧⌘S'],['draft',L('恢复草稿')],['merge',L('合并文件…')],null,['help',L('快捷键与帮助')]],x,y);break
 case 'rename':if(n)startEdit();break
 case 'insert':menu([['child',L('子主题'),'Tab'],['sibling',L('同级主题'),'↩'],['before',L('之前的主题'),'⇧↩'],['parent',L('上级主题')],['free',L('自由主题')],['batch',L('批量子主题')],['zone',L('专区')],null,['callout',L('标注')],['summary',L('概要')],['boundary',L('外框')],['relation',L('联系')],['note',L('笔记')],['label',L('标签')],['todo',L('待办事项')],['task',L('任务')],['marker',L('标记')],['link',L('网页链接')],['target',L('主题链接')],['image',L('本地图片')],['attachment',L('附件')],['audio',L('音频备注')],['newIllustration',L('插画')],['linkCard',L('链接卡片')],['math',L('方程与符号')],['sheet',L('新画布')]],x,y);break
 case 'delete':case 'promote':
   if(selectedRel>=0&&s.relations[selectedRel]){edit(()=>s.relations.splice(selectedRel,1));selectedRel=-1;break}
   if(n)edit(()=>{let next=entry.p?.id;B.remove(s,H.sel,a==='promote');H.sel=[next||s.root.id];cleanTargets()})
   break
 case 'all':select(scene.boxes.map(b=>b.id),false);break
 case 'select':{
   const filter=e=>({child:e.p===n,sibling:entry&&e.p===entry.p,level:entry&&e.d===entry.d,free:e.group===s.free,relation:s.relations.some(r=>[r.from,r.to].includes(e.n.id)),todo:e.n.todo!==undefined}[arg]??!!e.n[arg])
   select([...m.values()].filter(filter).map(e=>e.n.id),false);break
 }
 case 'copy':case 'cut':cutCopy(a==='cut');break
 case 'paste':post('paste');break
 case 'duplicate':if(n)edit(()=>{H.sel=B.paste(s,B.fragment(s,H.sel),B.topKeys(s,H.sel).at(-1)||k,true)},true);break
 case 'copyStyle':if(n){savedStyle=Object.fromEntries(styleKeys.map(k=>[k,n[k]]));toast(L('已拷贝样式'))}break
 case 'pasteStyle':if(savedStyle)changeAll(savedStyle);break
 case 'resetStyle':changeAll(Object.fromEntries(styleKeys.map(k=>[k,undefined])));break
 case 'fold':if(n)edit(()=>selected().forEach(t=>{if(t.children.length)t.fold=!t.fold}));break
 case 'collapse':case 'expand':edit(()=>{for(const {n,d} of m.values())if(n.children.length)n.fold=a==='collapse'&&d>0;H.sel=[]});break
 case 'balance':edit(()=>s.root.children.forEach((n,i)=>n.side=i<Math.ceil(s.root.children.length/2)?1:-1));fit();break
 case 'resetLayout':edit(()=>{s.loose=false;for(const {n} of m.values()){delete n.offsetX;delete n.offsetY}});fit();break
 case 'boundary':if(n)changeAll({boundary:!n.boundary});break
 case 'todo':if(n)changeAll(n.todo===undefined?{todo:false}:n.todo?{todo:undefined,progress:undefined}:{todo:true,progress:100});break
 case 'done':if(n)changeAll({todo:!n.todo,progress:n.todo?0:100});break
 case 'task':if(n)taskDialog(n);break
 case 'relation':
   if(mode!=='map')setMode('map')
   if(H.sel.length===2)addRelation(H.sel[0],H.sel[1])
   else {linking=linking?'':k||s.root.id;render()}break
 case 'target':if(n)targetDialog(n);break
 case 'goLink':if(n?.link)post('url',n.link);break
 case 'goTarget':if(n?.target){let i=H.data.sheets.findIndex(z=>B.index(z).has(n.target));if(i>=0){setPage(i);visit(n.target)}else toast(L('目标已删除'))}break
 case 'image':case 'attachment':if(n)post(a);else toast(L('请先选择主题'));break
 case 'extract':if(n?.attachment){const f=n.attachment.name.split('.');post('export',n.attachment.data,{name:f.length>1?f.slice(0,-1).join('.'):f[0],ext:f.length>1?f.at(-1):'bin'})}break
 case 'clearImage':changeAll({image:undefined,imgW:undefined,imgH:undefined});break
 case 'clearAttachment':changeAll({attachment:undefined});break
 case 'marker':if(n)markerMenu(x-120,y);break
 case 'mark':toggleMarker(arg);break
 case 'panel':if(sideTab)closeSide();else{sideTab=n?'style':'canvas';autoSide=true;render()}break
 case 'closeSide':closeSide();break
 case 'zoom':menu([['zoomIn',L('放大'),'⌘+'],['zoomOut',L('缩小'),'⌘−'],['actual',L('实际大小'),'⌘0'],['fit',L('适应画布'),'⌘1'],['center',L('前往中心主题')],null,...[25,50,75,100,125,150,200,300].map(i=>['scale:'+i,i+'%'])],x-42,r.top-10,true);break
 case 'zoomIn':zoom(view().z*1.2);break
 case 'zoomOut':zoom(view().z/1.2);break
 case 'scale':zoom(+arg/100);break
 case 'actual':zoom(1);break
 case 'fit':fit();break
 case 'center':focusId='';view().x=view().y=0;select(s.root.id,false);break
 case 'focus':if(n){focusId=k;render();fit()}break
 case 'zen':zen=!zen;render();break
 case 'mini':mini=!mini;transform();break
 case 'labels':labels=!labels;toolbar();break
 case 'sheetbar':hidePages=!hidePages;toolbar();break
 case 'escape':
   if(!$('shade').hidden)dismiss()
   else if(linking)linking=''
   else if(mode!=='map')setMode('map')
   else if(focusId){focusId='';render();fit()}
   else if(zen)zen=false
   else if(sideTab)closeSide()
   else H.sel=[]
   render();break
 case 'page':setPage(+arg);break
 case 'sheet':case 'fromTopic':case 'cloneSheet':
   edit(()=>{let z=a==='cloneSheet'?B.fresh(s):B.sheet(H.data.sheets.length+1)
     if(a==='fromTopic'&&n){const part=B.fresh(B.fragment(s,[k]));z.root=part.root.children[0];z.relations=part.relations;z.name=n.title.slice(0,26)}
     if(a==='cloneSheet')z.name+=L(' 副本')
     H.data.sheets.push(z);H.page=H.data.sheets.length-1;H.sel=[];focusId=''
   });break
 case 'nameSheet':ask(L('重命名画布'),s.name,v=>{if(v)edit(()=>s.name=v)});break
 case 'removeSheet':if(H.data.sheets.length>1)dialog(L('删除“')+s.name+L('”？'),`<p>${L('可用撤销恢复画布及其所有主题。')}</p>`,()=>edit(()=>{H.data.sheets.splice(H.page,1);H.page=Math.max(0,H.page-1);H.sel=[];focusId='';cleanTargets()}),L('删除'));break
 case 'prevSheet':case 'nextSheet':{
   let i=H.page+(a==='prevSheet'?-1:1);if(H.data.sheets[i])edit(()=>{H.data.sheets.splice(H.page,1);H.data.sheets.splice(i,0,s);H.page=i});break
 }
 case 'export':if(!arg)formatMenu(x-80,y);else exportFile(arg);break
 case 'print':exportFile('print');break
 case 'shot':if(n)exportFile('png',k);else toast(L('请先选择一个分支'));break
 case 'present':case 'speaker':speaker=a==='speaker';setMode('present');break
 case 'next':case 'prev':playing=clamp(playing+(a==='next'?1:-1),0,scene.boxes.length-1);drawView();break
 case 'align':alignFree(arg);break
 case 'help':helpDialog();break
 case 'templates':templates();break
 case 'dismiss':dismiss();break
 case 'symbol':{const f=$('formula');f.setRangeText(arg,f.selectionStart,f.selectionEnd,'end');f.focus();break}
 default:panelAction(a,arg,anchor);extraAction(a,arg)
 }
}
function cleanTargets(){
 const all=H.data.sheets.flatMap(B.list),ids=new Set(all.map(n=>n.id))
 for(const n of all)if(n.target&&!ids.has(n.target))delete n.target
}
function addRelation(a,b){
 linking=''
 if(a===b){render();return}
 ask(L('联系说明（可留空）'),'',title=>edit(s=>s.relations.push({from:a,to:b,title})))
 render()
}
