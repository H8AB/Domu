import AppKit
import WebKit
import Darwin

// Only one opted-in document per process. Each peer sends one bounded JSON line.
final class LiveBridge {
    static let shared=LiveBridge()
    weak var selected:Document?
    private let folder=(liveTesting ? testDir:project).appendingPathComponent(".ipc")
    private var path:String {folder.appendingPathComponent("editor.sock").path}
    private let queue=DispatchQueue(label:"local.domu.accept")
    private var source:DispatchSourceRead?
    private var lock:Int32 = -1
    private let slots=DispatchSemaphore(value:6)
    func disconnect(_ d:Document){
        guard selected === d else{return}
        selected=nil;d.send("live",false)
        source?.cancel();source=nil
        if lock>=0 {unlink(path);close(lock);lock = -1}
    }
    func connect(_ d:Document)throws{
        guard d.ready,!d.opening,d.password.isEmpty else{throw Failure(L("当前文件无法连接。"))}
        if selected === d{return}
        if let last=selected{disconnect(last)}
        let failure=Failure(L("无法创建本机连接。请检查是否有另一份 Domu 正在使用 MCP。"))
        var st=stat()
        guard (mkdir(folder.path,0o700)==0 || errno==EEXIST),
              lstat(folder.path,&st)==0,st.st_uid==getuid(),
              st.st_mode & S_IFMT == S_IFDIR,st.st_mode & 0o077 == 0 else{throw failure}
        let guardFD=open(folder.appendingPathComponent("editor.lock").path,O_RDWR|O_CREAT|O_NOFOLLOW|O_CLOEXEC,0o600)
        guard guardFD>=0 else{throw failure}
        let server=socket(AF_UNIX,SOCK_STREAM,0)
        var started=false
        defer {if !started {close(guardFD);if server>=0 {close(server)}}}
        guard server>=0,flock(guardFD,LOCK_EX|LOCK_NB)==0 else{throw failure}
        var addr=sockaddr_un()
        addr.sun_family=sa_family_t(AF_UNIX)
        addr.sun_len=UInt8(MemoryLayout<sockaddr_un>.size)
        let bytes=path.utf8CString
        guard bytes.count<=MemoryLayout.size(ofValue:addr.sun_path) else{throw Failure(L("应用所在路径过长。"))}
        withUnsafeMutableBytes(of:&addr.sun_path){dst in bytes.withUnsafeBytes{dst.copyBytes(from:$0)}}
        if lstat(path,&st)==0 {
            guard st.st_mode & S_IFMT == S_IFSOCK,st.st_uid==getuid(),unlink(path)==0 else{throw failure}
        }
        let result=withUnsafePointer(to:&addr){p in p.withMemoryRebound(to:sockaddr.self,capacity:1){
            Darwin.bind(server,$0,socklen_t(MemoryLayout<sockaddr_un>.size))
        }}
        guard result==0,chmod(path,0o600)==0,listen(server,6)==0,fcntl(server,F_SETFL,O_NONBLOCK)==0 else{throw failure}
        let listener=DispatchSource.makeReadSource(fileDescriptor:server,queue:queue)
        listener.setEventHandler{ [weak self,weak d] in
            let fd=accept(server,nil,nil)
            guard fd>=0 else{return}
            var uid:uid_t=0,gid:gid_t=0
            guard let self,getpeereid(fd,&uid,&gid)==0,uid==getuid(),self.slots.wait(timeout:.now()) == .success else{close(fd);return}
            DispatchQueue.global(qos:.userInitiated).async{ [weak d] in
                defer {close(fd);self.slots.signal()}
                guard let request=self.receive(fd) else{return}
                let response=Response()
                DispatchQueue.main.async{ [weak d] in
                    guard let d,self.selected===d,controller.current===d,d.password.isEmpty,d.ready,!d.opening,
                          NSApp.modalWindow==nil,d.window.attachedSheet==nil else{response.finish(["error":L("请切换到已连接的导图并关闭对话框。")]);return}
                    d.web.callAsyncJavaScript("return liveRequest(request)",arguments:["request":request],in:nil,in:.page){ result in
                        response.finish((try? result.get() as? Payload) ?? ["error":L("窗口未就绪，请重新读取。")])
                    }
                }
                if response.wait.wait(timeout:.now()+5) == .success {self.reply(fd,response.text)}
            }
        }
        listener.setCancelHandler{close(server)}
        started=true;source=listener;lock=guardFD;selected=d;listener.resume()
        d.send("live",true)
    }
    private final class Response {
        var text=""
        let wait=DispatchSemaphore(value:0)
        func finish(_ result:Payload){text=json(result)+"\n";wait.signal()}
    }
    private func receive(_ fd:Int32)->Payload? {
        var yes:Int32=1,timeout=timeval(tv_sec:3,tv_usec:0)
        setsockopt(fd,SOL_SOCKET,SO_NOSIGPIPE,&yes,socklen_t(MemoryLayout.size(ofValue:yes)))
        for key in [SO_RCVTIMEO,SO_SNDTIMEO]{setsockopt(fd,SOL_SOCKET,key,&timeout,socklen_t(MemoryLayout<timeval>.size))}
        _=fcntl(fd,F_SETFL,0)
        var data=Data(),buf=[UInt8](repeating:0,count:16384)
        let end=Date().addingTimeInterval(4)
        while Date()<end {
            let n=recv(fd,&buf,buf.count,0)
            guard n>0,data.count+n<2_100_000 else{return nil}
            data.append(contentsOf:buf.prefix(n))
            if data.last==10{return try? JSONSerialization.jsonObject(with:data) as? Payload}
        }
        return nil
    }
    private func reply(_ fd:Int32,_ str:String){
        Data(str.utf8).withUnsafeBytes{buf in
            var offset=0
            while offset<buf.count {
                let n=Darwin.send(fd,buf.baseAddress!.advanced(by:offset),buf.count-offset,0)
                if n<=0{return};offset+=n
            }
        }
    }
}

