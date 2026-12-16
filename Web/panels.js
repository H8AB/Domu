'use strict'
const row=(title,el)=>`<div class="row"><span>${title}</span>${el}</div>`
const section=(title,el)=>`<section><div class="groupTitle">${title}</div>${el}</section>`
function field(key,v,type='text',attr=''){
 return `<input type="${type}" data-field="${key}" ${type==='checkbox'?(v?'checked':''):`value="${esc(v)}"`} ${attr}>`
}
function options(key,choices,v){
 return `<select data-field="${key}">${Object.entries(choices).map(([k,t])=>`<option value="${esc(k)}" ${v===k?'selected':''}>${esc(t)}</option>`).join('')}</select>`
}
function palette(key,v,colors){
 return '<div class="chips">'+colors.map(color=>`<button type="button" class="swatch ${v===color?'on':''}" style="background:${D.col(color,'#ffffff')}" data-act="${key}:${esc(color)}" title="${esc(color)}"></button>`).join('')+'</div>'
}
const allColors=[...B.colors.晨光,'#e77597','#6883ee','#e4e9f0','#ffffff','#363d52','#1e2732']
const fonts=Object.fromEntries(Object.keys(D.fontFamilies).map(k=>[k,L(k)]))
function stylePanel(n,s){
 const b=scene.byId.get(n.id)||scene.root
 let c=D.col(b.fill,D.col(s.bg,'#ffffff'))
 let str=`<div class="sample"><div style="color:${b.color};background:${c}">${esc(H.sel.length>1?H.sel.length+L(' 个主题'):n.title)}</div></div>`
 str+=section(L('形状'),row(L('主题'),options('shape',{round:L('圆角矩形'),square:L('矩形'),pill:L('胶囊'),ellipse:L('椭圆'),underline:L('下划线'),plain:L('无外框')},b.shape))+row(L('填充'),field('fill',c,'color'))+palette('fill',c,allColors)+row(L('边框'),field('border',n.border||0,'number','min="0" max="8"')+field('borderColor',D.col(n.borderColor,b.accent),'color'))+row(L('宽度'),field('width',n.width||0,'number','min="0" max="1500"')+word('autoWidth',L('适应'),'light')))
 str+=section(L('文本'),row(L('字体'),options('font',fonts,n.font||s.font||'默认'))+row(L('字号'),field('fontSize',b.size,'number','min="9" max="68"')+field('ink',b.color,'color'))+`<div class="row light">${['bold','italic','strike','underline'].map((k,i)=>word('toggle:'+k,['𝐁','𝐼','S̶','U̲'][i],(n[k]??(k==='bold'&&!b.d))?'active':'')).join('')}</div>`+`<div class="row light">${['left','center','right'].map((k,i)=>word('alignText:'+k,[L('居左'),L('居中'),L('居右')][i],(n.align||'center')===k?'active':'')).join('')}</div>`)
 str+=section(L('分支'),(n===s.root?row(L('整体结构'),options('s.layout',B.structures,s.layout)):row(L('局部结构'),options('layout',{'':L('跟随上级'),...B.structures},n.layout||'')))+row(L('线条颜色'),field('color',b.accent,'color'))+palette('branch',b.accent,B.colors[s.theme])+row(L('线型'),options('curve',{'':L('跟随画布'),curve:L('曲线'),elbow:L('折线'),straight:L('直线')},n.curve||''))+row(L('结构调整'),word('indent',L('缩进'),'light')+word('outdent',L('提升'),'light'))+row(L('排列'),word('up',L('上移'),'light')+word('down',L('下移'),'light')+word('flip',L('换边'),'light')))
 str+=section(L('内容'),`<div class="rowS">${['note','label','task','link','image','marker','callout','target','attachment'].map((k,i)=>word(k,[L('笔记'),L('标签'),L('任务'),L('链接'),L('图片'),L('标记'),L('标注'),L('主题链接'),L('附件')][i],'light')).join('')}</div>`+(n.note?`<p style="white-space:pre-wrap;overflow-wrap:anywhere;margin:12px 0">${esc(n.note)}</p>`:'')+(n.image?row(L('图片宽度'),field('imgW',n.imgW,'number','min="24" max="640"')+word('clearImage',L('移除'),'light')):'')+(n.link?word('goLink',L('打开网页 ↗'),'wide light gap'):'')+(n.target?word('goTarget',L('跳到目标主题'),'wide light gap'):'')+(n.audio?row(L('音频'),word('listen',L('播放'),'light')+word('stopAudio',L('停止'),'light')+word('clearAudio',L('移除'),'light')):'')+(n.attachment?row(L('附件'),word('extract',L('另存'),'light')+word('clearAttachment',L('移除'),'light')):''))
 return str+word('resetStyle',L('重设样式'),'light wide gap')
}
function canvasPanel(s){
 let str=section(L('结构'),row(L('骨架'),options('s.layout',B.structures,s.layout))+(s.layout==='grid'?row(L('每行列数'),field('s.columns',s.columns||0,'number','min="0" max="16"')):'')+row(L('布局'),word('balance',L('平衡'),'light')+word('resetLayout',L('整理'),'light')))
 str+=section(L('配色方案'),Object.entries(B.colors).map(([key,p])=>`<button type="button" class="item ${s.theme===key&&!s.palette?'on':''}" data-act="theme:${key}"><span style="width:70px">${L(key)}</span>${p.slice(0,6).map(c=>`<span style="background:${c};height:18px;width:18px;border-radius:50%"></span>`).join('')}</button>`).join('')+word('custom',L('自定义配色'),'light wide gap')+word('presets',L('保存与应用风格'),'light wide gap'))
 str+=section(L('画布'),row(L('背景'),field('s.bg',s.bg,'color'))+palette('background',s.bg,['#ffffff','#f8fafc','#faf6ee','#fff2f2','#f2f9f2','#ecf2ff','#e7e3f1'])+row(L('水印'),field('s.watermark',s.watermark))+row(L('全局字体'),options('s.font',fonts,s.font||'默认'))+row(L('分支线'),options('s.curve',{curve:L('曲线'),elbow:L('折线'),straight:L('直线')},s.curve||'curve'))+row(L('线宽'),field('s.line',s.line||2,'number','min="1" max="9"')))
 str+=section(L('导图样式'),Object.entries({dots:L('点阵网格'),mono:L('单色分支'),dash:L('虚线'),arrows:L('箭头终点'),compact:L('紧凑型布局'),uniform:L('同级等宽'),notes:L('显示所有笔记'),numbers:L('层级编号'),loose:L('分支自由摆放'),follow:L('联系跟随目标颜色')}).map(([k,t])=>row(t,field('s.'+k,s[k],'checkbox'))).join(''))
 return str
}
function drawPanel(){
 panel.hidden=!sideTab;if(!sideTab)return
 if(sideTab==='assist'){drawAssistant();return}
 const y=sideTab===prevTab?panel.scrollTop:0
 prevTab=sideTab
 const n=selection(),s=H.s,nav=['nav','notes','tags','find'].includes(sideTab)
 let a=nav?['nav','notes','tags']:['style','talk','canvas']
 panel.innerHTML=`<header>${nav?L('导航'):L('格式')}<div>${btn('find',L('查找与替换'),'search')}${btn('closeSide',L('关闭'),'close')}</div></header><div class="seg">${a.map((v,i)=>word(v,(nav?[L('主题'),L('笔记'),L('标记')]:[L('样式'),L('演说'),L('画布')])[i],v===sideTab?'on':'')).join('')}</div>`
 if(nav){
   panel.insertAdjacentHTML('beforeend',`<input class="wide gap" id="query" placeholder="${L('查找主题、笔记和标签')}" value="${esc(matchText)}"><div class="row"><input id="replacement" style="width:118px" placeholder="${L('替换标题文字')}">${word('replace',L('替换'),'light')}${word('replaceAll',L('全部'),'light')}</div><div id="results" class="gap"></div>`)
   drawResults()
 }else if(sideTab==='talk')panel.insertAdjacentHTML('beforeend',section(L('演说'),word('present',L('在窗口中演示'),'wide light gap')+word('speaker',L('显示演说者笔记'),'wide light gap')+row(L('按可见主题逐页演示'),''))+section(L('演说笔记'),n?`<textarea rows="7" data-field="note" class="wide">${esc(n.note)}</textarea>`:L('选择一个主题后编辑笔记')))
 else panel.insertAdjacentHTML('beforeend',sideTab==='style'?(n?stylePanel(n,s):section(L('主题样式'),L('选择一个或多个主题以修改样式。'))):canvasPanel(s))
 panel.scrollTop=y
}
function drawResults(){
 const items=[...B.index(H.s).values()].filter(({n})=>(sideTab!=='notes'||n.note)&&(sideTab!=='tags'||n.marker||n.label)&&[n.title,n.note,n.label,n.marker].some(v=>v?.toLowerCase().includes(matchText.toLowerCase())))
 $('results').innerHTML=`<small>${items.length}${L(' 个主题')}</small>`+items.map(({n,d})=>`<button class="item ${H.sel.includes(n.id)?'on':''}" style="padding-left:${6+Math.min(d,5)*11}px" data-act="jump:${n.id}"><span class="bullet" style="background:${scene.byId.get(n.id)?.accent||'#aaa'}"></span><span>${esc((n.marker||'')+' '+n.title)}<small>${esc(sideTab==='notes'?n.note:n.label)}</small></span></button>`).join('')
}
function taskDialog(n){
 const available=B.list(H.s).filter(t=>B.isTask(t)&&!H.sel.includes(t.id))
 const deps=available.length?`<fieldset class="dependencies"><legend>${L('前置任务 · 完成后次日开始')}</legend>${available.map((t,i)=>`<label><input type="checkbox" name="dep${i}" ${n.dependsOn?.includes(t.id)?'checked':''}> ${esc(t.title)}</label>`).join('')}</fieldset>`:''
 dialog(L('任务 · ')+n.title,`<label>${L('负责人')}<input name="owner" value="${esc(n.owner)}"></label><div class="row"><label>${L('开始日期')}<input type="date" name="start" value="${esc(n.start)}"></label><label>${L('截止日期')}<input type="date" name="due" value="${esc(n.due)}"></label></div><label>${L('进度（%）')}<input name="progress" type="number" min="0" max="100" value="${n.progress??(n.todo?100:0)}"></label><label>${L('预计工时（小时）')}<input type="number" step=".5" min="0" max="100000" name="hours" value="${n.hours??''}"></label>${deps}${word('removeTask',L('移除任务'),'light')}`,f=>{
   if(f.start&&f.due&&f.start>f.due){toast(L('截止日期早于开始日期'));return false}
   const fields={owner:f.owner,start:f.start,due:f.due,hours:f.hours?+f.hours:undefined,progress:+f.progress,todo:+f.progress===100,dependsOn:available.filter((t,i)=>f['dep'+i]).map(t=>t.id)}
   const test=B.clone(H.s)
   for(const item of B.list(test))if(H.sel.includes(item.id))Object.assign(item,fields)
   try{B.schedule(test)}catch(e){toast(e.message);return false}
   changeAll(fields)
 })
}
function targetDialog(n){
 dialog(L('链接到主题'),`<select name="target"><option value="">${L('移除链接')}</option>${H.data.sheets.map(s=>`<optgroup label="${esc(s.name)}">${B.list(s).filter(t=>t!==n).map(t=>`<option value="${t.id}" ${n.target===t.id?'selected':''}>${esc(t.title)}</option>`).join('')}</optgroup>`).join('')}</select>`,f=>changeAll({target:f.target||undefined}))
}
function markerMenu(x,y){
 const groups={[L('优先级')]:['❶','❷','❸','❹','❺','❻','❼','❽','❾'],[L('进度')]:['○','◔','◑','◕','●','✓','✗','⚑','★'],[L('贴纸')]:[...'💡🎯🚩🔥📌📍🧠✨🌱🌿🎉⭐🍀🔍🔗🔴🟡🟢🔵🟣🟠👍👎😀😎📝📆🌟🚀💬💎🛠🏆🎁🎧☕']}
 menuAt(`<div style="width:275px;padding:10px"><small>${L('按住 ⇧ 点击可叠加或移除标记')}</small>${Object.entries(groups).map(([t,marks])=>`<h3>${t}</h3><div style="display:grid;grid-template-columns:repeat(9,1fr);margin:6px 0 14px;font-size:19px">${marks.map(v=>word('mark:'+v,v)).join('')}</div>`).join('')}${word('mark',L('移除标记'),'wide light')}</div>`,x,y)
}
function alignFree(kind){
 const arr=H.s.free.filter(n=>H.sel.includes(n.id)).map(n=>scene.byId.get(n.id)).filter(Boolean)
 if(arr.length<2)return toast(L('请按住 ⌘ 多选自由主题'))
 const horiz=['left','cx','right','dx'].includes(kind),key=horiz?'x':'y',dim=horiz?'w':'h'
 arr.sort((a,b)=>a[key]-b[key])
 const direction=['left','top'].includes(kind)?-1:['right','bottom'].includes(kind)?1:0
 const origin=direction===1?arr.at(-1):arr[0]
 edit(()=>arr.forEach((b,i)=>{
   b.n[key]=kind.startsWith('d')?arr[0][key]+(arr.at(-1)[key]-arr[0][key])*i/(arr.length-1):origin[key]+direction*(origin[dim]-b[dim])/2
 }))
}
function drawView(){
 const v=$('view')
 if(mode==='outline'){
   v.innerHTML=`<h2>${esc(H.s.name)}　<small>${L('大纲')}</small></h2>`+scene.boxes.map(b=>`<div class="outline ${H.sel.includes(b.id)?'on':''}" data-row="${b.id}" style="padding-left:${Math.min(b.d,15)*25}px;font-size:${b.d?b.d===1?17:15:21}px;font-weight:${b.d>1?400:550}">${b.n.children.length?word('outlineFold:'+b.id,b.n.fold?'▸':'▾'):'<div style="width:26px"></div>'}<span style="border-left:3px solid ${b.accent};padding-left:10px">${esc(b.n.title)}</span>${b.n.todo!=null?word('check:'+b.id,b.n.todo?'☑':'☐'):''}${btn('sub:'+b.id,L('子主题'),'plus')}</div>`).join('')
 }else if(mode==='gantt'){
   const now=new Date().toISOString().slice(0,10)
   const graph=B.schedule(H.s),tasks=graph.tasks
   const stats=`<div class="scheduleStats"><span>${L('预计 ')}${graph.sum}${L(' 小时')}</span><span>${L('最长依赖链 ')}${graph.projectEnd}${L(' 天')}</span>${tasks.some(n=>n.dependsOn?.length)?`<span style="color:#cf535d">${L('红线为关键路径')}</span>`:''}${graph.conflicts.size?word('shiftTasks',L('顺延 ')+graph.conflicts.size+L(' 项日期冲突'),'light'):''}</div>`
   const stamp=v=>Number.isFinite(Date.parse(v))?Date.parse(v):Date.parse(now)
   const start=n=>stamp(n.start||n.due),end=n=>Math.max(start(n),stamp(n.due||n.start))+86400000
   const hasDeps=tasks.some(n=>n.dependsOn?.length)
   let from=Math.min(...tasks.map(start)),to=Math.max(...tasks.map(end))
   v.innerHTML=`<h2>${L('甘特图　')}<small>`+tasks.length+L(' 个任务')+`</small></h2>`+(tasks.length?stats+`<div class="row"><small>${new Date(from).toISOString().slice(0,10)}</small><small>${new Date(to-86400000).toISOString().slice(0,10)}</small></div>`+tasks.map(n=>{
     let color=scene.byId.get(n.id)?.accent||'#8db9fa'
     return `<div class="taskrow" style="border-left:3px solid ${hasDeps&&graph.critical.has(n.id)?'#ef6870':'transparent'};padding-left:10px" data-act="editTask:${n.id}"><span>${esc(n.title)}<br><small>${esc(n.owner)} ${n.hours?n.hours+'h':''} · ${n.progress??(n.todo?100:0)}%</small>${n.dependsOn?.length?'<br><small style="color:'+(graph.conflicts.has(n.id)?'#c04b55':'#677392')+'">'+(graph.conflicts.has(n.id)?L('日期冲突 · '):'')+L('前置 ')+esc(n.dependsOn.map(k=>graph.map.get(k)?.title).join(L('、')))+'</small>':''}</span><div class="track"><div style="background:${color};margin-left:${100*(start(n)-from)/(to-from)}%;width:${100*(end(n)-start(n))/(to-from)}%"></div></div><small>${esc(n.start||L('未设开始日期'))}<br>${esc(n.due||L('未设截止日期'))}</small></div>`
   }).join(''):`<p>${L('选中主题，使用「插入 → 任务」填写日期。没有日期的待办事项按当天显示。')}</p>`)+word('map',L('返回导图'),'light gap')
 }else if(mode==='present'){
   let b=scene.boxes[playing]||scene.root
   v.innerHTML=`<article class="slide"><div class="line" style="background:${b.accent}"></div><h1>${esc(b.n.title)}</h1>${b.n.image?`<img style="max-height:30vh;max-width:68%" src="${b.n.image}">`:''}<section>${b.children.map(c=>'• '+esc(c.n.title)).join('<br>')}</section>${speaker?`<small>${esc(b.n.note||L('本页没有演说笔记'))}</small>`:''}<footer>${word('prev','‹','light')} ${playing+1} / ${scene.boxes.length} ${word('next','›','light')} ${word('escape',L('结束演示'),'light')}</footer></article>`
   v.scrollTop=0
 }
}
function templates(){
 const choices=[[L('空白'),'map',[]],[L('思维导图'),'map',[L('分支主题 1'),L('分支主题 2'),L('分支主题 4'),L('分支主题 3')]],[L('项目规划'),'right',[L('目标与范围'),L('里程碑'),L('交付物'),L('风险')]],[L('会议纪要'),'tree',[L('讨论事项'),L('行动项'),L('待确认')]],[L('时间轴'),'time',[L('准备'),L('启动'),L('执行'),L('复盘')]],[L('组织结构图'),'org',[L('产品'),L('研发'),L('运营')]],[L('原因分析'),'fish',[L('人员'),L('流程'),L('设备'),L('环境')]],[L('读书笔记'),'brace',[L('概念'),L('摘录'),L('思考')]],[L('任务看板'),'matrix',[L('待处理'),L('进行中'),L('已完成')]]]
 dialog(L('新建导图'),`<div class="templates">${choices.map(([t,l,rows],i)=>{
  let s=B.sheet();s.layout=l;s.root.title=i<2?L('中心主题'):t;s.root.children=s.root.children.slice(0,rows.length)
  s.root.children.forEach((n,j)=>n.title=rows[j])
  const e=Paint.exportSVG(D.layout(s),16)
  return `<button class="light" type="button" data-act="template:${i}">${e.svg}<span>${t}</span></button>`
 }).join('')}</div>`,null,'',true)
 window.useTemplate=i=>{
   const [t,l,rows]=choices[i];let s=B.sheet()
   s.layout=l;s.root.title=i<2?L('中心主题'):t;s.root.children=s.root.children.slice(0,rows.length)
   s.root.children.forEach((n,j)=>{n.title=rows[j];if(i>1)n.children=[B.node(i===8?L('事项'):L('子主题'))]})
   dismiss();post('template',JSON.stringify(B.book(s)))
 }
}
function helpDialog(){
 const keys=[[L('添加子主题'),'Tab'],[L('添加同级主题'),'Return'],[L('在前方添加'),'⇧ Return'],[L('改名'),L('双击或空格')],[L('换行'),L('⇧ Return（编辑中）')],[L('取消'),'Esc'],[L('折叠或展开'),'⌘ /'],[L('提升层级'),'⇧ Tab'],[L('上下移动'),'⌥ ↑ ↓'],[L('缩进或提升'),'⌥ → ←'],[L('局部字形'),L('选中文字后 ⌘B / I / U')],[L('多标记'),L('⇧ 点击标记')],[L('拖动结构'),L('拖到另一主题上')],[L('框选'),L('⇧ 拖动空白')],[L('多选'),L('⌘ 点击')],[L('新建自由主题'),L('双击空白')],[L('适应画布'),'⌘ 1'],[L('缩放'),L('⌘ 滚轮 / 捏合')],[L('保存 / 另存为'),'⌘ S / ⇧⌘ S'],[L('查找替换'),'⌘ F'],[L('撤销 / 重做'),'⌘ Z / ⇧⌘ Z'],[L('大纲或演说返回'),'Esc']]
 dialog(L('快速入门与快捷键'),'<div class="helpGrid">'+keys.map(([k,t])=>row(k,'<kbd>'+t+'</kbd>')).join('')+`</div><p class="gap">${L('在主题和画布标签上右键可查看更多操作。原生文档使用 .branchmap，导入的其他格式会另存为新文档。')}</p>`,null,'',true)
}
function panelAction(a,arg){
 const n=selection(),s=H.s
 if(a==='jump'){visit(arg);stage.focus()}
 if(a==='template')window.useTemplate(+arg)
 if(a==='talk'){sideTab='talk';render()}
 if(a==='theme')edit(()=>{s.theme=arg;delete s.palette})
 if(a==='custom'){
   const p=s.palette||B.colors[s.theme]
   dialog(L('自定义画布配色'),'<div class="rowS">'+p.map((v,i)=>`<input type="color" name="c${i}" style="width:34px" value="${D.col(v,'#ffffff')}">`).join('')+'</div>',f=>edit(()=>s.palette=Object.values(f)))
 }
 if(a==='background')edit(()=>s.bg=arg)
 if(a==='fill')changeAll({fill:arg})
 if(a==='branch')changeAll({color:arg,fill:undefined})
 if(a==='toggle'&&n)changeAll({[arg]:!(n[arg]??(arg==='bold'&&n===s.root))})
 if(a==='alignText')changeAll({align:arg})
 if(a==='autoWidth')changeAll({width:undefined})
 if(a==='outlineFold'){H.sel=[arg];command('fold')}
 if(a==='sub'){H.sel=[arg];command('child')}
 if(a==='check'){H.sel=[arg];command('done')}
 if(a==='editTask'){H.sel=[arg];taskDialog(selection())}
 if(a==='shiftTasks')edit(s=>B.schedule(s).shift())
 if(a==='removeTask'){
   dismiss()
   edit(s=>{
     for(const n of B.list(s)){
       if(H.sel.includes(n.id))for(const k of ['start','due','owner','progress','todo','dependsOn','hours'])delete n[k]
       else if(n.dependsOn)n.dependsOn=n.dependsOn.filter(k=>!H.sel.includes(k))
     }
   })
 }
 if((a==='replace'||a==='replaceAll')&&matchText){
   const q=matchText.toLowerCase(),v=$('replacement').value
   edit(()=>{for(const t of B.list(s)){
     const i=t.title.toLowerCase().indexOf(q)
     if(i<0)continue
     if(a==='replace'){t.title=t.title.slice(0,i)+v+t.title.slice(i+q.length);H.sel=[t.id];break}
     t.title=t.title.replaceAll(new RegExp(matchText.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&'),'gi'),()=>v)
   }})
   $('replacement').value=v
 }
}
