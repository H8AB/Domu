'use strict'
const path=require('node:path')
const format=require('../Web/client.js')
const [client,...args]=process.argv.slice(2)
let lang='zh',mode='suggest',root
try{
 if(args[0]==='--lang')lang=args.splice(0,2)[1]||'?'
 if(args[0]?.startsWith('--')&&args[0]!=='--root')mode=args.shift().slice(2)
 if(args[0]==='--root'&&args.length===2)root=args.splice(0,2)[1]
 if(args.length)throw Error()
 console.log(format(client,path.resolve(__dirname,'..','mcp.sh'),lang,mode,root))
}catch{
 console.error('Usage: ./mcp.sh --config codex|workbuddy|claude|cursor|vscode|json [--lang zh|en] [--suggest | --window-only | --files-only | --all] [--root /path]')
 process.exitCode=2
}
