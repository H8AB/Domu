'use strict'
let reviewOnly=false,liveEnabled=false,liveStamp='',liveRev='',livePage=''
function toggleLive(){
 if(liveEnabled){liveEnabled=false;liveRev='';toolbar();post('live','off');return}
 if(locked)return toast(L('加密文档不支持实时 MCP'))
 dialog(L('连接当前导图到本机 MCP'), `<p>${L('开启后，本机同一用户的进程可读取这份导图，包括未保存的内容，并按所选方式提交更改。仅在它是 Domu 当前窗口时生效。不会自动保存到原文件。')}</p><p>${L('再次点按工具栏 MCP 或关闭这份文档即可断开。')}</p><label>${L('窗口操作权限')}<select name="scope"><option value="edit">${L('允许直接编辑，可撤销')}</option><option value="review">${L('只提建议，人工审核后采纳')}</option></select></label><p>${L('两种模式均允许读取这份导图。文件工具仍受独立工作目录限制。')}</p>${word('mcpConfig',L('生成 MCP 配置'),'light')}`,f=>{reviewOnly=f.scope==='review';post('live','on')},L('连接'))
}
function liveRevision(){
 const now=JSON.stringify(H.data)
 if(!liveRev||now!==liveStamp||H.s.id!==livePage){
   liveStamp=now;liveRev=B.id();livePage=H.s.id
 }
 return liveRev
}
function liveRequest({name,args}){
 try{
   if(!liveEnabled||locked)throw Error(L('当前文档未连接。'))
   if(!Object.hasOwn(Operations.liveSchemas,name))throw Error(L('未知工具。'))
   Operations.validate(args,Operations.liveSchemas[name])
   const revision=liveRevision(),data=H.data
   const status=()=>({access:reviewOnly?'review':'edit',windowTitle:lastTitle,currentSheetId:H.s.id,selectedTopicIds:H.sel,unsaved:H.dirty,revision:liveRevision()})
   if(name==='read_branch_context')return {value:{...branchContext(args),access:reviewOnly?'review':'edit'}}
   if(name==='review_current_map')return {value:inspectMap()}
   if(name==='proposal_status'){
     const result=desk.log.get(args.proposalId)
     if(!result)throw Error(L('该提案不在当前会话中。'))
     return {value:result}
   }
   if(name==='read_current_map')return {value:{...Operations.read({sheetId:H.s.id,...args},{data,revision}),...status()}}
   if(name==='search_current_topics')return {value:{...Operations.search(args,{data,revision}),...status()}}
   if(revision!==args.revision)throw Error(L('版本冲突或已切换窗口，请重新读取当前导图。'))
   if(editing||drag||textFocus()||!$('shade').hidden||!$('print').hidden||regionTool||linking||mode==='present')throw Error(L('窗口正在编辑或演示，请结束当前操作后重试。'))
   if(name==='propose_current_changes')return {value:propose(args.title,args.suggestions)}
   if(reviewOnly)throw Error(L('当前窗口只接受建议，请用 propose_current_changes 提交审核。'))
   const next=B.clone(data),locate=name==='select_current_topic'
   let results
   if(locate){
     const s=Operations.sheetOf(next,args.sheetId||H.s.id)
     Operations.nodeOf(s,args.topicId)
     results=[{sheetId:s.id,topicId:args.topicId}]
   }else results=Operations.batch(next,args.operations,H.s.id)
   const res={results,dryRun:!!args.dryRun,sheets:Operations.sheets(next)}
   if(args.dryRun)return {value:{...res,...status()}}
   const dest=results.at(-1),page=next.sheets.findIndex(t=>t.id===dest.sheetId),s=next.sheets[page]
   const m=B.index(s),key=m.has(dest.topicId)?dest.topicId:s.root.id
   if(locate)B.ancestors(m,key).forEach(n=>{if(n.fold)n.fold=false})
   const reveal=args.reveal!==false
   const visible=[key,...B.ancestors(m,key).map(n=>n.id)].reverse()
   const selectedKey=visible.find(id=>m.get(id).n.fold)||key
   D.layout(reveal?s:next.sheets[H.page])
   const changed=H.edit(()=>{
     H.data=next
     if(reveal){H.page=page;H.sel=[selectedKey]}
   })
   if(changed)notifyChange()
   if(reveal){focusId='';mode='map';selectedRel=-1;popup.hidden=true}
   render()
   if(reveal)ensureVisible(locate)
   if(changed)toast(L('MCP 已更新导图 · ⌘Z 撤销'))
   return {value:{...res,...status(),changed}}
 }catch(e){return {error:e.message}}
}
function showClientConfig(path){
 const clients={codex:'Codex',workbuddy:'WorkBuddy',claude:'Claude Desktop',cursor:'Cursor',vscode:'VS Code',json:L('通用 JSON')}
 const scopes={suggest:L('只提建议'), 'window-only':L('仅当前窗口'), 'files-only':L('仅 Maps 文件夹'), all:L('窗口和文件')}
 const dropdown=(key,items,value)=>options(key,items,value).replace('data-field=','name=')
 const preview='<textarea id="clientPreview" rows="8" spellcheck="false" readonly></textarea>'
 dialog(L('生成 MCP 配置'),row(L('客户端'),dropdown('client',clients,'codex'))+row(L('工具范围'),dropdown('access',scopes,'suggest'))+preview+
   '<p>'+L('复制后请手动合并到客户端设置。窗口授权需单独开启。此配置包含本机路径，请勿公开。')+'</p>',()=>{
    post('copy',$('clientPreview').value)
    toast(L('已复制配置，未修改客户端'))
   },L('复制配置'))
 const form=$('dialog').elements,client=form.client,access=form.access
 const update=()=>{$('clientPreview').value=clientConfig(client.value,path,document.documentElement.lang==='en'?'en':'zh',access.value)}
 client.onchange=access.onchange=update
 update()
}
