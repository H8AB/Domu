from peer import *
with tempfile.TemporaryDirectory(prefix='domu-',dir=root/'work') as tmp:
 directory=Path(tmp)
 legacy=directory/'legacy.branchmap'
 shutil.copyfile(root/'Tests'/'legacy.branchmap',legacy)
 (directory/'locked.branchmap').write_bytes(b'BRANCH-LOCK1\n'+bytes(48))
 (directory/'invalid.branchmap').write_text('{"format":"BranchMap","version":999}')
 (directory/'alias.branchmap').symlink_to(legacy)
 f='讨论计划.branchmap'
 p=Peer(directory)
 try:
  check(p.send('tools/list').get('error',{}).get('code')==-32002,'未初始化时拒绝工具调用')
  p.handshake()
  check(p.send('ping')['result']=={},'握手与 ping')
  check({t['name'] for t in p.send('tools/list')['result']['tools']}=={'list_maps','read_map','create_map','edit_map','search_topics','read_current_map','edit_current_map','search_current_topics','select_current_topic','read_branch_context','review_current_map','propose_current_changes','proposal_status'},'发现 13 个带 schema 的工具')
  check('alias.branchmap' not in p.call('list_maps')['files'],'列表排除符号链接')
  old=p.call('read_map',file=legacy.name)
  check(old['root']['title']=='本地编辑校验' and old['sheets'][0]['topics']==7,'读取改名前由 App 窗口保存的文件')
  initial=p.call('create_map',file=f,title='产品讨论',topics=['计划','备选'],name='讨论会')
  check((directory/f).is_file() and len(initial['topicIds'])==2,'MCP 创建文件')
  a,b=initial['topicIds'];rev=initial['revision']
  check(p.call('create_map',True,file=f,title='重复'),'创建同名文档不覆盖')
  ops=[{'action':'update_topic','topicId':a,'title':'实施计划','fields':{'bold':True,'fill':'#88e1d7','note':'交给桌面编辑器继续'}},
       {'action':'add_topic','parentId':a,'title':'确认日期','fields':{'due':'2026-12-30','progress':20}},
       {'action':'move_topic','topicId':b,'targetId':a},
       {'action':'add_relation','topicId':a,'targetId':b,'title':'可替换'},
       {'action':'add_sheet','name':'跟进表','title':'会议结论','layout':'org'}]
  r=p.call('edit_map',file=f,revision=rev,operations=ops,dryRun=True)
  check(r['dryRun'] and p.call('read_map',file=f)['revision']==rev,'预演不写盘')
  r=p.call('edit_map',file=f,revision=rev,operations=ops)
  check(r['revision']!=rev and len(r['sheets'])==2,'5 项操作一次提交及版本更新')
  check('版本冲突' in p.call('edit_map',True,file=f,revision=rev,operations=ops),'拒绝旧版本写入')
  new=r['revision'];child=r['results'][1]['topicId'];sheet=r['results'][4]['sheetId']
  check(p.call('read_map',file=f,sheetId=sheet)['root']['title']=='会议结论','按 ID 读取第二画布')
  check(p.call('search_topics',file=f,query='桌面编辑器')['matches'][0]['topicId']==a,'按笔记搜索')
  check(p.call('read_map',file=f,topicId=a,depth=1)['root']['children'][0]['topicId']==child,'按 ID 读取子树')
  bad=[{'action':'rename_sheet','name':'不应写入'},{'action':'move_topic','topicId':a,'targetId':b}]
  p.call('edit_map',True,file=f,operations=bad,revision=new)
  check(p.call('read_map',file=f)['revision']==new,'循环移动整批回滚')
  check(p.call('edit_map',True,file=f,revision=new,operations=[{'action':'delete_topic','topicId':a}]),'拒绝无确认标志的删除')
  for fn in ['../escape.branchmap',str(legacy),'alias.branchmap','locked.branchmap','invalid.branchmap','other.txt']:
   check(p.call('read_map',True,file=fn),'拒绝 '+('绝对路径' if fn.startswith('/') else fn))
  check(p.call('edit_map',True,file=f,revision=new,operations=[{'action':'update_topic','topicId':a,'fields':{'children':[]}}]),'拒绝覆盖内部结构字段')
  check(p.send('unknown')['error']['code']==-32601,'未知方法返回 JSON-RPC 错误')
 finally:p.close()
 p=Peer(directory)
 try:
  p.handshake('2024-11-05')
  r=p.call('read_map',file=f)
  check(r['revision']==new and r['root']['children'][0]['children'][1]['title']=='备选','重启服务后用旧协议重读持久化结果')
  if '--with-app' not in sys.argv:
   shutil.copyfile(directory/f,verify/'mcp-input.branchmap')
  else:
   inputDoc=json.loads((verify/'mcp-input.branchmap').read_text())
   app=directory/'app-output.branchmap'
   shutil.copyfile(verify/'app-output.branchmap',app)
   doc=p.call('read_map',file=app.name)
   check(doc['root']['title']=='桌面端已修改' and doc['sheets'][0]['topics']==5 and doc['root']['topicId']==inputDoc['sheets'][0]['root']['id'],'MCP 重读经 App 打开、修改和重新保存的样本')
  out=p.call('edit_map',file=f,revision=new,operations=[{'action':'remove_relation','topicId':a,'targetId':b,'confirm':True},{'action':'delete_topic','topicId':a,'confirm':True,'keepChildren':True},{'action':'set_layout','layout':'left','theme':'海湾'},{'action':'rename_sheet','sheetId':sheet,'name':'待跟进'}])
  check(out['sheets'][0]['layout']=='left' and out['sheets'][1]['name']=='待跟进' and p.call('read_map',file=f)['root']['childCount']==2,'显式删除、保留子树、修改布局及重命名')
  check(not any(x.name.startswith('.') for x in directory.iterdir()),'无残留锁和临时文件')
 finally:p.close()
 p=Peer(directory,'--files-only','en')
 try:
  p.handshake()
  names={t['name'] for t in p.send('tools/list')['result']['tools']}
  check(names=={'list_maps','create_map','read_map','search_topics','edit_map'} and p.call('read_map',file=f)['root']['title']=='产品讨论','文件专用 MCP 只提供五种磁盘工具')
  check('unavailable' in p.call('read_current_map',True) and 'unavailable' in p.call('read_branch_context',True),'文件模式拒绝窗口和选区读取')
  os.link(directory/f,directory/'linked.branchmap')
  check(f not in p.call('list_maps')['files'] and p.call('read_map',True,file='linked.branchmap'),'硬链接从列表排除且无法读取')
  (directory/'linked.branchmap').unlink()
  snap=p.call('read_map',file=f)
  err=p.call('edit_map',True,file=f,revision=snap['revision'],operations=[dict(action='update_topic',topicId=snap['root']['topicId'],fields={'due':'2027-02-30'})])
  check('Invalid date' in err and p.call('read_map',file=f)==snap,'无效日期拒绝并回滚')
 finally:p.close()
 p=Peer(directory,lang='en')
 try:
  info=p.handshake()
  check(info["serverInfo"]["title"]=="Domu" and "revision" in info["instructions"],'English MCP handshake and instructions')
  catalog=p.send('tools/list')['result']['tools']
  check(len(catalog)==13 and all(not any('一'<=char<='龥' for char in spec['description']+spec['title']) for spec in catalog),'English catalog for all 13 tools')
  file="en.branchmap"
  out=p.call("create_map",file=file,title="中文标题",topics=["Day 1","Day 2"])
  check(out['sheets'][0]['name']=='Sheet 1','English sheet default')
  p.call("edit_map",file=file,revision=out['revision'],operations=[dict(action="update_topic",topicId=out['topicIds'][1],title="第二天")])
  check('Revision conflict' in p.call("edit_map",True,file=file,revision=out['revision'],operations=[dict(action="add_topic",title="stale")]),'English stale edit rejected')
 finally:p.close()
 p=Peer(directory)
 try:
  p.handshake()
  replay=p.call('read_map',file=file)
  check(replay['root']['title']=='中文标题' and replay['root']['children'][1]['title']=='第二天','中文服务重读英文服务创建、修改的导图')
  if '--with-app' in sys.argv:
   shutil.copyfile(verify/'english.branchmap',directory/'app-en.branchmap')
   foreign=p.call('read_map',file='app-en.branchmap')
   check(foreign['root']['title']=='画布 · Field journal' and len(foreign['sheets'])==2,'中文 MCP 打开英文 App 保存的文档')
 finally:p.close()
import peer;print('通过',peer.count,'项 MCP 端到端检查')
