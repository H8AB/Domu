'use strict'
function createTools(L,B,files,ops,live){
const {check}=files
const {str,int,flag,object,array,file,id,title,layout,theme,operation,validate,sheets}=ops
const tools=[]
function tool(name,title,description,inputSchema,call,readOnlyHint=true,destructiveHint=false){
  tools.push({spec:{name,title,description,inputSchema,annotations:{readOnlyHint,destructiveHint,openWorldHint:false}},call})
}
tool('list_maps',L('列出导图'),L('列出当前目录直属的 .branchmap 文件名。'),object({offset:int(0,100000),limit:int(1,200)}),({offset=0,limit=100})=>{
  const names=files.list()
  return {files:names.slice(offset,offset+limit),total:names.length}
})
tool('read_map',L('读取导图'),L('读取版本号、全部画布摘要及指定画布的主题树。默认首张，可传 topicId 读取子树。省略附件和图片数据。'),object({file,sheetId:id,topicId:id,depth:int(0,160),summaryOnly:flag},['file']),a=>{
  return ops.read(a,files.read(a.file))
})
tool('search_topics',L('查找主题'),L('在所有画布中搜索标题、笔记、标签与任务负责人，返回画布、父主题和主题 ID。'),object({file,query:str(256),limit:int(1,100)},['file','query']),a=>{
  return ops.search(a,files.read(a.file))
})
tool('create_map',L('创建导图'),L('创建新文件，已有文件不会被覆盖。topics 为一级主题标题，可再用 edit_map 批量编辑。返回 revision、画布和主题 ID。'),object({file,title,name:str(),layout,theme,topics:array(str(4096),500)},['file','title']),a=>{
  const s=B.sheet(1,true);s.root.title=a.title
  s.name=a.name||s.name;s.layout=a.layout||s.layout;s.theme=a.theme||s.theme
  const ids=(a.topics||[]).map(t=>B.add(s,s.root.id,'child',B.node(t)).id)
  const data=B.book(s)
  return {file:a.file,revision:files.write(a.file,data),sheets:sheets(data),topicIds:ids}
},false)
tool('edit_map',L('批量编辑导图'),L('用最近一次读取的 revision 一次提交 operations。任一失败则不写入。默认首画布。add_topic 使用 parentId、title。update_topic 使用 topicId 与 fields。move_topic 使用 topicId、targetId、position。delete_topic、remove_relation 需要 confirm=true。dryRun 可预演。'),object({file,revision:{type:'string',pattern:'^[a-f0-9]{64}$'},operations:array(operation),dryRun:flag},['file','revision','operations']),a=>{
  const {data,revision}=files.read(a.file)
  check(revision===a.revision,L('版本冲突。请先重新读取导图。'))
  const results=ops.batch(data,a.operations)
  const next=a.dryRun?revision:files.write(a.file,data,revision)
  return {file:a.file,revision:next,dryRun:!!a.dryRun,sheets:sheets(data),results}
},false,true)
for(const [name,title,description] of [
 ['read_branch_context',L('获取选区上下文'),L('面向 AI 的精简上下文。读取当前选中分支，未选时为中心主题，默认 3 层。默认省略笔记、链接和附件。返回 revision。')],
 ['review_current_map',L('检查导图'),L('检查当前画布的同名主题、缺失任务信息、日期冲突和失效跳转，返回可定位的主题 ID。')],
 ['propose_current_changes',L('提交 AI 建议供审核'),L('传 revision、title 以及 suggestions，每项含 reason 与 operation。支持当前画布 add_topic（可带 subtopics 字符串数组）、update_topic、move_topic、add_relation。用户在应用内逐项预览采纳，提交本身不改导图。')],
 ['proposal_status',L('查看建议审核结果'),L('传 proposalId。返回窗口中的审核状态和已接受的建议序号，从 1 开始。')],
 ['read_current_map',L('读取当前窗口'),L('读取已开启实时 MCP 的当前文档，包括未保存修改、画布、选中项和 revision。默认当前画布。')],
 ['search_current_topics',L('查找当前导图'),L('在已连接的当前窗口跨画布检索文字。')],
 ['edit_current_map',L('实时编辑当前导图'),L('使用 read_current_map 返回的 revision 和 operations 批量编辑，默认当前画布。与 edit_map 相同的操作，支持 dryRun。立即显示，整批可撤销，不写入原文件。reveal=false 可保留视口。')],
 ['select_current_topic',L('定位当前导图主题'),L('使用当前 revision、topicId 和可选 sheetId 跳转到主题，必要时展开上级并记入撤销。')]
])tool(name,title,description,ops.liveSchemas[name],args=>live(name,args),name.startsWith('read')||name.startsWith('search')||['review_current_map','proposal_status'].includes(name),name==='edit_current_map')
function call(name,args={}){
  const t=tools.find(t=>t.spec.name===name)
  check(t,L('未知工具。'))
  validate(args,t.spec.inputSchema)
  return t.call(args)
}
return {catalog:tools.map(t=>t.spec),call}
}
if(typeof module!=='undefined')module.exports=createTools(require('../Web/locale.js'),require('../Web/model.js'),require('./files.cjs'),require('../Web/operations.js'),require('./live.cjs'))
