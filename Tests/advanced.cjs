'use strict'
// Generate an original editable exhibit with the same codec as the application.
const fs=require('node:fs'),vm=require('node:vm')
const B=require('../Web/model.js'),D=require('../Web/layout.js')
const ctx={L:require("../Web/locale.js"),Branch:B,Diagram:D,TextEncoder,TextDecoder,Uint8Array,DataView,btoa,atob,console}
const F=vm.runInNewContext(['xmind','formats'].map(k=>fs.readFileSync('Web/'+k+'.js','utf8')).join('\n')+'\nFormats',ctx)
const sample=B.book()
sample.sheets=[]
const add=(p,title,fields={})=>{let n=B.node(title,fields);p.children.push(n);return n}
function sheet(title,layout,theme='海湾'){
 const s=B.sheet(sample.sheets.length+1,true)
 s.name=title;s.layout=layout;s.root.title=title;s.theme=theme
 sample.sheets.push(s);return s
}
const first=sheet('城市漫游','map','晨光')
let [plan,visit,collect,share]=['行前准备','沿河路线','影像采集','回家整理'].map((v,i)=>add(first.root,v,{hue:i,side:i<2?1:-1}))
plan.layout='right'
const start=add(plan,'预订船票',{note:'从北码头出发',label:'出发、预约',marker:'❶',todo:false,owner:'小禾',due:'2026-12-22',start:'2026-12-19',progress:50})
const pack=add(plan,'收拾背包',{callout:'别忘了雨具',runs:[{text:'收拾'},{text:'背包','fo:font-weight':'bold','fo:color':'#da5c51'}]})
add(plan,'地铁换乘',{attachment:{name:'路线说明.txt',data:F.base64('沿蓝线到北码头，步行五分钟。')}})
plan.groups=[{kind:'boundary',members:[start.id,pack.id],title:'出发前一晚'},{kind:'summary',members:[start.id,pack.id],title:'检查清单'}]
const a=add(visit,'老桥与早市'),b=add(visit,'书屋与花园')
add(collect,'建筑细节');add(collect,'路人访谈')
add(share,'备份当天照片');add(share,'编排图文游记')
first.relations=[{from:a.id,to:b.id,title:'步行 15 分钟'}]
first.free.push(B.node('备选 · 去美术馆',{x:-30,y:330}))
const rows=[['准备','选择主题','规划路线'],['出发','确认天气','收拾装备','接驳交通'],['拍摄','街景','人物'],['归档','双份备份','校色','发布']]
for(const [title,layout,theme] of [['时间轴','timeline'],['鱼骨分析','fish','果园'],['分工矩阵','matrix'],['树型表格','table','薰衣草'],['主题网格','grid'],['混合结构','map','晨光'],['纵向时间轴','time']]){
 const s=sheet(title,layout,theme)
 rows.forEach(([label,...items],i)=>{
   const n=add(s.root,label,{hue:i,side:i<2?1:-1})
   if(layout==='map')n.layout=['org','right','tree','up'][i]
   for(const item of items)add(n,item)
 })
}
share.target=sample.sheets[1].root.id
B.validate(sample)
for(const [key,body] of [['branchmap',JSON.stringify(sample)],['xmind',F.write(sample,first,'xmind')]])fs.writeFileSync('work/verify/advanced.'+key,body)
