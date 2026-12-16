'use strict'
// A pure formatter shared by the editor and CLI. Never writes to client settings.
function clientConfig(client,command,lang='zh',mode='suggest',root){
 if(!['codex','workbuddy','claude','cursor','vscode','json'].includes(client)||
    !['en','zh'].includes(lang)||!['suggest','window-only','files-only','all'].includes(mode)||
    !command.startsWith('/')||root!==undefined&&(!root.startsWith('/')||!['all','files-only'].includes(mode)))throw Error('Invalid MCP configuration')
 const args=['--lang',lang]
 if(mode!=='all')args.push('--'+mode)
 if(root)args.push('--root',root)
 if(client==='codex')return '[mcp_servers.domu]\ncommand = '+JSON.stringify(command)+'\nargs = '+JSON.stringify(args)
 const entry={command,args}
 if(client==='vscode')return JSON.stringify({servers:{domu:{type:'stdio',...entry}}},null,2)
 if(client==='cursor'||client==='workbuddy')entry.type='stdio'
 return JSON.stringify({mcpServers:{[client==="workbuddy"?"domu-mindmap":"domu"]:entry}},null,2)
}
if(typeof module!=='undefined')module.exports=clientConfig
