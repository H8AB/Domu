# 多木思维导图 · WorkBuddy

**WorkBuddy 里直接拿 PDF**　说“帮我画一张门店开业清单，我想打印”或“把这张图作为 PDF 附件发给我”。点 PDF 附件，在文件右上角选「更多操作 → 打开文件夹」，就能找到原件。即使预览超时或「另存为」变灰，也可直接从文件夹复制 PDF 到下载目录。打印版为一页可见主题和勾选状态，不附说明，不包含备注、配图和其他画布。预览中改过的内容不会自动同步。点「导出 → 生成 PDF 附件」核对可见标题，复制到多木对话重新生成。要保留图形样式或特殊字符，使用浏览器的「保存 PDF」。

[English](README.en.md) · [下载免安装浏览器版](https://github.com/H8AB/Domu/releases/download/workbuddy-expert-v1.2.13/Domu-Open-zh-CN-1.2.13.html) · [下载专家 ZIP 1.2.13](https://github.com/H8AB/Domu/releases/download/workbuddy-expert-v1.2.13/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip) · [校验值和版本说明](https://github.com/H8AB/Domu/releases/tag/workbuddy-expert-v1.2.13) · [Mac 应用](https://github.com/H8AB/Domu/releases/tag/v1.3.1) · [可选的本地 MCP 配置](domu-mindmap/mcp.json)

## 在 WorkBuddy 里试用

**[在 WorkBuddy 打开多木思维导图](https://www.workbuddy.cn/share/asset?shareCode=XiSjFC4El7oyWEZEDnMm9U&sig=QQHFrR36UEvnVdcf)**。专家已免费上架，也可在 WorkBuddy 专家市场搜索「多木思维导图」，选择 **H8AB** 发布的版本，无需下载 ZIP。

可以随时换话题。比如刚聊到计划，接着说“介绍茶文化”，多木会围绕茶种、产区和品饮作图。说“如何准备茶文化分享”才会拆解准备步骤。要求突出第一步时，新文件会保存蓝底白字的样式。

**浏览器版 1.2.13**　点主题直接改字，点旁边的「整理」标记待办或完成。「大纲」可以筛待办和跨画布查找。点「导出」选择整张画布或分支，PDF 只保留单页导图。WorkBuddy 内下载受限时先复制编辑备份，再用浏览器打开原 HTML，点「文件 → 粘贴备份，恢复导图」。备份包含所有画布，请妥善保管。市场版本以实际显示为准。

**先打开 HTML 导图。** 下载后用浏览器打开，点一下主题直接改字，点「保存导图 → 另存为 HTML」保存可继续编辑的副本。即使没有安装多木 App，也能离线编辑。如果只有 `.branchmap` 文件，先下载[离线浏览器版](https://github.com/H8AB/Domu/releases/download/workbuddy-expert-v1.2.13/Domu-Open-zh-CN-1.2.13.html)，打开后点「文件 → 打开多木文件」选择文件。 如果 Mac 已将多木设为 `.branchmap` 的默认应用，也可在 WorkBuddy 产物菜单中选择「在默认应用打开」。

### 直接打开和分享

1. 让多木按内容画图，例如「把这段笔记画成一张能用浏览器打开的导图，保留先后顺序」。生成文件需要任务环境可运行随附脚本。只有对话能力时可以先得到文字大纲。
2. 默认先打开 HTML。若聊天窗口只显示文字或附件，先下载再用浏览器打开。点一下主题直接改字，选中后按 Tab 添加子主题。底部可切换画布、布局和缩放。
3. 改好点「保存导图 → 另存为 HTML」，在浏览器下载列表确认新文件。需要在 Mac App 中继续工作时点「保存导图 → 保存为 .branchmap」。两份文件独立保存，不会同步。分享前检查全部画布、折叠分支、笔记和附件，文件内包含整份导图。只打开可信文件。

专家会分别判断每张画布的内容。短流程横排，长计划纵排，已有序号时避免重复。知识与创意从中心发散，对比、原因、组织关系、目录、清单分别选用合适的布局。只说稍后发笔记时先等待，脚本不枚举工作目录。价格、开放时间等会触发启发式提示，仍需逐项核对信息来源。

脚本 create 和 accept 默认生成两份文件。仅需 HTML 时把 output 写成新文件名如 旅行.html。仅需原生文档时用 .branchmap 文件名并传 browser 为 false。可用 `{"action":"preview","source":"原图.branchmap","output":"分享.html"}` 从现有导图生成浏览器副本。

### 三种开场方式

- 下周一上架 500 毫升不锈钢保温杯。帮我把防漏测试、主图、库存和首批反馈按上架前、当天、后三天画成清单，我想打印出来打勾。
- 我要订 500 个帆布袋。甲厂每个 8 元，另收运费 600 元，乙厂每个 9 元包邮。画张报价对比图，标出总价差和下单前要确认的条件。
- 周五要发新品海报，样品推迟到周四才到。小陈拍照，我排版，审核人还没定。帮我画出哪些事能先做，哪一步最可能耽误发布。

也可以直接给出主题，例如「我想组织一次社区读书会，帮我画出三种不同的活动方案」。有了具体材料就可以直接整理，无需下载 ZIP 或连接 Mac。

## 选择使用方式

**整理文字和导图文件**　专家可直接整理用户提供的文本，文件操作使用技能附带的脚本。专家包没有可执行的 Mac 程序、强制连接器、自动注册或下载步骤。

**连接 Mac 上正在编辑的导图**　需要另装多木 1.3 或更高版本并手动配置 MCP。窗口模式才能看到实时选区、未保存的内容和实时编辑权限。请勿把文件快照的 SHA-256 当作窗口版本。

## 处理已有导图

> 在我提供的导图里跨画布查找“验收”，按同名主题分组。每组给出画布、父主题和主题 ID。

> 请检查任务日期和负责人，给我一个本地提案。先不要改动导图。

可用已有的 Node.js 18+ 运行脚本处理 .branchmap、现代 .xmind、Markdown、纯文本和 JSON 快照。只处理任务目录内的授权文件。没有脚本运行环境时可直接整理文字和可见 JSON。缺少资料时应先取得输入，不能根据示例猜测原图。旧版 XML Xmind、加密文档及完整的第三方样式往返不在离线脚本的支持范围内。

本地提案保留来源版本、画布、具体建议和理由。给出同意的条目编号后，脚本核对版本及提案，再生成新的 .branchmap 文件。原文件不变。离线提案不会进入 Mac 实时窗口。具体参数见[技能说明](domu-expert/skills/domu-mindmap/SKILL.md)。

## 试跑两个文件示例

解压专家包。把[同名检索请求](examples/search.json)和[任务检查请求](examples/tasks.json)的 JSON 内容分别保存为 `search.json` 和 `tasks.json`，与解压后的 `skills` 文件夹放在同一目录。在该目录用终端或 PowerShell 执行以下命令。

```sh
node skills/domu-mindmap/scripts/domu.cjs search.json
node skills/domu-mindmap/scripts/domu.cjs tasks.json
```

第一个请求在两张画布中找到三条“验收”，按同名标题归成一组。第二个请求分别检出一条字段完整、一条前置日期冲突和一条缺少负责人及截止日的任务。两个请求均使用合成材料，不会写入导图或连接服务。

## 可选的实时 MCP

1. 把 [Mac 版多木](https://github.com/H8AB/Domu/releases/tag/v1.3.1) 拖到“应用程序”，需要 macOS 14 或更高版本。应用未经 Apple 公证，请核对下载来源和校验值。
2. 在多木的“帮助 → 生成 MCP 配置”中选择 WorkBuddy 和“仅当前窗口”。把生成的内容手动合并到客户端。只配置一次 `domu-mindmap`。标准安装路径为 `/Applications/Domu.app/Contents/MacOS/domu-mcp`，参数为 `--lang zh --window-only`。
3. 在多木打开目标导图，点击工具栏 MCP，选择“只提建议”或“允许直接编辑”。只能连接一个未加密窗口。开启期间同一用户下的其他本地进程也可能读取窗口。客户端和模型可能传输内容。
4. 窗口工具支持选区、读取、搜索、检查、提案、查询采纳状态、定位与编辑。用 ⌘Z 撤销、⌘S 保存，用完点击 MCP 断开。更多选项见 [MCP 指南](../MCP/README.zh-CN.md)。

[独立连接器 1.0.0](https://github.com/H8AB/Domu/releases/download/v1.3.1/Domu-WorkBuddy-zh-CN-1.0.0.zip) 仍是独立的 Mac 配置和技能。专家包 1.1.0 已移除 1.0.0 所需的内置 .mcp.json。不要同时启用两个同名服务。

## 从源码构建及验收

在仓库根目录，使用已有的 Python 3.9+ 和 Node.js 18+。Windows 上可按本机情况用 `py -3` 替代 `python3`。构建器使用仓库中的图标和共用导图模型，在 `dist` 生成 ZIP 及 SHA-256 文件，无需构建 Mac 应用。

```sh
python3 WorkBuddy/package-expert.py
python3 Tests/workbuddy_expert.py dist/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip
python3 Tests/workbuddy_starters.py dist/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip
python3 Tests/workbuddy_delivery.py dist/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip
```

可选的 Mac 实时接入测试还需要本机开发工具及已有的客户端。

```sh
./build.sh --standalone
python3 -B Tests/workbuddy_e2e.py "$PWD/work/Domu.app" dist/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip --client
```

三项离线测试读取专家包并运行解压出的脚本，无需打开多木。实时测试使用独立的窗口配置与原生应用。省略 `--client` 可跳过 WorkBuddy 随附 CLI 的连接检查。实际调用八个窗口工具的是独立协议客户端。详细记录见[测试说明](../docs/testing.md)。

## 处理自己的文件

先将专家 ZIP 解压。在包含授权导图的任务目录用文本编辑器创建 `request.json`，例如 `{"action":"search","source":"项目.branchmap","query":"验收"}`，然后调用实际解压位置的脚本。

```sh
node "<解压目录>/skills/domu-mindmap/scripts/domu.cjs" request.json
```

脚本从标准输出返回 JSON，出错时退出码非零。写入只允许在当前工作目录的 output 子目录中新建文件。运行时不需要 WorkBuddy 或 Apple 框架。

若源码路径过长，实时测试会临时使用更短的通信路径。需要指定临时位置时，可以把 `DOMU_TEST_PARENT` 设为已有的短路径可写目录。仅用于这次测试，不更改应用数据目录。
