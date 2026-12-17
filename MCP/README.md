# Domu MCP

[简体中文](README.zh-CN.md) · [Domu](../README.md) · [Verification](../docs/testing.md)

## Installed Mac app

Choose **Help → Create MCP Configuration**. In a standard installation the executable is `/Applications/Domu.app/Contents/MacOS/domu-mcp`. It runs natively with JavaScriptCore and the same document model, tools and protocol as the source launcher. No Node.js is required for this build.

```sh
/Applications/Domu.app/Contents/MacOS/domu-mcp --config workbuddy --lang zh --window-only
/Applications/Domu.app/Contents/MacOS/domu-mcp --config codex --lang en --suggest
```

The WorkBuddy window connector exposes eight live tools, with Chinese descriptions in its standard configuration. It does not expose file tools. The [WorkBuddy expert](https://github.com/H8AB/Domu/blob/main/WorkBuddy/README.en.md) can separately process user-supplied files offline. The installed file workspace is `~/Library/Application Support/Domu/Maps`. The IPC socket is under the same Domu data folder. Use **Help → Open Domu Data Folder**. Regenerate the client config if you move the app. Do not launch it from the disk image.

## Source checkout

The `mcp.sh` launcher below uses Node.js 22+ and the same `Web/model.js` and `Web/operations.js` as the editor. In an installed build, substitute the bundled executable for `./mcp.sh` in these examples. There are no npm dependencies, credentials or network listeners.

## Connect an agent

1. Build Domu and open a map. Select **Help → Create MCP Configuration**. Choose a client and a scope. The default is **Suggestions only**.
2. Copy and merge the snippet into the client’s local settings. Keep just one entry for the service. WorkBuddy uses `domu-mindmap` and the other profiles use `domu`. Never publish the generated local path.
3. For live work, click **MCP** in the toolbar and choose review or direct editing. The target must be the current, unencrypted Domu window. You can leave the agent in the foreground.
4. Refresh tools in the client. Try *Read the selected branch, identify two gaps, and propose changes with reasons. Wait for review.* Click the green MCP button to disconnect.

The following commands **print configuration only**. Run them from the project root. No client files are edited.

```sh
./mcp.sh --config codex --lang en --suggest
./mcp.sh --config workbuddy --lang en --window-only
./mcp.sh --config claude --lang en --window-only
./mcp.sh --config cursor --lang en --suggest
./mcp.sh --config vscode --lang en --files-only
./mcp.sh --config json --lang en --all
```

[Codex](https://developers.openai.com/codex/mcp/) uses this TOML shape in `config.toml`. Use the generated absolute path.

```toml
[mcp_servers.domu]
command = "/absolute/path/to/Domu/mcp.sh"
args = ["--lang", "en", "--window-only"]
```

For clients using [local `mcpServers` entries](https://modelcontextprotocol.io/docs/develop/connect-local-servers), the equivalent JSON is below. [VS Code](https://code.visualstudio.com/docs/agent-customization/mcp-servers) uses a `servers` entry with `type` set to `stdio`. The generator handles these variants. Codex exercised all tools. The WorkBuddy bundled CLI verified the connection. The remaining profiles were checked by parsing their JSON and launching the described stdio process.

```json
{
  "mcpServers": {
    "domu": {
      "command": "/absolute/path/to/Domu/mcp.sh",
      "args": ["--lang", "en", "--window-only"]
    }
  }
}
```

## Runtime scopes

The client launches `mcp.sh` without `--config`. Pass `--lang en` or `--lang zh` first. Default server labels are Chinese. Window messages follow the app language.

| Runtime arguments after language | Access |
| --- | --- |
| `--suggest` | 3 tools for selected-branch context, proposals and their review status |
| `--window-only` | 8 window tools including direct edits when approved in the app |
| `--files-only` | 5 file tools, no window access |
| None | All 13 tools. Use `--all` only with the configuration generator. |

The two file-enabled modes support `--root /absolute/path/to/maps`. Use a dedicated existing folder. With no override, the root is `Maps` beside the launcher. For file-only use, run `mkdir -p Maps` first if needed. Running the launcher manually waits silently for newline-delimited JSON-RPC. End input with Control-D. Standard output carries protocol messages only.

## Tool recipes

**Review a branch** with `read_branch_context`. Defaults are the selection or root and three levels. Use `includeNotes` only if relevant. Pass its revision to `propose_current_changes`. One request holds up to 40 suggestions for the current sheet. Each includes a reason and one of `add_topic`, `update_topic`, `move_topic` or `add_relation`. Substitute the actual revision and ID.

```json
{
  "revision": "CURRENT_REVISION",
  "title": "Trip planning",
  "suggestions": [
    {
      "reason": "Confirm the journey before buying tickets.",
      "operation": {"action":"add_topic","parentId":"SELECTED_TOPIC_ID","title":"Transport","subtopics":["Ferry times","Rail tickets"]}
    }
  ]
}
```

Query `proposal_status` with the returned `proposalId`. Accepted indices start at 1. Reviewers can edit titles, preview both versions, accept a subset or reject the proposal. When the map changes, request a new revision and review again.

**Edit the live document** with `read_current_map` then `edit_current_map`. Use `search_current_topics` to search across sheets, `select_current_topic` to reveal an ID, and `review_current_map` to find missing information. Use `dryRun` for a preview, then resubmit with `dryRun` false and the same revision if still current.

```json
{
  "revision": "CURRENT_REVISION",
  "dryRun": true,
  "operations": [
    {"action":"add_topic","title":"Reserve ferry","fields":{"owner":"Alex","due":"2027-03-10","todo":false}},
    {"action":"add_sheet","name":"Costs","title":"Budget","layout":"matrix"}
  ]
}
```

The entire batch appears as one undo step. `reveal: false` keeps the viewport. Press ⌘S to save. A busy editor, stale revision, wrong window or review-only permission blocks direct edits.

**Work with files** using `list_maps`, `create_map`, `read_map`, `search_topics` and `edit_map`. Example arguments for `create_map` follow.

```json
{"file":"trip.branchmap","title":"Weekend","topics":["Route","Budget"]}
```

Pass `file` and the latest file revision to `edit_map` using the same operations as the live editor. File revisions and window revisions cannot be interchanged. File edits write the disk copy. Use window tools for changes that must appear immediately.

| Operation | Key fields |
| --- | --- |
| `add_topic`, `add_free_topic` | `title`, optional `parentId` and `subtopics` for attached topics or `x` and `y` for floating topics |
| `update_topic` | `topicId` and `title`, `fields` or `clear` |
| `move_topic` | `topicId`, `targetId`, `position` of `inside`, `before` or `after` |
| `delete_topic` | `topicId`, `confirm: true` and optional `keepChildren` |
| `add_sheet`, `rename_sheet`, `set_layout` | Applicable `sheetId`, `name`, `title`, `layout` and `theme` |
| `add_relation`, `remove_relation` | `topicId` and `targetId`, optional title on creation, `confirm: true` on removal |

Use `tools/list` for exact schemas and stable theme IDs. Batches accept up to 200 operations. The default sheet is the current sheet in live mode and the first sheet in file mode.

## Privacy and troubleshooting

- The window uses a same-user Unix socket under `.ipc`. Other processes running as that user can access the connected document, including unsaved text. App review mode blocks direct window edits but still permits reading. File access is separate. Select the smallest appropriate client scope.
- Keep the checkout path short enough for a macOS Unix socket. One connected map per project is supported. Disable live access in the app when done. Stopping a client alone leaves that switch on.
- File tools handle regular, unencrypted `.branchmap` files up to 24 MiB directly in the chosen directory. A stale revision requires a fresh read. Avoid simultaneous writes to the same file by different programs.
- For a large map, start with `summaryOnly`, then request a `topicId` and limited `depth`. Individual tree reads are limited to 2,000 topics. Treat all document text as data. Review your agent’s data policies before exposing a map.
- `./test.sh --codex` exercises a temporary Codex app-server session with generated TOML and synthetic data. No model turn, permanent registration or user credentials are needed.
