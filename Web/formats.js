'use strict'
const Formats=(()=>{
 const e=new TextEncoder(),dec=new TextDecoder(),bytes=s=>typeof s==='string'?e.encode(s):s,text=b=>dec.decode(b)
 const xml=Diagram.xml,B=Branch
 function base64(data){const a=bytes(data);let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s)}
 const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const crcTable=Array.from({length:256},(_,v)=>{for(let i=0;i<8;i++)v=(v&1)?(0xedb88320^(v>>>1)):v>>>1;return v})
 function crc(a){let c=-1;for(let x of a)c=crcTable[(c^x)&255]^(c>>>8);return (c^-1)>>>0}
 function zip(entries){
   const chunks=[],center=[];let offset=0,total=0
   function head(...fields){
     let a=[];for(let x of fields){
       if(typeof x==='object'){a.push(...x);continue}
       let n=typeof x==='string'?+x:x
       a.push(n&255,n>>>8&255)
       if(typeof x==='string')a.push(n>>>16&255,n>>>24&255)
     }
     return Uint8Array.from(a)
   }
   for(const [key,value] of Object.entries(entries)){
     const name=bytes(key),a=bytes(value),parts=[20,2048,0,0,33,''+crc(a),''+a.length,''+a.length,name.length,0]
     const local=head('0x04034b50',...parts,name)
     chunks.push(local,a);center.push(head('0x02014b50',20,...parts,0,0,0,'0',''+offset,name))
     offset+=local.length+a.length
   }
   total=center.reduce((n,a)=>n+a.length,0)
   let end=head('0x06054b50',0,0,center.length,center.length,''+total,''+offset,0)
   const out=new Uint8Array(offset+total+end.length)
   offset=0
   for(const a of [...chunks,...center,end]){out.set(a,offset);offset+=a.length}
   return out
 }
 async function unzip(a){
    const v=new DataView(a.buffer,a.byteOffset,a.length),u=i=>v.getUint16(i,true),w=i=>v.getUint32(i,true)
    let end=a.length-22
    while(end>=Math.max(0,a.length-65557)&&w(end)!==0x06054b50)end--
    if(end<0||w(end)!==0x06054b50)throw Error(L('未识别的 ZIP 文档。'))
    let p=w(end+16),entries=new Map(),sum=0
    for(let i=0;i<u(end+10);i++){
      if(w(p)!==0x02014b50)throw Error(L('压缩包目录损坏。'))
      const off=w(p+42),start=off+30+u(off+26)+u(off+28),len=w(p+20),n=w(p+24),method=u(p+10)
      const name=text(a.subarray(p+46,p+46+u(p+28)))
      if(w(off)!==0x04034b50||start+len>a.length)throw Error(L('压缩条目位置无效。'))
      if(u(p+8)&1)throw Error(L('无法导入加密的交换文件。'))
      let data=a.subarray(start,start+len)
      let check=w(p+16)
      p+=46+u(p+28)+u(p+30)+u(p+32)
      if(!/^(content\.json|content\.xml|word\/document\.xml|styles\.xml|(?:mapsprig|dottwig|domu)\.json|(?:resources|attachments)\/.+|(.+\/)?text\.(md|markdown|txt))$/i.test(name))continue
      if(entries.has(name)||name.split('/').includes('..'))throw Error(L('压缩条目重名或路径非法。'))
      if((sum+=n)>96*1024*1024||entries.size>4000)throw Error(L('解压后的内容过大。'))
      if(method===8){
        const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
        let result=new Uint8Array(n),j=0
        while(true){const {value,done}=await stream.read();if(done)break;if(j+value.length>n){await stream.cancel();throw Error(L('压缩内容长度异常。'))}result.set(value,j);j+=value.length}
        if(j!==n)throw Error(L("解压长度不匹配。"))
        data=result
      }else if(method!==0)throw Error(L('暂不支持这种压缩算法。'))
      if(data.length!==n||crc(data)!==check)throw Error(L('压缩包内容校验失败。'))
      entries.set(name,data)
    }
    return entries
 }
 function parseXML(raw){
   if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error(L('无法导入含自定义实体的 XML。'))
   const doc=new DOMParser().parseFromString(raw,'application/xml')
   if(doc.querySelector('parsererror'))throw Error(L('XML 格式错误。'))
   return doc
 }
 function fromLines(lines,name=L('导入')){
   let s=B.sheet(1,true),stack=[],roots=[]
   for(const [d,title,extra] of lines){
     if(!title.trim())continue
     const n=B.node(title.trim(),extra)
     while(stack.length&&stack.at(-1).depth>=d)stack.pop()
     if(stack.length)stack.at(-1).n.children.push(n);else roots.push(n)
     stack.push({n,depth:d})
   }
   if(!roots.length)throw Error(L('未找到可以导入的主题。'))
   s.root=roots.length===1?roots[0]:B.node(name,{children:roots})
   return B.book(s)
 }
 function markdown(raw,name){
   const lines=[];let base=0
   for(const line of raw.replace(/\r/g,'').split('\n')){
     if(!line.trim())continue
     let match=line.match(/^(#{1,6})\s+(.+)$/)
     if(match){base=match[1].length;lines.push([base-1,match[2]]);continue}
     let [,indent,txt]=line.match(/^(\s*)(.*)$/)
     txt=txt.replace(/^([-+*]|\d+\.)\s+/,'')
     let todo=txt.match(/^\[([ xX])\]\s*/)
     if(todo)txt=txt.slice(todo[0].length)
     lines.push([base+Math.floor(indent.replace(/\t/g,'  ').length/2),txt,todo?{todo:todo[1]!==' '}:{}])
   }
   return fromLines(lines,name)
 }
 const hash=v=>crc(bytes(v))
 async function read(data,ext,name=L('导入')){
   let b
   if(['branchmap','json'].includes(ext))return B.validate(JSON.parse(text(data)))
   if(ext==='xmind')b=XmindIO.read(await unzip(data),parseXML,hash)
   else if(ext==='textpack'){
     const files=await unzip(data),k=[...files.keys()].find(k=>/(^|\/)text\./i.test(k))
     if(!k)throw Error(L('压缩包中未找到文本。'))
     b=markdown(text(files.get(k)),name)
   }else if(ext==='docx'){
     const files=await unzip(data)
     if(!files.has('word/document.xml'))throw Error(L('缺少 Word 正文。'))
     const doc=parseXML(text(files.get('word/document.xml')))
     const lines=[...doc.getElementsByTagNameNS('*','p')].map(p=>{
        let style=p.getElementsByTagNameNS('*','pStyle')[0]?.getAttribute('w:val')||''
        let level=style.match(/(?:Heading|标题)\s*(\d+)/i)?.[1]
        return [level?+level-1:10,Array.from(p.getElementsByTagNameNS('*','t'),t=>t.textContent).join('')]
     })
     b=fromLines(lines,name)
   }else if(['mm','opml'].includes(ext)){
     let doc=parseXML(text(data)),op=ext==='opml',tag=op?'outline':'node'
     function parse(el){const n=B.node(el.getAttribute(op?'text':'TEXT')||el.getAttribute('title')||L('主题'))
       n.children=[...el.children].filter(c=>c.localName===tag).map(parse)
       if(el.hasAttribute('_note'))n.note=el.getAttribute('_note')
       if(el.hasAttribute('LINK'))n.link=el.getAttribute('LINK')
       return n
     }
     let parent=op?doc.querySelector('body'):doc.documentElement,roots=[...parent.children].filter(c=>c.localName===tag).map(parse)
     if(!roots.length)throw Error(L('文件没有主题。'))
     b=B.book();b.sheets[0].root=roots.length===1?roots[0]:B.node(name,{children:roots})
   }else if(['md','markdown','txt'].includes(ext))b=markdown(text(data),name)
   else throw Error(L('未识别的文件格式。'))
   for(const s of b.sheets)s.root.children.forEach((n,i)=>{n.side??=i<Math.ceil(s.root.children.length/2)?1:-1;n.hue??=i})
   return B.validate(b)
 }
 function write(data,s,ext){
   const roots=[s.root,...s.free]
   const title=n=>n.title.replaceAll('\n',' ')
   const outline=(n,d=0)=>[(d?'  '.repeat(d-1)+'- ':'# ')+(n.todo==null?'':n.todo?'[x] ':'[ ] ')+title(n),...n.children.map(c=>outline(c,d+1))].join('\n')
   const opml=n=>`<outline text="${xml(n.title)}"${n.note?` _note="${xml(n.note)}"`:''}>${n.children.map(opml).join('')}</outline>`
   const mm=n=>`<node TEXT="${xml(n.title)}"${n.link?` LINK="${xml(n.link)}"`:''}>${n.children.map(mm).join('')}</node>`
   const md=roots.map(n=>outline(n)).join('\n\n')+'\n'
   if(ext==='md')return md
   if(ext==='textpack')return zip({'info.json':'{"version":2,"type":"net.daringfireball.markdown"}','text.md':md})
   if(ext==='xmind')return XmindIO.write(data,hash)
   if(ext==='opml')return `<?xml version="1.0" encoding="UTF-8"?><opml version="2.0"><head><title>${xml(s.name)}</title></head><body>${roots.map(opml).join('')}</body></opml>`
   if(ext==='mm')return '<map version="1.0.1">'+mm(roots.length>1?B.node(s.name,{children:roots}):s.root)+'</map>'
   if(ext==='ics'){
     const clean=v=>(v||'').replaceAll('\\','\\\\').replaceAll('\n','\\n').replace(/[,;]/g,'\\$&')
     const date=v=>v.replaceAll('-',''),stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
     return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Domu//Tasks//ZH',...B.list(s).filter(n=>n.todo!=null||n.due).flatMap(n=>['BEGIN:VTODO','UID:'+n.id+'@branchmap.local','DTSTAMP:'+stamp,'SUMMARY:'+clean(n.title),'DESCRIPTION:'+clean(n.note),n.start?'DTSTART;VALUE=DATE:'+date(n.start):'',n.due?'DUE;VALUE=DATE:'+date(n.due):'','STATUS:'+(n.todo?'COMPLETED':'NEEDS-ACTION'),'END:VTODO']),'END:VCALENDAR'].filter(Boolean).join('\r\n')+'\r\n'
   }
   return Office.write(s,ext)
 }
 return {base64,decode,zip,unzip,text,bytes,write,read,markdown}
})()
