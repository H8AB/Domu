'use strict'
const L=require('../Web/locale.js')
// Only direct children of the selected workspace are visible, never absolute paths.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const B = require('../Web/model.js')
const C = fs.constants
const MAX = 24 * 1024 * 1024
function check(ok,message){if(!ok)throw new Error(message)}
function start(root) {
  check(path.isAbsolute(root), L('用 --root 指定一个已存在的绝对目录。'))
  const dir=fs.realpathSync(root)
  check(dir!=='/' && fs.statSync(dir).isDirectory(), L('请选择单独的导图目录。'))
  process.chdir(dir)
}
function allowed(name){
  return typeof name==='string' && name[0]!=='.' && !/[\/\\:\x00-\x1f\x7f]/.test(name)
    && name.endsWith('.branchmap') && Buffer.byteLength(name)<196
}
function list(){
  return fs.readdirSync('.',{withFileTypes:true})
    .filter(d=>d.isFile() && allowed(d.name) && fs.lstatSync(d.name).nlink===1)
    .map(d=>d.name).sort()
}
function hash(bytes){return crypto.createHash('sha256').update(bytes).digest('hex')}
function bytesFor(file){
  check(allowed(file),L('只允许工作目录中的 .branchmap 文件名，不接受路径、隐藏文件和其他格式。'))
  const attr=fs.lstatSync(file)
  check(attr.isFile() && attr.nlink===1,L('只接受普通文件，不能使用链接。'))
  const fd=fs.openSync(file,C.O_RDONLY|C.O_NOFOLLOW|C.O_NONBLOCK)
  try {
    const info=fs.fstatSync(fd)
    check(info.isFile() && info.nlink===1 && info.size<=MAX,L('文件过大或不是普通文档。'))
    return fs.readFileSync(fd)
  }finally{fs.closeSync(fd)}
}
function read(file){
  const bytes=bytesFor(file)
  check(!bytes.subarray(0,13).toString().startsWith('BRANCH-LOCK'),L('文档已加密。请在 Domu 中处理，MCP 不接收密码。'))
  let data
  try {data=B.validate(JSON.parse(bytes.toString('utf8')))}
  catch {throw new Error(L('无法读取该文档，请检查数据结构或格式版本。'))}
  return {data,revision:hash(bytes)}
}
function write(file,data,expected){
  check(allowed(file),L('请传入单个 .branchmap 文件名。'))
  const content=Buffer.from(JSON.stringify(B.validate(data)))
  check(content.length<=MAX,L('保存结果超过 MCP 的 24 MiB 限制。'))
  // Serialize local MCP writers and keep the destination complete on failures.
  const lock='.'+hash(Buffer.from(file.normalize('NFC').toLowerCase()))+'.mapsprig-lock'
  const tmp='.'+crypto.randomUUID()+'.domu-tmp'
  const guard=fs.openSync(lock,'wx',0o600)
  let created=false
  try{
    const fd=fs.openSync(tmp,'wx',0o600);created=true
    try{fs.writeFileSync(fd,content);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
    if(expected===undefined){
      fs.linkSync(tmp,file)
    }else{
      check(hash(bytesFor(file))===expected,L('版本冲突，请重新读取后再编辑。'))
      fs.renameSync(tmp,file);created=false
    }
    return hash(content)
  }finally{
    if(created)try{fs.unlinkSync(tmp)}catch{}
    fs.closeSync(guard);fs.unlinkSync(lock)
  }
}
module.exports={check,start,list,read,write}
