'use strict'
const Office=(()=>{
 const xml=Diagram.xml
 const base='http://schemas.openxmlformats.org/',r=base+'officeDocument/2006/relationships'
 const type='application/vnd.openxmlformats-officedocument.'
 const prolog='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
 const rels=items=>prolog+`<Relationships xmlns="${base}package/2006/relationships">${items.map(([k,v],i)=>`<Relationship Id="rId${i+1}" Type="${r}/${k}" Target="${v}"/>`).join('')}</Relationships>`
 function write(s,ext){
   const files={},types=[]
   function part(name,t,xml){files[name]=prolog+xml;types.push(`<Override PartName="/${name}" ContentType="${type+t}+xml"/>`)}
   const rows=[...Branch.index(s).values()]
   let root
   if(ext==='docx'){
     root='word/document.xml'
     const ns=base+'wordprocessingml/2006/main'
     const body=rows.map(({n,d})=>`<w:p><w:pPr><w:pStyle w:val="Heading${Math.min(d+1,9)}"/></w:pPr><w:r><w:t xml:space="preserve">${xml(n.title)}</w:t></w:r></w:p>`).join('')
     part(root,'wordprocessingml.document.main',`<w:document xmlns:w="${ns}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>`)
     part('word/styles.xml','wordprocessingml.styles',`<w:styles xmlns:w="${ns}">${Array.from({length:9},(_,i)=>`<w:style w:type="paragraph" w:styleId="Heading${i+1}"><w:name w:val="heading ${i+1}"/><w:pPr><w:spacing w:before="180" w:after="120"/><w:ind w:left="${i*280}"/><w:outlineLvl w:val="${i}"/></w:pPr><w:rPr>${i<2?'<w:b/>':''}<w:color w:val="${i===1?'326195':'202636'}"/><w:sz w:val="${[40,32,26][i]||22}"/></w:rPr></w:style>`).join('')}</w:styles>`)
     files['word/_rels/document.xml.rels']=rels([['styles','styles.xml']])
   }else if(ext==='xlsx'||ext==='tasks'){
     root='xl/workbook.xml'
     const ns=base+'spreadsheetml/2006/main'
     let values=[[L('层级'),L('主题'),L('上级'),L('标签'),L('笔记'),L('负责人'),L('开始'),L('截止'),L('进度'),L('完成'),L('预计工时'),L('前置任务')],...rows.filter(({n})=>ext!=='tasks'||n.todo!=null||n.due).map(({n,d,p})=>[d+1,n.title,p?.title,n.label,n.note,n.owner,n.start,n.due,n.progress==null?'':n.progress+'%',n.todo==null?'':n.todo?L('是'):L('否'),n.hours??'',(n.dependsOn||[]).map(k=>rows.find(t=>t.n.id===k)?.n.title).join('、')])]
     part(root,'spreadsheetml.sheet.main',`<workbook xmlns="${ns}" xmlns:r="${r}"><sheets><sheet name="${ext==='tasks'?L('任务'):L('导图')}" sheetId="1" r:id="rId1"/></sheets></workbook>`)
     files['xl/_rels/workbook.xml.rels']=rels([['worksheet','worksheets/sheet1.xml']])
     part('xl/worksheets/sheet1.xml','spreadsheetml.worksheet',`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="8" customWidth="1"/><col min="2" max="5" width="30" customWidth="1"/><col min="6" max="12" width="16" customWidth="1"/></cols><sheetData>${values.map((row,i)=>`<row r="${i+1}">${row.map((v,j)=>`<c r="${String.fromCharCode(65+j)}${i+1}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:L${values.length}"/></worksheet>`)
   }else if(ext==='pptx'){
     root='ppt/presentation.xml'
     const p=base+'presentationml/2006/main',a=base+'drawingml/2006/main'
     const ns=`xmlns:p="${p}" xmlns:a="${a}" xmlns:r="${r}"`
     const group='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>'
     const slides=rows.filter(({n,d})=>!d||n.children.length||d===1)
     const path='ppt/slides/'
     part(root,'presentationml.presentation.main',`<p:presentation ${ns}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_,i)=>`<p:sldId id="${i+256}" r:id="rId${i+2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`)
     files['ppt/_rels/presentation.xml.rels']=rels([['slideMaster','slideMasters/slideMaster1.xml'],...slides.map((_,i)=>['slide','slides/slide'+(i+1)+'.xml'])])
     part('ppt/slideMasters/slideMaster1.xml','presentationml.slideMaster',`<p:sldMaster ${ns}><p:cSld><p:spTree>${group}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`)
     files['ppt/slideMasters/_rels/slideMaster1.xml.rels']=rels([['slideLayout','../slideLayouts/slideLayout1.xml'],['theme','../theme/theme1.xml']])
     const colors=['191E2A','FFFFFF','304055','F5F8FC','4477B3','EF624D','50AB92','8F75D6','FFA16B','37AFCF','3366EE','8833CC']
     let solid='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
     part('ppt/theme/theme1.xml','theme',`<a:theme xmlns:a="${a}" name="Branch"><a:themeElements><a:clrScheme name="Branch">${['dk1','lt1','dk2','lt2','accent1','accent2','accent3','accent4','accent5','accent6','hlink','folHlink'].map((k,i)=>`<a:${k}><a:srgbClr val="${colors[i]}"/></a:${k}>`).join('')}</a:clrScheme><a:fontScheme name="System">${['majorFont','minorFont'].map(k=>`<a:${k}><a:latin typeface="Arial"/><a:ea typeface="PingFang SC"/><a:cs typeface="Arial"/></a:${k}>`).join('')}</a:fontScheme><a:fmtScheme name="Simple"><a:fillStyleLst>${solid.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${('<a:ln>'+solid+'</a:ln>').repeat(3)}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${solid.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`)
     part('ppt/slideLayouts/slideLayout1.xml','presentationml.slideLayout',`<p:sldLayout ${ns} type="blank"><p:cSld name="${L('空白')}"><p:spTree>${group}</p:spTree></p:cSld></p:sldLayout>`)
     files['ppt/slideLayouts/_rels/slideLayout1.xml.rels']=rels([['slideMaster','../slideMasters/slideMaster1.xml']])
     const shape=(id,y,h,lines,size,color)=>`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="900000" y="${y}"/><a:ext cx="10300000" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr><a:normAutofit/></a:bodyPr><a:lstStyle/>${lines.map(t=>`<a:p><a:r><a:rPr lang="zh-CN" sz="${size}" b="${id===2?1:0}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:rPr><a:t>${xml(t)}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`
     slides.forEach(({n},i)=>{
       let body=n.children.map(c=>'•  '+c.title)
       part(path+'slide'+(i+1)+'.xml','presentationml.slide',`<p:sld ${ns}><p:cSld><p:spTree>${group}${shape(2,900000,1500000,[n.title],3600,'202A45')}${shape(3,2550000,3600000,body.length?body:[n.note||' '],2100,'354E72')}${shape(4,380000,360000,[s.name+'    /    '+(i+1)],1200,'5474B9')}</p:spTree></p:cSld></p:sld>`)
       files[path+'_rels/slide'+(i+1)+'.xml.rels']=rels([['slideLayout','../slideLayouts/slideLayout1.xml']])
     })
   }else throw Error(L('未识别的导出格式。'))
   files['_rels/.rels']=rels([['officeDocument',root]])
   files['[Content_Types].xml']=prolog+`<Types xmlns="${base}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${types.join('')}</Types>`
   return Formats.zip(files)
 }
 return {write}
})()
