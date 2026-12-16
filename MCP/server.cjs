#!/usr/bin/env node
'use strict'
const args=process.argv.slice(2)
if(args[0]==='--lang' && ['en','zh'].includes(args[1]))process.env.DOMU_LANGUAGE=args.splice(0,2)[1]
const L=require('../Web/locale.js')
const path = require('node:path')
const fs = require('./files.cjs')
const tools = require('./tools.cjs')
const createProtocol=require('./protocol.cjs')
let handle
try{
 handle=createProtocol(args,L,{start:dir=>fs.start(dir||path.resolve(__dirname,'..','Maps'))},tools,require('../Web/operations.js').liveSchemas,line=>process.stdout.write(line+'\n'))
}catch(e){
 process.stderr.write(e.message==='usage'?'Domu MCP  ·  ./mcp.sh [--lang en|zh] [--window-only | --suggest | [--files-only] [--root /absolute/path]]\n':L('Domu MCP 需要已有的专用导图目录。\n'))
 process.exit(args[0]==='--help'?0:2)
}
// UTF-8 stdio transport. Limit individual requests and emit only protocol messages on stdout.
let queue=Promise.resolve()
function enqueue(line){queue=queue.then(()=>handle(line))}
let pending='',discard=false
process.stdin.setEncoding('utf8')
process.stdin.on('data',data=>{
  const lines=data.split('\n')
  for(let i=0;i<lines.length;i++){
    if(!discard)pending+=lines[i]
    if(Buffer.byteLength(pending)>2*1024*1024){pending='';discard=true}
    if(i<lines.length-1){
      if(discard)process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32600,message:L('请求过大')}})+'\n')
      else if(pending.trim())enqueue(pending)
      discard=false;pending=''
    }
  }
})
process.stdin.on('end',()=>{if(pending.trim()&&!discard)enqueue(pending)})
process.stdout.on('error',()=>process.exit(1))
