'use strict'
const Branch = (()=>{
  const L=typeof module==="undefined"?globalThis.domuLabel:require("./locale.js")
  const colors = {
    晨光:['#ff6b6e','#ffa36b','#98d3b6','#88e1d7','#8db9fa','#baa4ed','#ffd979','#eea1c5'],
    海湾:['#70bce9','#84dbde','#87d9be','#8daaf1','#acc6f5','#6fcab8'],
    果园:['#f8bd74','#f3948f','#c9df89','#8bd3aa','#ffe286','#d7b3eb'],
    薰衣草:['#c4abf6','#9eb3fd','#f3b4d9','#e4b4f5','#b2d7ff','#a6e3e8'],
    岩石:['#c7d0dc','#d5dce3','#b3c5d1','#d6d2ce','#ece5d9'],
    轻柔:['#ffdadc','#ffe4bd','#c6eace','#ccf3f0','#d2e4ff','#dad5f9']
  }
  const structures={map:L('思维导图'),right:L('逻辑图 · 向右'),left:L('逻辑图 · 向左'),brace:L('括号图'),org:L('组织结构图'),up:L('组织结构图 · 向上'),tree:L('树形图'),time:L('时间轴 · 纵向'),timeline:L('时间轴 · 横向'),fish:L('鱼骨图'),table:L('树型表格'),matrix:L('矩阵图'),grid:L('网格')}
  const clone = a=>JSON.parse(JSON.stringify(a))
  const id = ()=>crypto.randomUUID().replaceAll('-','')
  const node=(title=L('中心主题'),extra={})=>({id:id(),title,children:[],...extra})
  function sheet(num=1,blank=false) {
    const root=node()
    if(!blank) root.children=[1,2,4,3].map(n=>node(L('分支主题 ')+n,{side:n>2?-1:1,hue:n-1}))
    return {id:id(),name:L('画布 ')+num,root,free:[],relations:[],theme:'晨光',layout:'map',bg:'#ffffff'}
  }
  const book=(s=sheet())=>({format:'BranchMap',version:1,sheets:[s]})
  function index(s){
    const out=new Map()
    function visit(n,p,d,side,i,group){
      out.set(n.id,{n,p,d,side,i,group})
      n.children.forEach((c,j)=>visit(c,n,d+1,n===s.root?c.side||1:side,j,n.children))
    }
    visit(s.root,null,0,0,0,null)
    s.free.forEach((c,j)=>visit(c,null,1,c.side||1,j,s.free))
    return out
  }
  const list=s=>Array.from(index(s).values(),v=>v.n)
  function validate(b){
    const bad=()=>{throw Error(L('文件结构不完整或版本不受支持，原文档未更改。'))}
    if(!b||b.format!=='BranchMap'||b.version!==1||!Array.isArray(b.sheets)||!b.sheets.length)bad()
    if(b.presets!=null&&(!Array.isArray(b.presets)||b.presets.some(x=>typeof x.title!=='string'||typeof x.style!=='object')))bad()
    const ids=new Set()
    const ident=x=>{if(typeof x!=='string'||!/^[-.\w]{1,120}$/.test(x)||ids.has(x))bad();ids.add(x)}
    let total=0
    for(const s of b.sheets){
      ident(s.id)
      if(s.columns!=null&&(!Number.isInteger(s.columns)||s.columns<0||s.columns>32))bad()
      if(s.zones!=null&&(!Array.isArray(s.zones)||s.zones.some(z=>typeof z.title!=='string'||['l','t','w','h'].some(k=>!Number.isFinite(z[k])||Math.abs(z[k])>1e7))))bad()
      if(s.palette!=null&&(!Array.isArray(s.palette)||!s.palette.length||s.palette.some(c=>!/^#[0-9a-f]{6}$/i.test(c))))bad()
      if(s.watermark!=null&&typeof s.watermark!=='string')bad()
      if(s.line!=null&&(!Number.isFinite(s.line)||s.line<0||s.line>10))bad()
      if(!Object.hasOwn(structures,s.layout)||!Object.hasOwn(colors,s.theme)||typeof s.name!=='string'||!Array.isArray(s.free)||!Array.isArray(s.relations))bad()
      function visit(n,depth){
        if(depth>160||++total>30000||!n||typeof n.title!=='string'||!Array.isArray(n.children))bad()
        ident(n.id)
        if(n.layout&&!Object.hasOwn(structures,n.layout))bad()
        if(n.groups!=null&&(!Array.isArray(n.groups)||n.groups.some(g=>!['summary','boundary'].includes(g.kind)||typeof g.title!=='string'||!Array.isArray(g.members)||g.members.some(x=>typeof x!=='string'))))bad()
        if(n.hours!=null&&(!Number.isFinite(n.hours)||n.hours<0||n.hours>100000))bad()
        if(n.dependsOn!=null&&(!Array.isArray(n.dependsOn)||n.dependsOn.some(k=>typeof k!=='string')))bad()
        if(n.moreMarkers!=null&&(!Array.isArray(n.moreMarkers)||n.moreMarkers.some(x=>typeof x!=='string')))bad()
        if(n.runs!=null&&(!Array.isArray(n.runs)||n.runs.some(r=>typeof r.text!=='string')))bad()
        for(const k of ['title','label','note','link','marker','callout','summary','equation','image','due','start','owner','target'])if(n[k]!=null&&typeof n[k]!=='string')bad()
        for(const k of ['x','y','width','fontSize','imgW','imgH','side','hue','progress','offsetX','offsetY'])if(n[k]!=null&&(!Number.isFinite(n[k])||Math.abs(n[k])>1e7))bad()
        if(n.side!=null&&n.side!==-1&&n.side!==1)bad()
        if(n.image&&!/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(n.image))bad()
        if(n.audio&&(typeof n.audio.data!=='string'||typeof n.audio.name!=='string'||!/^[A-Za-z0-9+/=]*$/.test(n.audio.data)))bad()
        if(n.attachment&&(typeof n.attachment.data!=='string'||!/^[A-Za-z0-9+/=]*$/.test(n.attachment.data)||typeof n.attachment.name!=='string'))bad()
        n.children.forEach(c=>visit(c,depth+1))
      }
      visit(s.root,0);s.free.forEach(n=>visit(n,1))
      if(list(s).some(n=>n.dependsOn?.length))schedule(s)
      for(const r of s.relations)if(!r||typeof r.from!=='string'||typeof r.to!=='string'||[r.dx,r.dy].some(v=>v!=null&&(!Number.isFinite(v)||Math.abs(v)>1e6))||typeof r.title!=='string')bad()
    }
    return b
  }
  const isTask=n=>n.todo!=null||!!n.start||!!n.due||!!n.dependsOn?.length||!!n.hours
  function schedule(s){
    const tasks=list(s).filter(isTask),map=new Map(tasks.map(n=>[n.id,n]))
    const day=86400000,duration=new Map(),next=new Map(),incoming=new Map()
    const earliest=new Map(),latest=new Map(),endDate=new Map(),conflicts=new Set()
    const date=v=>Number.isFinite(Date.parse(v))?Math.floor(Date.parse(v)/day):null
    let sum=0,projectEnd=0
    for(const n of tasks){
      const deps=[...new Set(n.dependsOn||[])]
      const a=date(n.start),b=date(n.due)
      duration.set(n.id,a!=null&&b!=null?Math.max(1,b-a+1):1)
      sum+=n.hours||0
      incoming.set(n.id,deps.length)
      for(const k of deps){
        if(!map.has(k))throw Error(L('前置任务必须在同一画布中'))
        if(!next.has(k))next.set(k,[])
        next.get(k).push(n.id)
      }
    }
    const order=tasks.filter(n=>!incoming.get(n.id)).map(n=>n.id)
    for(let i=0;i<order.length;i++){
      const id=order[i],n=map.get(id)
      let min=0,start=date(n.start||n.due),effective=start
      for(const k of n.dependsOn||[]){
        min=Math.max(min,earliest.get(k)+duration.get(k))
        const end=endDate.get(k)
        if(end!=null){
          if(start!=null&&start<end)conflicts.add(id)
          effective=Math.max(effective??end,end)
        }
      }
      earliest.set(id,min)
      if(effective!=null)endDate.set(id,effective+duration.get(id))
      projectEnd=Math.max(projectEnd,min+duration.get(id))
      for(const k of next.get(id)||[]){incoming.set(k,incoming.get(k)-1);if(!incoming.get(k))order.push(k)}
    }
    if(order.length!==tasks.length)throw Error(L('不能建立循环的任务依赖'))
    const critical=new Set()
    for(let i=order.length-1;i>=0;i--){
      const id=order[i]
      let end=projectEnd
      for(const k of next.get(id)||[])end=Math.min(end,latest.get(k))
      latest.set(id,end-duration.get(id))
      if(latest.get(id)===earliest.get(id))critical.add(id)
    }
    function shift(){
      const iso=k=>new Date(k*day).toISOString().slice(0,10)
      for(const id of conflicts){
        const n=map.get(id),end=endDate.get(id)
        if(end>2932897)throw Error(L('推算日期超过范围'))
        n.start=iso(end-duration.get(id));n.due=iso(end-1)
      }
    }
    return {tasks,order,critical,conflicts,sum,projectEnd,shift,map}
  }
  function reconcile(s){
    const m=index(s),moves=[]
    for(const {n} of m.values()){
      if(n.runs&&n.runs.map(x=>x.text).join('')!==n.title)delete n.runs
      if(!n.groups)continue
      const keep=[]
      for(const g of n.groups){
        const members=g.members.map(id=>m.get(id)).filter(x=>x?.p)
        const same=members.length&&members.every(x=>x.p===members[0].p)
        const parent=same?members[0].p:n,items=members.filter(x=>x.p===parent).sort((a,b)=>a.i-b.i)
        if(!items.length)continue
        g.members=parent.children.slice(items[0].i,items.at(-1).i+1).map(x=>x.id)
        if(parent!==n)moves.push([parent,g]);else keep.push(g)
      }
      if(keep.length)n.groups=keep;else delete n.groups
    }
    for(const [p,g] of moves)(p.groups??=[]).push(g)
  }
  function freshAll(objects){
    const copies=clone(objects), remap=new Map()
    const renew=n=>{
      remap.set(n.id,n.id=id());n.children.forEach(renew)
      for(const g of n.groups||[]){
        if(g.xm)g.xm.id=id()
        if(g.topic)g.topic.id=id()
      }
      if(n.xm?.callouts)for(const item of n.xm.callouts)item.id=id()
    }
    for(const copy of copies){
      if(copy.root){copy.id=id();renew(copy.root);copy.free.forEach(renew)}
      else renew(copy)
    }
    const relink=n=>{
      if(n.dependsOn)n.dependsOn=n.dependsOn.map(k=>remap.get(k)).filter(Boolean)
      if(remap.has(n.target))n.target=remap.get(n.target)
      for(const g of n.groups||[])g.members=g.members.map(k=>remap.get(k)||k)
      n.children.forEach(relink)
    }
    for(const copy of copies){
      if(copy.root){
        relink(copy.root);copy.free.forEach(relink)
        for(const r of copy.relations){
          r.from=remap.get(r.from);r.to=remap.get(r.to)
          if(r.xm)r.xm.id=id()
        }
      }else relink(copy)
    }
    return copies
  }
  const fresh=o=>freshAll([o])[0]
  function topKeys(s,keys){
    const m=index(s),set=new Set(keys.filter(k=>k!==s.root.id))
    return [...m.keys()].filter(k=>set.has(k)&&!ancestors(m,k).some(n=>set.has(n.id)))
  }
  function fragment(s,keys){
    const m=index(s),nodes=keys.includes(s.root.id)?[s.root]:topKeys(s,keys).map(k=>m.get(k).n)
    const part=sheet(1,true)
    part.root.children=nodes
    const ids=index(part)
    part.relations=s.relations.filter(r=>ids.has(r.from)&&ids.has(r.to))
    part.root.groups=list(s).filter(n=>!ids.has(n.id)).flatMap(n=>n.groups||[]).filter(g=>g.members.every(k=>ids.has(k)))
    return part
  }
  function paste(s,part,key,sibling=false){
    if(Array.isArray(part)){const tmp=sheet(1,true);tmp.root.children=part;part=tmp}
    part=clone(part)
    const available=index(part)
    for(const {n} of available.values())if(n.dependsOn)n.dependsOn=n.dependsOn.filter(k=>available.has(k))
    validate(book(part))
    const copy=fresh(part),nodes=copy.root.children
    const m=index(s),dest=m.get(key)||m.get(s.root.id)
    let anchor=dest.n
    for(const n of nodes){
      add(s,anchor.id,sibling?'sibling':'child',n)
      if(sibling)anchor=n
    }
    const target=sibling&&dest.p?dest.p:dest.n
    if(copy.root.groups?.length)(target.groups??=[]).push(...copy.root.groups)
    s.relations.push(...copy.relations)
    return nodes.map(n=>n.id)
  }
  function moveMany(s,keys,target,where='inside',side=0){
    const m=index(s),items=topKeys(s,keys).map(k=>m.get(k)),dest=m.get(target)
    if(!items.length||!dest||where!=='inside'&&!dest.group)return false
    const path=new Set([dest.n,...ancestors(m,target)])
    if(items.some(x=>path.has(x.n)))return false
    const parent=where==='inside'?dest.n:dest.p
    const group=parent?parent.children:s.free
    for(const x of items)x.group.splice(x.group.indexOf(x.n),1)
    let pos=where==='inside'?group.length:group.indexOf(dest.n)+(where==='after'?1:0)
    for(const e of items){
      const n=e.n
      if(parent===s.root){
        const hue=n.hue
        mainStyle(s,n,side||(where!=='inside'?dest.side:0))
        if(e.p===s.root&&hue!=null)n.hue=hue
      }
      if(parent){parent.fold=false;delete n.offsetX;delete n.offsetY;delete n.x;delete n.y}
      group.splice(pos++,0,n)
    }
    reconcile(s);return true
  }
  function adjustMany(s,keys,op){
    const m=index(s),items=topKeys(s,keys).map(k=>m.get(k))
    if(items.length<2||['front','back','flip'].includes(op)){for(const e of items)adjust(s,e.n.id,op);return}
    const first=items[0],last=items.at(-1)
    if(items.some(e=>e.group!==first.group))throw Error(L('批量调整需要选择同级主题'))
    const ids=items.map(e=>e.n.id)
    const prev=first.group[first.i-1],next=last.group[last.i+1]
    if(op==='outdent'&&first.p&&first.p!==s.root)moveMany(s,ids,first.p.id,'after')
    if(prev&&op==='indent')moveMany(s,ids,prev.id)
    if(prev&&op==='up')moveMany(s,ids,prev.id,'before')
    if(next&&op==='down')moveMany(s,ids,next.id,'after')
  }
  function ancestors(map,key){
    const result=[]
    for(let x=map.get(key);x?.p;x=map.get(x.p.id)) result.push(x.p)
    return result
  }
  function mainStyle(s,n,side=0) {
    const all=s.root.children, balance=all.reduce((a,c)=>a+(c.side||1),0)
    n.side=side||(balance>0?-1:1)
    const used=new Set(all.map(c=>c.hue))
    let h=0;while(used.has(h))h++
    n.hue=h
  }
  function add(s,key,how='child',given){
    const m=index(s),it=m.get(key)||m.get(s.root.id)
    let {n,p,group,i,side}=it
    const item=given||node('')
    if(how==='parent'&&group){
      item.title=item.title||L('上级主题');item.children=[n]
      Object.assign(item,{side,hue:n.hue,x:n.x,y:n.y})
      group[i]=item;return item
    }
    if(how==='child'||!group){
      group=n.children;i=group.length;p=n;n.fold=false;side=0
    }else if(how!=='before')i++
    if(p===s.root)mainStyle(s,item,side)
    if(group===s.free){item.x=(n.x||0)+25;item.y=(n.y||0)+70}
    item.title=item.title||((p===s.root?L('分支主题 '):p?L('子主题 '):L('自由主题 '))+(group.length+1))
    group.splice(i,0,item)
    return item
  }
  function remove(s,keys,keep=false){
    const m=index(s),set=new Set(keys)
    for(const k of [...keys].reverse()){
      let e=m.get(k)
      if(!e?.group)continue
      const kids=keep?e.n.children:[]
      if(keep)kids.forEach((c,j)=>{
        if(e.p===s.root)mainStyle(s,c,e.side)
        if(!e.p){c.x=e.n.x||0;c.y=(e.n.y||0)+j*72}
      })
      const i=e.group.indexOf(e.n);if(i>=0)e.group.splice(i,1,...kids)
    }
    const remains=index(s)
    s.relations=s.relations.filter(r=>remains.has(r.from)&&remains.has(r.to))
    for(const {n} of remains.values()){
      if(set.has(n.target))delete n.target
      if(n.dependsOn)n.dependsOn=n.dependsOn.filter(k=>remains.has(k))
    }
  }
  function move(s,key,target,where='inside',side=0) {
    const m=index(s),a=m.get(key),b=m.get(target)
    if(!a?.group||!b||key===target||ancestors(m,target).includes(a.n))return false
    const inside=where==='inside',p=inside?b.n:b.p,g=inside?b.n.children:b.group
    if(!g)return false
    a.group.splice(a.group.indexOf(a.n),1)
    const dest=inside?g.length:g.indexOf(b.n)+(where==='after'?1:0)
    if(p===s.root){const hue=a.n.hue;mainStyle(s,a.n,side||(!inside?b.side:0));if(a.p===s.root&&hue!=null)a.n.hue=hue}
    if(p){p.fold=false;delete a.n.offsetX;delete a.n.offsetY}
    g.splice(dest,0,a.n)
    return true
  }
  function adjust(s,key,op) {
    const m=index(s),e=m.get(key)
    if(!e?.group)return
    const siblings=e.group.filter(x=>e.p!==s.root||s.layout!=='map'||(x.side||1)===e.side)
    const i=siblings.indexOf(e.n),prev=siblings[i-1],next=siblings[i+1]
    if(op==='indent'&&prev&&e.p)move(s,key,prev.id)
    if(op==='outdent'&&e.p&&e.p!==s.root)move(s,key,e.p.id,'after')
    if(op==='up'&&prev)move(s,key,prev.id,'before')
    if(op==='down'&&next)move(s,key,next.id,'after')
    if(op==='flip'&&e.p===s.root)e.n.side=-e.side
    if(op==='front'||op==='back'){e.group.splice(e.i,1);e.group[op==='front'?'push':'unshift'](e.n)}
  }
  class History {
    constructor(data=book()){this.reset(data)}
    reset(data){this.data=validate(data);this.page=0;this.sel=[];this.past=[];this.future=[];this.saved=JSON.stringify(data)}
    get s(){return this.data.sheets[this.page]}
    get dirty(){return this.saved!==JSON.stringify(this.data)}
    snap(){return {text:JSON.stringify(this.data),page:this.page,sel:[...this.sel]}}
    restore(a){this.data=JSON.parse(a.text);this.page=a.page;this.sel=a.sel}
    edit(fn){
      const old=this.snap()
      try{fn(this.s);validate(this.data);this.data.sheets.forEach(reconcile)}catch(err){this.restore(old);throw err}
      const now=JSON.stringify(this.data)
      if(now===old.text)return false
      if(now.length>79000000){this.restore(old);throw Error(L('内容过大，请拆分文档或移除附件。'))}
      this.past.push(old)
      while(this.past.length>120||this.past.length>1&&this.past.reduce((a,x)=>a+x.text.length,0)>40000000)this.past.shift()
      this.future=[];return true
    }
    step(redo=false){
      let a=redo?this.future:this.past,b=redo?this.past:this.future
      if(a.length){b.push(this.snap());this.restore(a.pop());return true}
      return false
    }
  }
  return {colors,structures,clone,id,node,sheet,book,index,list,validate,schedule,isTask,fresh,freshAll,reconcile,fragment,paste,moveMany,topKeys,adjustMany,ancestors,mainStyle,add,remove,move,adjust,History}
})()
if(typeof module!=='undefined')module.exports=Branch
