'use strict'
const Paint=(()=>{
 const {xml,col,limit}=Diagram
 function draw(scene,interactive=false){
   const {s,boxes,edges,groups,links,aux}=scene,bg=col(s.bg,'#ffffff'),lw=limit(+s.line||2,1,9)
   let svg=`<defs><marker id="arrow" markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#8290ad"/></marker></defs>`
   for(const [i,z] of scene.zones.entries()){
     const color=col(z.color,'#7d9dcc')
     svg+=`<g data-zone="${i}"><rect x="${z.l}" y="${z.t}" width="${z.w}" height="${z.h}" rx="14" fill="${color}" fill-opacity=".08" stroke="${color}" stroke-width="1.6"/><text x="${z.l+4}" y="${z.t-7}" fill="${color}" font-size="15" font-weight="600" style="cursor:pointer">${xml(z.title)}</text></g>`
   }
   for(const [i,g] of groups.entries()){
     const {b,x,y,w,h,kind,lines,color}=g
     const top=y-h/2,left=x-w/2,bottom=y+h/2
     svg+=`<g data-group="${i}" style="cursor:pointer">`
     if(kind==='boundary'||(!g.record&&b.n.boundary))svg+=`<rect x="${left}" y="${top}" width="${w}" height="${h}" rx="13" fill="${color}" fill-opacity=".065" pointer-events="stroke" stroke="${color}" stroke-width="1.6" stroke-dasharray="6 4"/>`
     if(g.direction){
       const d=g.direction,edge=x-d*w/2
       svg+=`<path d="M${edge} ${top} Q${edge+d*11} ${top} ${edge+d*11} ${y} H${edge+d*19} H${edge+d*11} Q${edge+d*11} ${bottom} ${edge} ${bottom}" stroke="${color}" stroke-width="2.2" fill="none"/>`
       lines.forEach((line,j)=>{svg+=`<text x="${x+10*d}" y="${y+4+(j-(lines.length-1)/2)*18}" font-size="13" fill="#475270" text-anchor="middle">${xml(line)}</text>`})
       svg+='</g>';continue
     }
     if(kind==='summary')svg+=`<path d="M${left+8} ${bottom-18*lines.length-13} q0 6 8 6 h${w-32} q8 0 8 -6" stroke="${color}" stroke-width="2" fill="none"/>`
     for(const [j,line] of lines.entries())svg+=`<text x="${x}" y="${(kind==='summary'?bottom-18*lines.length+9:top+17)+j*18}" text-anchor="middle" font-size="13" fill="#475270">${xml(line)}</text>`
     svg+='</g>'
   }
   for(const [i,c] of scene.cells.entries())svg+=`<g data-cell="${i}" style="cursor:pointer"><rect x="${c.x-c.w/2}" y="${c.y-c.h/2}" width="${c.w}" height="${c.h}" rx="2" stroke="#c7d1de" fill="#f8fafc" stroke-dasharray="5 3"/>${interactive?`<text x="${c.x}" y="${c.y+5}" text-anchor="middle" fill="#97a3b4">＋</text>`:''}</g>`
   for(const {x,y,ex,ey,color,dot} of aux){
     svg+=`<path d="M${x} ${y} L${ex} ${ey}" fill="none" stroke="${color}" stroke-width="${lw}"/>`
     if(dot)svg+=`<circle cx="${x}" cy="${y}" r="5" fill="${color}"/>`
   }
   for(const {p,b,dir,vert,kind} of edges){
     let x=p.x+(vert?0:dir*p.w/2),y=p.y+(vert?dir*p.h/2:0),u=b.x-(vert?0:dir*b.w/2),v=b.y-(vert?dir*b.h/2:0)
     let path='',mode=b.n.curve||s.curve
     if(kind==='tree'){
       x=p.x-p.w/2+14;y=p.y+p.h/2;path=`V${v}H${u}`
     }else if(mode==='straight')path=`L${u} ${v}`
     else if(mode==='elbow'||kind==='brace'){
       const mid=(x+u)/2
       path=vert?`V${(y+v)/2}H${u}V${v}`:`H${mid}V${v}H${u}`
       if(kind==='brace'&&Math.abs(v-y)>13){
         let t=Math.sign(v-y)*7
         path=`H${mid-7}q7 0 7 ${t}V${v-t}q0 ${t} 7 ${t}H${u}`
       }
     }else if(vert)path=`C${x} ${(y+v)/2} ${u} ${(y+v)/2} ${u} ${v}`
     else{
       if(kind==='arc'&&Math.abs(y-v)>p.h/2){y+=Math.sign(v-y)*p.h/2;x-=dir*7}
       path=kind==='arc'?`Q${x+(u-x)*.32} ${v} ${u} ${v}`:`C${(x+u)/2} ${y} ${(x+u)/2} ${v} ${u} ${v}`
     }
     svg+=`<path d="M${x} ${y} ${path}" fill="none" stroke="${b.accent}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${lw}" ${s.dash?'stroke-dasharray="6 5"':''} ${s.arrows?'marker-end="url(#arrow)"':''}/>`
   }
   for(const {a,b,r,x,y,sx,sy,ex,ey,cx,cy,width} of links){
     svg+=`<g data-rel="${s.relations.indexOf(r)}"><path d="M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}" stroke="${col(r.color,s.follow?b.accent:'#8290ad')}" fill="none" stroke-width="2" stroke-dasharray="${r.dash===false?'none':'6 4'}" ${r.arrow===false?'':'marker-end="url(#arrow)"'}/>${r.title?`<rect x="${x-width/2}" y="${y-12}" rx="8" width="${width}" height="24" fill="${bg}" stroke="#e2e6ee"/>`:''}<text x="${x}" y="${y+4}" font-size="13" fill="#596888" text-anchor="middle">${xml(r.title)}</text></g>`
   }
   for(const b of boxes){
     const {n,x,y,w,h,shape,fill,accent,iw,ih,info,title,lh,family}=b
     const stroke=n.border||b.grid?col(n.borderColor,accent):'none'
     const weight=limit(+n.border||1,1,8),radius=shape==='pill'?h/2:shape==='round'?8:1
     let top=-(title.length*lh+(info.length?5+info.length*18:0)+(iw?ih+9:0))/2
     svg+=`<g transform="translate(${x} ${y})" data-node="${b.id}" role="button" aria-label="${xml(n.title)}" font-family="${family}" fill="${b.color}">`
     let style=`fill="${fill==='none'&&interactive?'transparent':fill}" stroke="${stroke}" stroke-width="${weight}"`
     svg+=shape==='ellipse'?`<ellipse rx="${w/2}" ry="${h/2}" ${style}/>`:`<rect x="${-w/2}" y="${-h/2}" rx="${radius}" width="${w}" height="${h}" ${style}/>`
     if(shape==='underline')svg+=`<path d="M${-w/2} ${h/2}h${w}" stroke="${accent}" stroke-width="1.7"/>`
     if(iw){svg+=`<image x="${-iw/2}" y="${top}" width="${iw}" height="${ih}" href="${n.image}" xlink:href="${n.image}"/>`;top+=ih+9}
     const anchor=n.align==='left'?'start':n.align==='right'?'end':'middle'
     const tx=anchor==='start'?b.pad-w/2:anchor==='end'?w/2-b.pad:0
     let runOffset=-b.prefix.length
     for(const line of title){
       svg+=`<text x="${tx}" y="${top+lh/2+b.size*.35}" text-anchor="${anchor}" font-size="${b.size}" font-weight="${b.weight}" font-style="${n.italic?'italic':'normal'}" text-decoration="${n.strike||n.todo?'line-through':n.underline?'underline':'none'}" xml:space="preserve">${spansFor(line,runOffset,n.runs)}</text>`
       runOffset+=line.length
       if(n.title[runOffset]==='\n')runOffset++
       top+=lh
     }
     for(const row of info){
       if(row.startsWith('◀ '))svg+=`<rect x="${-w/2+b.pad-5}" y="${top+5}" width="${w-2*b.pad+10}" height="18" rx="5" fill="${accent}" opacity=".32"/>`
       svg+=`<text x="0" y="${top+19}" text-anchor="middle" font-size="13" opacity=".8">${xml(row)}</text>`;top+=18}
     if(n.fold&&n.children.length)svg+=`<g data-fold="${b.id}" transform="translate(${b.side*(w/2+12)} 0)"><circle r="10" fill="${bg}" stroke="${accent}" stroke-width="1.6"/><text fill="#485876" text-anchor="middle" y="4" font-size="11">${n.children.length}</text></g>`
     svg+='</g>'
   }
   return svg
 }
 function exportSVG(scene,pad=60){
   const {extent:e,s}=scene,w=Math.ceil(e.w+2*pad),h=Math.ceil(e.h+2*pad),x=Math.floor(e.l-pad),y=Math.floor(e.t-pad)
   const grid=s.dots?`<defs><pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#aeb1bb" opacity=".5"/></pattern></defs><rect width="100%" height="100%" fill="url(#dots)"/>`:''
   const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${col(s.bg,'#ffffff')}"/>${grid}<g transform="translate(${-x} ${-y})">${draw(scene)}</g>${s.watermark?`<text x="${w-18}" y="${h-15}" font-size="13" text-anchor="end" fill="#9299a4">${xml(s.watermark)}</text>`:''}</svg>`
   return {svg,w,h}
 }
 return {draw,exportSVG}
})()
