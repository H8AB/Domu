<img src="Branding/Domu.svg" width="80" alt="Domu">

**PDF in WorkBuddy** — Ask for a printable map to get a one-page PDF attachment of visible topics and task checkmarks. In the desktop client, use More → Open Folder on the PDF attachment to locate and copy the original, even if the preview stalls. Edits inside preview do not sync automatically. Export a PDF from a browser for images, unsupported characters and exact styling.

# Domu 多木

[简体中文](README.zh-CN.md) · [MCP for agents](MCP/README.md) · [Compatibility](docs/limitations.md) · [Test report](docs/testing.md)

A bilingual mind map editor for macOS. Sketch a plan, turn meeting notes into tasks, and review proposed changes directly on the canvas. Your maps live in local files. The editor works offline without an account.

[Download Mac app 1.3.1](https://github.com/H8AB/Domu/releases/download/v1.3.1/Domu-1.3.1-macOS-universal.dmg) · [Open in WorkBuddy](https://www.workbuddy.cn/share/asset?shareCode=XiSjFC4El7oyWEZEDnMm9U&sig=QQHFrR36UEvnVdcf) · [Expert ZIP 1.2.13](https://github.com/H8AB/Domu/releases/download/workbuddy-expert-v1.2.13/Domu-WorkBuddy-Expert-zh-CN-1.2.13.zip) · [WorkBuddy guide](WorkBuddy/README.en.md)

![Domu showing a weekend plan and three suggestions for review](docs/images/review-en.png)

## Download for Mac

[Mac DMG](https://github.com/H8AB/Domu/releases/download/v1.3.1/Domu-1.3.1-macOS-universal.dmg) · [Mac ZIP](https://github.com/H8AB/Domu/releases/download/v1.3.1/Domu-1.3.1-macOS-universal.zip) · [SHA-256 checksums](https://github.com/H8AB/Domu/releases/download/v1.3.1/SHA256SUMS.txt) · [Release notes](https://github.com/H8AB/Domu/releases/tag/v1.3.1)

On macOS 14 or newer, open the DMG, drag Domu to Applications, eject the disk image and launch Domu. Alternatively, unzip the ZIP and drag Domu to Applications. Both Apple silicon and Intel are included. The app includes a native MCP helper. No compiler, Node.js or package manager is required.

This release is ad hoc signed and has not been notarized by Apple. If macOS blocks the app, verify its source and checksum and review [Apple’s guidance](https://support.apple.com/en-us/102445). Keep system security features enabled.

Select **Help → Create MCP Configuration** for WorkBuddy, Codex and other clients. Installed builds use `~/Library/Application Support/Domu` for maps, recovery and local IPC. Use **Help → Open Domu Data Folder**. Open existing maps with ⌘O. Nothing is migrated automatically.

## WorkBuddy

The [Chinese WorkBuddy expert](https://github.com/H8AB/Domu/releases/tag/workbuddy-expert-v1.2.13) turns ideas, notes and goals into editable mind maps. Start with a topic, paste your notes or ask for the first steps toward a goal.

**[Open Domu in WorkBuddy](https://www.workbuddy.cn/share/asset?shareCode=XiSjFC4El7oyWEZEDnMm9U&sig=QQHFrR36UEvnVdcf)** for free, or search the expert marketplace for **多木思维导图** by **H8AB**. No ZIP download is required.

**Browser editor 1.2.13** supports inline editing, task status under 整理, and cross-sheet search under 大纲. Export a map or a branch as a single-page diagram-only PDF. If the host blocks downloads, copy the private backup, open the original HTML in a browser and restore via 文件 → 粘贴备份，恢复导图. Check WorkBuddy for the available marketplace version.

**Open the HTML map first.** Download it, open it in a browser, click a topic to rename it and choose **另存为 HTML** (Save as HTML) to save an editable copy. You can work offline without installing Domu. If you only have a `.branchmap` file, download the [browser editor](https://github.com/H8AB/Domu/releases/download/workbuddy-expert-v1.2.13/Domu-Open-zh-CN-1.2.13.html), open it and choose **文件 → 打开多木文件** (Open map).

You can change direction after a starter. Ask for an overview of tea culture to map varieties, regions and tasting. Ask how to prepare a talk to get a plan. Request a first-step highlight to save it in blue with white text in the editable file.

With Node.js 18+, the file helper can search topics across sheets, check tasks and apply selected suggestions to a **new copy**. [Try the examples](WorkBuddy/README.en.md) without an account, Mac or connected window.

To change an **open map**, use the Mac app's MCP configuration for WorkBuddy. Enable MCP on the target window and choose **Suggestions only** to review each change first. The expert ZIP and the optional [Mac connector](WorkBuddy/domu-mindmap/mcp.json) serve different purposes. [See the setup guide](WorkBuddy/README.en.md).

## Build from source

Use macOS 14 or later with Apple command line developer tools and Swift. Node.js 22 or later is used by the development launcher and test suite. No packages are installed by the scripts.

```sh
git clone https://github.com/H8AB/Domu.git
cd Domu
./build.sh
open -n ./Domu.app --args --lang en
```

Double-click `Domu.app` to follow your preferred system language. Use `--lang zh` for Simplified Chinese, or switch via the application menu to open a new instance in the other language. Keep the app in the writable project folder alongside `mcp.sh` for live access, recovery and help. Builds are signed locally with an ad hoc signature.

Start with [Coastal trip](Examples/Coastal%20trip.branchmap), or try [eight layouts on a city walk](Examples/城市漫游.branchmap) and its [Xmind exchange file](Examples/城市漫游.xmind).

## Make a map

| Task | How |
| --- | --- |
| Edit | Double-click or press Space. Tab adds a child, Return adds a sibling, Shift-Return adds a line while editing. |
| Reorganize | Drag onto a topic to reparent, or drop at the edge to reorder. ⌘-click or Shift-drag to select multiple topics. Double-click empty space to add a floating topic. |
| Navigate | Drag the background to pan. Pinch or ⌘-scroll to zoom. ⌘1 fits the map. Use the minimap, outline, branch focus or Zen mode. |
| Style | Open the right panel to change colors, shapes, lines and fonts. Choose among 13 structures and directions or mix layouts within a branch. |
| Plan | Add notes, markers, attachments, relationships and summaries. Track owners, dependencies and dates in the Gantt view. |
| Save | ⌘S saves a `.branchmap` document. Use the bottom tabs for multiple sheets. Undo and redo apply within the current session. |
| Share | Export images, SVG, PDF, Xmind, outlines, Office files or calendar tasks. See [format limits](docs/limitations.md) before exchanging documents. |

Optional document passwords apply on save. Lost passwords cannot be recovered. Exports are unencrypted. The app writes recovery drafts after a pause in editing. Use **File → Recover Local Draft** after an interruption.

## AI and local automation

Press **⌘J** to open the workspace for the selected branch. Find related topics and extract original sentences using available on-device language embeddings. Check missing owners, dates and broken links. Paste lines such as `Action: @Alex 2027-03-10 Book tickets` to preview a task with an owner and date.

For generative work, connect an MCP client of your choice. Ask for a plan, a risk review or connections between branches. Compare the proposed map with the original, edit titles, accept a subset or discard the proposal. Undo an accepted batch with ⌘Z.

Choose **Help → Create MCP Configuration** to copy a client-specific snippet. In a source checkout, you can also print one in Terminal.

```sh
./mcp.sh --config codex --lang en --suggest
```

The bundled [MCP server](MCP/README.md) supports suggestions, live window editing and file operations. Live edits appear without reloading. The app requires explicit window opt-in and leaves saving to you. Once connected, processes running as your macOS user can read the map, including unsaved content. Disconnect after use. Third-party clients have their own data policies.

## Verify and contribute

Run `./test.sh` in a macOS graphical session with English and Chinese sentence embeddings. Use `./test.sh --codex` to include direct calls through a compatible, existing Codex app-server. See [test coverage](docs/testing.md) for prerequisites and exclusions.

- `Source/` contains the Swift shell, storage, native menus and local window bridge.
- `Web/` contains the editor, model, layout engine and format codecs.
- `MCP/` shares the model and editing operations with the app.
- `WorkBuddy/` contains the Chinese expert, its offline helper and the optional window connector.
- `Localization/` and `Branding/` contain the translations and original icon.

Domu is independently implemented and unaffiliated with Xmind. Released under the [MIT License](LICENSE).
