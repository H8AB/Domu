'use strict'
const L=require('../Web/locale.js')
const net=require('node:net'),path=require('node:path')
const address=path.resolve(__dirname,'..',process.env.DOMU_VERIFY==='1'?'work/verify':'.','.ipc','editor.sock')
module.exports=(name,args)=>new Promise((resolve,reject)=>{
  const socket=net.createConnection(address)
  let line='',finished=false
  function fail(reason){if(!finished)reject(Error(reason));finished=true;socket.destroy()}
  socket.setTimeout(6000,()=>fail(L('窗口响应超时，请先重新读取当前导图再决定是否重试。')))
  socket.on('error',()=>fail(L('请打开 Domu，在目标导图的工具栏开启 MCP。')))
  socket.on('end',()=>fail(L('窗口已断开。')))
  socket.once('connect',()=>socket.write(JSON.stringify({name,args})+'\n'))
  socket.setEncoding('utf8')
  socket.on('data',s=>{
    line+=s
    if(line.length>4000000)return fail(L('内容过长，请限制读取深度。'))
    if(!line.includes('\n'))return
    try{
      const response=JSON.parse(line)
      if(response.error)return fail(response.error)
      finished=true;resolve(response.value);socket.destroy()
    }catch{fail(L('无法解析窗口响应。'))}
  })
})
