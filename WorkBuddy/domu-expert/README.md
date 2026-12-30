# 多木思维导图

**WorkBuddy 里直接拿 PDF**　说“帮我画一张门店开业清单，我想打印”或“把这张图作为 PDF 附件发给我”。点 PDF 附件，在文件右上角选「更多操作 → 打开文件夹」，就能找到原件。即使预览超时或「另存为」变灰，也可直接从文件夹复制 PDF 到下载目录。打印版为一页可见主题和勾选状态，不附说明，不包含备注、配图和其他画布。预览中改过的内容不会自动同步。点「导出 → 生成 PDF 附件」核对可见标题，复制到多木对话重新生成。要保留图形样式或特殊字符，使用浏览器的「保存 PDF」。

把想法、笔记和计划画成导图。点主题就能改，整图或分支可导出为 PDF、图片和 Word 大纲。

点一下主题，旁边的编辑框会自动选中文字，直接输入就能改。回车或点「完成」确认，Shift + 回车换行，Esc 或「取消」保留原文。点别处确认非空修改。加子主题或同级时可粘贴多行清单，每行生成一个主题。点「整理」可以复制分支、搜索移动目标或只删一层保留下级。点「文件 → 操作指南与快捷键」查操作。分享和分支导出默认隐藏配图、负责人等附加信息，整图导出前请核对预览，点图可放大。从主题旁点「导出」或「分享」会优先选中这个分支，点顶部「导出」默认导出当前画布。点空白处收起。要把图发给别人看，可在「导出」选 PDF、PNG、JPG、SVG。PDF 只保留选定范围的导图本身，单页输出。保留图中已有的主题和标注，不额外加标题、页眉、页码、文字大纲、说明或署名。要编辑文字选 Word（DOCX）、Markdown 或 TXT，要转到其他导图工具选 XMind 或 OPML，仅保留标题和层级。导出前可在当前画布与选中分支之间切换，默认不含折叠下级。另存为 HTML 或多木文件才保留完整导图。WorkBuddy 预览下载受限时，未编辑原稿可在文件右上角选「更多操作 → 在外部浏览器打开」，改过时先复制备份再恢复到浏览器中。

先打开 HTML，点主题直接改字。导图太大时点「大纲」，输入关键词，点结果就能定位。拖动分支到另一个主题上可改变归属。点「整理」调整同级顺序或删除，操作有误时点「撤销」。点「布局」切换样式、显示编号或收起下级。用键盘时，在画布上按方向键切换、Tab 加子主题、Enter 加同级，Esc 收起操作栏，再按 Esc 离开画布。

- **留着继续改**　点「保存导图 → 另存为 HTML」。请核对文件再关页面。WorkBuddy 右上角「更多操作 → 另存为」适合保存原稿。改过但下载受限时，用「保存导图」内的备份功能，另用浏览器打开原 HTML，在「文件 → 粘贴备份，恢复导图」中恢复。
- **存到相册或电脑**　点「导出」并选择 PNG，核对画面后右键点图选「图片另存为…」。常规浏览器可点「保存 PNG」。
- **只发一部分**　点选分支，再点「分享」，确认范围，复制图片或展开「复制文字大纲」。不会自动发送，能否调用系统分享取决于设备。想让对方接着改，可发 HTML，先检查所有画布、笔记和附件。

如果 WorkBuddy 提示 .branchmap 不支持预览，已安装且关联多木时可在产物菜单选「在默认应用打开」，用 ⌘Z 撤销、⌘S 保存。没有 App 时，先打开配套 HTML，也可以点「文件 → 打开多木文件」载入 .branchmap。两份副本独立保存。分享前检查所有画布、笔记和附件。

免费。文字整理可直接进行，已有 Node.js 18 或更高版本时可以在 Windows、macOS 和 Linux 用技能中的脚本处理文件。无需安装依赖或登录额外服务。

- 随时可以换话题。说“介绍茶文化”就画茶文化本身，说“如何准备茶文化分享”就画准备步骤。需要强调时可以要求在导图文件中用蓝色标出第一步。
- 给出想探索的主题，让多木提出不同方向。也可以粘贴笔记、讲义或会议记录，提炼重点和联系。
- 说出目标，拆解阶段和第一步。需要继续编辑时，要求输出可导入的 Markdown 大纲或新的 .branchmap 文件。
- 提供一份 .branchmap、现代 .xmind、Markdown 或 JSON 快照，指定需要查找的词或分支。结果标明资料范围和版本。旧版 XML Xmind 和加密文档不受支持。
- 需要修改时先生成 .proposal.json 提案，回复同意的条目编号后再另存一份 .branchmap。版本不匹配时重新审核。原件保持不变。
- 没有提供导图时不能判断实时选区或版本。仅在已经配置并授权多木 Mac 版窗口 MCP 时，才可使用实时读写。此专家不注册服务，不自带需要连接的服务器。
- 脚本按请求读取指定材料，输出到任务目录的 output 子目录。脚本不联网。客户端和模型的数据处理由各自的设置决定，请只提供允许处理的资料。

## Domu Mind Maps

Map ideas, notes and plans with layouts matched to your content. Open and edit the result in your browser, even offline. Search across sheets, check tasks and approve a local proposal before saving a separate copy. Open the HTML file locally in a modern browser to edit it offline. Save a new HTML copy or export .branchmap. Both files contain the full document. Generation and conversion tools use Node.js 18+ without third-party packages. A live Domu Mac connection is optional. Access to a snapshot never grants access to a live document.

Switch topics at any time. Ask for an overview to map the subject itself, or ask for a plan to map the steps. You can request a blue highlight for the first step in the editable file.

If WorkBuddy cannot preview a .branchmap, download the HTML and open it in a browser. Double-click a topic to rename it, then choose Save as HTML to keep an edited copy. If Domu already handles .branchmap files, choose Open in default app from the artifact menu. The two copies do not sync.

## 在导图上继续处理工作

点分支旁的「整理」可标为待办、已完成或恢复普通主题。点「大纲」可筛待办，输入关键词可跨画布查找。导出图片和 PDF 时预览任务状态，分享默认隐藏任务状态和附加资料。文字格式只保留标题层级。下载受限时点「下载没反应？」查看备份步骤，先复制改动，再用浏览器打开原 HTML，点「文件 → 粘贴备份，恢复导图」。请在本地保管备份。
