;(()=>{
  const $=id=>document.getElementById(id), canvas=$('canvas'), B=Branch
  // Keep a pristine shell, without input values or the old document, for each Save As.
  const shell=document.documentElement.cloneNode(true)
  shell.querySelector('#book').textContent=''
  shell.querySelector('#fallback').replaceChildren()
  let book=new B.History(JSON.parse($('book').textContent))
  $('book').textContent=''
  let scale=1,x=0,y=0,w,h,drag,svg,selected,action
  const status=t=>{$('status').textContent=t}
  let downloadRequested=null
  function unsaved(){
    return book.dirty && JSON.stringify(book.data)!==downloadRequested
  }
  function saveState(){
    const pending=unsaved()
    $('state').textContent=pending?'未保存':book.dirty?'请确认下载':''
    document.title=(pending?'• ':'')+book.s.root.title+' · 多木思维导图'
  }
  window.addEventListener('beforeunload',e=>{
    if(unsaved()){e.preventDefault();e.returnValue=''}
  })
  const hint='双击改名，可撤销。点「另存为 HTML」保存副本。分享前请检查所有画布、笔记和附件。'
  function outline(root,data){
    const head=document.createElement('h1')
    head.textContent='多木 · '+data.sheets[0].root.title
    root.replaceChildren(head)
    const tip=document.createElement('p')
    tip.textContent='当前为文字预览。下载 HTML 后用浏览器打开。双击主题改名，编辑后点「另存为 HTML」。'
    root.append(tip)
    function list(nodes){
      const ul=document.createElement('ul')
      for(const n of nodes){
        const li=document.createElement('li')
        li.textContent=n.title+(n.label?' · '+n.label:'')
        if(n.children.length)li.append(list(n.children))
        ul.append(li)
      }
      return ul
    }
    for(const s of data.sheets){
      const title=document.createElement('h2')
      title.textContent=s.name
      root.append(title,list([s.root,...s.free]))
    }
  }
  function serialize(){
    const doc=shell.cloneNode(true)
    doc.querySelector('#book').textContent=JSON.stringify(book.data).replace(/</g,'\\u003c')
    outline(doc.querySelector('#fallback'),book.data)
    return '<!doctype html>\n'+doc.outerHTML
  }
  function download(type){
    const html=type==='html',blob=new Blob([html?serialize():JSON.stringify(book.data)],{type:html?'text/html;charset=utf-8':'application/json'})
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download=(book.s.root.title.replace(/[^\p{L}\p{N} _-]/gu,'_').trim().slice(0,54)||'Domu')+'.'+type
    a.click()
    if(book.dirty)downloadRequested=JSON.stringify(book.data)
    saveState()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    status('已请求下载新副本。请在浏览器下载列表中确认，原文件保持不变。')
  }
  function transform(){
    svg.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
    $('fit').textContent=Math.round(scale*100)+'% · 适合'
  }
  function fit(){
    if(!svg)return
    const c=canvas.getBoundingClientRect()
    scale=Math.min(c.width/w,c.height/h,1.25)
    x=(c.width-w*scale)/2;y=(c.height-h*scale)/2
    transform()
  }
  function zoom(r,px=canvas.clientWidth/2,py=canvas.clientHeight/2){
    const v=Math.min(6,Math.max(Math.min(.04,scale),scale*r))
    x=px-(px-x)*v/scale;y=py-(py-y)*v/scale;scale=v;transform()
  }
  function select(id){
    const s=book.s
    selected=B.index(s).get(id)?.n||s.root
    book.sel=[selected.id]
    for(const g of svg.querySelectorAll('[data-node]'))g.classList.toggle('selected',g.dataset.node===selected.id)
    $('remove').disabled=$('peer').disabled=selected===s.root
    $('fold').disabled=!selected.children.length
    $('fold').textContent=selected.fold?'展开':'折叠'
    status(selected.note||hint)
  }
  function render(){
    const s=book.s
    const out=Paint.exportSVG(Diagram.layout(s),40)
    const next=new DOMParser().parseFromString(out.svg,'image/svg+xml').documentElement
    if(next.localName!=='svg')throw Error('暂时无法绘制此图。')
    svg=next;w=out.w;h=out.h
    canvas.replaceChildren(svg)
    canvas.style.background=Diagram.col(s.bg,'#ffffff')
    saveState()
    $('sheet').replaceChildren(...book.data.sheets.map((p,i)=>new Option(p.name,i)))
    $('sheet').value=book.page
    $('count').textContent=B.list(s).length+' 个主题'
    $('layout').value=s.layout
    $('numbers').textContent=s.numbers?'取消编号':'显示编号'
    $('undo').disabled=!book.past.length;$('redo').disabled=!book.future.length
    select(book.sel[0])
    fit()
  }
  function change(fn){
    try{book.edit(fn);render()}catch(e){status(e.message)}
  }
  function swap(data,created=false){
    // Build a separate history so a failed import cannot erase undo/redo.
    const next=new B.History(data)
    if(created)next.saved=''
    const previous=book, pending=downloadRequested
    try{
      book=next;downloadRequested=null;render()
    }catch(error){
      book=previous;downloadRequested=pending;render();throw error
    }
  }
  const canSwitch=()=>!book.dirty||confirm('当前导图有修改。确认已另存或不需要保留，再继续。')
  function edit(mode){
    action=mode
    $('fieldError').textContent=''
    $('value').removeAttribute('aria-invalid')
    $('prompt').textContent={new:'新建导图 · 输入中心主题',rename:'修改主题',child:'添加子主题',peer:'添加同级主题'}[mode]
    $('value').value=mode==='rename'?selected.title:''
    $('dialog').showModal();$('value').select()
  }
  function commit(){
    const value=$('value').value.trim()
    if(!value){
      $('fieldError').textContent='请输入主题名称，或点取消保留原图。'
      $('value').setAttribute('aria-invalid','true');$('value').focus();return
    }
    if(action==='new'){
      if(!canSwitch())return
      const sheet=B.sheet(1,true);sheet.root.title=value
      swap(B.book(sheet),true)
      $('dialog').close();canvas.focus({preventScroll:true})
      status('按 Tab 添加第一个分支，完成后另存为 HTML。');return
    }
    $('dialog').close()
    change(s=>{
      if(action==='rename'){
        if(selected.title!==value){selected.title=value;delete selected.runs}
      }else book.sel=[B.add(s,selected.id,action,B.node(value)).id]
    })
    canvas.focus({preventScroll:true})
  }
  $('value').oninput=()=>{$('fieldError').textContent='';$('value').removeAttribute('aria-invalid')}
  $('value').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();commit()}}
  $('ok').onclick=commit;$('cancel').onclick=()=>$('dialog').close()
  for(const key of ['new','rename','peer','child'])$(key).onclick=()=>edit(key)
  $('remove').onclick=()=>change(s=>{
    if(selected.children.length&&!confirm('删除该主题和下级分支？可撤销。'))return
    book.sel=[B.index(s).get(selected.id).p?.id||s.root.id]
    B.remove(s,[selected.id])
  })
  $('fold').onclick=()=>change(()=>{selected.fold=!selected.fold})
  $('undo').onclick=()=>{if(book.step())render()}
  $('redo').onclick=()=>{if(book.step(true))render()}
  $('sheet').onchange=e=>{book.page=Number(e.target.value);book.sel=[];render()}
  for(const [key,title] of Object.entries(B.structures))$('layout').add(new Option(title,key))
  $('layout').onchange=e=>change(s=>{s.layout=e.target.value})
  $('numbers').onclick=()=>change(s=>{s.numbers=!s.numbers})
  $('less').onclick=()=>zoom(1/1.25);$('more').onclick=()=>zoom(1.25);$('fit').onclick=fit
  $('save').onclick=()=>download('html');$('native').onclick=()=>download('branchmap')
  $('print').onclick=()=>window.print()
  $('open').onclick=()=>$('file').click()
  $('file').onchange=async e=>{
    const f=e.target.files[0];e.target.value=''
    if(!f)return
    if(!f.size||f.size>24*1024*1024||!/[.]branchmap$/i.test(f.name)){
      status('请选择非空且不超过 24 MiB 的 .branchmap 文件。当前导图未更改。');return
    }
    try{
      const raw=await f.text()
      const data=B.validate(JSON.parse(raw))
      if(canSwitch())swap(data)
    }catch{
      status('未打开文件，当前导图和撤销记录已保留。请检查文件是否完整。加密文档请用多木 App 打开。')
    }
  }
  canvas.ondblclick=e=>{if(e.target.closest('[data-node]'))edit('rename')}
  canvas.onpointerdown=e=>{
    if(e.button!==0)return
    const g=e.target.closest('[data-node]')
    if(g){canvas.focus({preventScroll:true});select(g.dataset.node);if(e.target.closest('[data-fold]'))$('fold').click();return}
    drag={id:e.pointerId,dx:e.clientX-x,dy:e.clientY-y};canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{if(drag?.id===e.pointerId){x=e.clientX-drag.dx;y=e.clientY-drag.dy;transform()}}
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    const c=canvas.getBoundingClientRect()
    zoom(e.deltaY<0?1.12:1/1.12,e.clientX-c.left,e.clientY-c.top)
  },{passive:false})
  document.addEventListener('keydown',e=>{
    if(e.isComposing||$('dialog').open||e.target.matches('select,input'))return
    const k=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey
    const onMap=e.target===document.body||e.target===canvas
    const id=cmd?(k==='z'?(e.shiftKey?'redo':'undo'):k==='s'?'save':null):
      k==='tab'&&!e.shiftKey&&onMap?'child':k==='f2'?'rename':
      k==='enter'&&onMap?'peer':['delete','backspace'].includes(k)?'remove':null
    if(id){e.preventDefault();$(id).click()}
  })
  window.addEventListener('resize',fit)
  $('editor').hidden=false
  try{render();$('fallback').remove()}catch(e){$('editor').hidden=true;throw e}
})()
