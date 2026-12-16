import AppKit
import WebKit
import CryptoKit
import CommonCrypto
import UniformTypeIdentifiers

struct Failure: LocalizedError {
    var errorDescription: String?
    init(_ text: String) { errorDescription = text }
}
let liveTesting = CommandLine.arguments.contains("--live-check")
#if STANDALONE
let userData = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/Domu")
let helpRoot = Bundle.main.resourceURL!.appendingPathComponent("Help")
let mcpLauncher = Bundle.main.bundleURL.appendingPathComponent("Contents/MacOS/domu-mcp")
#else
let userData = Bundle.main.bundleURL.deletingLastPathComponent()
let helpRoot = userData
let mcpLauncher = userData.appendingPathComponent("mcp.sh")
#endif
let project = (liveTesting || testing) ? URL(fileURLWithPath:FileManager.default.currentDirectoryPath) : userData
let testing = CommandLine.arguments.contains("--self-test")
let english: Bool = {
    let args=CommandLine.arguments
    if let i=args.firstIndex(of:"--lang"),i+1<args.count { return args[i+1]=="en" }
    if testing || liveTesting {return false}
    return !(Locale.preferredLanguages.first ?? "en").hasPrefix("zh")
}()
let englishJSON: String = {
    guard english, let url=Bundle.main.url(forResource:"en",withExtension:"json"),
          let json=try? String(contentsOf:url,encoding:.utf8) else {return "{}"}
    return json
}()
private let labels = (try? JSONDecoder().decode([String:String].self,from:Data(englishJSON.utf8))) ?? [:]
func L(_ key:String)->String { labels[key] ?? key }
let testDir = project.appendingPathComponent("work/verify")
let mapsDir = project.appendingPathComponent("Maps")
let recoveryDir = (testing || liveTesting ? testDir:project).appendingPathComponent("Drafts")
let supported = ["branchmap","xmind","md","markdown","txt","opml","mm","docx","textbundle","textpack","json"]
let prefix = Data("BRANCH-LOCK1\n".utf8)

enum Storage {
    static func key(_ password: String, salt: Data) throws -> SymmetricKey {
        var buffer = [UInt8](repeating: 0, count:32)
        let status = salt.withUnsafeBytes { ptr in
            password.withCString { p in
                CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), p, password.utf8.count, ptr.bindMemory(to:UInt8.self).baseAddress, salt.count, CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), 600000, &buffer, 32)
            }
        }
        guard status == kCCSuccess else { throw Failure(L("无法生成文件密钥。")) }
        return SymmetricKey(data:buffer)
    }
    static func encode(_ data: Data, password: String) throws -> Data {
        if password.isEmpty { return data }
        var salt = Data(count:16)
        let ok = salt.withUnsafeMutableBytes { SecRandomCopyBytes(kSecRandomDefault,16,$0.baseAddress!) }
        guard ok == errSecSuccess else { throw Failure(L("无法生成随机数。")) }
        let encrypted = try AES.GCM.seal(data,using:key(password,salt:salt))
        guard let bytes=encrypted.combined else { throw Failure(L("文档加密失败。")) }
        return prefix + salt + bytes
    }
    static func decode(_ data: Data, password: String) throws -> Data {
        if !data.starts(with:prefix){ return data }
        let bytes=data.dropFirst(prefix.count)
        let salt=Data(bytes.prefix(16))
        let box=try AES.GCM.SealedBox(combined:Data(bytes.dropFirst(16)))
        return try AES.GCM.open(box,using:key(password,salt:salt))
    }
    static func read(_ url: URL) throws -> Data {
        let attr=try url.resourceValues(forKeys:[.fileSizeKey,.isRegularFileKey])
        if attr.isRegularFile != true || (attr.fileSize ?? 0)>80*1024*1024 { throw Failure(L("仅能读取 80 MB 以内的本地文件。")) }
        return try Data(contentsOf:url)
    }
    static func write(_ data:Data,_ url:URL) throws {
        try data.write(to:url,options:.atomic)
    }
    static func bitmap(_ pdf: Data, jpeg: Bool) throws -> Data {
        guard let provider=CGDataProvider(data:pdf as CFData),let doc=CGPDFDocument(provider),let page=doc.page(at:1) else { throw Failure(L("无法渲染画布。")) }
        let bounds=page.getBoxRect(.mediaBox)
        let scale=min(2,sqrt(32000000/(bounds.width*bounds.height)),15000/max(bounds.width,bounds.height))
        let w=Int(ceil(bounds.width*scale)),h=Int(ceil(bounds.height*scale))
        guard let ctx=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:0,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue) else {throw Failure(L("画布太大，请仅显示某个分支后再试。"))}
        ctx.setFillColor(NSColor.white.cgColor);ctx.fill(CGRect(x:0,y:0,width:w,height:h))
        ctx.scaleBy(x:scale,y:scale);ctx.translateBy(x:-bounds.minX,y:-bounds.minY);ctx.drawPDFPage(page)
        guard let image=ctx.makeImage(),let result=NSBitmapImageRep(cgImage:image).representation(using:jpeg ? .jpeg : .png,properties:[.compressionFactor:0.95]) else {throw Failure(L("生成图片失败。"))}
        return result
    }
}
func askSecret(_ title:String, confirm:Bool=false) -> String? {
    let alert=NSAlert()
    alert.messageText=title
    alert.informativeText=confirm ? L("密码将在保存时生效。留空可移除密码。密码无法找回。导出文件未加密。"):L("输入文档密码以继续。")
    alert.addButton(withTitle:L("确定"));alert.addButton(withTitle:L("取消"))
    let f=NSSecureTextField(frame:NSRect(x:0,y:confirm ? 32:0,width:315,height:24))
    let g=NSSecureTextField(frame:NSRect(x:0,y:0,width:315,height:24))
    f.placeholderString=L("密码");g.placeholderString=L("确认密码")
    let a=NSView(frame:NSRect(x:0,y:0,width:315,height:confirm ? 56:24))
    a.addSubview(f);if confirm{a.addSubview(g)}
    alert.accessoryView=a;alert.window.initialFirstResponder=f
    while alert.runModal() == .alertFirstButtonReturn {
        if !confirm || f.stringValue==g.stringValue{return f.stringValue}
        alert.messageText=L("两次输入的密码不一致");g.stringValue=""
    }
    return nil
}
func chooseFile(_ kind:String)->URL? {
    let panel=NSOpenPanel()
    panel.allowsMultipleSelection=false
    panel.canChooseDirectories=false
    panel.canChooseFiles=true
    if kind=="image" {panel.allowedContentTypes=[.png,.jpeg,.gif,.webP]}
    else if kind=="audio" {panel.allowedContentTypes=[.audio]}
    else if kind != "attachment" {
        panel.allowedContentTypes=supported.compactMap{UTType(filenameExtension:$0)}
        panel.canChooseDirectories=true
        if kind=="draft"{panel.directoryURL=recoveryDir}
        if kind=="maps"{panel.directoryURL=mapsDir}
    }
    return panel.runModal() == .OK ? panel.url : nil
}
func savePanel(_ name:String,ext:String,dir:URL?=nil)->URL? {
    let p=NSSavePanel()
    p.canCreateDirectories=true
    p.directoryURL=dir ?? (ext=="branchmap" ? mapsDir:project)
    p.nameFieldStringValue=String(name.prefix(90)).replacingOccurrences(of:"/", with:"-").replacingOccurrences(of:":",with:"-")+"."+ext
    if let type=UTType(filenameExtension:ext){p.allowedContentTypes=[type]}
    p.isExtensionHidden=false
    return p.runModal() == .OK ? p.url:nil
}
