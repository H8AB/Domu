// Run against a generated HTML file. Use a new output path for the saved copy.
import AppKit
import WebKit
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let cfg = WKWebViewConfiguration()
cfg.websiteDataStore = WKWebsiteDataStore.nonPersistent()
let web = WKWebView(frame: NSRect(x:0,y:0,width:1200,height:760), configuration:cfg)
let src = URL(fileURLWithPath: CommandLine.arguments[1])
let dst = URL(fileURLWithPath: CommandLine.arguments[2])
let check = """
(() => {
 const el = id => document.getElementById(id)
 const assert = (b,msg) => { if(!b)throw Error(msg) }
 const nodes = () => Array.from(document.querySelectorAll('main svg [data-node]'))
 const text = g => g.getAttribute('aria-label')
 const original = nodes().length
 assert(original>0 && !el('editor').hidden,'viewer not running')
 const press = key => el(key).click()
 const add = (key,value) => {press(key); el('value').value=value;press('ok')}
 const root = text(nodes()[0])
 if(root==='露营准备' && original===7){
   const water=nodes().find(n=>text(n)==='饮用水')
   assert(water,'missing water')
   assert(el('status').innerText.includes('另存为 HTML'),'no save hint')
   water.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}))
   water.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,button:0}))
   assert(el('dialog').open && el('value').value==='饮用水','double click wrong topic')
   el('value').value='饮用水两瓶';press('ok')
   assert(nodes().some(n=>text(n)==='饮用水两瓶')&&el('state').innerText==='未保存','local edit')
   press('undo')
   assert(nodes().some(n=>text(n)==='饮用水')&&!nodes().some(n=>text(n)==='饮用水两瓶')&&nodes().length===7,'camp undo')
   assert(el('state').textContent==='','undo to original should clear unsaved state')
   nodes()[0].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}))
   window.checkedWater=true
 }

 press('rename');el('value').value='   ';press('ok')
 assert(el('dialog').open && el('fieldError').textContent && text(nodes()[0])===root,'blank input')
 press('cancel')
 add('rename','测试 </script> & <b> ' + root)
 assert(text(nodes()[0]).startsWith('测试 </script>'),'rename')
 assert(el('state').textContent==='未保存','unsaved')
 assert(!window.dispatchEvent(new Event('beforeunload',{cancelable:true})),'leave guard')
 add('child','测试子主题')
 add('peer','新增同级')
 assert(nodes().length===original+2,'add')
 press('remove')
 assert(nodes().length===original+1,'remove')
 press('undo');assert(nodes().length===original+2,'undo')
 press('redo');assert(nodes().length===original+1,'redo')
 press('fold');assert(nodes().length===1,'fold')
 press('fold');assert(nodes().length===original+1,'expand')
 const value=el('fit').textContent
 press('more');assert(el('fit').textContent!==value,'zoom')
 press('fit')
 el('layout').value='right';el('layout').dispatchEvent(new Event('change'))
 assert(el('layout').value==='right','change layout')
 if(el('sheet').options.length>1){
   const sheet = el('sheet')
   sheet.value='1';sheet.dispatchEvent(new Event('change'))
   assert(text(nodes()[0])!==root,'switch sheet')
   sheet.value='0';sheet.dispatchEvent(new Event('change'))
 }
 // Capture exactly the blobs the two Save buttons would download, without a save dialog.
 window.payloads=[]
 URL.createObjectURL=b=>{window.payloads.push(b);return 'blob:local'}
 HTMLAnchorElement.prototype.click=function(){}
 press('save');press('native')
 assert(payloads.length===2,'downloads')
 return window.checkedWater ? -original : original
})()
"""
final class Test: NSObject, WKNavigationDelegate {
 var count=0
 func webView(_ sender: WKWebView, didFinish navigation: WKNavigation!) {
  if count != 0 {
   web.evaluateJavaScript("""
   document.querySelectorAll('main [data-node]').length===\(count+1) &&
   document.querySelector('main [data-node]').getAttribute('aria-label').startsWith('测试 </script> & <b> ') &&
   document.getElementById('layout').value==='right' && !document.querySelector('main b')
   """){result,error in
    guard result as? Bool == true else {print("Reopen failed",String(describing:error));exit(3)}
    print("PASS WebKit offline save, reload, preserved layout and escaped document");exit(0)
   }
   return
  }
  web.evaluateJavaScript(check){result,error in
   guard let number=result as? Int else {print("Failed",String(describing:error));exit(1)}
   if CommandLine.arguments.contains("--camp") {guard number == -7 else {print("Camp was not exercised");exit(6)};print("PASS seven topics, water double-click, rename and undo without saving")}
   self.count=abs(number)
   print("PASS WebKit render and edit",abs(number),"visible topics")
   web.callAsyncJavaScript("""
    const html=await payloads[0].text(), raw=await payloads[1].text()
    const input=document.getElementById('file')
    const press=id=>document.getElementById(id).click()
    const read=async raw=>{
      const t=new DataTransfer()
      t.items.add(new File([raw],'invalid.branchmap'))
      input.files=t.files
      await input.onchange({target:input})
    }
    window.confirm=()=>true
    await read('{"invalid":!}')
    if(document.getElementById('undo').disabled || !document.getElementById('status').innerText.includes('保留'))throw Error('corrupt input')
    const parser=DOMParser.prototype.parseFromString
    DOMParser.prototype.parseFromString=function(){DOMParser.prototype.parseFromString=parser;throw Error('simulated render failure')}
    await read(raw)
    if(document.getElementById('undo').disabled)throw Error('lost history')
    window.confirm=()=>false
    press('new')
    document.getElementById('value').value='社区花园'
    press('ok')
    if(!document.getElementById('dialog').open)throw Error('discarded despite cancellation')
    window.confirm=()=>true
    press('ok')
    if(document.querySelectorAll('main [data-node]').length!==1)throw Error('blank sheet')
    const key=k=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}))
    key('Tab')
    document.getElementById('value').value='选种';press('ok')
    key('Enter')
    document.getElementById('value').value='播种';press('ok')
    if(document.querySelectorAll('main [data-node]').length!==3)throw Error('new topic keyboard')
    press('save')
    const blank=new DOMParser().parseFromString(await payloads[2].text(),'text/html')
    const created=JSON.parse(blank.getElementById('book').textContent)
    if(created.sheets[0].root.children.map(c=>c.title).join(',')!=='选种,播种')throw Error('new map save')
    const transfer=new DataTransfer()
    transfer.items.add(new File([raw], 'sample.branchmap'))
    input.files=transfer.files
    window.confirm=()=>true
    document.getElementById('undo').click()
    await input.onchange({target:input})
    if(document.getElementById('layout').value!=='right'||!document.getElementById('undo').disabled)throw Error('open native')
    const doc=new DOMParser().parseFromString(html,'text/html')
    if(JSON.stringify(JSON.parse(doc.querySelector('#book').textContent))!==raw)throw Error('saved copies differ')
    if(!doc.querySelector('#fallback').textContent.includes('测试子主题'))throw Error('outline')
    return html
    """,arguments:[:],in:nil,in:.page){result in
      do{
        guard let html=try result.get() as? String else{exit(4)}
        try Data(html.utf8).write(to:dst,options:.withoutOverwriting)
        print("PASS native import, identical HTML and native documents, fallback outline")
        web.loadFileURL(dst,allowingReadAccessTo:dst)
      }catch{print(error);exit(2)}
    }
  }
 }
}
let visitor=Test()
web.navigationDelegate=visitor
web.loadFileURL(src,allowingReadAccessTo:src)
DispatchQueue.main.asyncAfter(deadline:.now()+25){print("Timed out");exit(5)}
app.run()
