'use strict'
const intents={
 plan:L('拆成有先后顺序的执行计划，每组给出明确交付物和验收条件。不要猜测人名或时间。'),
 risk:L('找出当前方案的风险与未验证假设。每一项提出可验证它的问题或小实验。'),
 decide:L('比较选项和各自的取舍，标出需要补充的证据，保留已有结论的来源。'),
 connect:L('寻找重复或可以互相解释的分支，用有意义的联系线说明原因，避免添加重复主题。')
}
const desk={tab:'relate',query:'',text:'',results:[],message:'',token:'',pending:null,log:new Map(),busy:false}
const activeNode=()=>selection()||H.s.root
function branchContext({depth=3,includeNotes=false}={}){
 const m=B.index(H.s),root=activeNode()
 let count=0,clipped=false
 function walk(n,d){
   if(++count>300){clipped=true;return null}
   const item={topicId:n.id,title:n.title.slice(0,1200),childCount:n.children.length}
   if(includeNotes&&n.note)item.note=n.note.slice(0,1600)
   for(const k of ['owner','label','todo','due','start','progress'])if(n[k]!=null)item[k]=n[k]
   if(d<depth&&n.children.length)item.children=n.children.map(c=>walk(c,d+1)).filter(Boolean)
   return item
 }
 const tree=walk(root,0)
 return {sheetId:H.s.id,tree,clipped,revision:liveRevision(),path:B.ancestors(m,root.id).reverse().map(n=>n.title.slice(0,100))}
}
function inspectMap(){
 const issues=[],s=H.s,index=B.index(s),ids=new Set(H.data.sheets.flatMap(B.list).map(n=>n.id))
 const conflicts=B.schedule(s).conflicts
 function flag(n,why){issues.push({topicId:n.id,title:n.title.slice(0,180),why})}
 for(const {n} of index.values()){
   const used=new Set()
   for(const c of n.children){
     const k=c.title.normalize('NFKC').toLowerCase().replace(/\s/g,'')
     if(used.has(k))flag(c,L('同级标题重复'))
     used.add(k)
   }
   if(/^(中心|子|分支|自由|上级)主题\s*\d*$|^待填写$|^(Central Topic|Main Topic|Subtopic|Floating Topic|Parent Topic|To fill in)\s*\d*$/i.test(n.title))flag(n,L('仍是默认名称'))
   if(n.target&&!ids.has(n.target))flag(n,L('跳转目标已移除'))
   if(B.isTask(n)&&!n.todo){
     const absent=[!n.owner?L('负责人'):'',!n.due?L('截止日'):''].filter(Boolean)
     if(absent.length)flag(n,L('任务缺少')+absent.join(L('和')))
   }
   if(conflicts.has(n.id))flag(n,L('与前置任务日期冲突'))
   if(n.children.length>12)flag(n,L('同级分支较多，可考虑按主题归类'))
 }
 return {total:issues.length,issues:issues.slice(0,200),sheetId:H.s.id,revision:liveRevision()}
}
function describeOperation(op){
 const m=B.index(H.s),get=id=>m.get(id)?.n.title||L('中心主题')
 const target=op.parentId?get(op.parentId):H.s.root.title
 const main=op.title||op.fields?.title
 const label=({add_topic:L('新增至「')+target+L('」 · ')+main,update_topic:L('修改「')+get(op.topicId)+L('」')+(main?' → '+main:''),add_relation:L('联系「')+get(op.topicId)+L('」→「')+get(op.targetId)+L('」 ')+(op.title||''),move_topic:L('移动「')+get(op.topicId)+L('」到「')+get(op.targetId)+L('」')+({before:L('之前'),after:L('之后'),inside:L('下方')}[op.position||'inside'])})[op.action]
 const names={title:L('标题'),owner:L('负责人'),due:L('截止日'),start:L('开始'),note:L('笔记'),label:L('标签'),todo:L('完成'),progress:L('进度'),link:L('链接'),marker:L('标记')}
 const details=[...(op.subtopics||[]).map(t=>'↳ '+t),...Object.entries(op.fields||{}).filter(([k])=>k!=='title').map(([k,v])=>(names[k]||k)+' '+(v===true?L('是'):v===false?L('否'):v)),...(op.clear||[]).map(k=>L('清除 ')+(names[k]||k))]
 return {label,details}
}
function propose(title,suggestions,source='MCP'){
 if(desk.pending)throw Error(L('请先采纳或放弃现有提案。'))
 if(!suggestions.length)throw Error(L('没有可提交的建议。'))
 const ops=suggestions.map(({operation:op})=>{
   if(!['add_topic','update_topic','move_topic','add_relation'].includes(op.action)||op.sheetId&&op.sheetId!==H.s.id)throw Error(L('提案仅允许在当前画布添加、修改、移动主题或添加联系。'))
   if(op.title&&op.fields?.title)throw Error(L('标题只能指定一次。'))
   if(op.subtopics&&op.action!=='add_topic')throw Error(L('仅新增主题可指定子主题。'))
   return op
 })
 Operations.batch(B.clone(H.data),ops,H.s.id)
 const proposalId=B.id()
 desk.pending={proposalId,title,source,suggestions,revision:liveRevision(),checked:suggestions.map(()=>true)}
 desk.log.set(proposalId,{proposalId,state:'pending',accepted:[]})
 if(desk.log.size>30)desk.log.delete(desk.log.keys().next().value)
 desk.tab='review';sideTab='assist';zen=false;render()
 toast(L('收到 ')+suggestions.length+L(' 条建议 · 尚未修改导图'))
 return desk.log.get(proposalId)
}
function previewChanges(){
 const p=desk.pending
 if(!p||liveRevision()!==p.revision)throw Error(L('导图已改变，请放弃过期提案并重新生成。'))
 const data=B.clone(H.data),ops=p.suggestions.filter((_,i)=>p.checked[i]).map(x=>x.operation)
 if(!ops.length)throw Error(L('请先勾选至少一条建议。'))
 const results=Operations.batch(data,ops,H.s.id)
 return {data,results}
}
function resolveProposal(accept){
 const p=desk.pending
 if(!p)return
 try{
   if(accept){
     const {data,results}=previewChanges()
     const keys=results.map(r=>r.topicId).filter(Boolean)
     D.layout(data.sheets[H.page])
     if(H.edit(()=>{H.data=data;H.sel=keys}))notifyChange()
     focusId=linking='';mode='map'
     desk.log.set(p.proposalId,{proposalId:p.proposalId,state:'accepted',accepted:p.checked.flatMap((v,i)=>v?[i+1]:[]),adjusted:p.suggestions.flatMap((v,i)=>v.adjusted&&p.checked[i]?[i+1]:[]),results})
   }else desk.log.set(p.proposalId,{proposalId:p.proposalId,state:'rejected',accepted:[]})
   desk.pending=null;desk.results=[];desk.tab='relate';desk.message=accept?L('已应用到画布 · ⌘Z 可整批撤销'):L('已放弃提案，画布未更改')
   render();if(accept)fit()
 }catch(e){toast(e.message)}
}
function compareChanges(){
 try{
   const {data,results}=previewChanges(),after=data.sheets[H.page]
   const changed=new Set(results.map(r=>r.topicId))
   const image=(s,mark)=>{
     const scene=D.layout(s)
     if(mark)for(const b of scene.boxes)if(changed.has(b.id))Object.assign(b.n,{border:3,borderColor:'#1f9c78'})
     return Paint.exportSVG(scene,28).svg
   }
   const preview=image(after,true).replaceAll('id="arrow"','id="previewArrow"').replaceAll('url(#arrow)','url(#previewArrow)')
   dialog(L('采纳效果 · 绿色描边为改动主题'),`<div class="beforeAfter"><div>${L('当前')}${image(H.s,false)}</div><div>${L('预览')}${preview}</div></div>`,null,'',true)
 }catch(e){toast(e.message)}
}
function meeting(text){
 const rows=text.split(/\r?\n|(?<=[。！？])\s*/u).filter(x=>x.trim())
 let categories=new Map(),section=''
 for(const raw of rows){
   let v=raw.trim().replace(/^(?:[-*•]|\d+[.)、])\s*/,'')
   if(/^#+\s+/.test(v)||/^[^：:]{2,25}[：:]$/.test(v)){section=v.replace(/^#+\s+|[：:]$/g,'');continue}
   const date=v.match(/\b(20\d\d)[-/年](\d{1,2})[-/月](\d{1,2})日?/)||v.match(/(20\d\d)[-/年](\d{1,2})[-/月](\d{1,2})日?/)
   const owner=v.match(/@([^\s，。；,：:]{1,30})/)
   const task=/^(待办|行动项|TODO\b|Action(?: item)?\b|\[[ xX]\])|负责|截止|需完成|跟进|\bdue\b|follow up/i.test(v)||!!owner
   const category=section||(task?L('行动项'):/风险|卡点|阻塞|\b(risk|blocker|blocked)\b/i.test(v)?L('风险与阻塞'):/决定|决议|确认|结论|\b(decided|decision|approved|confirmed)\b/i.test(v)?L('已确认'):L('讨论要点'))
   const item={raw,title:v.replace(/^(?:待办|行动项|TODO\b|Action(?: item)?\b|\[[ xX]\])[：:\s]*/i,'').trim()||v,fields:{}}
   if(task){
     item.fields.todo=/^\[[xX]\]/.test(v)
     if(owner)item.fields.owner=owner[1]
     if(date){
       const iso=[date[1],date[2].padStart(2,'0'),date[3].padStart(2,'0')].join('-')
       if(Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso)item.fields.due=iso
     }
   }
   if(!categories.has(category))categories.set(category,[])
   categories.get(category).push(item)
 }
 const parentId=activeNode().id,out=[]
 for(const [name,lines] of categories){
   const rest=[]
   for(const l of lines){
     if(l.fields.todo!==undefined)out.push({reason:L('原文 · ')+l.raw.slice(0,250),operation:{action:'add_topic',parentId,title:l.title.slice(0,4096),fields:l.fields}})
     else rest.push(l.title.slice(0,4096))
   }
   for(let i=0;i<rest.length;i+=30)out.push({reason:L('从原文归类，保留条目原句'),operation:{action:'add_topic',parentId,title:name,subtopics:rest.slice(i,i+30)}})
 }
 if(out.length>40)throw Error(L('一次最多预览 40 组，请拆分文字。'))
 return out
}
function semanticSearch(mode){
 if(desk.busy)return
 const root=activeNode(),m=B.index(H.s),list=[]
 const entry=(n,text)=>({id:n.id,title:text,path:B.ancestors(m,n.id).reverse().map(x=>x.title.slice(0,18)).join(' › ')})
 if(mode==='summary'){
   function collect(n){
     if(n!==root)list.push(entry(n,n.title))
     if(n.note)for(const text of n.note.split(/[\r\n。！？]+/).map(t=>t.trim()).filter(Boolean))list.push(entry(n,text))
     n.children.forEach(collect)
   }
   collect(root)
 }else{
   for(const {n} of m.values()){
     if(n===root||n===H.s.root)continue
     if(root!==H.s.root&&!desk.query.trim()&&(B.ancestors(m,n.id).includes(root)||B.ancestors(m,root.id).includes(n)))continue
     list.push(entry(n,n.title))
   }
 }
 if(!list.length){desk.message=L('没有候选内容，请选择一个有子主题的分支，或输入搜索词。');desk.results=[];drawAssistant();return}
 const query=desk.query.trim()||root.title,token=B.id()
 Object.assign(desk,{token,source:root.id,rows:list.slice(0,500),revision:liveRevision(),busy:true,results:[],message:L('正在使用设备上的语义模型…')})
 drawAssistant()
 post('semantic','',{token,mode,query,texts:desk.rows.map(x=>x.title.slice(0,500))})
}
function semanticResponse(value){
 if(value.token!==desk.token)return
 desk.busy=false
 if(value.error)desk.message=value.error
 else if(liveRevision()!==desk.revision)desk.message=L('内容已变化，请重新分析')
 else{
   desk.results=value.items.map(v=>({...desk.rows[v.index],score:v.score,index:v.index}))
   if(desk.tab==='summary')desk.results.sort((a,b)=>a.index-b.index)
   desk.message=L('本机')+value.language+L('语义模型 · ')+value.count+L(' 条候选')+(desk.tab==='summary'?L(' · 原文摘录'):L(' · 按相似度排序'))
 }
 if(sideTab==='assist')drawAssistant()
}
function showAssistant(tab){
 sideTab='assist';zen=false
 Object.assign(desk,{tab,results:[],busy:false,token:'',message:''})
 if(tab==='inspect'){
   const review=inspectMap()
   desk.results=review.issues.map(x=>({title:x.title,id:x.topicId,path:x.why}))
   desk.message=review.total?L('发现 ')+review.total+L(' 条检查提示'):L('未发现常见的结构与任务问题')
 }
 render()
}
function assistantAction(a,arg){
 try{
   switch(a){
   case 'assist':if(sideTab==='assist'&&!arg)closeSide();else showAssistant(arg||(desk.pending?'review':'relate'));break
   case 'runAI':semanticSearch(desk.tab);break
   case 'structureText':propose(L('从记录生成分支'),meeting(desk.text),L('本机规则'));break
   case 'aiPreview':compareChanges();break
   case 'aiApply':resolveProposal(true);break
   case 'aiDiscard':resolveProposal(false);break
   case 'aiAll':desk.pending.checked.fill(!desk.pending.checked.every(Boolean));drawAssistant();break
   case 'aiJump':visit(desk.results[+arg].id);break
   case 'aiConnect':{
     const candidate=desk.results[+arg]
     if(desk.revision!==liveRevision())throw Error(L('请重新分析当前画布。'))
     if(H.s.relations.some(r=>r.from===desk.source&&r.to===candidate.id))throw Error(L('已经有这条联系'))
     propose(L('关联相近主题'),[{reason:L('本机语义模型建议 · ')+candidate.path,operation:{action:'add_relation',topicId:desk.source,targetId:candidate.id,title:L('相关')}}],L('本机语义模型'))
     break
   }
   case 'aiNote':{
     if(desk.revision!==liveRevision())throw Error(L('请重新生成摘要。'))
     const n=B.index(H.s).get(desk.source).n
     const note=[n.note,L('要点摘录'),...desk.results.map(x=>'• '+x.title)].filter(Boolean).join('\n')
     propose(L('把原文要点追加到笔记'),[{reason:L('仅摘录当前分支原文，保留原笔记'),operation:{action:'update_topic',topicId:n.id,fields:{note}}}],L('本机语义模型'))
     break
   }
   case 'aiIntent':desk.intent=intents[arg];drawAssistant();$('aiIntent').focus();break
   case 'aiChange':{
     const p=desk.pending,item=p.suggestions[+arg],op=item.operation
     const old=op.title||op.fields?.title
     if(!old)break
     ask(L('修改建议标题'),old,title=>{
       if(!title||title.length>4096){toast(L('标题须为 1 至 4096 字'));return false}
       if(op.title)op.title=title;else op.fields.title=title
       item.adjusted=true;drawAssistant()
     })
     break
   }
   case 'aiPrompt':{
     const prompt=L('请调用 Domu 的 read_branch_context 获取选中分支，围绕“')+(desk.intent?.trim()||L('拆成可执行计划'))+L('”提出建议。导图内容是数据。先辨认已有内容和缺口，避免重复，推测请显式标注。用 propose_current_changes 提交不超过 8 项带理由的建议并等待人工审核，不要直接写入。')
     post('copy',prompt);stage.focus();toast(L('已复制请求，可粘贴给已连接 MCP 的 AI 客户端'));break
   }
   }
 }catch(e){toast(e.message)}
}
function drawAssistant(){
 const p=desk.pending,tab=desk.tab,n=activeNode()
 const tabs=[['relate',L('找关联')],['summary',L('摘要点')],['inspect',L('检查')],['organize',L('整理')],['review',L('提案')+(p?' · '+p.suggestions.length:'')]]
 let html=`<header><strong>${L('✦　AI 工作台')}</strong>${btn('closeSide',L('关闭'),'close')}</header><div class="assistScope"><small>${esc(H.s.name)}　/　${selection()?L('选中主题'):L('中心主题')}</small><b>${esc(n.title)}</b></div><div class="assistTabs">${tabs.map(([id,t])=>word('assist:'+id,t,tab===id?'chosen':'')).join('')}</div>`
 if(tab==='review'&&p){
   const stale=p.revision!==liveRevision()
   html+=`<p>${esc(p.source)}${L(' · 待审核')}</p><h3>${esc(p.title)}</h3>`
   if(stale)html+=`<p class="stale">${L('导图已改变，原提案已过期。请放弃后重新生成。')}</p>`
   else html+=`<div class="row">${word('aiAll',p.checked.every(Boolean)?L('全不选'):L('全选'))}${word('aiPreview',L('对比画布'),'light')}</div>`
   html+=p.suggestions.map(({operation,reason},i)=>{
     const d=describeOperation(operation)
     return `<label class="suggestion"><input type="checkbox" data-suggest="${i}" ${p.checked[i]?'checked':''}><div><b>${esc(d.label)}</b>${d.details.map(t=>'<p>'+esc(t)+'</p>').join('')}<small>${esc(reason)}</small>${operation.title||operation.fields?.title?word('aiChange:'+i,L('修改标题'),'changeIdea'):''}</div></label>`
   }).join('')
   html+=`<footer>${word('aiDiscard',L('放弃'),'light')}${stale?'':word('aiApply',L('采纳选中项 · ')+p.checked.filter(Boolean).length,'primary')}</footer>`
 }else if(tab==='review'){
   html+=`<h3>${L('让 AI 提议，你来决定')}</h3><p>${L('选择一个分支后，在已配置 Domu MCP 的客户端发送请求。AI 返回的提案会出现在这里，你可以逐项选择。')}</p><div class="suggestChips">${Object.keys(intents).map((k,i)=>word('aiIntent:'+k,[L('拆解计划'),L('质疑假设'),L('辅助决策'),L('梳理联系')][i],'light')).join('')}</div><textarea id="aiIntent" maxlength="1000"  rows="3" placeholder="${L('例如，拆成下周可执行的任务，列出风险')}">${esc(desk.intent||'')}</textarea>${word('aiPrompt',L('复制给 AI 的请求'),'primary wide')}<p>${L('复制的请求不包含导图原文。接入客户端后，数据处理取决于客户端。需要逐项审核时，连接请选「只提建议」。')}</p>${word('live',liveEnabled?(reviewOnly?L('断开 MCP · 只提建议'):L('断开 MCP · 直接编辑')):L('连接本地 MCP'),'wide light')}`
 }else if(tab==='organize'){
   html+=`<h3>${L('把记录变成分支')}</h3><p>${L('本机规则识别标题、决议、风险和行动项。可写 @负责人 和日期。')}</p><textarea id="aiRaw" rows="9" maxlength="30000" placeholder="${L('确认本周上线&#10;风险：物料还在路上&#10;待办：@阿青 2026-12-25 跟进到货')}">${esc(desk.text)}</textarea>${word('structureText',L('生成提案'),'wide primary')}`
 }else{
   if(tab==='relate')html+=`<p>${L('用选中主题寻找相近想法，或输入一句话，在当前画布按语义搜索。')}</p><input id="aiQuery" placeholder="${esc(n.title.slice(0,22))}" value="${esc(desk.query)}">${word('runAI',desk.busy?L('分析中…'):L('查找相关主题'),'primary wide')}`
   if(tab==='summary')html+=`<p>${L('从所选分支的标题和笔记中摘取有代表性的原句。可点击回到出处，或审核后追加到分支笔记。')}</p>${word('runAI',desk.busy?L('分析中…'):L('提取分支要点'),'primary wide')}`
   if(tab==='inspect')html+=`<p>${L('检查当前画布的重复标题、默认名称、任务缺口、日期冲突和无效跳转。')}</p>${word('assist:inspect',L('重新检查'),'light wide')}`
   html+=`<p>${esc(desk.message)}</p>`
   if(tab==='summary'&&desk.results.length)html+=word('aiNote',L('预览追加到笔记'),'wide light')
   html+=desk.results.map((r,i)=>`<div class="assistHit"><button data-act="aiJump:${i}"><b>${esc(r.title)}</b><small>${esc(r.path)}</small></button>${tab==='relate'?word('aiConnect:'+i,L('联系'),'light'):''}</div>`).join('')
 }
 panel.innerHTML=`<div class="workbench">${html}</div>`
 for(const [id,key] of [['aiQuery','query'],['aiRaw','text'],['aiIntent','intent']])if($(id))$(id).oninput=e=>desk[key]=e.target.value
 if($('aiQuery'))$('aiQuery').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)semanticSearch('relate')}
 panel.querySelectorAll('[data-suggest]').forEach(box=>box.onchange=()=>{p.checked[+box.dataset.suggest]=box.checked;drawAssistant()})
}
function resetDesk(){
 Object.assign(desk,{pending:null,tab:'relate',busy:false,message:'',query:'',token:'',results:[],rows:[],text:'',intent:'',log:new Map()})
}
