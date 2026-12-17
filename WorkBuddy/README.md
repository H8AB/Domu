# 多木思维导图 · WorkBuddy

[中文专家 1.1.0](https://github.com/H8AB/Domu/releases/tag/workbuddy-expert-v1.1.0) · [Mac 应用](https://github.com/H8AB/Domu/releases/tag/v1.3.0) · [可选的本地 MCP 配置](domu-mindmap/mcp.json)

## 选择使用方式

**整理文字和导图文件**　专家市场名称为“多木思维导图”，花名为“多木”。从 1.1.0 起，专家可直接整理用户提供的文本，文件操作使用技能附带的脚本，无需先连接 Mac。平台分发状态以 WorkBuddy 为准。专家包没有可执行的 Mac 程序、强制连接器、自动注册或下载步骤。

**连接 Mac 上正在编辑的导图**　需要另装多木 1.3 或更高版本并手动配置 MCP。窗口模式才能看到实时选区、未保存的内容和实时编辑权限。请勿把文件快照的 SHA-256 当作窗口版本。

The [Chinese expert](domu-expert/README.md) turns notes into outlines, works with explicitly supplied maps and creates reviewable changes. Its local file helper uses an existing Node.js 18+ runtime without third-party packages. A user-connected Mac window is optional. For live editing use **Help → Create MCP Configuration → WorkBuddy → Window only**. Enable MCP on the map and start with suggestions. Marketplace availability and hosted model behavior are separate from local checks.

## 试用

> 把这段会议记录整理成可导入的导图。小林负责试讲，场地待定。不要猜测日期。

> 在我提供的导图里跨画布查找“验收”，按同名主题分组。每组给出画布、父主题和主题 ID。

> 请检查任务日期和负责人，给我一个本地提案。先不要改动导图。

可用已有的 Node.js 18+ 运行脚本处理 .branchmap、现代 .xmind、Markdown、纯文本和 JSON 快照。只处理任务目录内的授权文件。没有脚本运行环境时可直接整理文字和可见 JSON。缺少资料时应先取得输入，不能根据示例猜测原图。旧版 XML Xmind、加密文档及完整的第三方样式往返不在离线脚本的支持范围内。

本地提案保留来源版本、画布、具体建议和理由。给出同意的条目编号后，脚本核对版本及提案，再生成新的 .branchmap 文件。原文件不变。离线提案不会进入 Mac 实时窗口。具体参数见[技能说明](domu-expert/skills/domu-mindmap/SKILL.md)。

## 可选的实时 MCP

1. 把 [Mac 版多木](https://github.com/H8AB/Domu/releases/tag/v1.3.0) 拖到“应用程序”，需要 macOS 14 或更高版本。应用未经 Apple 公证，请核对下载来源和校验值。
2. 在多木的“帮助 → 生成 MCP 配置”中选择 WorkBuddy 和“仅当前窗口”。把生成的内容手动合并到客户端。只配置一次 `domu-mindmap`。标准安装路径为 `/Applications/Domu.app/Contents/MacOS/domu-mcp`，参数为 `--lang zh --window-only`。
3. 在多木打开目标导图，点击工具栏 MCP，选择“只提建议”或“允许直接编辑”。只能连接一个未加密窗口。开启期间同一用户下的其他本地进程也可能读取窗口。客户端和模型可能传输内容。
4. 窗口工具支持选区、读取、搜索、检查、提案、查询采纳状态、定位与编辑。用 ⌘Z 撤销、⌘S 保存，用完点击 MCP 断开。更多选项见 [MCP 指南](../MCP/README.zh-CN.md)。

[独立连接器 1.0.0](https://github.com/H8AB/Domu/releases/download/v1.3.0/Domu-WorkBuddy-zh-CN-1.0.0.zip) 仍是独立的 Mac 配置和技能。专家包 1.1.0 已移除 1.0.0 所需的内置 .mcp.json。不要同时启用两个同名服务。

## 从源码构建及验收

在 Mac 上运行构建脚本生成图标和可选的原生 MCP。

```sh
./build.sh --standalone
/usr/bin/python3 -B WorkBuddy/package-expert.py
expert="dist/Domu-WorkBuddy-Expert-zh-CN-1.1.0.zip"
/usr/bin/python3 -B Tests/workbuddy_expert.py "$expert"
/usr/bin/python3 -B Tests/workbuddy_e2e.py "$PWD/work/Domu.app" "$expert" --client
```

首套测试只运行解压出的技能，无需打开多木。第二套测试使用独立的窗口配置与原生应用。省略 `--client` 可跳过 WorkBuddy 随附 CLI 的连接检查。实际调用八个窗口工具的是独立协议客户端。详细记录见[测试说明](../docs/testing.md)。

## 在独立任务目录使用离线脚本

先将专家 ZIP 解压。在包含授权导图的任务目录用文本编辑器创建 `request.json`，例如 `{"action":"search","source":"项目.branchmap","query":"验收"}`，然后调用实际解压位置的脚本。

```sh
node "<解压目录>/skills/domu-mindmap/scripts/domu.cjs" request.json
```

脚本从标准输出返回 JSON，出错时退出码非零。写入只允许在当前工作目录的 output 子目录中新建文件。运行时不需要 WorkBuddy 或 Apple 框架。
