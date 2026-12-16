# 多木思维导图 · WorkBuddy 中文专家与连接器

用选中的一段导图做会议复盘、检查任务遗漏、拆分计划或调整分支。可以只收建议，查看修改前后的画布，再逐项采纳。

## 选用哪一个包

- [中文专家 1.0.0](https://github.com/H8AB/Domu/releases/tag/workbuddy-expert-v1.0.0) 按 [WorkBuddy 专家规范](https://open.workbuddy.cn/docs/expert) 组合导图规划专家、中文技能和内置 MCP 声明。适合用自然语言整理会议、梳理计划和核对任务。专家市场展示职称为“导图规划与任务梳理专家”，花名为“多木思维导图”。如能在市场中找到它，可在 Mac 上安装多木后召唤并确认连接。是否可用以市场实际状态为准。
- [独立连接器 1.0.0](https://github.com/H8AB/Domu/releases/download/v1.3.0/Domu-WorkBuddy-zh-CN-1.0.0.zip) 是单独的配置包，包含同一组工具和技能。两个包均使用 `domu-mindmap` 这个服务名。只配置一次。二者都不含 Mac 应用或安装脚本。
- 想直接使用 MCP 或客户端无法识别专家内置的本地 stdio 时，按下文手动接入即可。

The [Chinese expert](domu-expert/README.md) packages a planner, a skill and a local MCP declaration. Both ZIPs require the [Mac app](https://github.com/H8AB/Domu/releases/tag/v1.3.0). For manual setup use **Help → Create MCP Configuration → WorkBuddy → Window only**. Activate MCP on the map and start with proposals. Keep only one service named `domu-mindmap`. Marketplace availability and hosted model behavior are separate from local checks.

## 在 Mac 上使用

1. 从 [Domu 发布页](https://github.com/H8AB/Domu/releases/latest) 获取 Mac 安装包，拖到“应用程序”并启动。需要 macOS 14 及以上。安装包包含 MCP，无需 Node.js、Python、编译器或 API 密钥。
2. 连接器包按 [WorkBuddy 开放平台规范](https://open.workbuddy.cn/docs/connector) 设计。若在市场中尚未看到此连接器，可以在多木的“帮助 → 生成 MCP 配置”中选择 WorkBuddy，选择“仅当前窗口”，将内容手动合并到 WorkBuddy 的自定义 MCP 配置。不要同时启用市场条目和同名自定义条目。
3. 打开或新建目标导图，在工具栏点 MCP，选择“只提建议”或“允许直接编辑”。同一用户的其他本地进程也可能读到这份文档。智能体如何处理内容取决于客户端和模型设置。
4. 在 WorkBuddy 发出请求。建议会出现在多木的 AI 工作台，直接编辑则实时显示。修改可以 ⌘Z 撤销，按 ⌘S 保存。完成后再次点击工具栏 MCP 断开。

> 读取我选中的分支，把下面的会议记录整理成行动项。只填写记录里明确提到的负责人和日期，先给我审核。

> 检查当前画布的同级重名、失效跳转和前置任务冲突，列出需要确认的问题。

## 范围和维护

两个包都使用 `/Applications/Domu.app/Contents/MacOS/domu-mcp --lang zh --window-only`。使用自定义安装路径时，改用多木生成的实际路径。授权限制在当前连接的未加密窗口。连接器没有目录读写工具，不会自动保存。若需要独立文件模式，可另行参考 [MCP 指南](../MCP/README.zh-CN.md)。

`domu-mindmap` 中的四个文件组成连接器。修改配置或技能时同步增加版本号，再在项目根目录运行 `./package.sh`。市场上架以开放平台实际审核和发布状态为准。GitHub 中的连接器 ZIP 供审查和分发，手动配置只需其中的 `mcp.json`。

`Tests/workbuddy_e2e.py` 验证清单、配置与当前窗口的八项工具。可选 `--client` 使用已安装 WorkBuddy 5.12.3 的随附 CLI，通过临时测试配置执行健康检查。它不会改动日常配置，也不向模型提交对话。

## 构建与验证专家

```sh
./build.sh --standalone
/usr/bin/python3 -B WorkBuddy/package-expert.py
/usr/bin/python3 -B Tests/workbuddy_e2e.py "$PWD/work/Domu.app" dist/Domu-WorkBuddy-Expert-zh-CN-1.0.0.zip --client
```

脚本从多木图标生成的 512×512 PNG、`domu-expert` 下的角色和展示文件，以及 `domu-mindmap` 的技能与服务配置组装专家包。它仅为 MCP 加入 WorkBuddy 连接卡片信息。测试会剥离展示字段，核对命令与应用生成的配置一致，再把标准安装路径替换为临时应用路径。省略 `--client` 可跳过要求安装 WorkBuddy 的两项检查。此测试不覆盖平台审核、市场分发、内置依赖引导卡或云模型输出。
