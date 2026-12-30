'use strict'
// One request, one explicit source, no directory enumeration, no network and no in-place updates.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
if (!globalThis.crypto) globalThis.crypto = crypto.webcrypto
const B = require('./model.js'), O = require('./operations.js'), F = require('./exchange.cjs')
const {prepare}=require('./delivery.cjs'), viewer=require('./viewer.cjs')
const limit = 24 * 1024 * 1024
const hash = x => crypto.createHash('sha256').update(x).digest('hex')
// Only messages constructed here from fixed text may reach the host.
// System and parser errors can contain absolute paths, filenames or user input.
class RequestError extends Error {}
const fail = msg => { throw new RequestError(msg) }
function requireOK(test, msg) { if (!test) fail(msg) }
const text = b => new TextDecoder('utf-8', {fatal:true}).decode(b)
const json = b => { try {return JSON.parse(text(b))} catch {fail('请提供 UTF-8 JSON。')} }
function parts(name) {
  requireOK(typeof name === 'string' && name.length < 520 && !path.isAbsolute(name),'仅接受任务目录内明确指定的相对路径。')
  const list = name.split(/[\\/]/)
  requireOK(list.every(x=>x && !/^[.]|[. ]$|[<>:"|?*\x00-\x1f]|^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(x)), '不接受上级目录、隐藏文件或系统设备名。')
  return list
}
function load(name, suffix) {
  const list = parts(name)
  requireOK(suffix.test(name),'文件类型不支持。')
  let abs = process.cwd()
  for (const [i,segment] of list.entries()) {
    abs=path.join(abs,segment)
    const stat=fs.lstatSync(abs)
    requireOK(!stat.isSymbolicLink() && (i===list.length-1 ? stat.isFile() && stat.nlink===1 && stat.size<=limit : stat.isDirectory()),'仅接受普通文件，不能使用链接或超过 24 MiB。')
  }
  const fd=fs.openSync(abs,fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW||0))
  try {
    const st=fs.fstatSync(fd)
    requireOK(st.isFile() && st.nlink===1 && st.size<=limit,'无法安全读取文件。')
    const raw=fs.readFileSync(fd)
    requireOK(raw.length===st.size,'读取期间文件已变化。')
    return raw
  } finally {fs.closeSync(fd)}
}
function embedded(raw) {
  const payload=text(raw).match(/<script type="application\/json" id="book">([^<]+)<\/script>/)
  requireOK(payload,'浏览器文件缺少导图。')
  return B.validate(JSON.parse(payload[1]))
}
// Accept only redundant spellings of a task-local destination. Never strip
// arbitrary parents or let user-supplied folders determine the write root.
function taskSpelling(value) {
  requireOK(typeof value==='string' && value.length>0 && value.length<2048,'请填写任务目录中的新文件名。')
  const cwd=process.cwd()
  if(path.isAbsolute(value)){
    const prefix=cwd+path.sep
    requireOK(cwd!==path.parse(cwd).root && value.startsWith(prefix),'路径不在本次任务目录内。请用相对文件名。')
    return value.slice(prefix.length)
  }
  return value.replace(/^\.([\\/])/,'')
}
function outputLeaf(value) {
  const name=taskSpelling(value).replace(/^output[\\/]/,'')
  requireOK(parts(name).length===1,'只填文件名，例如 导图.branchmap。脚本自动写入 output 文件夹。')
  return name
}
function requestFile(value) {
  const name=taskSpelling(value)
  if(path.isAbsolute(value))requireOK(parts(name).length===1,'请求文件请放在任务目录顶层。')
  return name
}
function saveFiles(files) {
  for(const f of files){
    f.name=outputLeaf(f.name)
    requireOK(f.name.endsWith(f.kind),'请给出新文件名，后缀为 '+f.kind)
    f.output='output/'+f.name
    f.bytes=f.kind==='.pdf'?f.pdf:Buffer.from(f.kind==='.html'?viewer(f.data):JSON.stringify(f.data))
    requireOK(f.bytes.length<=limit,'输出超过 24 MiB。请缩小范围或只导出原生文件。')
  }
  if(!fs.existsSync('output'))fs.mkdirSync('output',{mode:0o700})
  const s=fs.lstatSync('output')
  requireOK(s.isDirectory() && !s.isSymbolicLink(),'输出目录不能是链接。')
  // Reserve both names exclusively before writing. Never replace an existing file.
  try{
    for(const f of files){
      f.fd=fs.openSync(f.output,'wx',0o600)
      f.stat=fs.fstatSync(f.fd)
    }
    return files.map(f=>{
      fs.writeFileSync(f.fd,f.bytes)
      const saved=load(f.output,/\.(?:html|branchmap|json|pdf)$/i)
      requireOK(saved.equals(f.bytes),'校验不通过，请勿使用此文件。')
      if(f.kind==='.branchmap') B.validate(json(saved))
      if(f.kind==='.html'){
        requireOK(JSON.stringify(embedded(saved))===JSON.stringify(f.data),'浏览器文件与导图不一致。')
      }
      return {output:f.output,sha256:hash(saved),verified:true}
    })
  }catch(error){
    for(const f of files)if(f.stat){
      try{
        const now=fs.lstatSync(f.output)
        if(now.dev===f.stat.dev && now.ino===f.stat.ino)fs.unlinkSync(f.output)
      }catch{}
    }
    throw error
  }finally{for(const f of files)if(f.fd!=null)fs.closeSync(f.fd)}
}
function writeNew(name,data,kind){return saveFiles([{name,data,kind}])[0]}
function opening(native,browser) {
  const steps=[]
  if(browser)steps.push('用浏览器打开 HTML 就能改。要打印或交 PDF，点「保存导图 → 保存为 PDF」，核对范围再点「保存 PDF」。要图片，点「导出」选 PNG，右键点预览图选「图片另存为…」。要接着改，点「保存导图 → 另存为 HTML」。发给别人看，选中分支点「分享」，核对预览后复制图片或文字。')
  if(native)steps.push('若 WorkBuddy 无法预览 .branchmap，已安装并关联多木时，可在产物菜单选「在默认应用打开」。双击主题改名，⌘Z 撤销，⌘S 保存。')
  if(native&&browser)steps.push('两份文件独立保存，不会自动同步。')
  if(native&&!browser)steps.push('没有多木时可要求再生成可编辑 HTML。')
  return {openFirst:(browser||native).output,openingSteps:steps}
}
function printSteps(editable=false){
  const original='点 PDF 附件右上角「更多操作 → 打开文件夹」，直接打印或复制原件，不用等预览。'
  return [original+(editable?' 修改请打开 HTML，改后需重新导出。':'')]
}
function printFile(sheet,node,name){
  let pdf
  try{pdf=require('./print.cjs')(sheet,node)}
  catch(e){fail(e.message==='glyph'?'图中含暂不支持的符号或文字。请在 HTML 中导出 PDF。':'无法生成此范围的附件，请缩小范围，或改用 HTML 导出。')}
  requireOK(pdf.length<=limit && pdf.toString('latin1',0,5)==='%PDF-' && pdf.toString('latin1',pdf.length-6)==='%%EOF\n','PDF 未通过核对。')
  return {name,kind:'.pdf',pdf}
}
function deliver(a,data) {
  requireOK(a.browser==null||typeof a.browser==='boolean','browser 只能是布尔值。')
  if(typeof a.output==='string' && a.output.endsWith('.html')){
    requireOK(a.browser!==false,'仅原生模式请指定 .branchmap 文件名。')
    const browser=writeNew(a.output,data,'.html')
    return {...browser,browser,...opening(null,browser)}
  }
  const files=[{name:a.output,data,kind:'.branchmap'}]
  if(a.browser!==false)files.push({name:String(a.output).replace(/\.branchmap$/,'.html'),data,kind:'.html'})
  const ask=String(a.latestRequest||'')
  const auto=a.action==='create' && a.browser!==false && data.sheets.length===1 &&
    /打印|印出来|[pP][dD][fF]|\bprint(?:able)?\b/i.test(ask) &&
    !/分支|局部|部分|选中|不要|不用|无需|不必|仅|只要|不打|不需|别|without|only|branch|skip|not |no /i.test(ask)
  requireOK(a.pdf==null||typeof a.pdf==='boolean','pdf 只能是布尔值。')
  let warning
  if(a.pdf===true||a.pdf==null&&auto){
    requireOK(data.sheets.length===1&&!a.topicId,'请用 pdf 操作明确指定一张画布或分支。')
    const s=data.sheets[0]
    try{files.push(printFile(s,s.root,String(a.output).replace(/\.branchmap$/,'.pdf')))}
    catch(e){if(!(e instanceof RequestError))throw e;warning=e.message}
  }
  // The HTML companion is optional, so a PDF may be the second file.
  const saved=saveFiles(files)
  const native=saved[0],browser=saved.find(f=>f.output.endsWith('.html')),pdf=saved.find(f=>f.output.endsWith('.pdf'))
  const result={...native,browser,...opening(native,browser)}
  if(pdf){
    result.pdf=pdf;result.openFirst=pdf.output
    result.openingSteps=printSteps(!!browser)
  }
  if(warning)result.pdfWarning=warning
  return result
}
function makePages(pages) {
  requireOK(Array.isArray(pages) && pages.length>0 && pages.length<=200,'需要非空的画布数组。')
  const data=B.book()
  data.sheets=pages.map((page,i)=>{
    const s=B.sheet(i+1,true)
    s.name=page.name||s.name
    s.id=page.id||'sheet-'+(i+1)
    let count=0
    function convert(item,depth) {
      if(typeof item==='string') item={title:item}
      requireOK(item && typeof item.title==='string' && item.title.trim() && depth<=160 && ++count<=30000,'主题需要非空标题且不能超出深度和数量限制。')
      const n=B.node(item.title,{id:item.id||item.topicId||('s'+(i+1)+'-t'+count)})
      for(const k of ['note','label','owner','todo','due','start','dependsOn','progress','hours','target','fold'])
        if(item[k]!=null)n[k]=item[k]
      for(const k of ['fill','color','ink','bold','italic','underline','shape','fontSize','marker']){
        if(item[k]==null)continue
        O.validate(item[k],O.operation.properties.fields.properties[k],k)
        n[k]=item[k]
      }
      if(n.todo==null && (n.owner || n.progress!=null))n.todo=n.progress===100
      n.children=(item.children||[]).map(c=>convert(c,depth+1))
      return n
    }
    s.root=convert(page.root,0)
    s.free=(page.free||[]).map(o=>convert(o,1))
    s.root.children.forEach((n,j)=>{n.side=j%2?-1:1;n.hue=j%8})
    return s
  })
  return B.validate(data)
}
async function source(a) {
  requireOK(['source','pages','outline','snapshot'].filter(k=>a[k]!=null).length===1,'请明确提供一份导图文件、选区快照、大纲或画布。没有读取窗口，也没有执行修改。')
  const raw=a.source!=null ? load(a.source,/\.(branchmap|xmind|json|md|markdown|txt)$/i) :
    Buffer.from(a.outline!=null ? a.outline : JSON.stringify(a.snapshot??{pages:a.pages}))
  const ext=a.source!=null ? path.extname(a.source).slice(1).toLowerCase() : a.outline!=null?'md':'json'
  const revision='sha256:'+hash(raw)
  let data,selected,originRevision,originAccess,partial=false
  if(ext==='xmind') {
    data=await F.read(raw,'xmind',revision)
  } else if(['md','markdown','txt'].includes(ext)) {
    const chunks=text(raw).split(/^---[ \t]*\r?$/m).filter(x=>x.trim())
    data=makePages(chunks.map((x,i)=>{
      const sheet=F.markdown(x,'画布 '+(i+1)).sheets[0]
      const drop=n=>{delete n.id;n.children.forEach(drop)}
      drop(sheet.root)
      return {root:sheet.root,name:sheet.root.title}
    }))
  } else {
    const obj=json(raw)
    if(obj?.format==='BranchMap') data=B.validate(obj)
    else if(obj?.pages) data=makePages(obj.pages)
    else if(obj?.tree || obj?.root) {
      const sheet=obj.sheets?.find(x=>x.sheetId===obj.sheetId)
      data=makePages([{id:obj.sheetId,name:sheet?.name||'快照',root:obj.tree||obj.root,free:obj.free}])
      selected=obj.selectedTopicIds?.[0]||obj.tree?.topicId
      originRevision=obj.revision
      originAccess=obj.access
      partial=Boolean(obj.tree||obj.clipped||obj.sheets?.length>1)
      function incomplete(n){return n.childCount>(n.children||[]).length || (n.children||[]).some(incomplete)}
      partial=partial||incomplete(obj.tree||obj.root)||Boolean(obj.root && sheet && sheet.rootId!==obj.root.topicId)
    } else fail('无法识别导图或快照格式。')
  }
  const topicId=a.topicId??(a.sheetId && data.sheets[0].id!==a.sheetId ? undefined : selected)
  const s=a.sheetId!=null ? O.sheetOf(data,a.sheetId) : topicId!=null ? data.sheets.find(x=>B.index(x).has(topicId)) : data.sheets[0]
  requireOK(s,'未找到指定主题。')
  const node=topicId!=null ? O.nodeOf(s,topicId) : s.root
  const meta={mode:'snapshot',revision,access:'read-only',live:false,canEditOriginal:false,
    source:a.source??'inline',originRevision,originAccess,partial,sheets:O.sheets(data),sheetId:s.id,topicId:node.id,
    selection:a.topicId?'requested':selected?'snapshot':'root'}
  return {data,s,node,meta}
}
const norm=x=>String(x).normalize('NFKC').toLowerCase().replace(/\s+/g,'')
function search(data,q) {
  requireOK(typeof q==='string' && norm(q) && q.length<=256,'请提供非空查询。')
  const grouped=new Map(),needle=norm(q)
  let count=0
  for(const s of data.sheets) {
    const idx=B.index(s)
    for(const {n,p} of idx.values()){
      const fields=['title','note','label','owner'].filter(k=>typeof n[k]==='string' && norm(n[k]).includes(needle))
      if(!fields.length)continue
      const key=norm(n.title)
      if(!grouped.has(key))grouped.set(key,{title:n.title,rows:[]})
      grouped.get(key).rows.push({sheet:s.name,sheetId:s.id,kind:p?'topic':n===s.root?'root':'free',parent:p?.title??null,parentId:p?.id??null,topicId:n.id,matched:fields})
      count++
    }
  }
  return {total:count,groups:[...grouped.values()]}
}
function review(data,scope,sheetId) {
  const tasks=[],issues=[]
  const ids=new Set(data.sheets.flatMap(B.list).map(n=>n.id))
  const date=x=>/^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().startsWith(x+'T')
  for(const s of data.sheets){
    if(sheetId && s.id!==sheetId)continue
    const idx=B.index(s), schedule=B.schedule(s)
    for(const {n,p} of idx.values()){
      if(scope && n!==scope && !B.ancestors(idx,n.id).includes(scope))continue
      const at={sheet:s.name,parent:p?.title??null,title:n.title,topicId:n.id}
      const names=new Map()
      for(const c of n.children){
        const key=norm(c.title)
        if(names.has(key)) issues.push({...at,reason:'同级重名',ids:[names.get(key),c.id]})
        else names.set(key,c.id)
      }
      if(n.target && !ids.has(n.target))issues.push({...at,reason:'跳转目标缺失'})
      if(!B.isTask(n) && !n.owner && n.progress==null) continue
      const missing=[],errors=[]
      if(!n.owner?.trim())missing.push('负责人')
      if(!n.due)missing.push('截止日')
      for(const key of ['start','due'])if(n[key] && !date(n[key]))errors.push(key+' 日期无效')
      if(n.start && n.due && n.start>n.due) errors.push('开始晚于截止')
      if(schedule.conflicts.has(n.id))errors.push('前置日期冲突')
      if(n.progress!=null && (n.progress<0||n.progress>100||n.todo!=null && n.todo!==(n.progress===100))) errors.push('进度与完成状态冲突')
      const status=errors.length?'冲突':missing.length?'缺失':'完整'
      tasks.push({...at,status,done:n.todo===true,owner:n.owner,due:n.due,missing,errors})
    }
  }
  return {tasks,issues,counts:Object.fromEntries(['完整','缺失','冲突'].map(k=>[k,tasks.filter(x=>x.status===k).length]))}
}

function verifyPlan(ctx,plan) {
  const {data,s,meta}=ctx
  requireOK(plan.revision===meta.revision && plan.sheetId===s.id, '导图版本或画布已变化，请重新读取。')
  const {title,suggestions,revision}=plan
  O.validate({title,suggestions,revision},O.liveSchemas.propose_current_changes)
  requireOK(suggestions.length>0,'不能提交空提案。')
  const index=B.index(s)
  const ops=suggestions.map(({operation:o})=>{
    requireOK(['add_topic','move_topic','update_topic','add_relation'].includes(o.action) && (!o.sheetId||o.sheetId===s.id),'只允许在指定画布上新增、更新、移动或建立联系。')
    requireOK(!(o.title && o.fields?.title),'不要重复设置标题。')
    if(o.action==='add_topic')requireOK(index.has(o.parentId),'新增项需要已有的父主题 ID。')
    for(const ref of [o.topicId,o.targetId,o.parentId].filter(Boolean))requireOK(index.has(ref),'引用的主题不存在。')
    O.batch(B.clone(data),[o],s.id)
    return o
  })
  O.batch(B.clone(data),ops,s.id)
  return ops
}
const proposalId=p=>'local-'+hash(JSON.stringify([p.revision,p.sheetId,p.title,p.suggestions])).slice(0,32)
// Optional, local second opinion. The agent interprets the full conversation.
// Never inspect attachments or infer file access from a phrase.
function intent({latestRequest,previousIntent}) {
  requireOK(typeof latestRequest==='string' && latestRequest.trim() && latestRequest.length<=4096,'请给出本轮任务句，最多 4096 个字符。')
  const request=latestRequest.normalize('NFKC').trim().toLowerCase()
  const positive=request.split(/[，,。;；！!？?\n]|(?:改为|改成|而是|只要|直接|instead\b)/u)
    .map(x=>x.trim()).filter(x=>x && !/^(?:请)?(?:别|不要|不用|不必|无需|不需要|不是|不要再|先别|don['’]t|do not|no\b|skip\b)/u.test(x)).join(' ')
  const result=(intent,reason)=>({intent,reason,advisory:true,live:false})
  if(/(?:当前(?:导图|窗口|选区|画布)|选中|选区|跨画布|这张图|图中|这份导图|(?:搜索|查找|打开|读取|修改|编辑已有).{0,40}\.(?:branchmap|xmind)|current (?:map|selection)|selected (?:topic|branch))/u.test(positive))
    return result('map','按指定来源和权限操作')
  if(/(?:整理|提炼|归纳|总结|梳理|根据|按照|以下|下面).{0,16}(?:笔记|会议|记录|原文|材料|讲义)|^(?:会议纪要|笔记|原文)\s*:|(?:my|these|meeting) notes\b/u.test(positive))
    return result('notes','按所给资料组织')
  if(/^(?:请|帮我|好|再|继续|\s)*(?:展开|细化|补充|修改|删掉|改一下)?(?:第[一二三四五六七八九十\d]+[步个条点项]|刚才|上述|上面|这个分支|它)|^(?:继续|接着|就这个|好|可以|继续展开|go on|continue)$/u.test(positive))
    return result('followup','沿用被指明的分支或上文')
  // An action verb in a noun phrase ("城市规划") is not an instruction.
  const action=/(?:^|请|帮我|我想|我要|想要|需要|给我|给|再|并|先|开始|\s)(?:规划|制定|安排|策划|拆解|分解|设计路线|做.{0,5}(?:计划|攻略|路线|行程))|(?:规划|安排)一下/u
  const plan=/(?:如何|怎么|怎样)(?:去|做|写|准备|制作|开展|组织|规划|安排|开始|实现|完成|举办|策划)|(?:拆|分)(?:成|为).{0,8}(?:步|阶段|行动)|(?:行动|执行|出行|旅行|学习)计划|给.{0,12}(?:方案|计划)|\b(?:plan (?:a|an|my|our)|how (?:do i|to)|step.by.step)\b/u
  const content=/(?:介绍|列举|说说|讲讲|讲解|比较|对比|科普|解释|了解|概览|是什么|有什么|有哪些|有何|有什么区别|推荐|分析)|\b(?:introduce|overview|explain|describe|compare|what is|tell me about)\b/u
  const asksPlan=x=>action.test(x)||plan.test(x)
  const parts=positive.split(/(?:然后|再请|再帮我|再|并且|并|同时|以及|\band then\b)/u)
  if (parts.some(x=>content.test(x) && !asksPlan(x)) && parts.some(asksPlan))
    return result('both','分别呈现主题内容与行动计划')
  if (/^(?:请|帮我|想|我想|能否|先|给我|简单|\s)*(?:介绍|讲讲|解释|科普|对比|比较|列举|说说)/u.test(positive) && !/(?:如何|怎么|怎样)(?:准备|写|制作|策划)/u.test(positive))
    return result('content','直接介绍对象及特点')
  if (asksPlan(positive))return result('plan','按用户给出的目标安排可执行的步骤')
  if (content.test(positive))return result('content','围绕主题给出实质内容和例子')
  if (/^(?:我想|我要|打算|准备|希望|想要|i want to )?(?:学(?!校|院|科|术|生|费|历|期)|办(?!公|法)|开设|组织|举办|达成|完成|掌握|搭建|做出|learn |organize )/u.test(positive) && previousIntent==='plan')
    return result('plan','目标可承接上文的计划请求')
  if (!positive || /^(?:画张图|帮我整理|随便|帮我|那个)$/u.test(positive))return result('unclear','只询问缺少的信息')
  return result('content','按主题展开，结合语义复核')
}

// Pick a neutral name without reading the output directory or reprocessing the map.
// Atomic exclusive creation, including rollback of a partially reserved pair, is in saveFiles.
function saveCreated(a,data) {
  if(!a.autoOutput)return deliver(a,data)
  for(let i=1;i<=30;i++){
    const output='思维导图'+(i===1?'':'-'+i)+'.branchmap'
    try{return deliver({...a,output},data)}
    catch(e){if(e?.code!=='EEXIST'||i===30)throw e}
  }
}
function create(a,{data,s,meta}) {
  requireOK(a.pages || a.outline,'新建需要 pages 或 outline。')
  const route=a.latestRequest==null ? null : intent(a)
  const children=s.root.children
  if(route?.intent==='content' && data.sheets.length===1){
    const writing=children.filter(n=>/(?:明确|确定|分析).{0,8}(?:定位|受众)|(?:查找|收集|搜集|整理).{0,5}资料|撰写.{0,6}(?:文|稿)|校对|审稿|润色|定稿/u.test(n.title))
    requireOK(writing.length<2 || writing.length*2<children.length || /(?:写作|文稿|校对|编辑|写文章|撰稿|写稿|流程|步骤|方法|技巧)/u.test(a.latestRequest),
      '用户要了解主题本身，当前分支却集中在写稿流程。请按本轮要求检查并改用具体内容。')
  }
  requireOK(a.highlightFirst==null || typeof a.highlightFirst==='boolean','highlightFirst 只能是布尔值。')
  if(a.highlightFirst){
    requireOK(children.length,'需要一个一级主题才能突出第一步。')
    Object.assign(children[0],{color:'#2164C4',fill:'#2164C4',ink:'#FFFFFF',bold:true,shape:'round'})
  }
  const review=prepare(a,data,route,s)
  B.validate(data)
  const saved=saveCreated(a,data)
  let highlight
  if(a.highlightFirst){
    const content=saved.output.endsWith('.html')?embedded(load(saved.output,/\.html$/)):json(load(saved.output,/\.branchmap$/))
    const stored=O.sheetOf(content,s.id).root.children[0]
    const {id,title,color,fill,ink,bold,shape}=stored
    highlight={sheetId:s.id,topicId:id,title,color,fill,ink,bold,shape}
  }
  return {...meta,sheets:O.sheets(data),state:'created_copy',...saved,...review,highlight,intent:route?.intent}
}

async function run(a) {
  requireOK(a && typeof a==='object' && !Array.isArray(a),'请提供一个请求对象。')
  if(a.action==='intent')return intent(a)
  requireOK(a.action==='create'||a.autoOutput==null,'自动命名只适用于新建导图。')
  requireOK(a.outline==null || typeof a.outline==='string','请使用纯文本大纲。')
  if(a.action==='create' && typeof a.outline==='string' && !a.outline.trim())
    fail('请先提供一个主题或粘贴笔记。尚未生成文件。')
  const ctx=await source(a),{data,s,node,meta}=ctx
  if(a.action==='create'){
    if(typeof a.output==='string'&&a.output.endsWith('.pdf')){
      requireOK(!a.autoOutput&&data.sheets.length===1&&!a.topicId,'请只指定一张画布及一个新 PDF 文件名。')
      prepare(a,data,a.latestRequest?intent(a):null,s)
      const [pdf]=saveFiles([printFile(s,s.root,a.output)])
      return {...pdf,state:'created_pdf',openFirst:pdf.output,openingSteps:printSteps(),live:false}
    }
    requireOK(a.autoOutput==null || typeof a.autoOutput==='boolean','自动命名选项应为布尔值。')
    if(a.autoOutput)requireOK(!Object.hasOwn(a,'output'),'自动命名和指定文件名请只选一种。')
    else requireOK(typeof a.output==='string' && a.output.trim(),'请填写新文件名，例如 导图.html 或 导图.branchmap。')
    return create(a,ctx)
  }
  if(a.action==='pdf'){
    requireOK(a.output&&typeof a.output==='string'&&a.output.endsWith('.pdf'),'请提供新的 .pdf 文件名。')
    requireOK(data.sheets.length===1||a.sheetId!=null,'多画布请指定 sheetId。')
    requireOK(!meta.partial,'快照不完整，请提供完整的导图或分支。')
    const [pdf]=saveFiles([printFile(s,node,a.output)])
    return {state:'created_pdf',live:false,...pdf,openFirst:pdf.output,
      openingSteps:printSteps()}
  }
  if(a.action==='preview'){
    requireOK(a.source && /\.(branchmap|xmind)$/i.test(a.source),'请指定一个导图文件。')
    const preview=writeNew(a.output,data,'.html')
    return {...meta,state:'created_preview',...preview,...opening(null,preview)}
  }
  if(a.action==='read') {
    const args={sheetId:s.id,depth:a.depth??4}
    if(a.topicId||meta.selection!=='root')args.topicId=node.id
    O.validate(args,O.liveSchemas.read_current_map)
    const {root,free}=O.read(args,{data,revision:meta.revision})
    let clipped=false
    function strip(n){
      if(!a.includeNotes)delete n.note
      if(n.childCount>(n.children||[]).length)clipped=true
      n.children?.forEach(strip)
    }
    strip(root);free?.forEach(strip)
    return {...meta,layout:s.layout,numbers:!!s.numbers,path:[...B.ancestors(B.index(s),node.id).reverse(),node].map(n=>n.title),tree:root,free,clipped}
  }
  if(a.action==='search')return {...meta,...search(data,a.query)}
  if(a.action==='review')return {...meta,...review(data,a.topicId || meta.selection==='snapshot' ? node : null,a.sheetId)}
  if(a.action==='propose'){
    requireOK(a.sheetId===s.id,'需明确指定画布。')
    const plan={format:'DomuProposal',version:1,sheetId:s.id,revision:a.revision,title:a.title,suggestions:a.suggestions}
    verifyPlan(ctx,plan)
    plan.proposalId=proposalId(plan)
    return {...meta,state:'pending_local',proposalId:plan.proposalId,items:plan.suggestions.length,
      ...writeNew(a.output,plan,'.proposal.json')}
  }
  if(a.action==='accept'){
    const plan=json(load(a.proposal,/\.proposal\.json$/i))
    requireOK(plan.format==='DomuProposal'&&plan.version===1&&plan.proposalId===a.proposalId&&proposalId(plan)===a.proposalId,'提案与上次审核内容不符。')
    const ops=verifyPlan(ctx,plan)
    requireOK(Array.isArray(a.accepted)&&a.accepted.length && new Set(a.accepted).size===a.accepted.length &&
      a.accepted.every(n=>Number.isInteger(n)&&n>0&&n<=ops.length),'须明确提供用户确认的建议编号，从 1 开始。')
    const copy=B.clone(data)
    const results=O.batch(copy,ops.filter((op,i)=>a.accepted.includes(i+1)),s.id)
    requireOK(JSON.stringify(copy)!==JSON.stringify(data),'未产生修改。')
    return {...meta,sheets:O.sheets(copy),state:'created_copy',proposalId:plan.proposalId,accepted:a.accepted,results,...deliver(a,copy)}
  }
  fail('未知操作。')
}
async function main(){
  const arg=process.argv[2]
  requireOK(arg && process.argv.length===3,'请提供一个请求 JSON 文件或用 - 从标准输入读取。')
  let raw
  if(arg==='-'){
    const chunks=[]
    let n=0
    for await (const b of process.stdin){requireOK((n+=b.length)<=limit,'请求过大。');chunks.push(b)}
    raw=Buffer.concat(chunks)
  }else raw=load(requestFile(arg),/\.json$/i)
  const result=await run(json(raw))
  const out=JSON.stringify(result)
  requireOK(out.length<2e6,'结果过大，请指定更小范围。')
  process.stdout.write(out+'\n')
}
function publicError(e){
  if(e instanceof RequestError)return e.message
  switch(e?.code){
    case 'EEXIST':return '输出文件已存在，请更换文件名。'
    case 'ENOENT':return '没有找到指定的文件。'
    case 'EACCES':case 'EPERM':return '没有访问权限。'
    case 'ENAMETOOLONG':return '文件名或路径过长，请缩短后重试。'
    case 'ENOSPC':case 'EDQUOT':return '可用空间不足，请检查存储空间。'
    case 'EISDIR':case 'ENOTDIR':case 'ELOOP':return '请检查文件类型和目录。'
  }
  if(e instanceof SyntaxError)return '无法解析文档，请检查文件格式。'
  // Keep actionable, static guidance from the shared validators.
  switch(e?.message){
    case '请检查 kind、layout 和 numbers。':
    case 'evidence 应为数组。':
    case '未识别的 ZIP 文档。':
    case '无法导入加密的交换文件。':
    case '仅支持现代 Xmind 文档。':
    case '缺少导图数据。':
    case '文件结构不完整或版本不受支持，原文档未更改。':
    case '不能建立循环的任务依赖':
    case '前置任务必须在同一画布中':
    case '未找到指定主题。':return e.message
  }
  return '无法完成操作，请检查输入内容、导图格式和输出位置。'
}
main().catch(e=>{
  console.log(JSON.stringify({state:'error',live:false,verified:false,error:publicError(e)}))
  process.exitCode=1
})
