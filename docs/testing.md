# Domu 1.3.1 · Verification / 发布验收

[English guide](../README.md) · [中文说明](../README.zh-CN.md)

The release check runs from a fresh source directory in a logged-in macOS graphical session. It builds and verifies the app signature, renders both languages in WKWebView, and drives real stdio processes. The test maps and captures are generated under `work/verify`. Keep this directory disposable. No personal maps or model credentials are needed.

在已登录的 macOS 图形会话中，从干净的源码目录运行。测试构建、校验本地签名，并在真实的应用窗口和 stdio 进程中操作合成样本。请保留 `work/verify` 作为可重复写入的测试目录。

```sh
./test.sh
./test.sh --codex
```

The second command includes the first suite. The release run used macOS 26.6.2 on Apple silicon, Swift 6.3 in Swift 5 language mode, Node.js 24.14.1, Python 3.9.6 and Codex CLI 0.178.0-alpha.5. English and Simplified Chinese sentence embeddings must already be available for the semantic tests. Spreadsheet XML is checked with the standard library and cross-checked with openpyxl when present.

第二条命令已包含第一套测试。需系统已有中英文句向量模型。表格用标准库验证，若已有 openpyxl 则额外交叉检查。Codex 测试需要现有 CLI 支持 `app-server` 的 `mcpServer/tool/call`。详细日志保存到 `work/tests.log`。

## 2026-12-20 · Test results / 实测结果

| Suite / 范围 | Passed / 通过 | Examples / 检查内容 |
| --- | ---: | --- |
| Node model and configurations / 模型与配置 | 23 | Random tree edits, 380 mixed-layout trees, cycles, JSON launchers and translation coverage |
| Chinese editor / 中文编辑器 | 130 | Keyboard and IME composition events, selection, drag, formatting, undo, views, all layouts, imports, exports, drafts, merging, offline semantic features and proposals |
| English editor / 英文编辑器 | 28 | Templates, task view, creation, deletion, sheets, save/reopen, Xmind, older Chinese files, proposal preview, config dialog |
| Live MCP / 窗口 | 35 | Real SVG changes, undo, stale writes, window isolation, busy editor, opt-in, partial approval, bilingual access |
| File MCP and protocol / 文件及协议 | 37 | Stdio lifecycle, restart, rollback, file boundaries, revisions, hard links and exchanges with the app |
| Native storage and graphics / 原生存储与图形 | 18 | Encryption, wrong passwords, corruption, replacement, raster decoding and PDF text and pagination |
| Export structure / 文件结构 | 23 | Archive integrity, internal references, XLSX cells, attachments, DOCX text, Xmind IDs and metadata |
| Codex app-server / 客户端直调 | 14 | Generated TOML in an isolated temporary home. All 13 tools called through Codex without a model turn |
| **Total / 合计** | **308** | **294** in the base suite plus **14** Codex checks |

Counts combine test cases and explicit checkpoints. The first MCP pass prepares fixtures and is not counted again. The Codex test starts a local, ephemeral client thread without a model conversation. Client JSON snippets are parsed and their commands invoked. Claude Desktop, Cursor and VS Code themselves have not been exercised. The suite does not verify third-party AI output quality, physical printing, full Office fidelity, every historical Xmind archive, power loss, Intel Macs, Gatekeeper distribution or notarization.

数字按测试用例及明确的检查点汇总，准备样例的 MCP 首轮不重复计数。Codex 直调用临时目录和临时线程，不向模型发起对话。WorkBuddy 的检查范围见下文。其余客户端只验证配置与启动命令。未验证第三方生成结果、实体打印、所有 Office 排版和 Xmind 历史文件、断电、Intel 设备及公证分发。输入法覆盖的是编辑器组合事件，尚未逐种验证实体输入法。

## Packaged app and WorkBuddy / 安装版与连接器

Build the disk image, drag Domu into an empty directory under `work` and run these commands from the source root. Use the path of the copy. No installation into Applications or persistent client configuration is needed for testing.

运行 `./package.sh`，挂载 DMG，将应用拖到 `work` 下的空目录，修改下面的应用路径后验收。安装包中的 MCP 无需 Node.js。测试工具使用本机已有的开发环境。

```sh
(cd dist && shasum -a 256 -c SHA256SUMS.txt)
app="$PWD/work/fresh/多木 App/Domu.app"
codesign --verify --deep --strict --all-architectures "$app"
DOMU_TEST_APP="$app" ./test.sh --codex
/usr/bin/python3 -B Tests/workbuddy_e2e.py "$app" dist/Domu-WorkBuddy-zh-CN-1.0.0.zip --client
```

The 308 checks above also run against the app copy and its native MCP executable. Seven additional checkpoints cover the WorkBuddy ZIP, the relocated command, two connection checks with the CLI bundled in WorkBuddy 5.12.3, restricted discovery and access, partial review, and all eight window tools. The last three use a separate protocol client. Omit `--client` to skip the two checks requiring WorkBuddy. No marketplace review or hosted AI conversation is part of this test.

