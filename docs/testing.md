# Domu 1.2.0 · Verification / 发布验收

[English guide](../README.md) · [中文说明](../README.zh-CN.md)

The release check runs from a fresh source directory in a logged-in macOS graphical session. It builds and verifies the app signature, renders both languages in WKWebView, and drives real stdio processes. The test maps and captures are generated under `work/verify`. Keep this directory disposable. No personal maps or model credentials are needed.

在已登录的 macOS 图形会话中，从干净的源码目录运行。测试构建、校验本地签名，并在真实的应用窗口和 stdio 进程中操作合成样本。请保留 `work/verify` 作为可重复写入的测试目录。

```sh
./test.sh
./test.sh --codex
```

The second command includes the first suite. The release run used macOS 26.6.2 on Apple silicon, Swift 6.3 in Swift 5 language mode, Node.js 24.14.1, Python 3.9.6 and Codex CLI 0.178.0-alpha.5. English and Simplified Chinese sentence embeddings must already be available for the semantic tests. Spreadsheet XML is checked with the standard library and cross-checked with openpyxl when present.

第二条命令已包含第一套测试。需系统已有中英文句向量模型。表格用标准库验证，若已有 openpyxl 则额外交叉检查。Codex 测试需要现有 CLI 支持 `app-server` 的 `mcpServer/tool/call`。详细日志保存到 `work/tests.log`。

## 2026-12-16 · Test results / 实测结果

| Suite / 范围 | Passed / 通过 | Examples / 检查内容 |
| --- | ---: | --- |
| Node model and configurations / 模型与配置 | 20 | Random tree edits, 380 mixed-layout trees, cycles, JSON launchers and translation coverage |
| Chinese editor / 中文编辑器 | 130 | Keyboard and IME composition events, selection, drag, formatting, undo, views, all layouts, imports, exports, drafts, merging, offline semantic features and proposals |
| English editor / 英文编辑器 | 28 | Templates, task view, creation, deletion, sheets, save/reopen, Xmind, older Chinese files, proposal preview, config dialog |
| Live MCP / 窗口 | 35 | Real SVG changes, undo, stale writes, window isolation, busy editor, opt-in, partial approval, bilingual access |
| File MCP and protocol / 文件及协议 | 37 | Stdio lifecycle, restart, rollback, file boundaries, revisions, hard links and exchanges with the app |
| Native storage and graphics / 原生存储与图形 | 15 | Encryption, wrong passwords, corruption, replacement, raster decoding and PDF text and pagination |
| Export structure / 文件结构 | 23 | Archive integrity, internal references, XLSX cells, attachments, DOCX text, Xmind IDs and metadata |
| Codex app-server / 客户端直调 | 14 | Generated TOML in an isolated temporary home. All 13 tools called through Codex without a model turn |
| **Total / 合计** | **302** | **288** in the base suite plus **14** Codex checks |

Counts combine test cases and explicit checkpoints. The first MCP pass prepares fixtures and is not counted again. The Codex test starts a local, ephemeral client thread without a model conversation. Client JSON snippets are parsed and their commands invoked. Claude Desktop, Cursor and VS Code themselves have not been exercised. The suite does not verify third-party AI output quality, physical printing, full Office fidelity, every historical Xmind archive, power loss, Intel Macs, Gatekeeper distribution or notarization.

数字按测试用例及明确的检查点汇总，准备样例的 MCP 首轮不重复计数。Codex 直调用临时目录和临时线程，不向模型发起对话。其他客户端只验证配置与启动命令，未操作客户端本体。未验证第三方生成结果、实体打印、所有 Office 排版和 Xmind 历史文件、断电、Intel 设备及公证分发。输入法覆盖的是编辑器组合事件，尚未逐种验证实体输入法。
