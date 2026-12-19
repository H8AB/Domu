import Foundation
import AppKit
import PDFKit
@main
struct Verify {
  static func main() {do { try run() }catch{print(error);exit(1)}}
  static func run() throws {
    let dir=URL(fileURLWithPath:FileManager.default.currentDirectoryPath).appendingPathComponent("work/verify")
    func read(_ name:String)throws->Data{try Storage.read(dir.appendingPathComponent(name))}
    func check(_ condition:Bool,_ message:String) throws {
      if !condition{throw Failure("验证失败 "+message)}
      print("通过  "+message)
    }
    let json=try read("sample.branchmap")
    let pass=UUID().uuidString
    let locked=try Storage.encode(json,password:pass)
    let locked2=try Storage.encode(json,password:pass)
    try check(locked != locked2 && locked.range(of:Data("产品发布计划".utf8))==nil,"每次加密使用新随机值，密文无明文标题")
    let test=dir.appendingPathComponent("locked.branchmap")
    try Storage.write(locked,test)
    let unlocked=try Storage.decode(Storage.read(test),password:pass)
    try check(unlocked==json,"加密文件保存、重读、解密后逐字节比对")
    try check((try? Storage.decode(locked,password:"incorrect"))==nil,"错误密码被拒绝")
    var damaged=locked;damaged[damaged.count-1] ^= 1
    try check((try? Storage.decode(damaged,password:pass))==nil,"密文尾部损坏被拒绝")
    try Storage.write(locked2,test)
    try check(try Storage.read(test)==locked2,"原子替换后为新版本")
    try FileManager.default.removeItem(at:test)
    for (name,pages) in [("sample.pdf",1),("all.pdf",2)]{
      let document=PDFDocument(data:try read(name))!
      try check(document.pageCount==pages,"\(name) 页数为 \(pages)")
      let text=(document.string ?? "").filter { !$0.isWhitespace }
      try check(text.contains("滨海风光与市民文化"),"直接复制汉字，不需要兼容归一化")
      if pages==2 {try check(text.contains("长门食鸟与一只马"),"第二页汉字保留原始编码")}
      try check(text.contains("产品发布计划")&&text.contains("核实数量")&&text.contains("确定渠道"),"\(name) 可提取中文标题、叶子与联系说明")
      try check(!text.contains("sample") && !text.contains("未命名") && !text.contains("主题:") && !text.contains("100%"),"\(name) 无编辑控件文字")
      if pages==2{let last = (document.page(at:1)?.string ?? "").precomposedStringWithCompatibilityMapping; try check(last.contains("中心主题") && !last.contains("复盘"),"第二页独立内容")}
    }
    let wide=PDFDocument(data:try read("wide.pdf"))!
    let whole=(wide.string ?? "").precomposedStringWithCompatibilityMapping
    try check(whole.contains("宽图最右侧样本") && wide.page(at:0)!.bounds(for:.mediaBox).width>2200,"超出窗口的远端文字保留在 PDF 内")
    for fmt in ["png","jpg"] {
      let rep=NSBitmapImageRep(data:try read("sample."+fmt))!
      var red=0,green=0,black=0
      for x in stride(from:0,to:rep.pixelsWide,by:9){
        for y in stride(from:0,to:rep.pixelsHigh,by:9) {
          guard let c=rep.colorAt(x:x,y:y)?.usingColorSpace(.sRGB) else{continue}
          if c.redComponent>0.85 && c.greenComponent<0.65 {red+=1}
          if c.greenComponent>0.75 && c.redComponent<0.72 {green+=1}
          if c.redComponent<0.25 && c.greenComponent<0.25 {black+=1}
        }
      }
      try check(red>18&&green>18&&black>12&&rep.pixelsWide>900,"\(fmt) 可解码，含标题深色像素与左右彩色分支 \(rep.pixelsWide) × \(rep.pixelsHigh)")
    }
  }
}
