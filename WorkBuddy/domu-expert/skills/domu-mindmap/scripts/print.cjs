'use strict'
// Portable, offline, diagram-only PDF for a WorkBuddy file attachment.
// No HTML execution, network, fonts from disk, metadata, notes or other sheets.
const D=require('./layout.js')
module.exports=function printSheet(sheet,topic){
  let count=0,letters=0
  const branch=topic!==sheet.root
  function visible(n){
    if(++count>2000||(letters+=n.title.length)>75000)throw Error('size')
    if(/[^\x20-\x7e\n\r\t\u00a0-\u00ff\u2000-\u206f\u2100-\u22ff\u3000-\u303f\u4e00-\u9fff\uff01-\uff5e]/u.test(n.title))throw Error('glyph')
    const item={id:n.id,title:n.title.replace(/\r\n?/g,'\n').replace(/\t/g,'  '),children:n.fold?[]:n.children.map(visible)}
    for(const k of ['side','hue','color','fill','ink','bold','fontSize','width','shape','todo','x','y'])if(n[k]!=null)item[k]=n[k]
    return item
  }
  const s={root:visible(topic),free:branch?[]:sheet.free.map(visible),relations:[],theme:sheet.theme,layout:branch?'right':sheet.layout,numbers:sheet.numbers,bg:'#ffffff'}
  delete s.root.side;delete s.root.x;delete s.root.y
  const {extent:e,boxes,edges,aux}=D.layout(s)
  const [W,H]=e.w>=e.h?[842,595]:[595,842]
  const scale=Math.min((W-56)/e.w,(H-56)/e.h,2.4)
  const q=x=>{if(!Number.isFinite(x)||Math.abs(x)>1e8)throw Error('range');return String(+x.toFixed(4))}
  const ops=[],put=(...items)=>ops.push(items.map(x=>typeof x==='number'?q(x):x).join(' '))
  function color(hex,stroke=false){
    const h=D.col(hex,'#203050')
    put(...[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),stroke?'RG':'rg')
  }
  function line(x,y,u,v,c,w=2){
    color(c,true);put(w,'w',x,y,'m',u,v,'l S')
  }
  function rect(x,y,w,h,r){
    let a=x+w,b=y+h,t=r*.448
    put(x+r,y,'m',a-r,y,'l',a-t,y,a,y+t,a,y+r,'c',a,b-r,'l',a,b-t,a-t,b,a-r,b,'c',x+r,b,'l',x+t,b,x,b-t,x,b-r,'c',x,y+r,'l',x,y+t,x+t,y,x+r,y,'c h f')
  }
  put('q',scale,0,0,-scale,(W-scale*e.w)/2-scale*e.l,(H+scale*e.h)/2+scale*e.t,'cm 1 J 1 j')
  for(const a of aux)line(a.x,a.y,a.ex,a.ey,a.color)
  for(const {p,b,dir,vert,kind} of edges){
    let x=p.x+(vert?0:dir*p.w/2),y=p.y+(vert?dir*p.h/2:0),u=b.x-(vert?0:dir*b.w/2),v=b.y-(vert?dir*b.h/2:0)
    color(b.accent,true);put('2 w')
    if(kind==='tree')put(p.x-p.w/2+14,p.y+p.h/2,'m',p.x-p.w/2+14,v,'l',u,v,'l S')
    else if(vert)put(x,y,'m',x,(y+v)/2,u,(y+v)/2,u,v,'c S')
    else put(x,y,'m',(x+u)/2,y,(x+u)/2,v,u,v,'c S')
  }
  for(const b of boxes){
    const {x,y,w,h,size,lh,title,n}=b,l=x-w/2,t=y-h/2
    if(b.fill!=='none'){color(b.fill);rect(l,t,w,h,Math.min(9,h/3))}
    if(b.shape==='underline'||b.grid)line(l,t+h,l+w,t+h,b.accent,1.6)
    color(b.color)
    title.forEach((text,i)=>{
      const baseline=y+(i-(title.length-1)/2)*lh+size*.34
      const width=ch=>size*(ch.charCodeAt(0)>255?1:/[ilI1.,:;'!| ]/.test(ch)?.32:/[MW@]/.test(ch)?.88:.59)
      const total=Array.from(text).reduce((a,ch)=>a+width(ch),0)
      let left=x-total/2
      for(const ch of text){
        const gap=width(ch)
        if(ch==='☐'||ch==='☑'){
          const a=left+size*.08,k=baseline-size*.78,d=size*.75
          color(b.color,true);put('1 w',a,k,d,d,'re S')
          if(ch==='☑')put(a+d*.15,k+d*.52,'m',a+d*.4,k+d*.8,'l',a+d*.9,k+d*.2,'l S')
        }else if(ch!==' '){
          const cn=ch.charCodeAt(0)>255
          const hex=ch.charCodeAt(0).toString(16).padStart(cn?4:2,'0')
          put('BT',cn?'/C':b.d===0?'/B':'/L',size,'Tf 1 0 0 -1',left,baseline,'Tm <'+hex+'> Tj ET')
        }
        left+=gap
      }
      if(n.todo)line(x-total/2,baseline-size*.33,x+total/2,baseline-size*.33,b.color,1)
    })
  }
  put('Q')
  const stream=ops.join('\n')+'\n'
  const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /C 5 0 R /L 8 0 R /B 9 0 R >> >> /Contents 4 0 R >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream',
    '<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts [6 0 R] >>',
    '<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 4 >> /FontDescriptor 7 0 R /DW 1000 >>',
    '<< /Type /FontDescriptor /FontName /STSong-Light /Flags 6 /FontBBox [-25 -254 1000 880] /ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 737 /StemV 58 >>',
    ...['Helvetica','Helvetica-Bold'].map(name=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+name+' /Encoding /WinAnsiEncoding >>')]
  let doc='%PDF-1.4\n%\xe2\xe3\xcf\xd3\n',ref='0000000000 65535 f \n'
  objs.forEach((obj,i)=>{ref+=String(doc.length).padStart(10,'0')+' 00000 n \n';doc+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'})
  const offset=doc.length
  doc+='xref\n0 10\n'+ref+'trailer\n<< /Size 10 /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n'
  return Buffer.from(doc,'latin1')
}
