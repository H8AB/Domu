"""A small protocol peer. It runs the real stdio entry point; it imports no server code."""
from pathlib import Path
import tempfile, subprocess, json, shutil, os, select, sys
root=Path(__file__).resolve().parent.parent
verify=root/"work/verify"
verify.mkdir(parents=True,exist_ok=True)
count=0
def check(cond,name):
 global count
 assert cond,name
 print("通过 ",name)
 count+=1
class Peer:
 def __init__(self,dir,scope=None,lang="zh"):
  self.process=subprocess.Popen([os.getenv('DOMU_MCP',str(root/'mcp.sh')),'--lang',lang]+([scope] if scope and scope!='--files-only' else ([scope] if scope else [])+['--root',str(dir)]),stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,cwd=root/'work',text=True)
  self.counter=0
 def send(self,method,params=None,notice=False):
  msg={'jsonrpc':'2.0','method':method,'params':params or {}}
  if not notice:
   self.counter+=1;msg['id']=self.counter
  self.process.stdin.write(json.dumps(msg,ensure_ascii=False)+'\n')
  self.process.stdin.flush()
  if notice:return
  if not select.select([self.process.stdout],[],[],8)[0]:raise RuntimeError("MCP timed out")
  line=self.process.stdout.readline()
  if not line:raise RuntimeError(self.process.stderr.read())
  reply=json.loads(line)
  assert reply['jsonrpc']=='2.0' and reply['id']==self.counter,reply
  return reply
 def handshake(self,ver='2025-11-25'):
  result=self.send('initialize',{'protocolVersion':ver,'capabilities':{},'clientInfo':{'name':'Domu-local-test','version':'1.0'}})['result']
  assert result['protocolVersion']==ver and result['serverInfo']['name']=='domu'
  self.send('notifications/initialized',notice=True)
  return result
 def call(self,tool,fail=False,**args):
  reply=self.send('tools/call',{'name':tool,'arguments':args})['result']
  assert reply['isError']==fail,reply
  raw=reply['content'][0]['text']
  if fail:return raw
  value=json.loads(raw)
  assert reply.get('structuredContent',value)==value
  return value
 def close(self):
  self.process.stdin.close()
  assert self.process.wait(timeout=5)==0,self.process.stderr.read()
  assert not self.process.stderr.read()
  assert not self.process.stdout.read()
