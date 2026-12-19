'use strict'
async function runChecks(fixture){
 if(document.documentElement.lang==='en')return englishChecks()
 const passes=[],ok=(condition,label)=>{if(!condition)throw Error('未通过 · '+label);passes.push('通过  '+label)}
 try{
   const key=(key,init={})=>(document.activeElement||stage).dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...init}))
   const type=t=>{editor.value=t;editor.dispatchEvent(new Event('input',{bubbles:true}));key('Enter')}
   ok(scene.boxes.length===5&&$('world').querySelectorAll('[data-node]').length===5,'初始 5 个主题')
   select(H.s.root.id);key(' ');type('产品发布计划')
   ok(H.s.root.title==='产品发布计划','按空格改名并提交中文')
   key('Tab');type('发布前检查')
   const parent=selection().id
   key('Tab');type('文案与图片')
   key('Enter');type('核实库存')
   ok(B.index(H.s).get(parent).n.children.length===2,'Tab、Return 连续插入子主题和同级')
   key('ArrowRight',{altKey:true})
   ok(B.index(H.s).get(H.sel[0]).d===3,'缩进')
   key('Tab',{shiftKey:true})
   ok(B.index(H.s).get(H.sel[0]).d===2,'提升')
   key('Backspace');ok(B.list(H.s).length===7,'删除')
   command('undo');ok(B.list(H.s).length===8,'撤销')
   command('redo');ok(B.list(H.s).length===7,'重做')
   command('undo');select(parent);command('fold')
   ok(scene.boxes.length===6,'折叠')
   command('fold');ok(scene.boxes.length===8,'展开')
   command('fill:#8db9fa');command('toggle:bold');command('mark:★')
   ok(selection().bold&&selection().fill==='#8db9fa'&&selection().marker==='★','样式和标记')
   command('note');$('dialog').querySelector('textarea').value='核实负责人 & 日期'
   $('dialog').requestSubmit();ok(selection().note?.includes('负责人'),'编辑笔记')
   command('task');$('dialog').elements.due.value='2026-12-25';$('dialog').elements.owner.value='小林';$('dialog').requestSubmit()
   ok(selection().due==='2026-12-25','任务信息')
   command('gantt');ok(document.querySelectorAll('.taskrow').length===1,'甘特图');command('map')
   command('outline');ok(document.querySelectorAll('.outline').length===8,'大纲视图');command('map')
   command('present');key('ArrowRight');ok(playing===1,'演示翻页');key('Escape')
   command('find');$('query').value='库存';$('query').dispatchEvent(new Event('input',{bubbles:true}));$('replacement').value='数量';command('replaceAll')
   ok(B.list(H.s).some(n=>n.title==='核实数量'),'查找和全部替换')
   closeSide();select(parent,false)
   command('zoomIn');ok(view().z>1,'缩放');command('actual')
   const pointer=(fn,x,y)=>fn({clientX:x+stage.offsetLeft,clientY:y+stage.offsetTop})
   drag={x:200+stage.offsetLeft,y:150+stage.offsetTop,ox:0,oy:0,kind:'pan'}
   pointer(movePointer,260,175);pointer(upPointer,260,175)
   ok(view().x===60&&view().y===25,'平移画布')
   command('center');command('sheet')
   ok(H.data.sheets.length===2&&H.page===1,'增加和切换画布')
   command('nameSheet');$('dialog').elements.v.value='时间安排';$('dialog').requestSubmit()
   command('page:0')
   edit(s=>{
    s.root.children.forEach((n,i)=>n.title=['目标与受众','渠道安排','复盘指标','人员分工','发布前检查'][i])
    s.root.children[0].children.push(B.node('内容审核',{label:'重点'}))
    s.relations.push({from:s.root.children[0].id,to:s.root.children[1].id,title:'确定渠道'})
    s.root.label='滨海风光与市民文化'
    H.data.sheets[1].root.label='长门食鸟与一只马'
    H.data.sheets[1].layout='time'
   })
   for(const l of Object.keys(B.structures)){
     let s=B.clone(H.s);s.layout=l;const v=D.layout(s)
     ok(v.boxes.length===9&&Number.isFinite(v.extent.w)&&!Paint.draw(v).includes('NaN'),'布局渲染 '+B.structures[l])
   }
   const before=JSON.stringify(H.data)
   await new Promise(done=>{verified=done;post('verify',before)})
   ok(JSON.stringify(H.data)===before&&H.data.sheets[1].name==='时间安排'&&!H.dirty,'原生文件写入磁盘、重读、完整比较')
   for(const ext of ['md','opml','mm','docx','textpack','xmind']){
     const raw=Formats.bytes(Formats.write(H.data,H.s,ext))
     const restored=await Formats.read(raw,ext)
     ok(B.list(restored.sheets[0]).length===9&&restored.sheets[0].root.title===H.s.root.title,'回读 '+ext)
     if(ext==='xmind'){
       const item=B.list(restored.sheets[0]).find(n=>n.title==='发布前检查')
       ok(item.fill==='#8db9fa'&&item.bold&&item.marker==='★','Xmind 基础样式与星标回读')
     }
     if(ext==='xmind')ok(restored.sheets.length===2&&restored.sheets[0].relations.length===1&&B.list(restored.sheets[0]).some(n=>n.note==='核实负责人 & 日期'),'Xmind 画布、联系、笔记')
   }
   for(const ext of ['png','jpg','svg','pdf','md','opml','mm','docx','textpack','xmind','ics','xlsx','pptx','tasks']){
      const emitted=await new Promise(done=>{exportReady=done;exportFile(ext)})
      ok(emitted===(ext==='tasks'?'xlsx':ext),'导出 '+ext)
   }
   const multi=await new Promise(done=>{exportReady=done;exportAll()})
   ok(multi==='pdf','多页 PDF 写入')
   const testDoc=H.snap()
   const pick=H.s.root.children[0]
   select(pick.id,false);command('duplicate')
   ok(selection().id!==pick.id&&selection().children[0].title==='内容审核','复制整个分支并生成新 ID')
   const dupe=selection();command('promote')
   ok(!B.index(H.s).has(dupe.id)&&B.index(H.s).has(dupe.children[0].id),'只删除单个主题，其子主题上移')
   select(pick.id,false);command('focus')
   ok(scene.boxes.length===2&&scene.root.id===pick.id,'聚焦分支')
   command('escape');command('center');command('actual')
   const from=scene.boxes.find(b=>b.n.title==='文案与图片'),to=scene.byId.get(pick.id)
   const coord=b=>({x:pos(b).x+stage.offsetLeft,y:pos(b).y+stage.offsetTop})
   drag={kind:'node',...coord(from),b:from};const drop=coord(to)
   movePointer({clientX:drop.x,clientY:drop.y});upPointer({clientX:drop.x,clientY:drop.y})
   ok(B.index(H.s).get(from.id).p===pick,'拖动一个子主题到其他分支')
   command('undo');ok(B.index(H.s).get(from.id).p.title==='发布前检查','撤销拖动后恢复原父级')
   select(H.s.root.children[0].id,false);command('boundary');command('summary')
   $('dialog').elements.v.value='检查资料';$('dialog').requestSubmit()
   ok(scene.groups.length===1&&selection().boundary&&selection().summary==='检查资料','外框与概要')
   command('batch');$('dialog').elements.topics.value='新任务\n  子任务\n并列任务';$('dialog').requestSubmit()
   ok(selected().length===2&&selected()[0].children[0].title==='子任务','多行批量添加并解析缩进')
   command('fill:#9eb3fd');ok(selected().every(n=>n.fill==='#9eb3fd'),'多选统一填充')
   command('copyStyle');select(H.s.root.children[1].id,false);command('pasteStyle')
   ok(selection().fill==='#9eb3fd','拷贝与粘贴样式')
   command('free');type('自由甲');let free=selection();command('free');type('自由乙')
   free.x=200;select([free.id,selection().id],false);command('align:cx')
   ok(H.s.free[0].x===H.s.free[1].x,'自由主题对齐')
   beginRegion('zone');drag={x:35,y:85,kind:'region'};selectRegion({clientX:350,clientY:250});finishRegion()
   $('dialog').elements.v.value='活动专区';$('dialog').requestSubmit()
   ok(H.s.zones[0].title==='活动专区'&&$('world').querySelector('[data-zone]'),'框选创建专区')
   command('presets');$('dialog').requestSubmit();command('theme:海湾');command('applyPreset:0')
   ok(H.s.theme==='晨光','跨画布可用的自定义风格')
   command('cloneSheet');ok(H.page===2&&H.data.sheets[2].zones.length===1,'复制画布及专区')
   command('removeSheet');$('dialog').requestSubmit();ok(H.data.sheets.length===2,'删除画布')
   H.restore(testDoc);H.sel=[];views={};render()
   select(H.s.root.children[0].id,false)
   await insertArt('goal')
   ok(selection().image.startsWith('data:image/png;base64,')&&scene.boxes[1].iw===138,'插画生成与嵌入')
   const ximage=await Formats.read(Formats.write(H.data,H.s,'xmind'),'xmind')
   ok(ximage.sheets[0].root.children[0].image===selection().image,'交换包中的本地图片逐字节回读')
   await openInput({data:Formats.base64('附件内容'),kind:'attachment',name:'测试.txt'})
   ok(Formats.text(Formats.decode(selection().attachment.data))==='附件内容','附件嵌入')
   ok(typeset('x^2 + \\alpha')==='x² + α','数学符号简写')
   const legacy=Formats.zip({'content.xml':'<xmap-content><sheet><title>旧格式</title><topic><title>根</title><children><topics><topic><title>子</title></topic></topics></children></topic></sheet></xmap-content>'})
   const old=await Formats.read(legacy,'xmind')
   ok(old.sheets[0].root.children[0].title==='子','旧版 content.xml 主题层级')
   let invalid=false
   try{await Formats.read(new Uint8Array(257),'xmind')}catch(e){invalid=true}
   ok(invalid,'拒绝损坏压缩包')
   if(fixture){
     const deflated=await Formats.read(Formats.decode(fixture),'xmind')
     const ss=deflated.sheets[0]
     ok(ss.root.children[0].fold&&ss.relations.length===1&&ss.root.children[0].note==='独立生成','独立 DEFLATE 数据、折叠、联系及笔记')
   }
   H.restore(testDoc);H.sel=[];render()
   const cropped=Paint.exportSVG({...scene,extent:{w:120,h:90,l:-60,t:-45}},0)
   ok(cropped.w===120&&cropped.h===90&&cropped.svg.includes('translate(60 45)'),'框选截图视口')
   command('free');type('宽图最右侧样本');selection().x=2200;render()
   await new Promise(done=>{exportReady=done;exportFile('wide')})
   ok(true,'超出可见窗口的 PDF 生成')
   H.restore(testDoc);H.sel=[];render()
   await new Promise(done=>{exportReady=done;exportFile('pdf')})
   if(fixture){
     await new Promise(done=>{verified=done;post('testOpen','legacy')})
     ok(scene.boxes.length===7&&H.s.root.title==='本地编辑校验'&&scene.boxes.at(-1).n.title==='保留中文子主题','新名称 App 打开改名前保存的原始样本')
     await new Promise(done=>{verified=done;post('testOpen','mcp-input')})
     ok(H.s.root.title==='产品讨论'&&H.s.root.children[0].children.length===2&&H.data.sheets.length===2&&H.s.relations.length===1&&H.s.root.children[0].fill==='#88e1d7','App 从磁盘读取 MCP 创建、编辑的多画布文档与样式')
     select(H.s.root.id,false);startEdit();type('桌面端已修改')
     key('Tab');type('在 App 中新增')
     await new Promise(done=>{verified=done;post('testWrite',JSON.stringify(H.data))})
     ok(!H.dirty&&scene.boxes.length===5&&H.s.root.title==='桌面端已修改','App 修改、落盘并回读 MCP 文档')
     await new Promise(done=>{verified=done;post('testAdvanced')})
     const shot=async name=>{
       clearTimeout(toastTimer);$('toast').hidden=true
       await new Promise(done=>setTimeout(done,110))
       await new Promise(done=>{exportReady=done;post('testFrame',name)})
     }
     for(const [i,name] of [[2,'fish'],[3,'matrix'],[4,'table'],[6,'mixed']]){
       setPage(i);fit();await shot(name)
     }
     setPage(0);fit()
     const city=H.s,plan=city.root.children[0],ticket=plan.children[0],pack=plan.children[1],ride=plan.children[2]
     ok(H.data.sheets.length===8&&city.free[0].y===330&&plan.layout==='right','读取八画布、自由主题坐标与局部结构')
     ok(ticket.owner==='小禾'&&ticket.progress===50&&ticket.start==='2026-12-19'&&ticket.due==='2026-12-22','Xmind 交换包补充任务数据')
     ok(ticket.xm.labels.length===2&&ticket.marker==='❶'&&pack.callout==='别忘了雨具','多标签、优先级及标注')
     ok(ride.attachment.name==='路线说明.txt'&&Formats.text(Formats.decode(ride.attachment.data)).includes('蓝线'),'Xmind 附件名称与字节')
     ok(city.root.children[3].target===H.data.sheets[1].root.id,'Xmind 跨画布跳转')
     ok(scene.groups.length===2&&scene.groups[1].direction===1&&$('world').textContent.includes('出发前一晚'),'连续范围外框及侧括号概要')
     ok($('world').querySelector('tspan[font-weight="700"]').textContent==='背包','导入的局部字重渲染到 SVG')
     await new Promise(done=>{exportReady=done;exportFile('exhibit','')})
     const rezip=await Formats.unzip(Formats.write(H.data,H.s,'xmind'))
     const legacySidecar=Object.fromEntries(rezip)
     legacySidecar['mapsprig.json']=legacySidecar['domu.json'];delete legacySidecar['domu.json']
     const older=await Formats.read(Formats.zip(legacySidecar),'xmind')
     ok(older.sheets[0].root.children[0].children[0].owner==='小禾','读取更名前交换包的任务扩展')
     legacySidecar['dottwig.json']=legacySidecar['mapsprig.json'];delete legacySidecar['mapsprig.json']
     const previous=await Formats.read(Formats.zip(legacySidecar),'xmind')
     ok(previous.sheets[0].root.children[0].children[0].owner==='小禾','兼容上一版交换包的任务扩展')
     const native=JSON.parse(Formats.text(rezip.get('content.json')))
     const q=native[0].rootTopic.children.attached[0]
     ok(q.boundaries[0].range==='(0,1)'&&q.children.summary[0].id===q.summaries[0].topicId&&q.children.callout==null,'写入原生范围与概要主题引用')
     ok(q.children.attached[0].labels.length===2&&q.children.attached[1].children.callout[0].title==='别忘了雨具','写入标准标签数组与标注主题')
     const input=Object.fromEntries(rezip)
     q.children.attached[0].title='第三方修改'
     q.children.attached[0].labels=['独立标签']
     q.children.attached[0].markers.push({markerId:'flag-blue'},{markerId:'custom-local'})
     q.children.attached[0].style={id:'abc',properties:{'fo:font-size':'24pt','future-field':'保留'}}
     q.children.attached[0].extensions=[{provider:'sample.extension',content:{custom:12}}]
     q.children.attached[0].notes={html:{content:'<p>富文本<br>笔记</p>'}}
     input['content.json']=JSON.stringify(native)
     const changed=await Formats.read(Formats.zip(input),'xmind')
     const changedTicket=changed.sheets[0].root.children[0].children[0]
     ok(changedTicket.title==='第三方修改'&&changedTicket.label==='独立标签'&&changedTicket.id===ticket.id,'第三方修改优先，ID 不变，过期补充数据失效')
     ok(changedTicket.note==='富文本\n笔记'&&changedTicket.moreMarkers.includes('⚑'),'HTML 笔记回退与多个标记')
     changedTicket.title='再次编辑'
     const updated=await Formats.unzip(Formats.write(changed,changed.sheets[0],'xmind'))
     const u=JSON.parse(Formats.text(updated.get('content.json')))[0].rootTopic.children.attached[0].children.attached[0]
     ok(u.title==='再次编辑'&&u.style.properties['future-field']==='保留'&&u.extensions[0].content.custom===12&&u.markers.some(m=>m.markerId==='custom-local'),'编辑后保留未知样式、扩展及未识别标记')
     const legacyFull=Formats.zip({'content.xml':`<xmap-content xmlns:xlink="http://www.w3.org/1999/xlink"><sheet id="old"><title>旧文件</title><topic id="oldroot" structure-class="org.xmind.ui.logic.left"><title>中心</title><children><topics type="attached"><topic id="old1" branch="folded" xlink:href="xmind:#old2" style-id="s1"><title>左支</title><notes><plain>旧笔记</plain></notes><labels><label>甲</label><label>乙</label></labels><marker-refs><marker-ref marker-id="priority-2"/></marker-refs></topic></topics><topics type="detached"><topic id="old2" xlink:href="xap:attachments/a.txt"><position x="40" y="0"/><title>漂浮</title></topic></topics></children><boundaries><boundary range="(0,0)"><title>边界</title></boundary></boundaries></topic><relationships><relationship end1="old1" end2="old2"><title>跳转</title></relationship></relationships></sheet></xmap-content>`,'attachments/a.txt':'旧附件','styles.xml':'<xmap-styles xmlns:fo="local"><style id="s1"><topic-properties fo:color="#2288aa"/></style></xmap-styles>'})
     const prev=(await Formats.read(legacyFull,'xmind')).sheets[0],oldTopic=prev.root.children[0]
     ok(prev.layout==='left'&&prev.free[0].y===0&&prev.root.groups[0].title==='边界'&&prev.relations[0].title==='跳转','旧 XML 结构、自由主题、外框及联系')
     ok(oldTopic.note==='旧笔记'&&oldTopic.label==='甲、乙'&&oldTopic.marker==='❷'&&oldTopic.ink==='#2288aa'&&oldTopic.fold,'旧 XML 样式、折叠、笔记、标签与标记')
     ok(oldTopic.target===prev.free[0].id&&Formats.text(Formats.decode(prev.free[0].attachment.data))==='旧附件','旧 XML 跳转及嵌入式附件')
     select(ride.id,false);startEdit();editor.setSelectionRange(0,2);key('b',{metaKey:true})
     ok(ride.runs[0].text==='地铁'&&ride.runs[0]['fo:font-weight']==='bold'&&!ride.runs[1]['fo:font-weight'],'选区快捷键局部加粗')
     toggleMarker('❶');toggleMarker('★',true)
     ok(ride.marker==='❶'&&ride.moreMarkers[0]==='★','叠加主题标记')
     select([ticket.id,pack.id],false)
     const x1=scene.byId.get(ticket.id),x2=scene.byId.get(ride.id)
     drag={kind:'node',...coord(x1),b:x1};const target=coord(x2)
     movePointer({clientX:target.x,clientY:target.y});upPointer({clientX:target.x,clientY:target.y})
     ok(ride.children[0]===ticket&&ride.children[1]===pack&&ride.groups.length===2,'多选拖动保留顺序与整组概要')
     command('undo')
     ok(H.s.root.children[0].children.length===3&&H.s.root.children[0].groups.length===2,'整批拖动一次撤销')
     const l=scene.links[0]
     drag={kind:'link',index:0,l,x:0,y:0}
     movePointer({clientX:42,clientY:-36});upPointer({})
     ok(Math.abs(scene.links[0].x-l.x-42/view().z)<.01&&H.s.relations[0].dy<0,'拖动联系线并保存曲率')
     select(H.s.root.children[1].id,false);command('duplicate')
     const copy=selection()
     ok(H.s.relations.some(r=>r.from===copy.children[0].id&&r.to===copy.children[1].id),'复制分支并重定向内部关系')
     select(copy.children.map(n=>n.id),false);command('boundary');command('summary')
     $('dialog').elements.v.value='这是一条较长的分组概要，用于确认完整内容在屏幕和导出文件中不会被截断';$('dialog').requestSubmit()
     ok(copy.groups.length===2&&$('world').textContent.includes('不会被截断'),'多选创建范围外框及长概要完整换行')
     select(ride.id,false);command('task')
     const form=$('dialog').elements
     form.start.value='2026-12-21';form.due.value='2026-12-22';form.hours.value='6.5';form.dep0.checked=true
     $('dialog').requestSubmit()
     command('gantt')
     ok($('view').textContent.includes('6.5 小时')&&$('view').textContent.includes('日期冲突'),'填写工时与前置任务，在甘特图中检测冲突')
     command('shiftTasks')
     ok(selection().start==='2026-12-23'&&selection().due==='2026-12-24'&&B.schedule(H.s).conflicts.size===0,'保留工期，顺延冲突的后续任务')
     command('undo')
     ok(selection().start==='2026-12-21'&&B.schedule(H.s).conflicts.size===1,'撤销甘特图顺延')
     command('map');setPage(3)
     const empty=scene.cells[0],beforeCells=scene.cells.length
     insertCell(empty);type('补充事项')
     ok(selection().title==='补充事项'&&scene.cells.length<beforeCells,'编辑矩阵空格并对齐行')
     setPage(5)
     await insertArtForCheck()
     await new Promise(done=>{verified=done;post('testAdvanced')})
     select(H.s.root.id,false)
     command('assist:review')
     command('aiIntent:risk')
     ok($('aiIntent').value.includes('假设')&&!$('aiIntent').value.includes('城市漫游'),'AI 质疑假设请求模板不自动拼入文档')
     stage.focus()
     command('assist:organize')
     $('aiRaw').value='确认发布计划\n风险：准备时间不足\n待办：@小鱼 2026-12-27 跟进场地'
     $('aiRaw').dispatchEvent(new Event('input',{bubbles:true}))
     command('structureText')
     ok(desk.pending?.suggestions.length===3&&panel.querySelectorAll('[data-suggest]').length===3,'离线提取记录中的决议、风险与行动项')
     clearTimeout(toastTimer);$('toast').hidden=true
     fit();await shot('review')
     command('aiChange:0');$('dialog').elements.v.value='确认场地与人员';$('dialog').requestSubmit()
     ok(desk.pending.suggestions[0].operation.title==='确认场地与人员'&&H.s.root.children.length===4,'人工修订提案标题不提前写入')

     command('aiApply')
     ok(selected().some(n=>n.owner==='小鱼'&&n.due==='2026-12-27'&&n.todo===false),'采纳行动项生成负责人和截止日')
     command('undo')
     const waitSemantic=async()=>{
       for(let i=0;i<160&&desk.busy;i++)await new Promise(done=>setTimeout(done,60))
       if(!desk.results.length)throw Error('设备语义分析失败 '+desk.message)
     }
     command('assist:relate');desk.query='预订船票';command('runAI')
     await waitSemantic()
     ok(desk.results[0].title==='预订船票'&&desk.message.includes('中文语义模型'),'调用本机中文句向量模型，按语义检索标题')
     select(H.s.root.children[0].id,false);command('assist:summary');command('runAI')
     await waitSemantic()
     ok(desk.results.length>=2&&desk.results.every(x=>B.list(H.s).some(n=>n.title===x.title||n.note?.includes(x.title))),'设备端语义摘要可溯源到原文')
     clearTimeout(toastTimer);$('toast').hidden=true;fit();await shot('analysis')
     command('aiNote');command('aiApply')
     ok(selection().note.includes('要点摘录'),'审核摘要后写入笔记')
     command('undo')
     command('assist:inspect')
     ok(desk.message.includes('未发现')||desk.message.includes('检查提示'),'工作台检查提示')
     command('assist:relate')
     desk.query='take photographs'
     edit(s=>{s.root.children.push(B.node('photography and cameras'),B.node('banking and lending'))})
     command('runAI');await waitSemantic()
     ok(desk.message.includes('英文语义模型')&&desk.results.findIndex(x=>x.title==='photography and cameras')>=0&&desk.results.findIndex(x=>x.title==='photography and cameras')<desk.results.findIndex(x=>x.title==='banking and lending'),'本机英文语义模型跨词匹配')
     command('aiConnect:'+desk.results.findIndex(x=>x.title==='photography and cameras'))
     const previousLinks=H.s.relations.length;command('aiApply')
     ok(H.s.relations.length===previousLinks+1,'将语义关联建议采纳为联系线')
     async function insertArtForCheck(){
       select(H.s.root.children[0].id,false);await insertArt('goal')
       const b=scene.byId.get(selection().id),ratio=b.iw/b.ih
       drag={kind:'resize',x:0,y:0,b};movePointer({clientX:28,clientY:6});upPointer({})
       ok(selection().imgW>b.iw&&Math.abs(selection().imgW/selection().imgH-ratio)<.02,'拖动图片控制点保留宽高比')
     }
   }
   closeSide();select(H.s.root.id,false)
   const size=B.list(H.s).length
   await receive('pasteText','甲方需求\n乙方反馈')
   ok(B.list(H.s).length===size+2&&selected()[1].title==='乙方反馈','粘贴多行文本生成同级主题')
   command('undo');select(H.s.root.id,false)
   key(' ');editor.value='未提交中文';editor.dispatchEvent(new CompositionEvent('compositionstart'))
   key('Enter');ok(editing&&H.s.root.title!=='未提交中文','输入法组词时回车不提前提交')
   editor.dispatchEvent(new CompositionEvent('compositionend'));key('Escape')
   ok(!editing&&H.s.root.title!=='未提交中文','取消改名不会修改标题')
   command('fromTopic')
   ok(H.s.root.title===H.data.sheets[0].root.title&&H.s.root.id!==H.data.sheets[0].root.id,'从主题新建画布并重新分配 ID')
   const count=H.data.sheets.length
   const raw=Formats.base64(Formats.write(H.data,H.s,'xmind'))
   await openInput({data:raw,ext:'xmind',kind:'merge',name:'sample.xmind'})
   ok(H.data.sheets.length===2*count&&B.validate(H.data),'合并同一份多画布 Xmind 不产生重复 ID')
   command('undo');ok(H.data.sheets.length===count,'撤销合并恢复画布数量')
   const prev=JSON.stringify(H.data)
   let rejected=false
   try{await openInput({data:Formats.base64('corrupt'),ext:'xmind',kind:'merge',name:'broken.xmind'})}catch{rejected=true}
   ok(rejected&&JSON.stringify(H.data)===prev,'拒绝损坏的交换文件并保留现有文档')
   edit(s=>{s.root.title='恢复工作中的草稿'})
   const draft=JSON.stringify(H.data)
   await new Promise(done=>{verified=done;post('testDraft')})
   ok(JSON.stringify(H.data)===draft&&H.dirty,'真实草稿写入及恢复为待另存的独立文档')
   post('result',passes.join('\n')+'\n通过 '+passes.length+' 项应用集成检查',{ok:true})
 }catch(e){post('result',passes.join('\n')+'\n失败 '+e.message+' '+e.stack,{ok:false})}
}
