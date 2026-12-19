# Domu（多木）本地 MCP

[English](README.md) · [项目主页](../README.zh-CN.md)

MCP 进程按需启动。客户端从标准输入发送 UTF-8 JSON-RPC 消息，每行一条，响应从标准输出返回。关闭标准输入后进程退出。Domu 的窗口接口只在按下 MCP 并确认后开放，编辑器可独立使用。没有 HTTP 监听端口、登录令牌、自动注册、后台常驻或外传逻辑。

## Mac 安装版

打开「帮助 → 生成 MCP 配置」，直接选择 WorkBuddy、Codex 等客户端。安装版内置原生 `domu-mcp`，使用系统 JavaScriptCore，无须 Node.js。安装到标准位置后的示例命令如下。

```sh
/Applications/Domu.app/Contents/MacOS/domu-mcp --config workbuddy --lang zh --window-only
/Applications/Domu.app/Contents/MacOS/domu-mcp --config codex --lang zh --suggest
```

WorkBuddy 实时连接器使用 `domu-mindmap` 作为服务名，仅开放八项窗口工具。已有同名配置时请合并更新。另行发布的[多木思维导图专家](https://github.com/H8AB/Domu/tree/main/WorkBuddy)可独立处理用户提供的文件。独立文件模式默认使用 `~/Library/Application Support/Domu/Maps`。在「帮助 → 打开多木数据目录」可找到该目录。请从已安装的位置启动应用，移动后重新生成配置。下文针对源码开发版，安装版可用上述可执行程序代替 `./mcp.sh`，其余参数相同。

## 源码版快速生成智能体配置

打开 **帮助 → 生成 MCP 配置**，选择客户端和范围，复制后手动合并到相应设置。默认只提建议。生成配置不启动服务、不登记客户端，也不会开启文档权限。配置包含本机路径，请勿公开。也可以在根目录运行以下命令打印配置。

```sh
./mcp.sh --config codex --lang zh --suggest
./mcp.sh --config workbuddy --lang zh --window-only
./mcp.sh --config claude --lang zh --window-only
./mcp.sh --config cursor --lang zh --suggest
./mcp.sh --config vscode --lang zh --files-only
./mcp.sh --config json --lang zh --all
```

[Codex](https://developers.openai.com/codex/mcp/) 使用 TOML。下例在用户手动授权后直接编辑当前窗口。将生成的片段合并到客户端的 `config.toml`，保留其他服务条目。若已有同名配置，更新该段即可。

```toml
[mcp_servers.domu]
command = "/absolute/path/to/Domu/mcp.sh"
args = ["--lang", "zh", "--window-only"]
```

[通用 stdio 配置](https://modelcontextprotocol.io/docs/develop/connect-local-servers)使用 `mcpServers`。[VS Code](https://code.visualstudio.com/docs/agent-customization/mcp-servers) 使用 `servers`。`--all` 仅用于生成配置，实际启动时省略范围参数即提供全部工具。命令行顺序为客户端、语言、范围、可选的 `--root`。只开放文件时可以追加 `--root /绝对路径/已有目录`。

首次使用可以向接入的智能体发送「读取选中分支，找出两处遗漏，带理由提交建议，等我审核」。直接操作时可用「读取当前导图，在中心主题下添加‘行动项’和两个子主题，先预演，成功后执行，保留未保存状态」。

`./test.sh --codex` 使用本机 Codex app-server、临时测试目录和生成的 TOML，通过 Codex 实际发现和调用 13 个工具。测试不向模型发起对话，不使用个人客户端配置。WorkBuddy 随附 CLI 已在隔离环境下通过连接检查。其他客户端只验证配置、命令启动与工具发现。

## 启动与接入

已有的客户端配置名称可以沿用。命令路径、原有五项文件工具名和文档格式保持兼容，当前 MCP 握手名称为 `domu`。

在项目根目录用 `pwd` 查看绝对路径，替换示例路径 `/absolute/path/to/Domu/mcp.sh`。它调用本机已有的 Node.js 22 或更新版本。无需安装 npm 包。可以在终端启动，静默等待标准输入是正常现象，按 Control-D 退出。

```sh
mkdir -p Maps
./mcp.sh --lang zh
```

默认工作区为项目内的 `Maps`。`./build.sh` 会创建它。App 新文档默认保存到这里，选择「文件 → 打开 MCP 工作目录中的导图」可直接定位。文件工具只处理这个目录第一层的普通 `.branchmap` 文件。浏览已有文档时，可先在 App 中用「另存为」把需要共享的文档副本放入这里。

下例仅向客户端提供选区和提案工具。直接编辑可将 `--suggest` 改成 `--window-only`。连接前在应用内选择对应的访问范围。服务默认使用中文，语言参数必须在模式之前，例如 `./mcp.sh --lang en --suggest`。窗口消息使用 App 的语言。

如需接入支持 stdio 的客户端，在该客户端的本地 MCP 配置界面手动填写以下内容。不同客户端外层字段可能不同。这里只提供配置示例，没有修改任何客户端。

```json
{
  "mcpServers": {
    "domu": {
      "command": "/absolute/path/to/Domu/mcp.sh",
      "args": ["--lang", "zh", "--suggest"]
    }
  }
}
```

如果使用其他**已有的专用目录**，可将 `args` 设置为 `["--root", "/绝对路径/单独的导图目录"]`。只有启动者能够选择工作区，工具参数不能切换目录。服务不需要客户端授予系统全盘访问权限。工具可读取标题、笔记、任务负责人和网页链接等文字，接入第三方客户端前请了解其自身的数据处理方式。不要把私人文档目录整个交给不可信客户端。

## 直接编辑打开的导图

Domu 1.3.1 的窗口工具和文件工具使用同一个 `Web/model.js` 及 `Web/operations.js`。两者的修改目标不同。窗口工具直接修改当前编辑器的内存数据，能看到已经提交但尚未保存的修改，默认使用当前画布。切换画布、编辑或撤销后请重新获取版本。

1. 启动新版 App，打开文档或新建。点右上角 **MCP**，也可用「文件 → 连接或断开当前导图的实时 MCP」。一次只连接一个未加密窗口。默认关闭。需要人工决定每次变更时，选「只提建议」。要实时执行操作，选「允许直接编辑」。连接后标记变绿。
2. MCP 客户端将 `/absolute/path/to/Domu/mcp.sh` 作为 stdio 命令。已经使用旧版服务的客户端需要重启该服务并刷新工具列表。以下启动方式任选一种。
3. 实时编辑先调用 `read_current_map`，再把收到的窗口 `revision` 原样传给 `edit_current_map`。一批变更会立即在画布上显示，能用 ⌘Z 一起撤销，保存仍用 ⌘S。原文件不会被自动覆盖。新建未命名导图、已导入的 Xmind 文档也能使用。
4. 再点绿色标记、关闭文档、重新载入或设置文档密码均会断开。切到其他 Domu 窗口时访问被拒绝，切回已连接窗口可以继续使用。客户端可以是前台应用。关闭 stdio 进程与关闭 App 内的连接开关是两件独立的事。

| 启动方式 | 这个进程可调用的工具 |
| --- | --- |
| `./mcp.sh --suggest` | 3 项。获取当前选区上下文、投递提案、查询审核结果。无直接修改与磁盘工具。适合先试 AI 助手。 |
| `./mcp.sh --window-only` | 8 项。全部窗口工具，不提供磁盘读写。 |
| `./mcp.sh --files-only` | 5 项。只操作文件，可在末尾追加 `--root /绝对路径/已有目录`。无法调用窗口工具。 |
| `./mcp.sh` | 13 项。8 项窗口工具和 5 项文件工具。文件工作区为项目下的 `Maps`。 |
| `./mcp.sh --root /绝对路径/已有目录` | 13 项。只改变文件工作区。 |

窗口在项目下的 `.ipc` 创建本机 Unix 域套接字。目录权限为 0700，套接字为 0600，并检查对端用户身份。**同一 macOS 用户下的其他本机进程也能连接**。仅在可信环境中开启，用完请在 App 内断开。命令行选项限制该进程的工具列表。App 的「只提建议」会阻止所有连接通过窗口工具直接修改，但仍允许读取整个已授权文档。文件工具独立于窗口开关。需要隔离时建议选择 `--suggest` 或 `--window-only`。没有服务发现、HTTP、登录令牌或客户端自动注册。不要让不可信的客户端处理敏感文档。

### 窗口工具

| 工具 | 行为 |
| --- | --- |
| `read_current_map` | 从窗口读取所有画布的摘要、当前画布树、选区 ID、访问模式和版本。可传 `sheetId`、`topicId`、`depth`、`summaryOnly`。 |
| `search_current_topics` | 传 `query` 查找跨画布标题、笔记、标签和负责人。 |
| `select_current_topic` | 传 `revision`、`topicId` 和可选的 `sheetId`。切换画布、选中目标并展开上级。展开会记入撤销记录。 |
| `edit_current_map` | 传 `revision`、`operations`，可加 `dryRun`。默认定位到最后一个变更关联的主题，`reveal: false` 保留原视图。 |
| `read_branch_context` | 选中主题及其路径、最多 300 个节点、默认下钻 3 层，可传 `depth` 0–12。未选中时从中心主题开始。默认不含笔记，可用 `includeNotes` 请求。省略图片、附件、音频和链接字段。 |
| `review_current_map` | 返回当前画布内的默认标题、同级重名、断开的主题跳转、过多分支、任务缺口和日期冲突。检查使用规则。 |
| `propose_current_changes` | 提交含理由的建议到「AI 工作台 → 提案」，只生成预览。当前画布每次最多 40 条，支持新增、更新、移动和添加联系。提案未处理时不能覆盖。 |
| `proposal_status` | 传 `proposalId`。返回 `pending`、`accepted` 或 `rejected`。`accepted` 和 `adjusted` 中的条目序号从 1 开始。窗口只在内存中保留最近 30 份审核状态。 |

例如读取 `read_current_map` 后，把真实版本号填入下面的 `edit_current_map` 参数，就会在当前中心主题下建立分支。

```json
{
  "revision": "替换成刚刚返回的窗口版本",
  "operations": [
    {"action":"add_topic","title":"上线检查","subtopics":["校对文案","检查链接","确认库存"]},
    {"action":"add_free_topic","title":"待讨论","x":260,"y":320}
  ]
}
```

### AI 客户端的审核工作流

在 App 中选中一个分支，按 ⌘J，进入「提案」，选择拆解计划、质疑假设、辅助决策或梳理联系，再复制请求给已经连接的客户端。复制的请求只包含指令与目标描述。客户端调用工具后会收到实际分支内容。生成式推理由你使用的客户端或其模型执行，选用云端客户端可能将数据交给服务方。Domu 没有内置上传或调用云端模型的逻辑。

先调用 `read_branch_context`。把 `tree.topicId` 和 `revision` 分别替换到下面的参数，调用 `propose_current_changes`。

```json
{
  "title": "把行前准备拆成两步",
  "revision": "替换成当前版本",
  "suggestions": [
    {
      "reason": "交通安排受天气影响，建议保留备选路线。",
      "operation": {"action":"add_topic","parentId":"替换为选中主题ID","title":"确认天气","subtopics":["检查预报","确认备选路线"]}
    },
    {
      "reason": "出门前可以勾选。",
      "operation": {"action":"add_topic","parentId":"替换为选中主题ID","title":"打包","fields":{"todo":false}}
    }
  ]
}
```

窗口可以修改建议标题、逐项勾选和对比采纳效果。提交给客户端的审核结果可用 `proposal_status` 查询。审核期间导图变化会导致旧提案失效。应用后可一次撤销。提案及工作台输入不会持久化到文件。键入、拖动、弹窗、打印或演示时，写入会被拒绝。请求超时或版本过期时先重读，核对后再决定是否重试。`edit_map` 始终指磁盘文件，若在窗口中工作请使用 `edit_current_map`，避免两个进程同时写同一份文件。

## 五个文件工具


| 工具 | 参数与用途 |
| --- | --- |
| `list_maps` | 列出文件名。`offset` 默认 0，`limit` 默认 100，最大 200。 |
| `read_map` | 传 `file`。返回 `revision`、全部画布摘要、当前画布的根节点树、自由主题和联系。可传 `sheetId`、`topicId`、`depth`，或 `summaryOnly: true`。省略附件、图片和音频数据。 |
| `search_topics` | 传 `file` 和 `query`，跨画布搜索标题、笔记、标签、负责人。返回主题 ID、父 ID、画布 ID 和版本号。 |
| `create_map` | 传 `file` 和中心主题 `title`。可选 `name`、`topics`（一级标题数组）、`layout`、`theme`。若同名文件已存在则拒绝覆盖。 |
| `edit_map` | 传 `file`、最新 `revision` 和 `operations`。支持 `dryRun: true` 预演。一次请求最多 200 项，先在内存里完成整批修改并验证，再一次替换原文件。 |

所有文件参数都是工作区内的单个文件名。拒绝路径、隐藏名、软链接和多重硬链接。单个文件限 24 MiB。单次读取超过 2,000 个主题时，请使用 `depth` 和 `topicId` 分段读取。加密文档由 App 处理，服务没有密码入口。窗口工具可以处理已导入的 `.xmind`，要保留修改请在 App 保存为原生文档或另行导出交换副本。

## 示例工作流

客户端可直接提出「创建 周会.branchmap，中心主题为周会，包含本周进度、待解决问题。把确认交付日加在本周进度下面，并添加负责人和截止日期」。以下是相应工具的参数。

**1. 调用 `create_map`**

```json
{"file":"周会.branchmap","title":"周会","name":"周会纪要","topics":["本周进度","待解决问题"],"layout":"map","theme":"晨光"}
```

**2. 调用 `read_map` 或 `search_topics`**

```json
{"file":"周会.branchmap","query":"本周进度"}
```

**3. 调用 `edit_map`**

将占位文字替换为前一步的 `revision` 和 `matches[0].topicId`。先设置 `dryRun` 预演，确认后使用原版本号、改为 `false` 写入。预演产生的新 ID 不可用于后续写入。正式写入后使用新返回的版本号。

```json
{
  "file": "周会.branchmap",
  "revision": "填入刚刚读取的64位版本值",
  "dryRun": true,
  "operations": [
    {
      "action": "add_topic",
      "parentId": "填入本周进度的主题ID",
      "title": "确认交付日",
      "fields": {"owner":"小林","due":"2026-12-28","progress":20,"label":"交付","bold":true}
    },
    {"action":"add_sheet","name":"下周安排","title":"下周目标","layout":"right"}
  ]
}
```

| 操作 | 字段 |
| --- | --- |
| `add_topic` | `title`、可选 `parentId` 与 `fields`。未给父 ID 时插入到根节点。`subtopics` 可带最多 30 个子主题标题。 |
| `add_free_topic` | `title`、可选 `x` 与 `y` 放置独立主题。 |
| `update_topic` | `topicId`、`title` 或 `fields`。`clear` 是需移除的可选字段名数组。 |
| `move_topic` | `topicId`、`targetId`、`position`，位置为 `inside`、`before` 或 `after`。禁止循环和移动中心主题。 |
| `delete_topic` | `topicId`、`confirm: true`。默认删除子树，指定 `keepChildren: true` 可保留子级并提升。 |
| `add_sheet`、`rename_sheet` | 新建可提供 `name`、`title`、`layout` 和 `theme`。重命名传 `sheetId`、`name`。 |
| `set_layout` | `layout` 或 `theme`。 |
| `add_relation`、`remove_relation` | `topicId` 是起点，`targetId` 是终点。添加时可给 `title`，删除时需 `confirm: true`。 |

文件操作缺省为首张画布，窗口操作缺省为当前画布。每项可单独指定 `sheetId`。`fields` 支持标题、笔记、标签、标记、链接、任务、整数工时 `hours`、前置 ID 数组 `dependsOn`、局部结构 `layout`、折叠、填充、字色、字号、粗体、分支颜色及方向等，精确字段由 `tools/list` 提供。布局值为 `map`、`right`、`left`、`brace`、`org`、`up`、`tree`、`time`、`timeline`、`fish`、`table`、`matrix`、`grid`。

## 文件版本与验证

- 文件工具只看到磁盘上的文档，`revision` 是磁盘版本。窗口版本由当前页面会话生成，不能互换。如需查看其他程序的文件更改，可在无未保存变更时用「文件 → 从磁盘重新载入」，这会重置撤销历史。实时 MCP 不需要这一步。
- 运行 `./test.sh` 会用独立的工作目录、真实 WKWebView 窗口和 stdio 子进程验证，包括未保存修改、真实 SVG 变化、撤销、过期版本、密码保护、不同窗口隔离、提案预览和子集采纳。独立测试端模拟生成内容，没有调用外部模型。
- 如果 App 中已有未保存改动，重新载入会被拒绝。先另存副本，再打开所需版本。若磁盘内容已经改变，App 在保存时会提示另存。MCP 遇到版本冲突会拒绝写入，请重读并检查预期改动。
- 没有实时协作或自动合并。MCP 写入进程间有临时锁，App 和 MCP 之间用版本检查防止误覆盖。请避免两端在同一瞬间写同一文件。服务不会维护历史版本或写入额外备份。
- 测试可运行 `./test.sh`。独立 Python 测试端通过子进程完成握手、工具发现、创建、查询、预演、编辑、回滚、服务重启和读回。随后原生 App 加载样本并进行编辑，MCP 再检查相同主题 ID 和新内容。仅使用 `work` 下的临时样本，不向 `Maps` 放入测试文件。
- 协议实现参考 [MCP stdio 传输](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)、[初始化生命周期](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)与[工具规范](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)。实现工具调用，未提供 HTTP、资源订阅或提示词服务。
