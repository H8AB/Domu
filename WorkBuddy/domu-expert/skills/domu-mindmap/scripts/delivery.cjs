'use strict'
const B=require('./model.js')
const ordinal=/^(?:第[一二三四五六七八九十百\d]+[步阶段天周月项]|[一二三四五六七八九十]+、|\d{1,2}[、.．)） ]|step\s*\d+)/i
const date=/^(?:\d{4}(年|[.\/-]|$)|\d{1,2}(?:月|:\d{2})|[早中晚]上|周[一二三四五六日])/u
const kinds=new Set(['auto','flow','steps','chronology','comparison','causes','hierarchy','outline','checklist','concepts','ideas'])
function requestText(value) {
  return String(value||'').normalize('NFKC').toLowerCase().split(/[，,。;；！!？?\n]|(?:改为|改成|而是|instead\b)/u)
    .filter(x=>!/^\s*(?:请)?(?:别|不要|不用|不必|无需|不需要|不是|先别|don['’]t|do not|no\b|skip\b)/u.test(x)).join(' ')
}
function infer(root,query,plan) {
  const items=root.children, text=(root.title+' '+query).trim()
  if(/对比|比较|区别|异同|优劣|\b(?:compare|comparison|versus|vs)\b/i.test(text))return 'comparison'
  if(/根因|原因分析|成因分析|为什么会|故障排查|root cause|causes of/i.test(text))return 'causes'
  if(/组织架构|组织结构|部门层级|汇报关系|org chart|reporting structure/i.test(text))return 'hierarchy'
  if(/先后|按顺序|时间线|时间轴|时间顺序|大事记|里程碑|发展史|年表|chronolog|timeline|in order/i.test(text) ||
     items.length>1 && items.every(n=>date.test(n.title)))return 'chronology'
  // Industry segments are peers unless the user asks for a sequence.
  if(/产业链|供应链|价值链/.test(text) && /现状|代表企业|发展情况|技术瓶颈|分析角度/.test(text) &&
     !plan && !/流程|工序|步骤|按.{0,6}顺序|先后|生命周期|演变过程|行动计划/.test(text))return 'concepts'
  if(/循环$/.test(root.title) || /流程|工序|生命周期|循环过程|演变过程|工作流|环节|workflow|process|cycle\b/i.test(text))return 'flow'
  if(plan || /拆成.{0,8}步|行动计划|行程安排|步骤|阶段安排|step.by.step/i.test(text) ||
     items.length>1 && items.every(n=>ordinal.test(n.title)))return 'steps'
  if(/目录|章节|层级分类|大纲|taxonomy|outline/i.test(text))return 'outline'
  if(/清单|待办列表|checklist/i.test(text))return 'checklist'
  return 'concepts'
}
function choose(s,options,query,plan) {
  const items=s.root.children
  const {layout='auto',kind='auto',numbers}=options
  if(!kinds.has(kind) || layout!=='auto'&&!Object.hasOwn(B.structures,layout) ||
     numbers!=null && typeof numbers!=='boolean')throw Error('请检查 kind、layout 和 numbers。')
  const mode=kind==='auto'?infer(s.root,requestText(query),plan):kind
  const ordered=['flow','steps','chronology'].includes(mode)
  let reason
  if(layout!=='auto'){s.layout=layout;reason='指定布局'}
  else if(ordered){
    const compact=items.length<=5 && items.every(n=>n.title.length<=26 && n.children.length<=2 &&
      n.children.every(x=>!x.children.length)) && B.list(s).length<=16
    s.layout=compact?'timeline':'time'
    reason=compact?'短序列从左到右':'分支较多或较深，沿纵轴阅读'
  } else if(mode==='comparison'){
    const facets=n=>n.children.map(c=>c.title.split(/[：:]/)[0].trim())
    const first=items.length?facets(items[0]):[]
    const shared=first.length>=2 && items.length>1 && items.every(n=>JSON.stringify(facets(n))===JSON.stringify(first))
    s.layout=shared?'matrix':'grid'
    reason=shared?'各项维度一致，可逐行比较':'并列展示，避免对齐不同维度'
  } else if(mode==='causes'){s.layout='fish';reason='围绕结果分析多个原因'}
  else if(mode==='hierarchy'){s.layout='org';reason='按上下级展示'}
  else if(mode==='outline'){s.layout='tree';reason='按目录层级展开'}
  else if(mode==='checklist'){s.layout='table';reason='清单逐项阅读'}
  else {s.layout='map';reason='并列主题围绕中心发散'}
  const indexed=items.some(n=>ordinal.test(n.title)||date.test(n.title))
  s.numbers=numbers??(ordered && items.length>1 && !indexed &&
    !/(?:不要|不用|不加|无需|取消|去掉|不显示).{0,3}(?:编号|序号)|without numbering|no numbering/i.test(query))
  return {sheetId:s.id,layout:s.layout,kind:mode,numbers:s.numbers,reason}
}
// No network or automatic verification. Preserve the text and visibly mark unsupported claims.
const volatile=/(?:免费|免票|无需预约|需要预约|须预约|免预约|不收门票|收费|全天开放|暂停开放|开放时间|营业时间|票价|门票.{0,6}\d|\d+(?:\.\d+)?\s*元|\d{1,2}[:：]\d{2}.{0,5}(?:开放|闭园|营业)|free (?:entry|admission)|opening hours|open daily|no reservation)/i
function flagFacts(s,evidence) {
  const pending=[]
  for(const n of B.list(s))for(const field of ['title','note']){
    const claim=n[field]
    if(!claim||!volatile.test(claim))continue
    const combined=/[、·／/]|以及|和.{1,10}(?:都|均)|\band\b/i.test(claim.split(/[：:]/)[0])
    const cited=evidence.some(e=>e?.topicId===n.id && e.claim===claim &&
      typeof e.url==='string' && /^https:\/\/[^/\s]+\//.test(e.url) &&
      /^\d{4}-\d\d-\d\d$/.test(e.checkedOn) && n.note?.includes(e.url) && n.note.includes(e.checkedOn))
    if(cited&&!combined)continue
    if(!n.label?.includes('待核实'))n.label=['待核实',n.label].filter(Boolean).join(' · ')
    pending.push({sheetId:s.id,topicId:n.id,field,reason:combined?'分开核对各对象':'缺少对应来源和日期'})
  }
  return pending
}
function prepare(a,data,route,selected){
  const layouts=[],pendingFacts=[]
  if(!Array.isArray(a.evidence??[]))throw Error('evidence 应为数组。')
  data.sheets.forEach((s,i)=>{
    const page=a.pages?.[i]||{}, single=data.sheets.length===1
    const opts={layout:page.layout??a.layout,kind:page.kind??(single?a.kind:undefined),numbers:page.numbers??a.numbers}
    layouts.push(choose(s,opts,page.request??(single?a.latestRequest:'')??'',
      single&&route?.intent==='plan'||s===selected&&a.highlightFirst))
    pendingFacts.push(...flagFacts(s,a.evidence||[]))
  })
  return {layouts,pendingFacts}
}
module.exports={prepare}
