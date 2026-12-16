'use strict'
// Exchange data only. We never evaluate markup or follow links while reading a document.
const XmindIO=(()=>{
 const B=Branch
 const structures={map:'map.clockwise',left:'logic.left',right:'logic.right',brace:'brace.right',org:'org-chart.down',up:'org-chart.up',tree:'tree.right',time:'timeline.vertical',timeline:'timeline.horizontal',fish:'fishbone.rightHead',table:'tree-table.right',matrix:'matrix',grid:'grid'}
 const layouts=Object.fromEntries(Object.entries(structures).map(([k,v])=>[v,k]))
 Object.assign(layouts,{'map.anti-clockwise':'map','map.unbalanced':'map','map.floating':'map','tree.left':'tree','timeline.horizontal.top':'timeline','timeline.horizontal.bottom':'timeline','timeline.vertical.left':'time','timeline.vertical.right':'time','brace.left':'brace','tree-table.left':'table','fishbone.leftHead':'fish','fishbone.left-head':'fish','fishbone.right-head':'fish','org-chart':'org','matrix.row':'matrix','matrix.column':'matrix'})
 const classFor=value=>'org.xmind.ui.'+structures[value]
 const layoutFor=cls=>layouts[String(cls).replace(/^org\.xmind\.ui\./,'')]
 const colors={'svg:fill':'fill','fo:color':'ink','line-color':'color','border-line-color':'borderColor'}
 const shapes={roundedRect:'round',noBorder:'plain',ellipse:'ellipse',rect:'square',underline:'underline',pill:'pill'}
 const fonts={'黑体':'Heiti SC','宋体':'Songti SC','楷体':'Kaiti SC','圆体':'Yuanti SC','等宽':'Menlo'}
 const sheetFields='layout palette theme line curve arrows dots notes uniform loose compact mono dash numbers follow watermark font zones bg columns'.split(' ')
 const nodeFields='side hue offsetX offsetY width layout font shape curve owner hours dependsOn start due progress todo equation marker moreMarkers label linkCard summary boundary callout'.split(' ')
 const pick=(x,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(x,k)).map(k=>[k,x[k]]))
 const trim=(x,keys)=>Object.fromEntries(Object.entries(x||{}).filter(([k])=>!keys.includes(k)))
 const content=v=>typeof v==='string'?v:v?.content
 const markers={'★':'star-red','⚑':'flag-red','🚩':'flag-red','✓':'symbol-right','✗':'symbol-wrong','?':'symbol-question','!':'symbol-exclam'}
 const priority=[...'❶❷❸❹❺❻❼❽❾']
 const markerId=v=>priority.includes(v)?'priority-'+(priority.indexOf(v)+1):markers[v]
 const markerText=v=>/^priority-[1-9]$/.test(v)?priority[+v.at(-1)-1]:v?.startsWith('star-')?'★':v?.startsWith('flag-')?'⚑':Object.keys(markers).find(k=>markers[k]===v)
 const progressIds=['task-start','task-1oct','task-quarter','task-3oct','task-half','task-5oct','task-3quar','task-7oct','task-done']
 const tick=[0,12,25,37,50,62,75,87,100]
 const asArray=a=>Array.isArray(a)?a:[]
 const pathOf=s=>String(s||'').replace(/^(xap:|xap:\/\/)/i,'').replace(/^\/+/,'')
 const safeName=v=>String(v).split(/[/\\]/).at(-1).replace(/[\u0000-\u001f:]/g,'_').slice(0,180)||L('附件')
 const localId=v=>typeof v==='string'&&/^[-.\w]{1,120}$/.test(v)
 function resource(files,href){
   let key=pathOf(href)
   if(!files.has(key))try{key=decodeURIComponent(key)}catch{}
   return files.get(key)
 }
 function readNote(notes){
   const plain=content(notes?.plain)
   if(plain!=null)return String(plain)
   const rich=content(notes?.html)||content(notes?.realHTML)
   if(typeof rich!=='string')return ''
   return rich.replace(/<br\s*\/?>|<\/p>/gi,'\n').replace(/<[^>]*>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&').trim()
 }
 function readStyle(n,p){
   for(const [key,k] of Object.entries(colors)){
     let c=p[key];if(/^#[0-9a-f]{6}(?:ff)?$/i.test(c))n[k]=c.slice(0,7)
   }
   const size=parseFloat(p['fo:font-size'])
   if(size>0&&size<=68)n.fontSize=size
   if(p['fo:font-weight'])n.bold=p['fo:font-weight']==='bold'||+p['fo:font-weight']>=600
   if(p['fo:font-style']==='italic')n.italic=true
   if(String(p['fo:text-decoration']).includes('underline'))n.underline=true
   if(String(p['fo:text-decoration']).includes('line-through'))n.strike=true
   if(p['fo:text-align'])n.align=p['fo:text-align']
   if(parseFloat(p['border-line-width'])>0)n.border=Math.min(8,parseFloat(p['border-line-width']))
   if(p['shape-class'])n.shape=shapes[String(p['shape-class']).split('.').at(-1)]
   if(p['fo:font-family'])n.font=Object.keys(fonts).find(k=>fonts[k]===p['fo:font-family'])
   const w=parseFloat(p['width']||p['fo:width'])
   if(w>10&&w<1600)n.width=w
 }
 function writeStyle(n){
   const old=n.xm?.style||{},props={...old.properties},was={}
   readStyle(was,props)
   const style=(key,k,val)=>{if(was[k]!==n[k]){if(val==null)delete props[key];else props[key]=val}}
   for(const [key,k] of Object.entries(colors))style(key,k,n[k])
   style('border-line-width','border',n.border?n.border+'pt':null)
   style('fo:font-size','fontSize',n.fontSize?n.fontSize+'pt':null)
   style('fo:font-weight','bold',n.bold==null?null:n.bold?'bold':'normal')
   style('fo:font-style','italic',n.italic?'italic':null)
   if(!!was.strike!==!!n.strike||!!was.underline!==!!n.underline){
     if(n.strike||n.underline)props['fo:text-decoration']=n.strike?'line-through':'underline'
     else delete props['fo:text-decoration']
   }
   style('fo:text-align','align',n.align)
   style('fo:font-family','font',fonts[n.font])
   style('shape-class','shape',n.shape?'org.xmind.topicShape.'+(n.shape==='pill'?'roundedRect':Object.keys(shapes).find(k=>shapes[k]===n.shape)||'roundedRect'):null)
   if(Object.keys(props).length)return {...old,id:old.id||B.id(),properties:props}
 }
 function legacy(files,parseXML){
   const doc=parseXML(Formats.text(files.get('content.xml')))
   const children=(el,tag)=>Array.from(el?.children||[]).filter(x=>x.localName===tag)
   const one=(el,tag)=>children(el,tag)[0]
   const attr=(el,k)=>el?.getAttribute(k)||undefined
   const styleMap=new Map()
   if(files.has('styles.xml')){
     const styles=parseXML(Formats.text(files.get('styles.xml')))
     for(const el of styles.getElementsByTagNameNS('*','style')){
       const props=one(el,'topic-properties')
       if(props)styleMap.set(attr(el,'id'),{id:attr(el,'id'),properties:Object.fromEntries([...props.attributes].map(a=>[a.name,a.value]))})
     }
   }
   const basic=el=>({id:attr(el,'id'),title:one(el,'title')?.textContent})
   const list=(el,tag)=>children(one(el,tag+'s'),tag)
   function topic(el){
     if(!el)throw Error(L('旧版文档缺少主题。'))
     const img=one(el,'img'),pos=one(el,'position'),note=one(el,'notes')
     const t={...basic(el),branch:attr(el,'branch'),structureClass:attr(el,'structure-class'),style:styleMap.get(attr(el,'style-id')),
       href:attr(el,'xlink:href')||attr(el,'href'),children:{},
       labels:list(el,'label').map(v=>v.textContent),markers:list(el,'marker-ref').map(v=>({markerId:attr(v,'marker-id')})),
       boundaries:children(one(el,'boundaries'),'boundary').map(v=>({...basic(v),range:attr(v,'range')})),
       summaries:children(one(el,'summaries'),'summary').map(v=>({...basic(v),topicId:attr(v,'topic-id'),range:attr(v,'range')}))}
     if(note)t.notes={plain:{content:one(note,'plain')?.textContent||one(note,'html')?.textContent||''}}
     if(img)t.image={src:attr(img,'xhtml:src')||attr(img,'src'),width:parseFloat(attr(img,'svg:width')||attr(img,'width')),height:parseFloat(attr(img,'svg:height')||attr(img,'height'))}
     if(pos)t.position={x:+attr(pos,'x'),y:+attr(pos,'y')}
     for(const g of children(one(el,'children'),'topics')){
       const type=attr(g,'type')||'attached'
       if(['attached','detached','summary','callout'].includes(type))(t.children[type]??=[]).push(...children(g,'topic').map(topic))
     }
     return t
   }
   return children(doc.documentElement,'sheet').map(el=>({...basic(el),rootTopic:topic(one(el,'topic')),relationships:
     children(one(el,'relationships'),'relationship').map(r=>({...basic(r),end1Id:attr(r,'end1'),end2Id:attr(r,'end2')}))}))
 }
 function read(files,parseXML,hash){
   const get=k=>JSON.parse(Formats.text(files.get(k)))
   if(!files.has('content.json')&&!files.has('content.xml'))throw Error(L('缺少导图数据。'))
   const raw=files.has('content.json')?get('content.json'):legacy(files,parseXML)
   if(!Array.isArray(raw)||!raw.length)throw Error(L('没有找到可读的画布。'))
   let meta={}
   try{if(files.has('domu.json'))meta=get('domu.json');else if(files.has('dottwig.json'))meta=get('dottwig.json');else if(files.has('mapsprig.json'))meta=get('mapsprig.json')}catch{}
   const used=new Set(),book=B.book(),refs=[],globalIds=new Map()
   function id(v){const key=localId(v)&&!used.has(v)?v:B.id();used.add(key);return key}
   let count=0
   book.sheets=raw.map((x,i)=>{
     const s=B.sheet(i+1,true),ids=new Map(),supp=meta?.sheets?.[i]
     const exact=supp?.digest===hash(JSON.stringify(x))&&supp?.id===x.id
     s.id=id(x.id);s.name=String(x.title||s.name)
     s.layout=layoutFor(x.rootTopic?.structureClass)||'map'
     const bg=x.style?.properties?.['svg:fill']
     if(/^#[\da-f]{6}$/i.test(bg))s.bg=bg
     s.xm=trim(x,['title','id','rootTopic','relationships'])
     if(exact)Object.assign(s,pick(supp.settings||{},sheetFields))
     function topic(t,d=0){
       if(!t||d>160||++count>30000)throw Error(L('主题数或层级超出限制。'))
       const title=t.title??asArray(t.titleAttributed).map(a=>a.text).join('')
       const n=B.node(String(title??L('主题')),{id:id(t.id)})
       if(t.id){ids.set(t.id,n.id);if(!globalIds.has(t.id))globalIds.set(t.id,n.id)}
       const xm=n.xm={extra:trim(t,['id','title','class','children','shape','position','branch','structureClass','boundaries','summaries','markers','notes','labels','href','image','style','titleAttributed']),style:t.style,structure:t.structureClass}
       const kinds=t.children||{}
       xm.kinds=trim(kinds,['attached','detached','callout','summary'])
       const attr=asArray(t.titleAttributed)
       if(attr.length&&attr.map(a=>a.text).join('')===n.title)n.runs=attr
       readStyle(n,t.style?.properties||{})
       if(d&&layoutFor(t.structureClass))n.layout=layoutFor(t.structureClass)
       if(t.branch==='folded')n.fold=true
       if(t.notes){n.note=readNote(t.notes);if(Object.keys(t.notes).some(k=>k!=='plain'))xm.notes=t.notes}
       if(t.labels?.length){xm.labels=asArray(t.labels).map(String);n.label=xm.labels.join('、')}
       let href=typeof t.href==='string'?t.href:''
       if(/^xmind:#/.test(href))refs.push([n,href.slice(7),ids])
       else if(/^xap:/.test(href)){
         const data=resource(files,href)
         if(data)n.attachment={name:safeName(t.attachment?.name||t.attachmentName||href),data:Formats.base64(data)}
         else xm.href=href
       }else if(href)n.link=href
       const marks=xm.markers=asArray(t.markers).filter(m=>typeof m?.markerId==='string')
       for(const {markerId:m} of marks){
         if(m.startsWith('task-')){
           n.todo=m==='task-done'
           const progress=m.match(/^task-([1-7])(?:[/-]8|oct)?$/)
           if(progress)n.progress=tick[+progress[1]]
           else if(progressIds.includes(m))n.progress=tick[progressIds.indexOf(m)]
         }else if(markerText(m))n.marker??=markerText(m)
       }
       const other=marks.map(m=>markerText(m.markerId)).filter(Boolean).slice(1)
       if(other.length)n.moreMarkers=xm.moreMarkers=other
       if(n.marker)xm.marker=n.marker
       if(n.todo!=null){xm.todo=n.todo;xm.progress=n.progress}
       if(t.image?.src){
         const path=pathOf(t.image.src),img=resource(files,path)
         const ext=path.split('.').at(-1).toLowerCase().replace(/^jpg$/,'jpeg')
         const type=img?.[0]===137?'png':img?.[0]===255?'jpeg':img?.[0]===71?'gif':ext
         if(img?.length&&['png','jpeg','webp','gif'].includes(type)){
           n.image='data:image/'+type+';base64,'+Formats.base64(img)
           n.imgW=parseFloat(t.image.width)||140;n.imgH=parseFloat(t.image.height)||100
           xm.image=trim(t.image,['src','width','height'])
         }
       }
       const calls=asArray(kinds.callout)
       if(calls.length){n.callout=String(calls[0].title||'');xm.callouts=calls}
       n.children=asArray(kinds.attached).map(c=>topic(c,d+1))
       for(const [kind,groups] of [['boundary',t.boundaries],['summary',t.summaries]]){
         for(const g of asArray(groups)){
           const range=String(g.range).match(/(\d+)\s*,\s*(\d+)/)
           if(!range)continue
           const nodes=n.children.slice(+range[1],+range[2]+1)
           if(!nodes.length)continue
           const label=asArray(kinds.summary).find(k=>k.id===g.topicId)
           const title=String(label?.title??g.title??'')
           ;(n.groups??=[]).push({kind,members:nodes.map(k=>k.id),title,xm:g,topic:label})
         }
       }
       const settings=exact&&Object.hasOwn(supp.nodes||{},t.id)?supp.nodes[t.id]:null
       if(settings){
         if(settings.defaults)xm.defaults=settings.defaults
         for(const k of ['color','fill','shape'])if(asArray(settings.defaults).includes(k))delete n[k]
         Object.assign(n,pick(settings,nodeFields))
         for(const key of ['attachment','audio'])if(settings[key]){
           const bytes=resource(files,settings[key].src)
           if(bytes)n[key]={name:safeName(settings[key].name),data:Formats.base64(bytes)}
         }
         if(settings.link)n.link=settings.link
         if(settings.target)refs.push([n,settings.target,ids])
         if(n.groups)n.groups=n.groups.filter(g=>!supp.generated?.includes(g.xm.id))
       }
       return n
     }
     s.root=topic(x.rootTopic)
     const right=asArray(x.rootTopic.extensions).find(e=>e.provider?.includes('unbalanced'))?.content
     let split=Number(right?.['right-number']??right?.rightNumber??asArray(right).find(e=>e.name==='right-number')?.content)
     if(!Number.isInteger(split))split=Math.ceil(s.root.children.length/2)
     s.root.children.forEach((n,j)=>{n.side??=j<split?1:-1;n.hue??=j})
     s.free=asArray(x.rootTopic.children?.detached).map((t,j)=>Object.assign(topic(t,1),{x:Number(t.position?.x)||0,y:Number.isFinite(+t.position?.y)?+t.position.y:170+j*70}))
     s.relations=asArray(x.relationships).map((r,j)=>({from:ids.get(r.end1Id),to:ids.get(r.end2Id),title:String(r.title||''),xm:trim(r,['end1Id','end2Id','title']),...(exact?pick(supp.links?.[j]||{},['dx','dy','color','dash','arrow']):{})})).filter(r=>r.from&&r.to)
     return s
   })
   refs.forEach(([n,id,ids])=>{n.target=ids.get(id)||globalIds.get(id);if(!n.target)n.xm.href='xmind:#'+id})
   return book
 }
 function write(book,hash){
   const files={},sheets=[]
   const data=book.sheets.map(s=>{
     const info={id:s.id,settings:pick(s,sheetFields),nodes:Object.create(null),generated:[],links:[]}
     sheets.push(info)
     function topic(n,isRoot=false){
       const xm=n.xm||{},children={...xm.kinds},t={...xm.extra,id:n.id,class:'topic',title:n.title}
       const settings=info.nodes[n.id]=pick(n,nodeFields)
       const layout=isRoot?s.layout:n.layout
       if(layout)t.structureClass=layoutFor(xm.structure)===layout||(!layoutFor(xm.structure)&&layout==='map'&&xm.structure)?xm.structure:classFor(layout)
       else if(xm.structure&&!layoutFor(xm.structure))t.structureClass=xm.structure
       if(n.runs?.map(a=>a.text).join('')===n.title)t.titleAttributed=n.runs
       const primary=s.root.children.indexOf(n)
       const palette=s.palette||B.colors[s.theme]
       let display=n
       if((!n.xm||n.xm.defaults)&&primary>=0){
         const accent=n.color||palette[s.mono?0:Math.abs(Math.floor(n.hue??primary))%palette.length]
         display={fill:accent,color:accent,shape:'round',...n}
         settings.defaults=['color','fill','shape'].filter(k=>!n[k])
       }
       const style=writeStyle(display)
       if(style)t.style=style
       if(n.children.length)children.attached=n.children.map(c=>topic(c))
       if(n.fold)t.branch='folded'
       if(n.note)t.notes=readNote(xm.notes)===n.note?xm.notes:{plain:{content:n.note}}
       if(n.label)t.labels=xm.labels?.join('、')===n.label?xm.labels:n.label.split(/[、,，]/).map(v=>v.trim()).filter(Boolean)
       if(n.link)t.href=n.link
       else if(xm.href)t.href=xm.href
       if(n.target)t.href='xmind:#'+n.target
       let marks=asArray(xm.markers)
       if(xm.marker!==n.marker||JSON.stringify(xm.moreMarkers)!==JSON.stringify(n.moreMarkers)){
         marks=marks.filter(m=>!markerText(m.markerId))
         for(const m of [n.marker,...(n.moreMarkers||[])])if(markerId(m))marks.push({markerId:markerId(m)})
       }
       if(xm.todo!==n.todo||xm.progress!==n.progress){
         marks=marks.filter(m=>!m.markerId.startsWith('task-'))
         if(n.todo!=null)marks.push({markerId:n.todo?'task-done':n.progress?progressIds[Math.min(7,Math.max(1,Math.round(n.progress/12.5)))]:'task-start'})
       }
       if(marks.length)t.markers=marks
       if(n.image){
         const [head,raw]=n.image.split(','),path='resources/'+n.id+'.'+head.slice(11,-7)
         files[path]=Formats.decode(raw);t.image={...xm.image,src:'xap:'+path,width:n.imgW,height:n.imgH}
       }
       for(const key of ['attachment','audio'])if(n[key]){
         const name=safeName(n[key].name),path='attachments/'+n.id+'-'+key+'-'+name
         files[path]=Formats.decode(n[key].data)
         settings[key]={src:path,name}
         if(key==='attachment'){
           if(n.link)settings.link=n.link
           if(n.target)settings.target=n.target
           t.href='xap:'+path;t.attachmentName=name
         }
       }
       if(n.callout){
         const [first,...rest]=xm.callouts||[]
         children.callout=[{id:B.id(),class:'topic',...first,title:n.callout},...rest]
       }
       const add=(kind,i,j,title,g)=>{
         const obj={id:B.id(),class:kind,...g?.xm,range:'('+i+','+j+')'}
         if(!g)info.generated.push(obj.id)
         if(kind==='boundary'){
           if(title)obj.title=title;else delete obj.title
           ;(t.boundaries??=[]).push(obj)
         }else{
           const label={id:B.id(),class:'topic',...g?.topic,title}
           obj.topicId=label.id
           ;(children.summary??=[]).push(label)
           ;(t.summaries??=[]).push(obj)
         }
       }
       n.children.forEach((c,i)=>{
         if(c.boundary)add('boundary',i,i,'')
         if(c.summary)add('summary',i,i,c.summary)
       })
       for(const g of n.groups||[]){
         const index=g.members.map(id=>n.children.findIndex(c=>c.id===id)).filter(i=>i>=0).sort((a,b)=>a-b)
         if(index.length)add(g.kind,index[0],index.at(-1),g.title,g)
       }
       if(Object.keys(children).length)t.children=children
       return t
     }
     const rootTopic=topic(s.root,true)
     if(s.free.length){rootTopic.children??={};rootTopic.children.detached=s.free.map(n=>({...topic(n),position:{x:n.x,y:n.y}}))}
     const sheet={...s.xm,id:s.id,class:'sheet',title:s.name,rootTopic,relationships:s.relations.map(r=>{
       info.links.push(pick(r,['dx','dy','color','dash','arrow']))
       return {class:'relationship',id:B.id(),...r.xm,end1Id:r.from,end2Id:r.to,title:r.title}
     })}
     if(s.bg!=='#ffffff'||sheet.style?.properties?.['svg:fill'])sheet.style={id:B.id(),...sheet.style,properties:{...sheet.style?.properties,'svg:fill':s.bg}}
     info.digest=hash(JSON.stringify(sheet))
     return sheet
   })
   files['content.json']=JSON.stringify(data)
   files['metadata.json']=JSON.stringify({creator:{name:'Domu',version:'1.3.0'},activeSheetId:data[0].id})
   files['domu.json']=JSON.stringify({version:1,sheets})
   files['manifest.json']=JSON.stringify({'file-entries':Object.fromEntries(Object.keys(files).map(k=>[k,{}]))})
   return Formats.zip(files)
 }
 return {read,write,markerText}
})()