安装版复用上述 308 项检查，另外验证 7 项连接器行为。WorkBuddy 5.12.3 随附的命令行客户端在临时目录执行 `mcp list` 和 `mcp get`。独立协议客户端调用全部 8 个窗口工具，验证未授权拒绝、建议审核、实时编辑、撤销和断开。省略 `--client` 可跳过需要 WorkBuddy 的两项检查。没有使用在线模型或市场账号。Intel 架构仅在 Rosetta 下运行英文自检与配置生成，未在 Intel 实机验证。

## WorkBuddy expert 1.1.0 / 中文专家补充验收

The 1.1.0 ZIP removes the automatic dependency on a macOS-only stdio server. The portable checks execute its included script under Node.js with temporary files. The optional live suite runs separately with the installed Mac application's server configuration. See [commands](../WorkBuddy/README.md).

- 24 项离线检查覆盖压缩包依赖、模型一致性、含中文及空格的文件名、读取范围、版本、重名分组、任务冲突、现代 Xmind 读取、离线提案、部分采纳、新副本、越界及异常拒绝。
- 另有 7 项可选实时接入检查，包括随附 WorkBuddy CLI 的两项连接检查和独立客户端的窗口操作。独立连接器也重新运行了同一套检查。
- 在 Apple 芯片 Mac 上测试。没有使用 Windows 或 Linux 实机、平台私有审核沙箱或线上大模型。用例不保证第三方智能体遵照提示词，也不能替代平台复审。

## Building the expert from a clean checkout / 独立构建

The [offline build](../WorkBuddy/README.en.md) uses `Branding/Domu-512.png` and the shared JavaScript model. It needs Python 3.9+ to package the ZIP and Node.js 18+ to run the file tests. The 24 checks above are followed by two examples that exercise the published search and task request files. Only the optional live tests need a Mac app. The clean checkout was tested on macOS, without a prior app build.

[独立构建](../WorkBuddy/README.md)使用仓库内的图标与共用模型，无需预先编译 App。除 24 项离线检查外，还会执行两个快速上手示例，核对跨画布检索的主题 ID 和三条任务的分类。仅在 macOS 实测，尚未在 Windows 或 Linux 实机验证。

## WorkBuddy 1.1.1

The [starter checks](../Tests/workbuddy_starters.py) verify the bilingual defaults, descriptions and tags, then create and reopen three editable maps from sample outlines covering brainstorming, learning and planning. The 24 offline checks, two file examples and seven optional live checks also passed on macOS. These checks do not exercise a hosted model or the marketplace chat UI.

[新增的 6 项检查](../Tests/workbuddy_starters.py)核对中英文开场语、简介、标签和版本，并用社区读书会、植物笔记、摄影展三个样例生成可编辑导图，重新读取后核对层级。macOS 上另通过 24 项离线检查、两个文件示例和 7 项可选实时接入检查。未在 Windows 或 Linux 实机验证，也未测试市场客户端内的实际 AI 对话。

## Domu 1.3.1 and WorkBuddy 1.1.2

The app tests above include two line wrapping cases and three PDFKit checks for unmodified Chinese text extracted from single and multi-page exports. The [expert tests](../Tests/workbuddy_starters.py) run the actual packaged script on 24 turns including a switch from planning to a subject overview, explicit negations, follow-ups and mixed requests. They also check that a writing workflow cannot silently replace an overview in the sample, and that saved styles, target sheet and read-back receipt agree. The agent receives the full conversation. The offline hint is advisory and cannot predict hosted model behavior.

上表包含新增的两项换行检查和三项 PDF 中文提取检查。用 PDFKit 直接读单页和多页文字，不做偏旁替换或兼容归一化。专家包另测 24 组本轮意图，涵盖换题、否定、指代和同时要内容与计划。验证写作步骤错配、指定画布、首步高亮、自定义颜色、回读和异常输入。测试使用本机脚本及已安装的 WorkBuddy 命令行接入，线上模型仍可能有不同表现。运行方法见[WorkBuddy 指南](../WorkBuddy/README.md)。

## WorkBuddy 1.2.0 and the standalone HTML editor

The packaged helper is tested with 14 sheets, independent layout choices, order and numbering, file conflicts, explicit input, HTML escaping, matching document payloads, and source-specific warnings. The WebKit test loads a local file, exercises the editor, captures the two download blobs, imports the native copy and reloads the saved HTML offline. The test uses a new output path for each run.

在 macOS 上用下列命令测试浏览器编辑。每次请使用新的输出路径。另用 Chrome 打开短流程、七步计划和分类介绍样例，在多木 1.3.1 中验证三张导图的布局、编辑、保存重开、导出以及本地 MCP 回读。脚本测试只能检查专家提示、文件和工具的实际行为。平台模型的工具选择、交付方式与事实准确性需要另行实测。

```sh
python3 WorkBuddy/package-expert.py
python3 Tests/workbuddy_delivery.py dist/Domu-WorkBuddy-Expert-zh-CN-1.2.0.zip work/multi.html
swiftc -swift-version 5 Tests/workbuddy_browser.swift -o work/browser
work/browser work/multi.html work/saved.html
```
