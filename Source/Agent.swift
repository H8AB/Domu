import Foundation
import JavaScriptCore
import CryptoKit
import Darwin

// Native stdio transport for the distributable app. The JavaScript layer owns the protocol.
private struct Problem: Error {
    let text:String
    init(_ text:String){ self.text=text }
}
private typealias Object = [String:Any]
private let limit = 24*1024*1024
private let home = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/Domu")
private func digest(_ data:Data)->String {
    SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()
}
private func jsonString(_ value:Any)->String {
    let bytes = try! JSONSerialization.data(withJSONObject:value,options:[.fragmentsAllowed])
    return String(decoding:bytes,as:UTF8.self)
}
private func allowed(_ name:String)->Bool {
    !name.hasPrefix(".") && name.hasSuffix(".branchmap") && name.utf8.count<196 &&
        !name.utf8.contains(where:{$0<32 || $0==127 || $0==47 || $0==92 || $0==58})
}
private func regular(_ name:String)->Bool {
    var st=stat()
    return lstat(name,&st)==0 && (st.st_mode & S_IFMT)==S_IFREG && st.st_nlink==1
}
private func readMap(_ name:String)throws->Data {
    guard allowed(name) else {throw Problem("只允许工作目录中的 .branchmap 文件名，不接受路径、隐藏文件和其他格式。")}
    guard regular(name) else {throw Problem("只接受普通文件，不能使用链接。")}
    let fd=open(name,O_RDONLY|O_NOFOLLOW|O_NONBLOCK|O_CLOEXEC)
    guard fd>=0 else {throw Problem("工作目录或文件不可访问。")}
    let handle=FileHandle(fileDescriptor:fd,closeOnDealloc:true)
    defer{try? handle.close()}
    var st=stat()
    guard fstat(fd,&st)==0,st.st_mode & S_IFMT == S_IFREG,st.st_nlink==1,st.st_size<=limit else {
        throw Problem("文件过大或不是普通文档。")
    }
    let data=try handle.read(upToCount:limit+1) ?? Data()
    guard data.count==st.st_size else {throw Problem("文件操作失败。")}
    if data.starts(with:"BRANCH-LOCK".utf8){throw Problem("文档已加密。请在 Domu 中处理，MCP 不接收密码。")}
    return data
}
private func writeMap(_ file:String,_ data:Data,_ expected:String?)throws->String {
    guard allowed(file) else{throw Problem("请传入单个 .branchmap 文件名。")}
    guard data.count<=limit else{throw Problem("保存结果超过 MCP 的 24 MiB 限制。")}
    let key=Data(file.precomposedStringWithCanonicalMapping.lowercased().utf8)
    let lock="."+digest(key)+".mapsprig-lock"
    let token=open(lock,O_WRONLY|O_CREAT|O_EXCL|O_CLOEXEC,0o600)
    guard token>=0 else {throw Problem("文档已存在或正被编辑。")}
    defer{close(token);unlink(lock)}
    let tmp="."+UUID().uuidString+".domu-tmp"
    let fd=open(tmp,O_WRONLY|O_CREAT|O_EXCL|O_CLOEXEC,0o600)
    guard fd>=0 else{throw Problem("工作目录或文件不可访问。")}
    let handle=FileHandle(fileDescriptor:fd,closeOnDealloc:true)
    defer{try? handle.close();unlink(tmp)}
    try handle.write(contentsOf:data)
    try handle.synchronize()
    if let expected {
        guard digest(try readMap(file))==expected else{throw Problem("版本冲突，请重新读取后再编辑。")}
        guard rename(tmp,file)==0 else{throw Problem("文件操作失败。")}
    }else if link(tmp,file) != 0 {throw Problem("文档已存在或正被编辑。")}
    return digest(data)
}
private func live(_ request:String)throws->Any {
    let error=Problem("请打开 Domu，在目标导图的工具栏开启 MCP。")
    let base:URL
    if let test=ProcessInfo.processInfo.environment["DOMU_VERIFY"],test.hasPrefix("/") {
        base=URL(fileURLWithPath:test)
    }else{base=home}
    let dir=base.appendingPathComponent(".ipc")
    let path=dir.appendingPathComponent("editor.sock").path
    var st=stat(),addr=sockaddr_un()
    guard lstat(dir.path,&st)==0,st.st_mode & S_IFMT == S_IFDIR,st.st_uid==getuid(),
          st.st_mode & 0o077 == 0,lstat(path,&st)==0,st.st_mode & S_IFMT == S_IFSOCK,st.st_uid==getuid() else{throw error}
    let bytes=path.utf8CString
    guard bytes.count<=MemoryLayout.size(ofValue:addr.sun_path) else{throw Problem("应用所在路径过长。")}
    addr.sun_len=UInt8(MemoryLayout<sockaddr_un>.size)
    addr.sun_family=sa_family_t(AF_UNIX)
    withUnsafeMutableBytes(of:&addr.sun_path){dst in bytes.withUnsafeBytes{dst.copyBytes(from:$0)}}
    let fd=socket(AF_UNIX,SOCK_STREAM,0)
    guard fd>=0 else{throw error}
    defer{close(fd)}
    var timeout=timeval(tv_sec:6,tv_usec:0)
    for opt in [SO_RCVTIMEO,SO_SNDTIMEO]{setsockopt(fd,SOL_SOCKET,opt,&timeout,socklen_t(MemoryLayout<timeval>.size))}
    let rc=withUnsafePointer(to:&addr){p in p.withMemoryRebound(to:sockaddr.self,capacity:1){
        Darwin.connect(fd,$0,socklen_t(MemoryLayout<sockaddr_un>.size))
    }}
    var uid:uid_t=0,gid:gid_t=0
    guard rc==0,getpeereid(fd,&uid,&gid)==0,uid==getuid() else{throw error}
    let handle=FileHandle(fileDescriptor:fd,closeOnDealloc:false)
    try handle.write(contentsOf:Data((request+"\n").utf8))
    var buf=[UInt8](repeating:0,count:16384),data=Data()
    while data.last != 10 {
        let n=recv(fd,&buf,buf.count,0)
        guard n>0 else{throw Problem("窗口响应超时，请先重新读取当前导图再决定是否重试。")}
        guard data.count+n<=16_000_000 else{throw Problem("内容过长，请限制读取深度。")}
        data.append(contentsOf:buf.prefix(n))
    }
    guard let result=try JSONSerialization.jsonObject(with:data) as? Object else{throw Problem("无法解析窗口响应。")}
    if let failure=result["error"] as? String{throw Problem(failure)}
    return result["value"] ?? NSNull()
}

