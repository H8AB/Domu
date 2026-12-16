# 多木思维导图

适合会议复盘、项目拆解和检查行动项。通过本地 MCP 操作当前窗口，在多木里查看建议、修改、采纳或撤销。此专家包不含可执行程序。

## 使用

1. 需要 macOS 14 及以上。先将 [Domu 1.3 或更新版](https://github.com/H8AB/Domu/releases/latest) 安装到“应用程序”。本应用采用临时签名，未经 Apple 公证，请核对来源和 SHA-256。
2. 在多木里打开未加密导图，选中需要整理的主题，点击工具栏 MCP，选“只提建议”。在 WorkBuddy 召唤专家，按引导确认连接。无需令牌。
3. 试着说「请把下面的记录整理到选中分支。验收由小林负责，场地还没定。发给我审核」。在多木的 AI 工作台选择要采纳的改动。直接编辑需额外在目标窗口授权。
4. 用 ⌘Z 撤销，⌘S 保存，点 MCP 断开。同一用户的其他本地进程也可能读取已连接的窗口。模型或客户端可能传输工具读取的内容，请只连接允许处理的文档。

仅提供八个当前窗口工具，不开放目录读写。若客户端不支持内置的本地 stdio 配置，可在多木的“帮助 → 生成 MCP 配置”手动选择 WorkBuddy 和“仅当前窗口”，配置已有的同名服务，避免重复接入。

## English

Requires Domu 1.3+ in Applications on macOS 14+. Connect one unencrypted map using the MCP toolbar, review proposed changes and disconnect when done. Clients and models may process the selected content off device. This expert includes configuration and instructions only, without any executable code.

[MIT](https://github.com/H8AB/Domu/blob/main/LICENSE) · [使用与反馈](https://github.com/H8AB/Domu/issues)
