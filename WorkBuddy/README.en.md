# Domu Mind Maps for WorkBuddy

**PDF in WorkBuddy** — Ask for a printable map to get a one-page PDF attachment of visible topics and task checkmarks. In the desktop client, use More → Open Folder on the PDF attachment to locate and copy the original, even if the preview stalls. Edits inside preview do not sync automatically. Export a PDF from a browser for images, unsupported characters and exact styling.

[简体中文](README.md) · [Download the offline browser editor (Chinese UI)](https://github.com/H8AB/Domu/releases/download/workbuddy-expert-v1.2.13/Domu-Open-zh-CN-1.2.13.html) · [Expert ZIP 1.2.13](https://github.com/H8AB/Domu/releases/download/workbuddy-expert-v1.2.13/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip) · [Checksums and release notes](https://github.com/H8AB/Domu/releases/tag/workbuddy-expert-v1.2.13) · [Domu for Mac](https://github.com/H8AB/Domu/releases/tag/v1.3.1)

## Try the expert in WorkBuddy

**[Open Domu in WorkBuddy](https://www.workbuddy.cn/share/asset?shareCode=XiSjFC4El7oyWEZEDnMm9U&sig=QQHFrR36UEvnVdcf)** for free, or search the expert marketplace for **多木思维导图** by **H8AB**. No ZIP download is required.

You can change direction after a starter. Ask for an overview of tea culture to map varieties, regions and tasting. Ask how to prepare a talk to get a plan. Request a first-step highlight to save it in blue with white text in the editable file.

**Browser editor 1.2.13** supports inline editing, task status under 整理, and cross-sheet search under 大纲. Export a map or a branch as a single-page diagram-only PDF. If the host blocks downloads, copy the private backup, open the original HTML in a browser and restore via 文件 → 粘贴备份，恢复导图. Check WorkBuddy for the available marketplace version.

**Open the HTML map first.** Download it, open it in a browser, click a topic to rename it and choose **另存为 HTML** (Save as HTML) to save an editable copy. You can work offline without installing Domu. If you only have a `.branchmap` file, download the [browser editor](https://github.com/H8AB/Domu/releases/download/workbuddy-expert-v1.2.13/Domu-Open-zh-CN-1.2.13.html), open it and choose **文件 → 打开多木文件** (Open map). On a Mac with Domu set as the default app for `.branchmap`, choose **在默认应用打开** (Open in default app) from the WorkBuddy file menu.

### Opening and sharing maps

1. Ask for an HTML map with the order of your notes preserved. The task environment must be able to run the file helper. Text-only environments can return an outline.
2. If a preview shows text or an attachment, download the HTML and open it locally. Click a topic to rename it. Select it and press Tab to add a child. Switch layouts, sheets and numbering in the toolbar and footer.
3. Use 保存导图 → 另存为 HTML and check the download list for your new copy. Use 保存导图 → 保存为 .branchmap to continue editing in the Mac app. Copies are independent. Only open trusted files. Review all sheets, hidden branches, notes and attachments before sharing the full document.

Each new sheet gets its own layout. Short sequences run horizontally and longer plans vertically. Comparisons, causes, hierarchies, outlines and checklists use different structures. The expert waits if you say you will paste notes later. The helper never lists the workspace. Flags for prices and opening hours are heuristics. Check the original sources.

The create and accept actions generate both files by default. Use an HTML output filename for HTML alone. For native output only, use a .branchmap filename and set browser to false. Convert an existing map with `{"action":"preview","source":"map.branchmap","output":"share.html"}`.

### Conversation starters

- We launch a 500 mL stainless steel bottle on Monday. Map leak tests, photos, stock and early feedback into a printable checklist for prelaunch, launch day and the next three days.
- I need 500 canvas bags. A quotes CNY 8 each plus 600 freight. B quotes CNY 9 delivered. Map the total cost gap and what to check before ordering.
- Our poster goes live Friday. Samples arrive Thursday. Chen takes photos and I handle layout. The reviewer is undecided. Map what we can start now and where delays are likely.

You can also share a specific topic, such as “I want to start a neighborhood book club. Map out three ways to run our first meeting.” You can chat without downloading the ZIP or connecting a Mac.

| Goal | What you need | Result |
| --- | --- | --- |
| Brainstorm, organize notes or plan a project | A conversation with the expert and your notes | A Markdown outline or editable HTML and native files with the helper |
| Search sheets or review tasks | Expert ZIP, existing Node.js 18+ and a supplied map | A JSON report based on the file |
| Review changes to a file | The same helper and your selection of suggested changes | A proposal followed by HTML and native copies |
| Work with the current window | Domu 1.3+ on macOS 14+ and an explicitly connected MCP client | Changes in the open window, with undo and manual save |

## Try the file tools

Extract the expert ZIP. Save the [search request](examples/search.json) and [task request](examples/tasks.json) as `search.json` and `tasks.json` in the extracted directory. Each request contains its own sample data. From the directory containing `skills`, run these commands in Terminal or PowerShell.

```sh
node skills/domu-mindmap/scripts/domu.cjs search.json
node skills/domu-mindmap/scripts/domu.cjs tasks.json
```

The first returns one group named “验收” with three matches across two sheets. The second checks three tasks. Proofreading is complete in terms of required fields. Printing starts before proofreading ends. Shipping has no owner or due date. Neither command writes a map or contacts a service.

For your own map, place it in an isolated task folder with a UTF-8 `request.json`. Run the same script by its actual path from that task folder. For example, the request below searches two or more sheets if present.

```json
{"action":"search","query":"launch","source":"plan.branchmap"}
```

Use `read` to get a content revision and IDs. A `propose` request creates a `.proposal.json` file. After review, `accept` verifies the source and proposal and applies the selected items to a new file in `output`. Never pass a file revision to a live window. See the [request schema and examples in Chinese](domu-expert/skills/domu-mindmap/SKILL.md) and the [executable tests](../Tests/workbuddy_expert.py).

The file helper accepts explicit relative paths inside the task directory and files up to 24 MiB. It handles native maps, modern JSON-based Xmind archives, Markdown, plain text and map snapshots. Keep original files. Older XML Xmind archives, encrypted files and lossless round trips are outside its scope. Text-only work can proceed without Node.js.

## Connect an open Mac window

1. Install the [Mac app](https://github.com/H8AB/Domu/releases/tag/v1.3.1) in Applications. Review its signing notes before first launch. The native server does not need Node.js.
2. Use **Help → Create MCP Configuration → WorkBuddy → Window only** and merge the generated entry into the client. A standard install uses [this configuration](domu-mindmap/mcp.json). Keep a single `domu-mindmap` entry.
3. Open the target unencrypted map, select a branch and click **MCP → Suggestions only**. Ask “Find missing owners on this branch and propose the changes for review.” Inspect the suggestions in Domu before accepting them.
4. Direct editing requires additional permission in the window. Use ⌘Z to undo, ⌘S to save and the MCP button to disconnect.

Other processes running as the same local user may read the connected window. Clients and models may send data off device. Only connect maps you are allowed to share. The [standalone connector 1.0.0](https://github.com/H8AB/Domu/releases/download/v1.3.1/Domu-WorkBuddy-zh-CN-1.0.0.zip) is the optional Mac integration. The [expert](domu-expert/README.md) has independent version numbers and no required connection.

## Build and verify from a source checkout

From the repository root, use an existing Python 3.9+ and Node.js 18+. On Windows use `py -3` in place of `python3` if needed.

```sh
python3 WorkBuddy/package-expert.py
python3 Tests/workbuddy_expert.py dist/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip
python3 Tests/workbuddy_starters.py dist/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip
python3 Tests/workbuddy_delivery.py dist/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip
```

The builder uses the committed icon and shared document model. It writes the ZIP and SHA-256 file to `dist` without building the Mac app. See [verification](../docs/testing.md) for the optional live tests and environments tested.

For deep checkouts, the optional live test automatically uses a shorter temporary directory for its macOS socket. Set `DOMU_TEST_PARENT` to a short writable parent path to control the temporary location. This does not change the installed app’s data directory.
