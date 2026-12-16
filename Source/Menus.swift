import AppKit

func makeMenus(_ app:Controller){
    let bar=NSMenu()
    func sub(_ name:String,_ parent:NSMenu?=nil)->NSMenu{
        let i=NSMenuItem(title:name,action:nil,keyEquivalent:"")
        (parent ?? bar).addItem(i)
        let m=NSMenu(title:name);i.submenu=m;return m
    }
    func cmd(_ m:NSMenu,_ name:String,_ action:String,_ key:String="",_ flags:NSEvent.ModifierFlags = .command) {
        let i=m.addItem(withTitle:name,action:#selector(Controller.command(_:)),keyEquivalent:key)
        i.target=app;i.representedObject=action;i.keyEquivalentModifierMask=flags
    }
    func lines(_ m:NSMenu,_ text:String){
        for pair in text.split(separator:"|"){
            let a=pair.components(separatedBy:"=")
            if a.count==2 {cmd(m,L(a[0]),a[1])} else {m.addItem(.separator())}
        }
    }
    let main=sub("Domu")
    cmd(main,L("关于 Domu（多木）"),"about")
    cmd(main,english ? "打开中文版本（新窗口）":"Open in English (New Window)","language")
    main.addItem(.separator())
    main.addItem(withTitle:L("隐藏 Domu（多木）"),action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
    main.addItem(withTitle:L("退出 Domu（多木）"),action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
    let file=sub(L("文件"))
    cmd(file,L("快速新建"),"new","n")
    cmd(file,L("新建自模板…"),"templates","n",[.command,.shift])
    cmd(file,L("新建标签页"),"tab","t")
    cmd(file,L("打开本地文件…"),"open","o")
    cmd(file,L("连接或断开当前导图的实时 MCP"),"live")
    cmd(file,L("打开 MCP 工作目录中的导图…"),"maps")
    cmd(file,L("从磁盘重新载入"),"reload")
    cmd(file,L("保存"),"save","s")
    cmd(file,L("另存为…"),"saveAs","s",[.command,.shift])
    lines(file,"设置文件密码…=password|恢复本地草稿…=draft|-|导入导图、Markdown、OPML 或 Word…=open")
    let out=sub(L("导出"),file)
    lines(out,"PNG 图片…=export:png|JPEG 图片…=export:jpg|SVG 矢量图…=export:svg|PDF 文档…=export:pdf|所有画布为多页 PDF…=mapAll|-|Xmind 交换文件…=export:xmind|Markdown…=export:md|OPML…=export:opml|FreeMind…=export:mm|TextBundle 压缩包…=export:textpack|Word 大纲…=export:docx|Excel 主题表…=export:xlsx|PowerPoint 演说…=export:pptx|Excel 任务…=export:tasks|日历任务…=export:ics")
    cmd(file,L("打印…"),"print","p")
    file.addItem(withTitle:L("关闭窗口"),action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
    let edit=sub(L("编辑"))
    cmd(edit,L("撤销"),"undo","z");cmd(edit,L("重做"),"redo","z",[.command,.shift])
    edit.addItem(.separator())
    for (a,b,k) in [(L("剪切"),"cut","x"),(L("拷贝"),"copy","c"),(L("粘贴"),"paste","v"),(L("全选"),"all","a"),(L("复制主题"),"duplicate","d")] {cmd(edit,a,b,k)}
    lines(edit,"删除=delete|删除单个主题=promote|缩进=indent|减少缩进=outdent|上移=up|下移=down|切换左右=flip|-|拷贝样式=copyStyle|粘贴样式=pasteStyle|重设样式=resetStyle|前往中心主题=center")
    lines(sub(L("选择"),edit),"所有细分主题=select:child|所有并列主题=select:sibling|所有同级主题=select:level|所有自由主题=select:free|所有带联系的主题=select:relation|所有概要=select:summary|所有外框=select:boundary|所有图片=select:image|所有方程=select:equation|所有标注=select:callout|所有任务=select:todo")
    lines(edit,"折叠或展开=fold|折叠所有次级分支=collapse|展开全部=expand")
    lines(sub(L("自由主题排列与对齐"),edit),"置于顶层=front|置于底层=back|上移一层=down|下移一层=up|-|居左=align:left|垂直居中=align:cx|居右=align:right|居上=align:top|水平居中=align:cy|居下=align:bottom|横向等距分布=align:dx|纵向等距分布=align:dy")
    cmd(edit,L("查找与替换…"),"find","f")
    let insert=sub(L("插入"))
    lines(insert,"细分主题    ⇥=child|主题（之后）   ↩=sibling|主题（之前）   ⇧↩=before|上级主题=parent|自由主题=free|批量添加子主题…=batch|创建专区=zone|标注…=callout|联系=relation|概要…=summary|外框=boundary|笔记…=note|标签…=label|待办事项=todo|任务…=task")
    cmd(insert,L("网页链接…"),"link","k")
    lines(insert,"链接卡片…=linkCard|主题链接…=target|附件…=attachment|音频备注文件…=audio|标记与贴纸=marker|插画…=newIllustration|本地图片…=image|方程与符号…=math|-|新画布=sheet|从主题新建画布=fromTopic")
    let tools=sub(L("工具"))
    cmd(tools,L("AI 工作台"),"assist","j")
    lines(tools,"框选截图…=crop|导出所选分支图片…=shot|合并导图文件…=merge|创建与应用风格…=presets|画布配色=canvas|整理布局=resetLayout|平衡左右分支=balance")
    let v=sub(L("查看"))
    lines(v,"思维导图=map|大纲=outline|甘特图=gantt")
    cmd(v,L("放大"),"zoomIn","=");cmd(v,L("缩小"),"zoomOut","-");cmd(v,L("实际大小"),"actual","0");cmd(v,L("适应画布"),"fit","1")
    lines(v,"仅显示该分支=focus|ZEN 模式=zen|窗口演示=present|演说者视图=speaker|主题导航=nav|笔记导航=notes|标记和标签=tags|样式面板=style|画布面板=canvas|图标和文字=labels|显示或隐藏画布栏=sheetbar")
    let win=sub(L("窗口"))
    win.addItem(withTitle:L("最小化"),action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
    win.addItem(withTitle:L("缩放"),action:#selector(NSWindow.performZoom(_:)),keyEquivalent:"")
    win.addItem(withTitle:L("显示或隐藏标签页栏"),action:#selector(NSWindow.toggleTabBar(_:)),keyEquivalent:"")
    win.addItem(withTitle:L("合并所有窗口"),action:#selector(NSWindow.mergeAllWindows(_:)),keyEquivalent:"")
    win.addItem(withTitle:L("进入或退出全屏幕"),action:#selector(NSWindow.toggleFullScreen(_:)),keyEquivalent:"f").keyEquivalentModifierMask=[.control,.command]
    NSApp.windowsMenu=win
    let help=sub(L("帮助"))
    cmd(help,L("快速入门和快捷键"),"help","/",[.command,.shift])
    cmd(help,L("功能与差异"),"differences")
    #if STANDALONE
    cmd(help,english ? "Open Domu Data Folder":"打开多木数据目录","dataFolder")
    #endif
    cmd(help,L("生成 MCP 配置"),"mcpConfig")
    cmd(help,L("Domu（多木）MCP 接入说明"),"mcpHelp")
    NSApp.mainMenu=bar
}
