# Features and limits

[简体中文](limitations.zh-CN.md) · [Getting started](../README.md) · [Verification](testing.md)

Domu 1.3.0 is an independent macOS editor. Its source includes English and Simplified Chinese app labels, menus, templates and MCP descriptions. macOS dialogs may follow the system language. Saved titles, notes, theme IDs and font IDs are preserved across languages.

## Editing

| Area | Supported | Limits |
| --- | --- | --- |
| Documents | Local windows and tabs, nine starter templates, multiple sheets, recovery drafts and optional passwords | No cloud history, account, online templates, automatic synchronization or multi-user editing |
| Topics | Rich text ranges, selection, drag to move, grouping, floating topics, branching, folds, undo and redo | Replacing the entire title can clear inline styles. Undo history is session-based and bounded. |
| Layout | Mind map, left/right logic, brace, standard/inverted org, tree, two timelines, fishbone, tree table, matrix, grid and mixed branches | Text metrics and algorithms differ from other apps. Manually positioned topics and long labels may overlap. |
| Styling | Six palettes, custom colors and reusable document styles, markers, callouts, relationships, summaries and boundaries | Continuous sibling ranges, limited inline attributes and a single image per topic. Equations use Unicode shortcuts. |
| Tasks | Owners, dates, progress, estimated hours, dependencies, conflict detection and rescheduling | Uses calendar days. No work calendars, resource leveling or team assignments. |
| Navigation | Search, replace, focus, minimap, outline, Gantt, Zen, slides and speaker notes | Slide order follows visible topics. No separate presenter display or cinematic transitions. |
| AI | On-device similarity search and extractive highlights, rule-based meeting notes, checks and reviewable MCP suggestions | Requires system sentence embeddings for similarity and excerpts. Generative work requires a separate agent. Suggestions live in the window session. |
| Automation | Five file tools and eight live tools. Optional narrower scopes. | One connected unencrypted window per data directory. Same-user processes can read it when connected. External clients decide how to handle data. |

## File exchange

| Format | What to expect |
| --- | --- |
| `.branchmap` | Native `BranchMap` version 1 including old files. 80 MiB in the app, 24 MiB in MCP file mode. Up to 30,000 topics at depth 160. Keep native copies for editing. |
| `.xmind` | Reads and writes modern zipped JSON. Reads selected legacy XML features. Covers sheets, structure, floating topics, folds, labels, markers, notes, some rich text, boundaries, summaries, links, relationships and attachments. Some unknown styles and extensions survive. |
| Exchange limits | Domu stores extra task and layout fields in `domu.json` and reads older sidecars. Changes to the source sheet invalidate stale supplemental fields. Other software may drop them. No encrypted Xmind support or guarantee of lossless round trips. Keep originals. |
| Outlines | Markdown headings and lists, OPML, FreeMind, TextBundle text and TextPack archives. DOCX uses paragraphs and heading styles. Limited formatting and embedded media support. |
| Office and calendar | One-way topic and task spreadsheets, PowerPoint outlines and iCalendar VTODO. No full Office layout engine or calendar import. |
| Graphics | PNG, JPEG, SVG and PDF for visible content, region and branch capture, multi-sheet PDF and system print entry point. Large images may be downsampled. Expand folded topics before export. |

All exports are unencrypted. Imported files open independently for saving in Domu. See the [MCP guide](../MCP/README.md) for permission and revision semantics.
