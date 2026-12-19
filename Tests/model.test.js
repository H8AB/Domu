'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),B=require('../Web/model.js'),D=require('../Web/layout.js')
test('插入前后同级及上级，保留子树',()=>{
 let s=B.sheet(),a=s.root.children[0],c=B.add(s,a.id),before=B.add(s,c.id,'before'),after=B.add(s,c.id,'sibling'),p=B.add(s,c.id,'parent')
 assert.deepEqual(a.children,[before,p,after]);assert.equal(p.children[0],c)
 B.remove(s,[p.id],true);assert.deepEqual(a.children,[before,c,after])
})
test('重排、换边、禁止循环，删除时清理联系',()=>{
 let s=B.sheet(),a=s.root.children[0],c=B.add(s,a.id),d=B.add(s,c.id)
 assert.equal(B.move(s,a.id,d.id),false);assert.equal(B.move(s,a.id,a.id),false)
 B.adjust(s,a.id,'down');assert.equal(s.root.children[1],a)
 B.adjust(s,a.id,'flip');assert.equal(a.side,-1)
 B.move(s,c.id,s.root.id,'inside',-1);assert.equal(c.side,-1)
 s.relations.push({from:a.id,to:d.id,title:'测试'})
 B.remove(s,[c.id]);assert(!B.index(s).has(d.id));assert.equal(s.relations.length,0)
})
test('复制画布生成新 ID 并重定向内部引用',()=>{
 let s=B.sheet(),n=s.root.children[0]
 n.target=s.root.id;s.relations=[{from:s.root.id,to:n.id,title:'关系'}]
 let b=B.book(s),copy=B.fresh(s);b.sheets.push(copy);B.validate(b)
 assert.equal(copy.relations[0].to,copy.root.children[0].id)
 assert.equal(copy.root.children[0].target,copy.root.id)
})
test('撤销跨画布并恢复选择，分叉后清空重做',()=>{
 let h=new B.History(),saved=h.s.id;h.sel=[h.s.root.id]
 h.edit(()=>{h.data.sheets.push(B.sheet(2));h.page=1;h.sel=[]})
 assert(h.dirty);h.step();assert.equal(h.s.id,saved);assert.equal(h.sel[0],h.s.root.id);assert(!h.dirty)
 h.step(true);assert.equal(h.page,1);h.step();h.edit(s=>s.root.title='重写');assert(!h.step(true))
})
test('无效文档、重复 ID、过深嵌套和无效图片均回退',()=>{
 let h=new B.History()
 assert.throws(()=>h.edit(s=>s.root.id=s.root.children[0].id))
 assert.throws(()=>h.edit(s=>{let n=s.root;for(let i=0;i<170;i++){let c=B.node();n.children.push(c);n=c}}))
 assert.throws(()=>h.edit(s=>s.root.image='http://invalid/'))
 assert.throws(()=>B.validate({}))
 assert(!h.dirty)
})
test('非对称树在所有 13 个方向与结构下主题不重叠',()=>{
 let s=B.sheet(),long='多语言 🪴 排版测试\n第二行 — one two three'
 for(const [i,n] of s.root.children.entries()){
   for(let j=0;j<i+2;j++){
     let c=B.node(j%2?long:'分支'+j);n.children.push(c)
     if(j%2)c.children.push(B.node('深层'))
   }
 }
 for(const l of Object.keys(B.structures)){
   s.layout=l
   for(const dense of [false,true]){
     s.compact=dense
     const {boxes}=D.layout(s)
     for(let i=0;i<boxes.length;i++)for(const a of boxes.slice(0,i)){
       let b=boxes[i]
       assert(Math.abs(a.x-b.x)>=(a.w+b.w)/2-.01||Math.abs(a.y-b.y)>=(a.h+b.h)/2-.01,l+' '+a.n.title+' '+b.n.title)
     }
   }
 }
})
test('千节点布局、折叠与聚焦',()=>{
 const s=B.sheet()
 for(const n of s.root.children)for(let i=0;i<250;i++)n.children.push(B.node(String(i)))
 assert.equal(D.layout(s).boxes.length,1005)
 s.root.children[0].fold=true;assert.equal(D.layout(s).boxes.length,755)
 assert.equal(D.layout(s,s.root.children[1].id).boxes.length,251)
})
test('随机 800 步结构调整的 ID 与可达性',()=>{
 let s=B.sheet(),x=882,rand=m=>(x=(Math.imul(x,1664525)+1013904223)>>>0)%m
 for(let i=0;i<800;i++){
   const nodes=B.list(s),a=nodes[rand(nodes.length)],b=nodes[rand(nodes.length)]
   let count=nodes.length
   if(i%6===0){B.add(s,a.id);count++}
   else B.move(s,a.id,b.id,['before','after','inside'][rand(3)])
   assert.equal(B.index(s).size,count);B.validate(B.book(s))
 }
})
test('混合局部结构 380 棵树，所有可见节点在画布内且互不重叠',()=>{
 let seed=2026
 const random=m=>((seed=(Math.imul(seed,1103515245)+12345)>>>0)%m)
 for(let i=0;i<380;i++){
   const s=B.sheet(),modes=Object.keys(B.structures)
   s.layout=modes[i%13];s.compact=!!(i%2)
   const nodes=s.root.children.slice()
   for(let j=0;j<32;j++){
     const c=B.node('混合'.repeat(1+random(30)),{layout:modes[random(13)],...(j%9===0?{boundary:true,summary:'有一定长度的概要'.repeat(3)}:{})})
     nodes[random(nodes.length)].children.push(c);nodes.push(c)
   }
   const {boxes,extent}=D.layout(s)
   assert.equal(boxes.length,37)
   for(const [j,b] of boxes.entries()){
     assert(b.x-b.w/2>=extent.l&&b.y-b.h/2>=extent.t&&b.x+b.w/2<=extent.r&&b.y+b.h/2<=extent.u)
     for(const a of boxes.slice(0,j))assert(Math.abs(a.x-b.x)>=(a.w+b.w)/2-.01||Math.abs(a.y-b.y)>=(a.h+b.h)/2-.01)
   }
 }
})
test('时间轴交替两轨，鱼骨斜肋，树型表格按行分摊',()=>{
 const s=B.sheet()
 for(let n of s.root.children)n.children=[B.node('示例'),B.node('示例\n多行')]
 s.layout='timeline'
 let {root}=D.layout(s)
 assert(root.children[0].y*root.children[1].y<0&&root.children[0].x<root.children[1].x)
 s.layout='fish'
 const rib=D.layout(s).aux.filter(g=>g.dot)
 assert.equal(rib.length,4);assert(rib.every(g=>g.x!==g.ex&&g.ey!==0))
 s.layout='table';root=D.layout(s).root
 const [a,b]=root.children
 assert.equal(a.x,b.x);assert.equal(a.h+2,a.children.reduce((v,t)=>v+t.h+2,0))
})
test('画布合并重定向跨画布引用，范围内分组一并复制',()=>{
 const s=B.sheet(),t=B.sheet(2),[a,b]=s.root.children
 a.target=t.root.id;b.target=a.id
 s.root.groups=[{kind:'boundary',members:[a.id,b.id],title:'测试'}]
 const [u,v]=B.freshAll([s,t])
 assert.equal(u.root.children[0].target,v.root.id)
 assert.deepEqual(u.root.groups[0].members,u.root.children.slice(0,2).map(n=>n.id))
 const keys=B.paste(t,B.fragment(s,[a.id,b.id]),t.root.id)
 assert.equal(t.root.children.at(-1).target,keys[0]);assert.deepEqual(t.root.groups[0].members,keys)
})
test('多分支移动预检循环，批量缩进、提升与移位',()=>{
 const s=B.sheet(),[a,b,c,d]=s.root.children,child=B.add(s,b.id)
 const keys=[b.id,c.id],before=JSON.stringify(s)
 assert(!B.moveMany(s,keys,child.id));assert.equal(JSON.stringify(s),before)
 B.adjustMany(s,keys,'indent');assert.deepEqual(a.children,[b,c])
 B.adjustMany(s,keys,'outdent');assert.deepEqual(s.root.children,[a,b,c,d])
 B.adjustMany(s,keys,'up');assert.deepEqual(s.root.children,[b,c,a,d])
})
test('任务依赖检查循环、最长工期和冲突顺延，复制重连，删除清理',()=>{
 const h=new B.History()
 h.edit(s=>{
   const [a,b,c]=s.root.children
   Object.assign(a,{start:'2026-12-01',due:'2026-12-03',hours:4.5})
   Object.assign(b,{start:'2026-12-02',due:'2026-12-05',hours:5,dependsOn:[a.id]})
   Object.assign(c,{start:'2026-12-06',due:'2026-12-06',dependsOn:[b.id]})
 })
 const result=B.schedule(h.s)
 assert.equal(result.sum,9.5);assert.equal(result.conflicts.size,2);assert.equal(result.projectEnd,8)
 assert.equal(result.critical.size,3)
 assert.throws(()=>h.edit(s=>{s.root.children[0].dependsOn=[s.root.children[2].id]}),/循环/)
 h.edit(s=>B.schedule(s).shift());assert.equal(h.s.root.children[2].due,'2026-12-08')
 assert.equal(B.schedule(h.s).conflicts.size,0)
 const copy=B.fresh(h.s)
 assert.deepEqual(copy.root.children[1].dependsOn,[copy.root.children[0].id])
 B.remove(copy,[copy.root.children[0].id]);assert.deepEqual(copy.root.children[0].dependsOn,[])
})
test('本地模型拒绝异常分组、失效图片、畸形坐标或列数',()=>{
 const h=new B.History()
 for(const fn of [s=>s.columns=-4,s=>s.root.groups=[null],s=>s.root.image='file:///tmp/example',s=>s.relations.push({from:'a',to:'b',title:'z',dx:'1'})])assert.throws(()=>h.edit(fn))
 assert(!h.dirty)
})
test('中英文换行保留文本，避开行首标点、行尾左括号和单字尾行',()=>{
 const s=B.sheet(),n=s.root.children[0]
 for(const title of ['① 明确介绍定位与受众（第一步·先做）','浏览当地历史与特色文化：了解当地人文。','检查各项主要事项（城市文化与山海风光）','Collect useful project notes and examples']){
  n.title=title
  const lines=D.layout(s).byId.get(n.id).title
  assert.equal(lines.join(''),title)
  assert.ok(lines.length>=2 && lines.at(-1).length>=2,JSON.stringify(lines))
  for(const line of lines)assert.doesNotMatch(line,/^[）。，：！？、]|（$/)
  if(title.startsWith('①'))assert.equal(lines[1],'（第一步·先做）')
  if(title.startsWith('Collect'))assert.ok(lines[0].endsWith(' '))
 }
})
test('换行不拆分组合字符、表情和显式空行',()=>{
 const s=B.sheet(),n=s.root.children[0]
 n.width=107;n.title='目标👨‍👩‍👧‍👦测试\n\ne\u0301quipe计划'
 const lines=D.layout(s).byId.get(n.id).title
 assert.ok(lines.some(x=>x.includes('👨‍👩‍👧‍👦')) && lines.some(x=>x.includes('e\u0301')) && lines.includes(''))
 assert.equal(lines.join(''),n.title.replaceAll('\n',''))
})