// Isolated UI test harness. No additional socket methods are exposed.
func runLiveChecks(){
    DispatchQueue.global().async{
        while let line=readLine(){
            DispatchQueue.main.async{
                guard let d=controller.current,d.ready else{print("waiting");fflush(stdout);return}
                switch line {
                case "connect","review":
                    let access=line=="review" ? "review":"edit"
                    d.web.evaluateJavaScript("command('live');$('dialog').elements.scope.value='"+access+"';$('dialog').requestSubmit()")
                case "partial":
                    d.web.evaluateJavaScript("panel.querySelectorAll('[data-suggest]')[1].click();command('aiApply')")
                case "reject":d.send("cmd","aiDiscard")
                case "preview":d.send("cmd","aiPreview")
                case "dismiss":d.web.evaluateJavaScript("dismiss()")
                case "normal":d.send("cmd","closeSide")
                case "other":
                    let other=controller.create();controller.recent=other
                case "back":controller.recent=controller.docs.first
                case "disconnect":LiveBridge.shared.disconnect(d)
                case "save":d.url=testDir.appendingPathComponent("live.branchmap");d.stamp=nil;_ = d.save(d.lastText)
                case "quit":LiveBridge.shared.disconnect(d);exit(0)
                case "undo","redo":d.send("cmd",line)
                case "edit":d.send("cmd","rename")
                case "finish":d.web.evaluateJavaScript("finish();stage.focus()")
                case "lock":d.password="test"
                case "unlock":d.password=""
                default:break
                }
                d.web.evaluateJavaScript("JSON.stringify({titles:[...document.querySelectorAll('#world [data-node]')].map(x=>x.getAttribute('aria-label')),preview:document.querySelectorAll('.beforeAfter svg').length,pending:!!desk.pending,linked:liveEnabled,editing:!!editing,dirty:H.dirty})"){ result,_ in
                    print(result as? String ?? "waiting");fflush(stdout)
                }
            }
        }
        exit(0)
    }
}
