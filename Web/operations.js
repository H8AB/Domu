'use strict'
const Operations=(()=>{
  const L=typeof module==="undefined"?globalThis.domuLabel:require("./locale.js")
const B=typeof module==='undefined'?Branch:require('./model.js')
function check(ok,msg){if(!ok)throw Error(msg)}
const str=(maxLength=240)=>({type:'string',minLength:1,maxLength})
const int=(minimum,maximum)=>({type:'integer',minimum,maximum})
const flag={type:'boolean'}
const choice=items=>({type:'string',enum:items})
const object=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false})
const array=(items,maxItems=200)=>({type:'array',items,maxItems})
const file={...str(195),description:L('当前工作区内的文件名，必须以 .branchmap 结尾，不包含路径。')}
const id=str(120)
const side=choice(['left','right'])
const color={type:'string',pattern:'^#[0-9A-Fa-f]{6}$'}
const title=str(4096),note={type:'string',maxLength:32000}
const layout=choice(Object.keys(B.structures)),theme=choice(Object.keys(B.colors))
const date={type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'}
const fields={title,note,layout,label:{type:'string',maxLength:256},marker:{type:'string',maxLength:32},callout:note,summary:note,
  color,fill:color,ink:color,bold:flag,italic:flag,underline:flag,fontSize:int(9,68),shape:choice(['round','square','pill','plain','ellipse','underline']),
  boundary:flag,fold:flag,todo:flag,start:date,due:date,dependsOn:array(id,100),hours:int(0,100000),progress:int(0,100),owner:str(),link:{...str(2048),pattern:'^(https?://|mailto:)'},side}
const action=choice(['add_free_topic','add_topic','update_topic','move_topic','delete_topic','add_sheet','rename_sheet','set_layout','add_relation','remove_relation'])
const operation=object({
  action,subtopics:array(str(4096),30),sheetId:id,topicId:id,parentId:id,targetId:id,position:choice(['inside','before','after']),
  x:int(-100000,100000),y:int(-100000,100000),name:str(),title,layout,theme,fields:object(fields),clear:array(choice(Object.keys(fields).filter(k=>k!=='title')),32),
  keepChildren:flag,confirm:flag
},['action'])
function validate(v,s,at='arguments'){
  if(s.type==='object'){
    check(v!==null&&typeof v==='object'&&!Array.isArray(v),at+L(' 必须为对象'))
    for(const p of s.required||[])check(Object.hasOwn(v,p),at+L(' 缺少 ')+p)
    for(const k of Object.keys(v)){
      check(Object.hasOwn(s.properties,k),at+L(' 含不支持的参数'))
      validate(v[k],s.properties[k],at+'.'+k)
    }
  }else if(s.type==='array'){
    check(Array.isArray(v)&&v.length<=s.maxItems,at+L(' 参数必须为数组且长度合规'))
    v.forEach((x,i)=>validate(x,s.items,at+'['+i+']'))
  }else if(s.type==='integer'){
    check(Number.isInteger(v)&&v>=s.minimum&&v<=s.maximum,at+L(' 数字超出范围'))
  }else{
    check(typeof v===s.type,at+L(' 类型不正确'))
    if(s.type==='string'){
      check(v.length>=(s.minLength||0)&&v.length<=(s.maxLength||32768),at+L(' 长度超出范围'))
      if(s.minLength)check(v.trim(),at+L(' 不能为空'))
      if(s.pattern)check(new RegExp(s.pattern).test(v),at+L(' 格式不正确'))
      if(s.enum)check(s.enum.includes(v),at+L(' 不支持这个值'))
    }
  }
}
function sheetOf(data,sheetId){
  let s=sheetId?data.sheets.find(t=>t.id===sheetId):data.sheets[0]
  check(s,L('没有找到画布。请先读取导图获取画布 ID。'))
  return s
}
function nodeOf(s,id){
  let n=B.index(s).get(id)?.n
  check(n,L('当前画布中未找到指定主题。'))
  return n
}
function sheets(data){
  return data.sheets.map(s=>({sheetId:s.id,name:s.name,rootId:s.root.id,title:s.root.title,layout:s.layout,theme:s.theme,topics:B.index(s).size}))
}
function info(n){
  let item={topicId:n.id,title:n.title,childCount:n.children.length}
  for(const key of Object.keys(fields))if(n[key]!==undefined)item[key]=key==='side'?(n.side===-1?'left':'right'):n[key]
  if(n.moreMarkers)item.moreMarkers=n.moreMarkers
  if(n.x!=null)item.x=n.x
  if(n.y!=null)item.y=n.y
  if(n.groups)item.groups=n.groups.map(g=>({kind:g.kind,members:g.members,title:g.title}))
  if(n.image)item.hasImage=true
  if(n.attachment)item.hasAttachment=true
  if(n.audio)item.hasAudio=true
  if(n.target)item.linkedTopicId=n.target
  return item
}
function applyFields(n,f={},clear=[]){
  for(const k of clear)delete n[k]
  for(const [k,v] of Object.entries(f)){
    if(k==='start'||k==='due'){
      const timestamp=Date.parse(v)
      check(Number.isFinite(timestamp)&&new Date(timestamp).toISOString().slice(0,10)===v,L('日期无效。'))
    }
    n[k]=k==='side'?(v==='left'?-1:1):v
  }
  check(!n.start||!n.due||n.start<=n.due,L('截止日期不得早于开始日期。'))
  if(f.progress!=null)n.todo=f.progress===100
  else if(f.todo!=null&&n.progress!=null)n.progress=f.todo?100:0
  else if((f.start||f.due||f.owner||f.hours||f.dependsOn?.length)&&n.todo==null)n.todo=false
}
function apply(data,op){
  const {action,topicId,targetId,fields}=op
  if(op.subtopics&&action!=='add_topic')throw Error(L('只有新增主题可带 subtopics。'))
  if(action==='add_sheet'){
    const s=B.sheet(data.sheets.length+1,true)
    s.name=op.name||s.name;s.root.title=op.title||s.root.title
    s.layout=op.layout||s.layout;s.theme=op.theme||s.theme;data.sheets.push(s)
    return {action,sheetId:s.id,rootId:s.root.id}
  }
  const s=sheetOf(data,op.sheetId)
  const out={action,sheetId:s.id}
  if(action==='rename_sheet'){check(op.name,L('请提供 name'));s.name=op.name;return out}
  if(action==='set_layout'){
    check(op.layout||op.theme,L('需提供 layout 或 theme'))
    if(op.layout)s.layout=op.layout
    if(op.theme){s.theme=op.theme;delete s.palette}
    return out
  }
  if(action==='add_free_topic'){
    check(op.title,L('请提供 title'))
    const n=B.node(op.title,{x:op.x??0,y:op.y??230})
    applyFields(n,fields);s.free.push(n)
    return {...out,topicId:n.id}
  }
  if(action==='add_topic'){
    const parent=op.parentId?nodeOf(s,op.parentId):s.root
    check(op.title||fields?.title,L('请提供 title'))
    const n=B.add(s,parent.id,'child',B.node(op.title||fields.title))
    applyFields(n,fields)
    if(op.subtopics)n.children=op.subtopics.map(t=>B.node(t))
    return {...out,topicId:n.id,parentId:parent.id}
  }
  const n=nodeOf(s,topicId);out.topicId=topicId
  if(action==='update_topic'){
    check(op.title||Object.keys(fields||{}).length||op.clear?.length,L('请提供 title、fields 或 clear。'))
    if(op.title)n.title=op.title
    applyFields(n,fields,op.clear)
  }else if(action==='move_topic'){
    nodeOf(s,targetId)
    check(B.move(s,topicId,targetId,op.position||'inside'),L('不允许循环、移动中心主题或移动至该位置。'))
  }else if(action==='delete_topic'){
    check(n!==s.root&&op.confirm===true,L('删除非中心主题需要 confirm=true。'))
    B.remove(s,[topicId],!!op.keepChildren)
    const live=new Set(data.sheets.flatMap(B.list).map(n=>n.id))
    for(const sh of data.sheets)for(const item of B.list(sh))if(item.target&&!live.has(item.target))delete item.target
  }else{
    nodeOf(s,targetId);check(topicId!==targetId,L('联系的起点和终点应不同。'))
    const i=s.relations.findIndex(r=>r.from===topicId&&r.to===targetId)
    if(action==='add_relation'){
      check(i<0,L('联系已存在。'))
      s.relations.push({from:topicId,to:targetId,title:op.title||''})
    }else{
      check(i>=0&&op.confirm===true,L('找不到联系或未指定 confirm=true。'));s.relations.splice(i,1)
    }
  }
  return out
}
function read(a,{data,revision}){
  const s=sheetOf(data,a.sheetId)
  const result={file:a.file,revision,sheets:sheets(data),sheetId:s.id}
  if(!a.summaryOnly){
    let used=0
    function visit(n,d=0){
      check(++used<=2000,L('主题过多，请使用 depth 或 topicId 分段读取。'))
      const v=info(n)
      if(d<(a.depth??160))v.children=n.children.map(c=>visit(c,d+1))
      return v
    }
    result.root=visit(a.topicId?nodeOf(s,a.topicId):s.root)
    if(!a.topicId)result.free=s.free.map(n=>visit(n))
    result.relations=s.relations.map(r=>({from:r.from,to:r.to,title:r.title}))
  }
  check(JSON.stringify(result).length<1200000,L('返回内容过长，请限制 depth 或读取单个子树。'))
  return result
}
function search(a,{data,revision}){
  const items=[]
  for(const s of data.sheets)for(const {n,p} of B.index(s).values()){
    if([n.title,n.note,n.label,n.owner].some(v=>v?.toLowerCase().includes(a.query.toLowerCase())))
      items.push({sheetId:s.id,topicId:n.id,parentId:p?.id||null,title:n.title.slice(0,500)})
  }
  return {file:a.file,revision,total:items.length,matches:items.slice(0,a.limit||50)}
}
const liveSchemas={
 read_branch_context:object({depth:int(0,12),includeNotes:flag}),
 review_current_map:object({}),
 propose_current_changes:object({revision:id,title:str(120),suggestions:array(object({reason:str(500),operation},['reason','operation']),40)},['revision','title','suggestions']),
 proposal_status:object({proposalId:id},['proposalId']),
 read_current_map:object({sheetId:id,topicId:id,depth:int(0,160),summaryOnly:flag}),
 search_current_topics:object({query:str(256),limit:int(1,100)},['query']),
 edit_current_map:object({revision:id,operations:array(operation),dryRun:flag,reveal:flag},['revision','operations']),
 select_current_topic:object({revision:id,sheetId:id,topicId:id},['revision','topicId'])
}
function batch(data,ops,sheetId){
  check(ops.length,L('请指定至少一项编辑。'))
  const results=ops.map((op,i)=>{
    try{return apply(data,{sheetId,...op})}catch(e){throw Error(L('第 ')+(i+1)+L(' 项操作失败：')+e.message)}
  })
  B.validate(data);data.sheets.forEach(B.reconcile)
  return results
}
return {str,int,flag,object,array,file,id,title,layout,theme,operation,validate,sheets,sheetOf,nodeOf,read,search,batch,liveSchemas}
})()
if(typeof module!=='undefined')module.exports=Operations
