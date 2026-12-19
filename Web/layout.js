'use strict'
const Diagram=(()=>{
  const translate=typeof module==="undefined"?globalThis.domuLabel:require("./locale.js")
  const B=typeof module==='undefined'?Branch:require('./model')
  const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))
  const col=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d
  const limit=(n,l,h)=>Math.min(h,Math.max(l,n))
  const ctx=typeof document==='undefined'?null:document.createElement('canvas').getContext('2d')
  const graphemes=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null
  const closing=/^[，。、！？：；）》】〕〉」』”’…％,.!?:;%)\]}]/u
  const opening=/^[（《【〔〈「『“‘(\[{]/u
  const word=/^[\p{Script=Latin}\d_]/u
  function wrap(text,font,size,max){
    if(ctx)ctx.font=font
    const lines=[];let w=0
    for(const para of text.split('\n')){
      if(!para){lines.push('');continue}
      // Keep emoji and combining characters intact. Offsets for styled runs are
      // reconstructed by render.js, so no whitespace may be trimmed or inserted.
      const units=graphemes?Array.from(graphemes.segment(para),x=>x.segment):Array.from(para)
      const width=[0],n=units.length
      for(const c of units)width.push(width.at(-1)+(ctx?ctx.measureText(c).width:(c.charCodeAt(0)>255?size:size*.6)))
      let i=0
      while(i<n){
        let end=i+1
        while(end<n && width[end+1]-width[i]<=max)end++
        if(end<n){
          // Back up to a natural boundary. Give a very short last line a few
          // more characters without forcing an extra line or splitting a word.
          const valid=j=>!opening.test(units[j-1])&&!closing.test(units[j])&&!/^\s/u.test(units[j])
          const whole=j=>!word.test(units[j-1])||!word.test(units[j])
          let cut=0,fallback=0
          const tail=width[n]-width[end],short=tail<Math.min(3*size,max*.26)
          for(let j=end;j>i;j--){
            if(!valid(j))continue
            if(!fallback)fallback=j
            if(!whole(j))continue
            if(!cut)cut=j
            if(!short||width[n]-width[j]>max)break
            if(width[j]-width[i]<max*.45)break
            cut=j
            if(width[n]-width[j]>=Math.min(4*size,max*.38))break
          }
          end=cut||fallback||end
          // A short parenthetical phrase reads better as a unit on the last line.
          if (width[n]-width[end]<=max) {
            for(let j=end-1;j>i && width[j]-width[i]>=max*.45;j--){
              if(width[n]-width[j]>max || closing.test(units[j]))break
              if(opening.test(units[j]) && valid(j)){end=j;break}
            }
          }
        }
        lines.push(units.slice(i,end).join(''))
        w=Math.max(w,width[end]-width[i]);i=end
      }
    }
    return {lines,w:Math.ceil(w)}
  }
  const fontFamilies={'默认':'-apple-system, BlinkMacSystemFont, PingFang SC, sans-serif','黑体':'Heiti SC, sans-serif','宋体':'Songti SC, serif','楷体':'Kaiti SC, serif','圆体':'Yuanti SC, sans-serif','等宽':'Menlo, monospace'}
  function layout(s,focus=null){
    const palette=s.palette||B.colors[s.theme],boxes=[],byId=new Map(),edges=[],aux=[],bounds=[]
    const small=s.compact,L=s.layout,gap=small?12:24
    const origin=B.index(s).get(focus)?.n||s.root
    const colSafe=col
    function build(n,d,side,color,number='',i=0){
      const isRoot=!d,primary=d===1
      let accent=col(n.color,color),size=limit(n.fontSize||[30,18][d]||15,9,68)
      const weight=n.bold===false?400:n.bold||isRoot?650:primary?500:400
      const family=fontFamilies[n.font]||fontFamilies[s.font]||fontFamilies['默认']
      const font=`${n.italic?'italic ':''}${weight} ${size}px ${family}`
      const prefix=(s.numbers&&d?number+'  ':'')+(n.marker?[n.marker,...(n.moreMarkers||[])].join(' ')+' ':'')+(n.todo!==undefined?(n.todo?'☑ ':'☐ '):'')
      const text=prefix+n.title
      const pad=isRoot?22:primary?18:10,lh=Math.round(size*1.38),max=n.width?limit(n.width-2*pad,40,1500):isRoot?460:310
      const title=wrap(text,font,size,max)
      let w=Math.max(34,title.w,n.width?max:0)
      let h=title.lines.length*lh+(isRoot?30:primary?20:10)
      const sub=[]
      if(n.label)sub.push('🏷 '+n.label)
      if(n.due||n.owner||n.start||n.progress!=null||n.hours)sub.push([n.owner,n.hours?n.hours+'h':'',n.start,n.due?translate('至 ')+n.due:'',n.progress!=null?n.progress+'%':''].filter(Boolean).join('  '))
      if(n.equation)sub.push(n.equation)
      if(n.audio)sub.push('♫ '+n.audio.name)
      if(n.linkCard&&n.link)sub.push('↗ '+n.link)
      if(n.callout)sub.push('◀ '+n.callout)
      if(n.note&&s.notes)sub.push(n.note)
      const badges=[n.note&&!s.notes?'▤':null,n.link?'↗':null,n.target?'◎':null,n.attachment?'📎 '+n.attachment.name:null].filter(Boolean)
      if(badges.length)sub.push(badges.join('  '))
      const info=[]
      for(let row of sub){const t=wrap(row,'13px '+family,13,max);info.push(...t.lines);w=Math.max(w,t.w)}
      if(info.length)h+=info.length*18+5
      const iw=n.image?limit(n.imgW||140,24,640):0,ih=n.image?limit(n.imgH||100,16,550):0
      if(iw){w=Math.max(iw,w);h+=ih+9}
      w+=pad*2
      const shape=n.shape||(isRoot?'plain':primary?'round':'underline')
      if(shape==='ellipse'){w*=1.22;h*=1.22}
      const fill=col(n.fill,shape==='plain'||shape==='underline'?'none':primary?accent:col(s.bg,'#ffffff'))
      const b={id:n.id,n,d,side,accent,color:col(n.ink,'#101114'),shape,fill,size,weight,family,lh,info,iw,ih,pad,w,h,prefix,title:title.lines,children:[],x:0,y:0,number}
      boxes.push(b);byId.set(n.id,b)
      if(!n.fold){
        b.children=n.children.map((c,j)=>{
          let dir=d?side:c.side||1
          if(!d){
            if(['right','brace','tree','grid','table','matrix','org','up'].includes(L))dir=1
            if(L==='left')dir=-1
            if(['time','timeline','fish'].includes(L))dir=j%2?-1:1
          }
          const hue=s.mono?0:Math.abs(Math.trunc(c.hue??j))%palette.length
          const child=build(c,d+1,dir,d?accent:col(palette[hue],'#86dbd1'),number?number+'.'+(j+1):String(j+1),j)
          child.parent=b;return child
        })
      }
      return b
    }
    const root=build(origin,0,1,'#8098cc')
    if(s.uniform){
      const widths={}
      boxes.forEach(b=>widths[b.d]=Math.max(widths[b.d]||0,b.w))
      boxes.forEach(b=>b.w=widths[b.d])
    }
    const flat=(b)=>[b,...b.children.flatMap(flat)]
    const rect=items=>{
      let l=Infinity,t=Infinity,r=-Infinity,u=-Infinity
      for(let b of items){l=Math.min(l,b.x-b.w/2);t=Math.min(t,b.y-b.h/2);r=Math.max(r,b.x+b.w/2);u=Math.max(u,b.y+b.h/2)}
      return {l,t,r,u,w:r-l,h:u-t}
    }
    // Each subtree is measured in its own coordinate system, including decorations.
    // A parent packs these rectangles, then one pass converts offsets to canvas positions.
    const groups=[],guides=[],cells=[]
    const inset=small?22:42,mainGap=small?34:85
    const area=(l,t,r,u)=>({l,t,r,u,w:r-l,h:u-t,x:(l+r)/2,y:(t+u)/2})
    const own=b=>area(-b.w/2,-b.h/2,b.w/2,b.h/2)
    const shifted=b=>{const a=b.area;return area(b.x+a.l,b.y+a.t,b.x+a.r,b.y+a.u)}
    const addGuide=(p,x,y,ex,ey,color,dot=false)=>guides.push({p,x,y,ex,ey,color,dot})
    const fallback=(vert,dir)=>vert?(dir>0?'org':'up'):(dir>0?'right':'left')
    function decorate(b){
      const outer=[own(b),...b.children.map(shifted)]
      const decorateRange=(array,title,kind,record,owner)=>{
        if(!array.length)return
        const r=rect(array),anchor=owner||b,color=anchor.accent
        const lines=title?wrap(title,'13px '+anchor.family,13,Math.min(360,Math.max(96,r.w-8))):{lines:[],w:0}
        const width=Math.max(r.w+26,lines.w+24),height=lines.lines.length*18
        const direction=anchor.x<0?-1:1
        if(record&&kind==='summary'&&['map','right','left','brace'].includes(b.mode)){
          const offset=direction===1?r.r+23:r.l-23
          const g={p:b,b:anchor,x:offset+direction*(lines.w/2+28),y:(r.t+r.u)/2,w:lines.w+56,h:Math.max(height+8,r.h+16),color,kind,record,lines:lines.lines,direction}
          outer.push(g);groups.push(g);return
        }
        const t=r.t-12-(kind==='boundary'?height:0),u=r.u+12+(kind==='summary'?height+8:0)
        const g={p:b,b:anchor,x:(r.l+r.r)/2,y:(t+u)/2,w:width,h:u-t,color,kind,record,lines:lines.lines}
        outer.push(g);groups.push(g)
      }
      for(const g of b.n.groups||[]){
        const memberIds=new Set(g.members),nodes=b.children.filter(c=>memberIds.has(c.id))
        decorateRange(nodes.map(shifted),g.title,g.kind,g,nodes[0])
      }
      if(b.n.boundary||b.n.summary)decorateRange(outer,b.n.summary,b.n.summary?'summary':'boundary',null)
      b.area=rect(outer)
    }
    function placeFlow(p,children,dir,vert,main,style){
      if(!children.length)return
      const dist=main?(small?36:56):inset
      const space=main?mainGap:gap
      for(const b of children){
        b.side=vert?1:dir
        arrange(b,style==='brace'?'brace':fallback(vert,dir))
      }
      // Reserve gutters for a shared frame's caption even in compact mode.
      const before=new Map(),after=new Map()
      for(const g of p.n.groups||[]){
        const members=children.filter(c=>g.members.includes(c.id))
        if(!members.length)continue
        const first=members[0],last=members.at(-1)
        let h=0
        if(!vert&&g.kind==='boundary'&&g.title){
          const width=members.reduce((w,b)=>Math.max(w,b.area.w),96)
          h=wrap(g.title,'13px '+p.family,13,Math.min(360,width-8)).lines.length*18
        }
        before.set(first,Math.max(before.get(first)||0,h+16))
        after.set(last,Math.max(after.get(last)||0,16))
      }
      const spans=children.map(b=>(vert?b.area.w:b.area.h)+(before.get(b)||0)+(after.get(b)||0))
      let at=-(spans.reduce((a,b)=>a+b,0)+space*(spans.length-1))/2
      children.forEach((b,i)=>{
        const a=b.area
        const off=before.get(b)||0
        if(vert){b.x=at+off-a.l;b.y=dir*(p.h/2+dist)-(dir>0?a.t:a.u)}
        else{b.y=at+off-a.t;b.x=dir*(p.w/2+dist)-(dir>0?a.l:a.r)}
        if(s.loose&&main){b.x+=b.n.offsetX||0;b.y+=b.n.offsetY||0}
        at+=spans[i]+space
        edges.push({p,b,dir,vert,kind:style==='brace'?'brace':main?'arc':null})
      })
    }
    function tracks(p,mode){
      const horizontal=mode!=='time',fish=mode==='fish'
      const start=(horizontal?p.w:p.h)/2,clearance=small?34:54
      const tracks=[start+clearance,start+clearance]
      let last=start
      p.children.forEach((b,i)=>{
        const dir=i%2?-1:1,lane=i%2
        b.side=horizontal?1:dir
        if(fish&&!b.n.layout){
          // A main cause at the tip and secondary causes along the same inclined rib.
          let y=b.h/2+gap,room=b.w/2
          for(const c of b.children){
            arrange(c,'right')
            c.y=-dir*(y+(dir>0?c.area.u:-c.area.t))
            c.x= -Math.abs(c.y)*.48+inset-c.area.l
            addGuide(b,-Math.abs(c.y)*.48,c.y,c.x-c.w/2,c.y,b.accent)
            room=Math.max(room,c.x+c.area.r);y+=c.area.h+gap
          }
          const length=y+clearance
          b.y=dir*length
          decorate(b)
          const left=Math.min(-length*.48,b.area.l)
          b.x=Math.max(tracks[lane]-left,last+clearance+length*.48)
          last=b.x-length*.48
          tracks[lane]=b.x+Math.max(room,b.area.r)+gap
          addGuide(p,last,0,b.x-.48*b.h/2,b.y-dir*b.h/2,b.accent,true)
        }else{
          arrange(b,fallback(horizontal,dir))
          const a=b.area
          last=Math.max(tracks[lane]-(horizontal?a.l:a.t),last+clearance+12)
          if(horizontal){
            b.x=last;b.y=dir*clearance-(dir>0?a.t:a.u)
            addGuide(p,last,0,last,b.y-dir*b.h/2,b.accent,true)
          }else{
            b.y=last;b.x=dir*clearance-(dir>0?a.l:a.r)
            addGuide(p,0,last,b.x-dir*b.w/2,last,b.accent,true)
          }
          tracks[lane]=last+(horizontal?a.r:a.u)+gap
        }
      })
      const end=Math.max(...tracks)+20
      if(p.children.length)addGuide(p,horizontal?start:0,horizontal?0:start,horizontal?end:0,horizontal?0:end,'#94a3b8')
    }
    function outline(p){
      let y=p.h/2
      function walk(parent){
        for(const c of parent.children){
          c.x=-parent.w/2+34+c.w/2;c.side=1
          edges.push({p:parent,b:c,dir:1,kind:'tree'})
          if(c.n.layout){
            arrange(c,c.n.layout);c.x=Math.max(c.x,-parent.w/2+34-c.area.l)
            c.y=y+14-c.area.t;y=c.y+c.area.u
          }else{
            c.y=y+14+c.h/2;y=c.y+c.h/2
            const absolute=c.y
            walk(c)
            for(const k of c.children)k.y-=absolute
            decorate(c);y=Math.max(y,c.y+c.area.u)
          }
        }
      }
      walk(p)
    }
    function table(p){
      const widths=[]
      function measure(b,d){
        widths[d]=Math.max(widths[d]||0,b.w,96)
        const weight=b.children.reduce((v,c)=>v+measure(c,d+1),0)
        return b.rows=Math.max(b.h+16,weight)
      }
      measure(p,0)
      function align(b,d){
        b.w=widths[d];b.h=b.rows-2;b.grid=true;b.shape='square'
        let y=-b.rows/2,extra=(b.rows-b.children.reduce((v,c)=>v+c.rows,0))/(b.children.length||1)
        for(const c of b.children){
          c.rows+=extra;c.x=b.w/2+widths[d+1]/2+2;c.y=y+c.rows/2
          align(c,d+1);y+=c.rows
        }
        if(b!==p)decorate(b)
      }
      align(p,0)
    }
    function tiles(p,grid){
      const cols=grid?Math.max(1,s.columns||Math.ceil(Math.sqrt(p.children.length))):Math.max(1,p.children.length)
      let top=p.h/2+36
      const w=[]
      p.children.forEach((c,i)=>{
        for(const b of flat(c))w[i%cols]=Math.max(w[i%cols]||140,b.w+20+(b.d-c.d)*12)
      })
      if(grid){let max=w.reduce((a,b)=>Math.max(a,b),140);w.fill(max)}
      const margin=grid?16:2
      for(let i=0;i<p.children.length;i+=cols){
        const row=p.children.slice(i,i+cols),heights=[],parts=[]
        for(const c of row){
          const groups=[[c],...c.children.map(flat)]
          parts.push(groups)
          groups.forEach((items,j)=>heights[j]=Math.max(heights[j]||0,items.reduce((a,b)=>a+b.h+12,0)))
        }
        let left=-(w.reduce((a,b)=>a+b,0)+(w.length-1)*margin)/2
        row.forEach((c,col)=>{
          const x=left+w[col]/2
          let y=top
          heights.forEach((h,j)=>{
            const block=parts[col][j]||[]
            if(!block.length&&!grid)cells.push({p,x,y:y+h/2,w:w[col],h,c,index:j-1})
            let v=y
            const extra=(h-block.reduce((a,b)=>a+b.h+12,0))/(block.length||1)
            for(const b of block){
              b.grid=true;b.shape=grid?'round':'square'
              b.h+=12+extra;b.w=w[col]-(b.d-c.d)*12
              b.x=x+(b.d-c.d)*6;b.y=v+b.h/2
              if(j&&b.d>c.d+1)b.fill=colSafe(b.n.fill,'#f6f8fb')
              v+=b.h
            }
            y+=h+margin/2
          })
          function local(b){
            for(const k of b.children){local(k);k.x-=b.x;k.y-=b.y}
            decorate(b)
          }
          local(c);left+=w[col]+margin
        })
        top+=heights.reduce((a,h)=>a+h+margin/2,0)+18
      }
    }
    function arrange(b,inherited){
      const mode=b===root?L:b.n.layout||inherited
      b.mode=mode
      if(mode==='table')table(b)
      else if(mode==='tree')outline(b)
      else if(mode==='grid'||mode==='matrix')tiles(b,mode==='grid')
      else if(['timeline','time','fish'].includes(mode))tracks(b,mode)
      else if(mode==='map'){
        for(const dir of [1,-1])placeFlow(b,b.children.filter((c,j)=>(c.n.side||(b===root?1:j%2?-1:1))===dir),dir,false,b===root,mode)
      }else placeFlow(b,b.children,['up','left'].includes(mode)?-1:1,['org','up'].includes(mode),b===root&&!['org','up'].includes(mode),mode)
      decorate(b)
    }
    function absolute(b){
      for(const c of b.children){c.x+=b.x;c.y+=b.y;absolute(c)}
    }
    arrange(root,L);absolute(root)
    if(origin===s.root)for(const n of s.free){
      const b=build(n,1,n.side||1,col(palette[4%palette.length],'#a4baf3'))
      arrange(b,b.side===1?'right':'left');b.x=n.x||0;b.y=n.y||0;absolute(b)
    }
    for(const g of [...groups,...cells]){g.x+=g.p.x;g.y+=g.p.y;bounds.push(g)}
    for(const g of guides){
      g.x+=g.p.x;g.y+=g.p.y;g.ex+=g.p.x;g.ey+=g.p.y;aux.push(g)
      bounds.push({x:g.x,y:g.y,w:10,h:10},{x:g.ex,y:g.ey,w:10,h:10})
    }
    const links=[]
    for(const r of s.relations){
      const a=byId.get(r.from),b=byId.get(r.to);if(!a||!b)continue
      const vertical=Math.abs(a.x-b.x)<Math.max(a.w,b.w)*.8
      const sign=vertical?(a.x+b.x>0?1:-1):(a.y+b.y>0?1:-1)
      const sx=a.x+(vertical?sign*a.w/2:0),ex=b.x+(vertical?sign*b.w/2:0)
      const sy=a.y+(vertical?0:sign*a.h/2),ey=b.y+(vertical?0:sign*b.h/2)
      let x=(sx+ex)/2,y=(sy+ey)/2
      const width=Math.max(36,r.title.length*14+12)
      const obstacles=boxes.concat(groups.filter(g=>g.kind==='summary'))
      const blocks=()=>obstacles.some(t=>Math.abs(t.x-x)<(t.w+width)/2+6&&Math.abs(t.y-y)<t.h/2+18)
      if(vertical)x=(sign>0?Math.max(sx,ex):Math.min(sx,ex))+sign*56
      else y=(sign>0?Math.max(sy,ey):Math.min(sy,ey))+sign*50
      for(let step=0;blocks()&&step<10;step++){if(vertical)x+=sign*34;else y+=sign*30}
      x+=r.dx||0;y+=r.dy||0
      const cx=2*x-(sx+ex)/2,cy=2*y-(sy+ey)/2
      // Include quadratic extrema when a relation has been dragged far from its endpoints.
      for(const [f,k,t] of [[sx,cx,ex],[sy,cy,ey]]){
        const u=(f-k)/(f-2*k+t)
        if(u>0&&u<1)bounds.push({x:(1-u)**2*sx+2*u*(1-u)*cx+u*u*ex,y:(1-u)**2*sy+2*u*(1-u)*cy+u*u*ey,w:8,h:8})
      }
      links.push({a,b,r,x,y,sx,sy,ex,ey,cx,cy,width});bounds.push({x,y,w:width,h:38})
    }
    const zones=focus?[]:s.zones||[]
    for(let z of zones)bounds.push({x:z.l+z.w/2,y:z.t+z.h/2-10,w:z.w,h:z.h+20})
    const extent=rect([...bounds,...boxes])
    return {boxes,byId,edges,links,groups,cells,aux,extent,root,s,zones}
  }
  return {xml,col,limit,fontFamilies,layout}
})()
if(typeof module!=='undefined')module.exports=Diagram