private final class Workspace {
    var opened=false
    func perform(_ action:String,_ raw:String)throws->Any {
        if action=="live" {return try live(raw)}
        let input=(try JSONSerialization.jsonObject(with:Data(raw.utf8))) as? Object ?? [:]
        if action=="open",!opened {
            let fm=FileManager.default
            let folder:URL
            if let root=input["root"] as? String {
                guard root.hasPrefix("/"),!root.utf8.contains(0) else{throw Problem("用 --root 指定一个已存在的绝对目录。")}
                folder=URL(fileURLWithPath:root).resolvingSymlinksInPath()
            }else{
                folder=home.appendingPathComponent("Maps")
                try fm.createDirectory(at:folder,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
            }
            var st=stat()
            guard folder.standardizedFileURL.path != "/",lstat(folder.path,&st)==0,
                  st.st_mode & S_IFMT == S_IFDIR,chdir(folder.path)==0 else{throw Problem("请选择单独的导图目录。")}
            opened=true
            return true
        }
        guard opened else{throw Problem("工作目录或文件不可访问。")}
        let file=input["file"] as? String ?? ""
        switch action {
        case "list":return try FileManager.default.contentsOfDirectory(atPath:".").filter{allowed($0) && regular($0)}
        case "read":
            let data=try readMap(file)
            return ["text":String(decoding:data,as:UTF8.self),"revision":digest(data)]
        case "write":
            guard let text=input["text"] as? String else{throw Problem("文件操作失败。")}
            return try writeMap(file,Data(text.utf8),input["expected"] as? String)
        default:throw Problem("未知工具。")
        }
    }
}

@main
struct Agent {
    static func main()throws{
        signal(SIGPIPE,SIG_IGN)
        let args=Array(CommandLine.arguments.dropFirst())
        let command=URL(fileURLWithPath:CommandLine.arguments[0]).resolvingSymlinksInPath()
        let assets=command.deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("Resources")
        func source(_ name:String)throws->String{try String(contentsOf:assets.appendingPathComponent(name),encoding:.utf8)}
        if args==["--help"] {
            print("Domu MCP · [--lang zh|en] [--window-only | --suggest | [--files-only] [--root /path]]")
            print("           --config codex|workbuddy|claude|cursor|vscode|json [--lang zh|en] [--suggest|--window-only|--files-only|--all]")
            return
        }
        let ctx=JSContext()!, workspace=Workspace()
        ctx.exceptionHandler={_,exception in
            let message=exception?.toString() ?? "JavaScript error"
            FileHandle.standardError.write(Data(("Domu MCP · "+message+"\n").utf8))
            exit(2)
        }
        let uuid:@convention(block) ()->String={UUID().uuidString.lowercased()}
        let io:@convention(block) (String,String)->String={op,data in
            do{return jsonString(["value":try workspace.perform(op,data)])}
            catch let problem as Problem{return jsonString(["error":problem.text])}
            catch{return jsonString(["error":"文件操作失败。"])}
        }
        let output:@convention(block) (String)->Void={line in
            do {try FileHandle.standardOutput.write(contentsOf:Data((line+"\n").utf8))}catch{exit(0)}
        }
        ctx.setObject(uuid,forKeyedSubscript:"nativeUUID" as NSString)
        ctx.setObject(io,forKeyedSubscript:"nativeCall" as NSString)
        ctx.setObject(output,forKeyedSubscript:"nativeOutput" as NSString)
        let english=Array(args.prefix(2))==["--lang","en"]
        let labels=english ? try source("en.json"):"{}"
        ctx.evaluateScript("globalThis.nativeStrings="+labels)
        for file in ["MCP/native.js","model.js","operations.js","client.js","MCP/tools.cjs","MCP/protocol.cjs"] {
            ctx.evaluateScript(try source(file),withSourceURL:assets.appendingPathComponent(file))
        }
        ctx.objectForKeyedSubscript("runDomu").call(withArguments:[args,command.path])
        if args.first=="--config"{return}
        let receive=ctx.objectForKeyedSubscript("domuReceive")!
        var line=Data(),discard=false
        func emit(){
            autoreleasepool {
                if discard {_=receive.call(withArguments:[NSNull()])}
                else if !line.isEmpty { _=receive.call(withArguments:[String(decoding:line,as:UTF8.self)]) }
            }
            line.removeAll(keepingCapacity:true);discard=false
        }
        while true {
            let data=FileHandle.standardInput.availableData
            if data.isEmpty {if !line.isEmpty || discard {emit()};break}
            var start=data.startIndex
            for end in data.indices where data[end]==10 {
                if !discard{line.append(data[start..<end])}
                if line.count>2*1024*1024{discard=true}
                emit();start=end+1
            }
            if !discard{
                line.append(data[start...])
                if line.count>2*1024*1024{discard=true}
            }
        }
    }
}
