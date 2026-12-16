'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const {execFileSync,spawnSync}=require('node:child_process')
const fs=require('node:fs')
const root=path.resolve(__dirname,'..')
const launcher=process.env.DOMU_MCP||path.join(root,'mcp.sh')
const config=require('../Web/client.js')
for(const [client,mode,count] of [['json','suggest',3],['workbuddy','window-only',8],['claude','window-only',8],['vscode','files-only',5],['cursor','all',13]]){
 test('Generated '+client+' JSON starts a stdio server in '+mode+' mode',()=>{
  const args=['--config',client,'--lang','en','--'+mode]
  const dir=fs.mkdtempSync(path.join(root,'work','maps with spaces-'))
  try{
   if(mode==='all'||mode==='files-only')args.push('--root',dir)
   const json=JSON.parse(execFileSync(launcher,args,{cwd:dir,encoding:'utf8'}))
   const {command,args:params}=(json.mcpServers||json.servers)[client==='workbuddy'?'domu-mindmap':'domu']
   assert.equal(command,launcher)
   const input=[
    {id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'config-test',version:'1'}}},
    {method:'notifications/initialized'},{id:2,method:'tools/list'}
   ].map(m=>JSON.stringify({jsonrpc:'2.0',...m})).join('\n')+'\n'
   const lines=execFileSync(command,params,{input,encoding:'utf8',cwd:dir,timeout:5000}).trim().split('\n').map(JSON.parse)
   assert.equal(lines.length,2)
   assert.equal(lines[0].result.serverInfo.title,'Domu')
   assert.equal(lines[1].result.tools.length,count)
  }finally{fs.rmdirSync(dir)}
 })
}
test('Configuration escapes paths, defaults to review and rejects invalid scopes',()=>{
 const command='/tmp/旅行 "one"/mcp.sh'
 const text=config('codex',command)
 assert.ok(text.includes(JSON.stringify(command))&&text.includes('--suggest'))
 assert.throws(()=>config('json',command,'zh','suggest','/tmp'))
 assert.equal(spawnSync(launcher,['--config','json','--invalid']).status,2)
})
test('English catalog covers static Web and MCP strings including menu commands',()=>{
 const en=require('../Localization/en.json')
 for(const dir of ['Web','MCP','Source'])for(const name of fs.readdirSync(dir)){
   if(!/\.(?:js|cjs|swift)$/.test(name))continue
   const src=fs.readFileSync(path.join(dir,name),'utf8')
   for(const match of src.matchAll(/\b(?:L|translate)\((['"])(.*?)\1\)/g)){
    const key=match[2].replaceAll('\\n','\n').replaceAll('\\\\','\\')
    assert.ok(en[key],name+' missing '+key)
   }
   if(name==='Menus.swift')for(const [,text] of src.matchAll(/lines\(.*?,"([^"]+=.+?)"\)/g)){
     for(const item of text.split('|'))if(item.includes('='))assert.ok(en[item.split('=')[0]],item)
   }
 }
})
