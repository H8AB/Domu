'use strict'
// Region selection is in diagram coordinates. Neither UI chrome nor the desktop is captured.
let regionTool='',clipRect=null
function beginRegion(kind){
 if(mode!=='map')setMode('map')
 regionTool=kind
 $('hint').hidden=false
 $('hint').innerHTML=(kind==='crop'?L('拖动框选需要导出的区域'):L('拖动框选一个专区'))+word('exitRegion',L('取消  Esc'))
 stage.style.cursor='crosshair'
 $('handles').innerHTML=''
}
function exitRegion(){
 regionTool='';stage.style.cursor='';drag=null;clipRect=null;render()
}
function selectRegion(e){
 const a=projectPoint(drag.x,drag.y),b=projectPoint(e.clientX,e.clientY)
 const l=Math.min(a.x,b.x),t=Math.min(a.y,b.y),w=Math.abs(a.x-b.x),h=Math.abs(a.y-b.y)
 clipRect={l,t,w,h,r:l+w,u:t+h}
 const r=stage.getBoundingClientRect()
 $('handles').innerHTML=`<div class="dragbox" style="left:${Math.min(drag.x,e.clientX)-r.x}px;top:${Math.min(drag.y,e.clientY)-r.y}px;width:${w*view().z}px;height:${h*view().z}px;box-shadow:0 0 0 3500px #171f312a"></div>`
}
function finishRegion(){
 const rect=clipRect,kind=regionTool
 exitRegion()
 if(!rect||rect.w<12||rect.h<12)return toast(L('请拖出更大的区域'))
 if(kind==='crop'){exportFile('png',focusId,rect);return}
 ask(L('专区名称'),L('新专区'),title=>edit(s=>{(s.zones??=[]).push({...rect,title,color:'#7d9dcc'})}))
}
function zoneDialog(i){
 const zone=H.s.zones[i]
 if(!zone)return
 dialog(L('编辑专区'),`<label>${L('名称')}<input name="title" value="${esc(zone.title)}"></label><label>${L('边框与背景')}<input type="color" name="color" value="${D.col(zone.color,'#7d9dcc')}"></label>${word('removeZone:'+i,L('删除专区'),'light')}`,f=>edit(()=>Object.assign(zone,f)))
}
function presetDialog(){
 const s=H.s,presets=H.data.presets||[]
 const rows=presets.map((z,i)=>`<div class="row gap">${word('applyPreset:'+i,z.title,'light')+word('deletePreset:'+i,L('移除'))}</div>`).join('')
 dialog(L('文档风格'),rows+`<p class="gap">${L('将当前画布配色、文字和线条设置保存为可在本文档其他画布使用的风格。')}</p><input name="title" maxlength="24" placeholder="${L('风格名称')}" value="${L('风格 ')}${presets.length+1}">`,f=>{
   if(!f.title.trim())return false
   const style={}
   for(let k of presetKeys)if(s[k]!==undefined)style[k]=B.clone(s[k])
   edit(()=>{(H.data.presets??=[]).push({title:f.title,style})})
 },L('保存风格'))
}
const presetKeys=['theme','bg','palette','font','line','curve','dots','mono','dash','arrows','compact','uniform','numbers','follow','watermark']
function extraAction(a,arg){
 switch(a){
 case 'crop':case 'zone':beginRegion(a);break
 case 'exitRegion':exitRegion();break
 case 'removeZone':dismiss();edit(s=>s.zones.splice(+arg,1));break
 case 'presets':presetDialog();break
 case 'applyPreset':{
  const z=H.data.presets[+arg];dismiss()
  edit(s=>{for(const k of presetKeys)s[k]=z.style[k]!==undefined?B.clone(z.style[k]):undefined});break
 }
 case 'deletePreset':dismiss();edit(()=>H.data.presets.splice(+arg,1));break
 case 'audio':if(selection())post('audio');else toast(L('请先选择主题'));break
 case 'listen':if(selection()?.audio)post('listen',selection().audio.data);break
 case 'stopAudio':post('stopAudio');break
 case 'clearAudio':post('stopAudio');changeAll({audio:undefined});break
 case 'batch':batchChildren();break
 case 'mapAll':exportAll();break
 case 'linkCard':if(selection())ask(L('链接卡片地址'),selection().link,url=>changeAll({link:url&& !/^https?:\/\//i.test(url)?'https://'+url:url,linkCard:!!url}));break
 case 'dropLink':dismiss();command('deleteRelation:'+arg);break
 case 'deleteRelation':edit(s=>s.relations.splice(+arg,1));selectedRel=-1;break
 case 'newIllustration':illustrations();break
 case 'art':insertArt(arg);break
 case 'math':formulaDialog();break
 }
}
function batchChildren(){
 const key=H.sel[0]||H.s.root.id
 dialog(L('批量添加子主题'),`<p>${L('每行一个主题，用两个空格或 Tab 缩进一级。')}</p><textarea name="topics" rows="9" placeholder="${L('准备工作&#10;  整理资料&#10;  确认时间&#10;执行计划')}"></textarea>`,f=>{
   if(!f.topics.trim())return false
   const root=Formats.markdown(L('# 批量添加\n')+f.topics.replace(/^#+ /gm,''),L('分支')).sheets[0].root
   edit(s=>{H.sel=root.children.map(n=>B.add(s,key,'child',n).id)},true)
 },L('添加'))
}
function illustrations(){
 if(!selection())return toast(L('请先选择主题'))
 dialog(L('插画与贴纸'),'<div class="templates">'+['idea','goal','data','mountain','clock','book'].map((k,i)=>`<button class="light" type="button" data-act="art:${k}">${art(k)}<span>${[L('灵感'),L('目标'),L('增长'),L('远景'),L('时间'),L('阅读')][i]}</span></button>`).join('')+'</div>',null,'',true)
}
function art(k){
 const scenes={
 idea:'<circle cx="90" cy="59" r="35" fill="#ffc65e"/><path d="M73 86l5 13h24l6-15M84 108h12M90 86V64m-9-8 9 9 9-9M38 65H25m130 0h-13M42 21l10 9m86-9-10 9"/>',
 goal:'<circle cx="83" cy="68" r="48" fill="#fa876d"/><circle cx="83" cy="68" r="32" fill="#fff"/><circle cx="83" cy="68" r="15" fill="#fa876d"/><path d="M83 68l54-47m-20 17V22l17-13 3 12 14 3-15 14Z" fill="#69cfbd"/>',
 data:'<path fill="#94dec8" d="M37 113V82h22v31Zm44 0V61h22v52Zm44 0V39h22v74Z"/><path d="M24 66l33-22 31 2 44-30m-22 0h22v13M23 114h135"/>',
 mountain:'<circle cx="126" cy="40" r="23" stroke="none" fill="#ffbb60"/><path d="M12 110l57-88 55 88Z" fill="#79bdd9"/><path d="M73 110l36-60 51 60Z" fill="#7fd2b7"/><path d="M47 56l22-34 19 29-9 8-11-7-10 9Z" fill="#fff"/>',
 clock:'<circle cx="90" cy="68" r="46" fill="#bcadfa"/><circle cx="90" cy="68" r="37" fill="#fff"/><path d="M90 44v26l17 9M52 20l-13 14m89-14 13 14M64 106l-7 10m59-10 7 10"/>',
 book:'<path fill="#87bfed" d="M22 33q36-9 68 8 32-17 68-8v77q-35-9-68 8-32-17-68-8Z"/><path fill="#fff" d="M32 22q29-6 58 10 29-16 58-10v75q-30-5-58 11-29-16-58-11Z"/><path d="M90 32v76m-44-62 28 5m-28 15 28 5m31-20 28-5m-28 25 28-5"/>'
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="132" viewBox="0 0 180 132"><g stroke="#253651" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round">${scenes[k]||''}</g></svg>`
}
async function insertArt(k){
 dismiss()
 const img=new Image();img.src='data:image/svg+xml;base64,'+Formats.base64(art(k));await img.decode()
 const c=document.createElement('canvas');c.width=540;c.height=396
 c.getContext('2d').drawImage(img,0,0,c.width,c.height)
 changeAll({image:c.toDataURL('image/png'),imgW:138,imgH:101})
}
function formulaDialog(){
 const n=selection();if(!n)return
 dialog(L('方程与符号'),`<input id="formula" name="value" value="${esc(n.equation||'')}"><p class="gap">${L('支持 x^2、x_1、\\alpha、\\pi、\\sqrt 等简写。')}</p><div class="rowS gap">${[...'∑∏∫√∂≈≡≠±×÷≤≥∞∈∩∪⇒πθφλΔαβγΩ'].map(x=>word('symbol:'+x,x,'light')).join('')}</div>`,f=>changeAll({equation:typeset(f.value)}))
}
function typeset(v){
 const glyphs={alpha:'α',beta:'β',gamma:'γ',pi:'π',theta:'θ',sigma:'σ',sqrt:'√',sum:'∑',int:'∫',times:'×',infty:'∞',pm:'±',le:'≤',ge:'≥',neq:'≠',Delta:'Δ',omega:'ω',lambda:'λ',cdot:'·'}
 return v.replace(/\\([a-zA-Z]+)/g,(m,k)=>glyphs[k]||m).replace(/([\^_])(?:\{([0-9+\-=()]+)\}|([0-9]))/g,(m,mode,a,b)=>[...(a||b)].map(c=>(mode==='^'?'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾':'₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎')['0123456789+-=()'.indexOf(c)]).join(''))
}
let pageCallback=null
async function exportAll(){
 try{
   post('beginPDF')
   for(const s of H.data.sheets){
     const {svg,w,h}=Paint.exportSVG(D.layout(s))
     document.body.classList.add('printing');$('print').innerHTML=svg;$('print').hidden=false
     $('print').style.width=w+'px';$('print').style.height=h+'px'
     await document.fonts.ready;await new Promise(done=>setTimeout(done,90))
     await new Promise((resolve,reject)=>{pageCallback={resolve,reject};post('render','page',{w,h,labels:printCharacters()})})
   }
   post('finishPDF')
 }catch(e){post('problem',e.message)}
}
