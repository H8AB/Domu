import AppKit
import WebKit
import CryptoKit
import AVFoundation
import PDFKit

typealias Payload = [String:Any]
func json(_ value:Any) -> String {
    guard let data=try? JSONSerialization.data(withJSONObject:value,options:[.fragmentsAllowed]) else{return "null"}
    return String(decoding:data,as:UTF8.self)
}
final class MapWindow:NSWindow {
    override func performKeyEquivalent(with event:NSEvent)->Bool {
        if event.modifierFlags.contains(.command), let key=event.charactersIgnoringModifiers?.lowercased(), ["x","c","v","a","z","s","d","f","o","n","k","+","=","-","0","1"].contains(key),!event.modifierFlags.contains(.control),!event.modifierFlags.contains(.option) {
            return NSApp.mainMenu?.performKeyEquivalent(with:event) == true || super.performKeyEquivalent(with:event)
        }
        return super.performKeyEquivalent(with:event)
    }
}
final class MapView:WKWebView {
    override func magnify(with event:NSEvent) {
        let p=convert(event.locationInWindow, from:nil)
        evaluateJavaScript("pinch(\(event.magnification),\(p.x),\(isFlipped ? p.y:bounds.height-p.y))")
    }
    override func willOpenMenu(_ menu:NSMenu, with event:NSEvent){menu.removeAllItems()}
}
final class Document:NSObject,WKScriptMessageHandler,WKNavigationDelegate,NSWindowDelegate {
    let web:MapView
    let window:MapWindow
    var url:URL?,pending:URL?,stamp:Data?
    var draftSource=false,changed=false,passChanged=false,ready=false
    var password=""
    var draft = recoveryDir.appendingPathComponent(UUID().uuidString+".branchmap")
    var lastText = ""
    var opening = false
    var loadURL:URL?
    var loadStamp:Data?
    var loadPass=""
    var recovery:DispatchWorkItem?
    var failedRecovery=false
    var audio:AVAudioPlayer?
    var pdfBook=PDFDocument()
    var pdfCharacters=Set<UInt16>()
    init(_ initial:URL?,tab:NSWindow?=nil){
        pending=initial
        let config=WKWebViewConfiguration()
        if english {
            let script=WKUserScript(source:"globalThis.domuEnglish = "+englishJSON,injectionTime:.atDocumentStart,forMainFrameOnly:true)
            config.userContentController.addUserScript(script)
        }
        config.websiteDataStore = .nonPersistent()
        config.preferences.isElementFullscreenEnabled=false
        let screen=NSScreen.main?.visibleFrame ?? NSRect(x:0,y:0,width:1340,height:820)
        let frame=NSRect(x:0,y:0,width:min(1440,screen.width-26),height:min(920,screen.height-24))
        window=MapWindow(contentRect:frame,styleMask:[.titled,.resizable,.closable,.miniaturizable,.fullSizeContentView],backing:.buffered,defer:false)
        web=MapView(frame:frame,configuration:config)
        super.init()
        window.delegate=self;window.isReleasedWhenClosed=false;window.title=L("未命名")
        window.titlebarAppearsTransparent=true;window.titleVisibility = .hidden
        window.appearance=NSAppearance(named:.aqua)
        window.minSize=NSSize(width:840,height:540)
        window.tabbingIdentifier="Domu";window.tabbingMode = .disallowed
        window.contentView=web;window.center()
        web.navigationDelegate=self;web.allowsMagnification=false
        config.userContentController.add(self,name:"branch")
        if let parent=tab {window.tabbingMode = .preferred;parent.addTabbedWindow(window,ordered:.above)}
        if !testing && !liveTesting{if let prev=controller.current?.window,tab==nil {window.setFrameTopLeftPoint(NSPoint(x:prev.frame.minX+18,y:prev.frame.maxY-20));window.setFrame(window.constrainFrameRect(window.frame,to:prev.screen),display:false)};window.makeKeyAndOrderFront(nil);window.makeFirstResponder(web)}
        else {window.orderBack(nil)}
        let resource=Bundle.main.resourceURL!
        web.loadFileURL(resource.appendingPathComponent("index.html"),allowingReadAccessTo:resource)
    }
    func webView(_ webView:WKWebView,decidePolicyFor a:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        let allowed=a.request.url?.standardizedFileURL == Bundle.main.resourceURL!.appendingPathComponent("index.html").standardizedFileURL
        decisionHandler(allowed ? .allow:.cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){
        ready=false;LiveBridge.shared.disconnect(self)
        if !lastText.isEmpty{ pending=nil };opening=false
        webView.reload()
    }
    func send(_ name:String,_ obj:Any=""){
        web.evaluateJavaScript("receive("+json(name)+","+json(obj)+");void 0"){_,err in
            if let err {NSLog("Domu %@",err.localizedDescription);if testing{print(err);exit(2)}}
        }
    }
    func error(_ e:Error){
        if testing{print(e);exit(1)}
        let a=NSAlert(error:e);a.runModal()
    }
    func update(){
        window.title=url?.deletingPathExtension().lastPathComponent ?? L("未命名")
        window.isDocumentEdited=changed || passChanged
        send("title",["name":window.title,"locked":!password.isEmpty,"dirty":window.isDocumentEdited])
    }
    func schedule(){
        recovery?.cancel()
        if !changed {try? FileManager.default.removeItem(at:draft);return}
        let job=DispatchWorkItem{ [weak self] in
            guard let self else{return}
            do{
                try FileManager.default.createDirectory(at:recoveryDir,withIntermediateDirectories:true)
                try Storage.write(Storage.encode(Data(self.lastText.utf8),password:self.password),self.draft)
            }catch{if !self.failedRecovery{self.send("toast",L("未能写入草稿，请手动保存"));self.failedRecovery=true}}
        }
        recovery=job
        if !testing && !liveTesting{DispatchQueue.main.asyncAfter(deadline:.now()+1.3,execute:job)}
    }
    func load(_ source:URL,kind:String="open") throws {
        var file=source
        if source.pathExtension.lowercased()=="textbundle"{file=source.appendingPathComponent("text.md")}
        var bytes=try Storage.read(file)
        let originalDigest=Data(SHA256.hash(data:bytes))
        var pass=""
        if bytes.starts(with:prefix)&&["open","draft","merge","reload"].contains(kind) {
            guard let pw=askSecret(L("打开加密文档")) else{if kind=="open"||kind=="draft"{window.performClose(nil)};return}
            do{bytes=try Storage.decode(bytes,password:pw);pass=pw}
            catch{throw Failure(L("密码不正确或文档已损坏。"))}
        }
        let ext=file.pathExtension.lowercased()
        if kind=="open"||kind=="draft"||kind=="reload"{
            opening=true;loadPass=pass;loadURL=nil;loadStamp=nil
            if ext=="branchmap" && kind != "draft" && !file.path.hasPrefix(recoveryDir.path+"/"){
                loadURL=file;loadStamp=originalDigest
            }
        }
        send("read",["data":bytes.base64EncodedString(),"ext":ext,"name":source.lastPathComponent,"kind":kind,"imported":loadURL==nil])
    }
    func save(_ text:String,copy:Bool=false)->Bool{
        do{
            guard !opening else{throw Failure(L("正在读取文件，请稍后保存。"))}
            var dest=copy ? nil:url
            if let original=dest,let stamp,(try? Storage.read(original)).map({ Data(SHA256.hash(data:$0)) }) != stamp {
                let a=NSAlert();a.messageText=L("磁盘上的文件已更改");a.informativeText=L("请另存一份，保留两个版本。")
                a.addButton(withTitle:L("另存为"));a.addButton(withTitle:L("取消"))
                if a.runModal() != .alertFirstButtonReturn{return false};dest=nil
            }
            guard let file=dest ?? savePanel(window.title,ext:"branchmap",dir:url?.deletingLastPathComponent()) else{return false}
            let bytes=try Storage.encode(Data(text.utf8),password:password)
            if bytes.count>80*1024*1024 {throw Failure(L("文件大于 80 MB，请减少附件或将画布拆到多个文件。"))}
            try Storage.write(bytes,file)
            stamp=Data(SHA256.hash(data:bytes));url=file;lastText=text;changed=false;passChanged=false
            schedule();update();send("saved",text)
            return true
        }catch{self.error(error);return false}
    }
    func confirmClose()->Bool{
        if !changed && !passChanged{return true}
        let a=NSAlert();a.messageText=String(format:L("要保存对“%@”的更改吗？"),window.title)
        a.informativeText=L("不保存将丢失这次的更改。")
        a.addButton(withTitle:L("保存"));a.addButton(withTitle:L("取消"));a.addButton(withTitle:L("不保存"))
        switch a.runModal(){
        case .alertFirstButtonReturn:return save(lastText)
        case .alertThirdButtonReturn:return true
        default:return false
        }
    }
    func windowShouldClose(_ sender:NSWindow)->Bool {confirmClose()}
    func windowDidBecomeKey(_ n:Notification){controller.recent=self}
    func windowWillClose(_ n:Notification){
        recovery?.cancel();try? FileManager.default.removeItem(at:draft)
        web.configuration.userContentController.removeScriptMessageHandler(forName:"branch")
        LiveBridge.shared.disconnect(self)
        controller.docs.removeAll{$0===self}
    }
    func graphic(_ args:Payload,_ type:String){
        guard let w=args["w"] as? Int,let h=args["h"] as? Int,w>0,h>0,w<=50000,h<=50000 else{send("endPrint",L("画布过大，请先聚焦分支。"));return}
        let cfg=WKPDFConfiguration()
        cfg.rect=CGRect(x:0,y:0,width:w,height:h)
        web.createPDF(configuration:cfg){result in
            do {
                var data=try result.get()
                self.send("endPrint")
                let labels = Set((args["labels"] as? String ?? "").utf16)
                if type=="page" { self.pdfCharacters.formUnion(labels) }
                if type=="pdf" || type=="wide" { data=PDFText.repair(data,visible:labels) }
                if testing && type=="exhibit" {
                    let png=try Storage.bitmap(data,jpeg:false)
                    try Storage.write(png,testDir.appendingPathComponent("exhibit.png"));self.send("exported","exhibit");return
                }
                if testing && type=="wide" {
                    try Storage.write(data,testDir.appendingPathComponent("wide.pdf"));self.send("exported","wide");return
                }
                if type=="page" {
                    guard let p=PDFDocument(data:data)?.page(at:0) else{throw Failure(L("无法合并画布。"))}
                    self.pdfBook.insert(p,at:self.pdfBook.pageCount);self.send("pageReady");return
                }
                if type=="print" {
                    guard let img=NSImage(data:data) else {throw Failure(L("打印失败。"))}
                    let view=NSImageView(frame:cfg.rect!);view.image=img
                    let info=NSPrintInfo.shared.copy() as! NSPrintInfo
                    info.horizontalPagination = .fit;info.verticalPagination = .fit
                    NSPrintOperation(view:view,printInfo:info).run();return
                }
                if type != "pdf"{data=try Storage.bitmap(data,jpeg:type=="jpg")}
                try self.output(data,type)
            }catch{self.send("endPrint");self.error(error)}
        }
    }
    func output(_ data:Data,_ ext:String,_ name:String?=nil) throws {
        guard ext.range(of:"^[a-zA-Z0-9]{1,15}$",options:.regularExpression) != nil else{throw Failure(L("不支持的文件扩展名。"))}
        if testing {
            let file=testDir.appendingPathComponent((name?.hasSuffix(L("-任务"))==true ? "tasks":name?.hasSuffix(L("-全部画布"))==true ? "all":"sample")+"."+ext)
            try Storage.write(data,file);send("exported",ext);return
        }
        guard let to=savePanel(name ?? window.title,ext:ext,dir:url?.deletingLastPathComponent()) else{return}
        try Storage.write(data,to);send("toast",L("已导出 ")+to.lastPathComponent)
    }
    func userContentController(_ u:WKUserContentController,didReceive msg:WKScriptMessage){
        guard msg.frameInfo.isMainFrame,let a=msg.body as? Payload,let what=a["op"] as? String else{return}
        let value=a["value"] as? String ?? ""
        do {
            switch what {
            case "ready":
                ready=true
                if testing{send("test",(try? Storage.read(testDir.appendingPathComponent("external.xmind")).base64EncodedString()) ?? "");break}
                if changed && !lastText.isEmpty {send("restore",["text":lastText,"dirty":true]);update()}
                else if let file=pending{pending=nil;try load(file,kind:draftSource ? "draft":"open")}
                else if !lastText.isEmpty{send("restore",["text":lastText,"dirty":changed]);update()}
            case "opened":
                LiveBridge.shared.disconnect(self)
                opening=false;url=loadURL;stamp=loadStamp;password=loadPass;loadPass="";update()
            case "aborted":
                opening=false;loadURL=nil;loadStamp=nil;loadPass=""
                if testing {print(value);exit(2)}
                let alert=NSAlert();alert.messageText=L("无法打开文件");alert.informativeText=value;alert.runModal()
                if !changed && url==nil {window.performClose(nil)}
            case "init":if lastText.isEmpty {lastText=value}
            case "loaded":lastText=value
            case "change":
                guard !opening else {return};lastText=value;changed=a["dirty"] as? Bool ?? true;schedule();update()
            case "save","saveAs":_ = save(value,copy:what=="saveAs")
            case "semantic":
                Semantic.queue.async { [weak self] in
                    let result=Semantic.analyse(a)
                    DispatchQueue.main.async { [weak self] in self?.send("semantic",result) }
                }
            case "mcpConfig":send("mcpConfig",mcpLauncher.path)
            case "live":
                if value=="on" {try LiveBridge.shared.connect(self)}
                else {LiveBridge.shared.disconnect(self)}
            case "password":
                if let pw=askSecret(L("设置文件密码"),confirm:true),pw != password{
                    LiveBridge.shared.disconnect(self)
                    password=pw;passChanged=true;try? FileManager.default.removeItem(at:draft);schedule();update()
                }
            case "template":let d=controller.create();d.lastText=value;d.changed=true
            case "new","open","tab","draft","maps","reload":controller.perform(what)
            case "beginPDF":pdfBook=PDFDocument();pdfCharacters.removeAll()
            case "finishPDF":
                guard let data=pdfBook.dataRepresentation() else{throw Failure(L("未能生成完整 PDF。"))}
                try output(PDFText.repair(data,visible:pdfCharacters),"pdf",window.title+L("-全部画布"))
                pdfCharacters.removeAll()
                pdfBook=PDFDocument()
            case "listen":
                if let bytes=Data(base64Encoded:value) {
                    audio=try AVAudioPlayer(data:bytes);audio?.play()
                }
            case "stopAudio":audio?.stop();audio=nil
            case "merge","image","attachment","audio":
                if let file=chooseFile(what){try load(file,kind:what)}
            case "url":
                if let url=URL(string:value),["https","http","mailto"].contains(url.scheme?.lowercased() ?? ""){NSWorkspace.shared.open(url)}
            case "copy":
                let board=NSPasteboard.general;board.clearContents();board.setString(value,forType:.string)
                if let data=a["nodes"] as? String{board.setString(data,forType:NSPasteboard.PasteboardType("local.skydive.topics"))}
            case "paste":
                let board=NSPasteboard.general
                if let nodes=board.string(forType:NSPasteboard.PasteboardType("local.skydive.topics")) {send("pasteNodes",nodes)}
                else if let text=board.string(forType:.string){send("pasteText",text)}
                else if let image=NSImage(pasteboard:board),let tiff=image.tiffRepresentation,let data=NSBitmapImageRep(data:tiff)?.representation(using:.png,properties:[:]){send("read",["kind":"image","data":data.base64EncodedString(),"ext":"png"])}
            case "move":if let e=NSApp.currentEvent,e.type == .leftMouseDown {window.performDrag(with:e)}
            case "render":graphic(a,value)
            case "export":
                guard let bytes=Data(base64Encoded:value) else{throw Failure(L("文件编码失败。"))}
                try output(bytes,a["ext"] as? String ?? "",a["name"] as? String)
            case "problem":if testing{print(value);exit(2)}else{send("toast",value)}
            case "testFrame" where testing:
                guard ["review-en","review","analysis","matrix","fish","table","mixed"].contains(value) else{exit(77)}
                web.takeSnapshot(with:nil){img,e in
                    guard let raw=img?.tiffRepresentation,let rep=NSBitmapImageRep(data:raw),let bytes=rep.representation(using:.png,properties:[:]) else{print(L("窗口截图失败"));exit(78)}
                    do{try Storage.write(bytes,testDir.appendingPathComponent(value+".png"));self.send("exported",value)}
                    catch{self.error(error)}
                }
            case "testAdvanced" where testing:
                try load(testDir.appendingPathComponent("advanced.xmind"))
            case "testOpen" where testing:
                guard value=="mcp-input" || value=="legacy" else {exit(7)}
                try load(testDir.appendingPathComponent(value+".branchmap"))
            case "testWrite" where testing:
                url=testDir.appendingPathComponent("app-output.branchmap")
                stamp=nil;guard save(value) else{exit(8)}
                try load(url!)
            case "testDraft" where testing:
                guard changed,let job=recovery else {exit(90)}
                job.perform()
                guard try Storage.read(draft)==Data(lastText.utf8) else {exit(91)}
                try load(draft,kind:"draft")
            case "testTrip" where testing && english:
                stamp=nil;url=testDir.appendingPathComponent("Coastal trip.branchmap")
                guard save(value) else {exit(3)}
                try load(url!)
            case "verify" where testing:
                let file=testDir.appendingPathComponent(english ? "english.branchmap":"sample.branchmap")
                url=file;guard save(value) else {exit(3)}
                try load(file)
            case "result" where testing:
                print(value);exit(a["ok"] as? Bool == true ? 0:1)
            default:break
            }
        }catch{self.error(error)}
    }
}

final class Controller:NSObject,NSApplicationDelegate {
    var docs=[Document]()
    weak var recent:Document?
    var current:Document?{docs.first{$0.window==NSApp.keyWindow} ?? docs.first{$0.window==NSApp.mainWindow} ?? docs.first{$0===recent} ?? docs.last}
    @discardableResult func create(_ url:URL?=nil,tab:NSWindow?=nil)->Document{
        let d=Document(url,tab:tab);docs.append(d);return d
    }
    func applicationDidFinishLaunching(_ n:Notification){
        makeMenus(self)
        #if STANDALONE
        if !testing && !liveTesting {
            do {
                try FileManager.default.createDirectory(at:mapsDir,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
            } catch { NSAlert(error:error).runModal() }
        }
        #endif
        if liveTesting{runLiveChecks()}
        if testing {
            let titles=NSApp.mainMenu?.items.compactMap{$0.submenu?.title} ?? []
            guard titles.contains(english ? "File":"文件"),titles.contains(english ? "Tools":"工具"),
                  titles.contains(english ? "Help":"帮助") else{print("Menu language mismatch");exit(92)}
            try? FileManager.default.createDirectory(at:testDir,withIntermediateDirectories:true)
            DispatchQueue.main.asyncAfter(deadline:.now()+55){print(L("集成测试超时"));exit(99)}
        }
        if docs.isEmpty{create()}
        if !testing && !liveTesting{NSApp.activate(ignoringOtherApps:true)}
    }
    func application(_ application:NSApplication,open urls:[URL]){for file in urls{create(file)}}
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool{if !flag {create()};return true}
    func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply{
        for d in docs where !d.confirmClose(){return .terminateCancel}
        for d in docs{d.recovery?.cancel();try? FileManager.default.removeItem(at:d.draft)}
        if let d=LiveBridge.shared.selected{LiveBridge.shared.disconnect(d)}
        return .terminateNow
    }
    @objc func command(_ sender:NSMenuItem){
        guard let action=sender.representedObject as? String else{return}
        if let window=NSApp.keyWindow,!(window is MapWindow) {
            if let responder=window.firstResponder as? NSText {
                switch action {
                case "copy":responder.copy(nil)
                case "cut":responder.cut(nil)
                case "paste":responder.paste(nil)
                case "all":responder.selectAll(nil)
                case "undo":responder.undoManager?.undo()
                case "redo":responder.undoManager?.redo()
                default:break
                }
            }
            return
        }
        perform(action)
    }
    func perform(_ action:String){
        switch action {
        case "about":NSApp.orderFrontStandardAboutPanel(options:[.applicationName:L("Domu（多木）"),.credits:NSAttributedString(string:L("独立开发的本地思维导图工具，与 Xmind 无关联。"))])
        case "language":
            let config=NSWorkspace.OpenConfiguration()
            config.createsNewApplicationInstance=true
            config.arguments=["--lang",english ? "zh":"en"]
            NSWorkspace.shared.openApplication(at:Bundle.main.bundleURL,configuration:config)
        case "new":create()
        case "tab":create(tab:current?.window)
        case "reload":
            if let doc=current,let source=doc.url{
                guard !doc.changed && !doc.passChanged else{doc.send("toast",L("本地有更改，请先另存副本，或在新窗口打开磁盘文件。"));return}
                do { try doc.load(source,kind:"reload") }catch {doc.error(error)}
            }else{current?.send("toast",L("请先将导图保存为本地文档。"))}
        case "dataFolder":NSWorkspace.shared.open(project)
        case "mcpHelp":NSWorkspace.shared.open(helpRoot.appendingPathComponent(english ? "MCP/README.md":"MCP/README.zh-CN.md"))
        case "open","draft","maps":
            if let file=chooseFile(action){
                if action=="draft" {let d=create(file);d.draftSource=true}
                else if let doc=docs.first(where:{$0.url==file}){doc.window.makeKeyAndOrderFront(nil)}
                else{create(file)}
            }
        case "differences":NSWorkspace.shared.open(helpRoot.appendingPathComponent(english ? "docs/limitations.md":"docs/limitations.zh-CN.md"))
        default:if let d=current{d.send("cmd",action)}else{create()}
        }
    }
}
let app=NSApplication.shared
let controller=Controller()
app.delegate=controller
app.setActivationPolicy((testing || liveTesting) ? .accessory:.regular)
app.run()
