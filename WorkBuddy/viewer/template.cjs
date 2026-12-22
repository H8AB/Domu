'use strict'
const shell=__SHELL__
const esc=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
function list(nodes){
  return '<ul>'+nodes.map(n=>'<li>'+esc(n.title)+(n.label?' · '+esc(n.label):'')+
    (n.children.length?list(n.children):'')+'</li>').join('')+'</ul>'
}
module.exports=data=>{
  const outline='<p>当前为文字预览。下载 HTML 后用浏览器打开。双击主题改名，编辑后点「另存为 HTML」。</p>'+
    data.sheets.map(s=>'<h2>'+esc(s.name)+'</h2>'+list([s.root,...s.free])).join('')
  const payload=JSON.stringify(data).replace(/</g,'\\u003c')
  return shell.replace(/__BOOK__|__OUTLINE__/g,token=>token==='__BOOK__'?payload:outline)
}
