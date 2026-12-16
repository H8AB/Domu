import AppKit
let folder = URL(fileURLWithPath: CommandLine.arguments[1])
let mark=NSImage(contentsOfFile:"Branding/Domu.svg")!
for size in [16,32,128,256,512] {
  for scale in [1,2] {
    let pixels = size*scale
    let rep = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:pixels,pixelsHigh:pixels,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:rep)!
    let ctx = NSGraphicsContext.current!.cgContext
    ctx.scaleBy(x:CGFloat(pixels)/1024,y:CGFloat(pixels)/1024)
    let base = NSBezierPath(roundedRect:NSRect(x:68,y:68,width:888,height:888),xRadius:205,yRadius:205)
    ctx.saveGState();ctx.setShadow(offset:CGSize(width:0,height:-14),blur:26,color:NSColor.black.withAlphaComponent(0.2).cgColor)
    NSColor.white.setFill();base.fill();ctx.restoreGState()
    NSGradient(starting:NSColor(srgbRed:0.985,green:0.99,blue:1,alpha:1),ending:.white)!.draw(in:base,angle:70)
    mark.draw(in:NSRect(x:0,y:0,width:1024,height:1024))
    NSGraphicsContext.current=nil
    try rep.representation(using:.png,properties:[:])!.write(to:folder.appendingPathComponent("icon_\(size)x\(size)\(scale == 2 ? "@2x":"").png"))
  }
}
