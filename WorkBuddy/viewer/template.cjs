'use strict'
const shell=__SHELL__
const esc=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
function list(nodes){
  return '<ul>'+nodes.map(n=>'<li>'+esc(n.title)+(n.label?' · '+esc(n.label):'')+
    (n.children.length?list(n.children):'')+'</li>').join('')+'</ul>'
}
module.exports=data=>{
  const outline='<p>当前为文字预览。请下载 HTML 后用浏览器打开，或在 WorkBuddy 里选「更多操作 → 在外部浏览器打开」。改好后点「保存导图」。</p>'+
    data.sheets.map(s=>'<h2>'+esc(s.name)+'</h2>'+list([s.root,...s.free])).join('')
  const payload=JSON.stringify(data).replace(/</g,'\\u003c')
  return shell.replace(/__BOOK__|__OUTLINE__/g,token=>token==='__BOOK__'?payload:outline)
}
