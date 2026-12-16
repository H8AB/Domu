'use strict'
// JavaScriptCore runs the exact editor model, operation schemas, registry and protocol.
// The host exposes a small file and Unix socket interface. No shell is involved.
globalThis.domuLabel=key=>Object.hasOwn(nativeStrings,key)?nativeStrings[key]:key
globalThis.crypto={randomUUID:()=>nativeUUID()}
function runDomu(args,command){
 const L=domuLabel
 const io=(op,data={})=>{
   const r=JSON.parse(nativeCall(op,JSON.stringify(data)))
   if(r.error)throw Error(L(r.error))
   return r.value
 }
 if(args[0]==='--config'){
   const [,client,...rest]=args
   let lang='zh',mode='suggest',root
   if(rest[0]==='--lang')lang=rest.splice(0,2)[1]||'?'
   if(rest[0]?.startsWith('--')&&rest[0]!=='--root')mode=rest.shift().slice(2)
   if(rest.length===2&&rest[0]==='--root')root=rest.splice(0,2)[1]
   if(rest.length)throw Error('Invalid arguments')
   nativeOutput(clientConfig(client,command,lang,mode,root))
   return
 }
 if(args[0]==='--lang'&&['en','zh'].includes(args[1]))args.splice(0,2)
 const files={
   check(ok,msg){if(!ok)throw Error(msg)},
   start(root){io('open',{root})},
   list(){return io('list').sort()},
   read(file){
     const {text,revision}=io('read',{file})
     try{return {data:Branch.validate(JSON.parse(text)),revision}}
     catch{throw Error(L('无法读取该文档，请检查数据结构或格式版本。'))}
   },
   write(file,data,expected){
     return io('write',{file,text:JSON.stringify(Branch.validate(data)),expected})
   }
 }
 const tools=createTools(L,Branch,files,Operations,(name,args)=>io('live',{name,args}))
 const handle=createProtocol(args,L,files,tools,Operations.liveSchemas,line=>nativeOutput(line))
 globalThis.domuReceive=line=>{
   if(line===null)return nativeOutput(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32600,message:L('请求过大')}}))
   return handle(line)
 }
}
