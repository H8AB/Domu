'use strict'
let verified=null,exportReady=null
// Keep literal radicals distinct from ordinary Han words during PDF extraction.
function printCharacters(){
 return [...new Set($('print').textContent)].join('')
}
async function exportFile(ext,id=focusId,rect=null){
 try{
   finish()
   const s=H.s
   if(['png','jpg','pdf','svg','print','wide','exhibit'].includes(ext)){
     let diagram=D.layout(s,id);if(rect)diagram.extent=rect
     let {svg,w,h}=Paint.exportSVG(diagram,rect?0:60)
     if(ext==='svg'){post('export',Formats.base64(svg),{ext});return}
     document.body.classList.add('printing')
     $('print').innerHTML=svg;$('print').hidden=false
     $('print').style.width=w+'px';$('print').style.height=h+'px'
     await document.fonts.ready
     await new Promise(done=>setTimeout(done,90))
     post('render',ext,{w,h,labels:printCharacters()});return
   }
   let raw=Formats.write(H.data,s,ext)
   post('export',Formats.base64(raw),{ext:ext==='tasks'?'xlsx':ext,name:ext==='tasks'?lastTitle+L('-任务'):lastTitle})
 }catch(e){post('problem',e.message)}
}
async function openInput({data,ext,kind,name,imported}){
 if(kind==='audio'){changeAll({audio:{data,name}});return}
 if(kind==='attachment'){changeAll({attachment:{data,name}});return}
 if(kind==='image'){
   let file=`data:image/${ext==='jpg'?'jpeg':ext};base64,${data}`,img=new Image()
   img.src=file;await img.decode()
   const scale=Math.min(1,230/img.width,195/img.height)
   changeAll({image:file,imgW:Math.round(img.width*scale),imgH:Math.round(img.height*scale)});return
 }
 const b=await Formats.read(Formats.decode(data),ext,name)
 if(kind==='merge'){
   edit(()=>{H.data.sheets.push(...B.freshAll(b.sheets));H.page=H.data.sheets.length-1;H.sel=[];focusId=''})
   fit();return
 }
 resetDesk();H.reset(b);post("opened");views={};focusId=linking='';mode='map';sideTab='';zen=false
 if(imported){H.saved='';notifyChange();toast(L('已导入为独立文档，请用 ⌘S 保存'))}
 else {post('loaded',JSON.stringify(b));if(kind==='reload')toast(L('已从磁盘重新载入'))}
 render()
 if(scene.extent.w>stage.clientWidth-100||scene.extent.h>stage.clientHeight-200)fit()
 if(verified){let done=verified;verified=null;done()}
}
async function receive(op,arg){
 try{
   switch(op){
   case 'cmd':
     if(textFocus()&&['cut','copy','paste','all','undo','redo'].includes(arg)){textCommand(arg);return}
     if(!$('shade').hidden)return
     command(arg);break
   case 'mcpConfig':showClientConfig(arg);break
   case 'semantic':semanticResponse(arg);break
   case 'live':if(!arg&&desk.pending?.source==='MCP')resolveProposal(false);liveEnabled=arg;liveRev=liveStamp='';toolbar();break
   case 'title':lastTitle=arg.name;locked=arg.locked;dirty=arg.dirty;toolbar();break
   case 'saved':H.saved=arg;dirty=H.dirty;toolbar();toast(L('已保存'));break
   case 'read':
     try{await openInput(arg)}catch(e){
       if(['open','draft','reload'].includes(arg.kind))post('aborted',e.message)
       else throw e
     }break
   case 'restore':H.reset(JSON.parse(arg.text));if(arg.dirty)H.saved='';notifyChange();render();break
   case 'toast':toast(arg);break
   case 'pasteText':
      if(textFocus())document.execCommand('insertText',false,arg)
      else if(arg.trim()){
        const raw=arg.trim()
        if(!raw.includes('\n'))pasteNodes([B.node(raw)])
        else if(/^#|^\s+|^[-*] /m.test(raw))pasteNodes([Formats.markdown(raw).sheets[0].root])
        else pasteNodes(raw.split(/\r?\n/).filter(s=>s.trim()).map(v=>B.node(v.trim())))
      }
      break
   case 'pasteNodes':{
     const a=JSON.parse(arg)
     if(textFocus())document.execCommand('insertText',false,(Array.isArray(a)?a:a.root.children).map(n=>n.title).join('\n'))
     else pasteNodes(a)
     break
   }
   case 'pageReady':if(pageCallback){pageCallback.resolve();pageCallback=null}break
   case 'endPrint':
     document.body.classList.remove('printing');$('print').hidden=true;$('print').innerHTML='';if(arg){toast(arg);if(pageCallback){pageCallback.reject(Error(arg));pageCallback=null}}break
   case 'test':await runChecks(arg);break
   case 'exported':if(exportReady){const done=exportReady;exportReady=null;done(arg)}break
   }
 }catch(e){post('problem',e.message+'\n'+(e.stack||'').slice(0,240))}
}
window.addEventListener('error',e=>post('problem',e.message+' @'+e.lineno))
window.addEventListener('unhandledrejection',e=>post('problem',String(e.reason)))
render();stage.focus()
post('init',JSON.stringify(H.data));post('ready')
