"""Exercise Domu via a local Codex app-server. No model turns or persistent client configuration."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json, os, shutil, subprocess, time, threading, queue
from contextlib import contextmanager

ROOT=Path(__file__).resolve().parent.parent
WORK=ROOT/'work'
APP=Path(os.getenv('DOMU_DEST',ROOT/'Domu.app'))/'Contents/MacOS/Domu'
COUNT=0

def check(value,label):
    global COUNT
    if not value: raise AssertionError(label)
    COUNT+=1
    print('PASS',label,flush=True)

@contextmanager
def session(command,**opts):
    p=subprocess.Popen(command,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,**opts)
    lines=queue.Queue()
    def read():
        for line in p.stdout: lines.put(line)
        lines.put(None)
    threading.Thread(target=read,daemon=True).start()
    def send(line):
        p.stdin.write(line+'\n')
        p.stdin.flush()
    def receive():
        try: line=lines.get(timeout=30)
        except queue.Empty: raise RuntimeError('Client timed out')
        if not line: raise RuntimeError('Client closed unexpectedly')
        return line.strip()
    try:
        yield send,receive
    finally:
        p.stdin.close()
        try:p.wait(timeout=5)
        except subprocess.TimeoutExpired:
            p.terminate()
            p.wait(timeout=5)

def exercise(directory):
    cli=shutil.which('codex')
    if not cli: raise RuntimeError('Requires an existing Codex CLI with mcpServer/tool/call')
    box=Path(directory).resolve()
    home=box/'home'
    maps=box/'maps'
    maps.mkdir()
    home.mkdir()
    temp=box/'tmp'
    temp.mkdir()
    env={'HOME':str(home),'CODEX_HOME':str(home),'PATH':os.environ['PATH'],'LANG':'en_US.UTF-8','TMPDIR':str(temp)}
    toml=subprocess.check_output([os.getenv('DOMU_MCP',str(ROOT/'mcp.sh')),'--config','codex','--lang','en','--all','--root',str(maps)],env=env,text=True)
    # Load the generated configuration only inside the disposable test home.
    testPath=str(WORK/'verify') if os.getenv('DOMU_MCP') else '1'
    (home/'config.toml').write_text(toml+'\n[mcp_servers.domu.env]\nDOMU_VERIFY = '+json.dumps(testPath)+'\n')
    cmd=[cli,'app-server','--stdio']
    print(subprocess.check_output([cli,'--version'],env=env,text=True).strip())
    with session(cmd,cwd=box,env=env) as (send,receive):
        serial=0
        def rpc(method,params,notify=False):
            nonlocal serial
            serial+=1
            msg={'jsonrpc':'2.0','method':method,'params':params}
            if not notify:msg['id']=serial
            send(json.dumps(msg))
            if notify:return
            while True:
                reply=json.loads(receive())
                if 'method' in reply:
                    if 'id' in reply:raise RuntimeError('Unexpected client request '+reply['method'])
                    continue
                if reply.get('id')!=serial: continue
                if reply.get('error'):raise RuntimeError(reply['error'])
                return reply['result']
        rpc('initialize',{'clientInfo':{'name':'domu_test','title':'Domu test','version':'1.3.1'},'capabilities':{'experimentalApi':True}})
        rpc('initialized',{},True)
        start=rpc('thread/start',{'cwd':str(box),'ephemeral':True,'sandbox':'read-only','approvalPolicy':'never'})
        thread=start['thread']['id']
        inventory=rpc('mcpServerStatus/list',{'threadId':thread,'serverName':'domu'})['data']
        names=set(inventory[0]['tools']) if inventory else set()
        check(len(names)==13 and {'read_current_map','edit_map','propose_current_changes'}<=names,'Codex discovers 13 Domu tools')
        def call(tool,fail=False,**args):
            out=rpc('mcpServer/tool/call',{'server':'domu','threadId':thread,'tool':tool,'arguments':args})
            if bool(out.get('isError'))!=fail:raise RuntimeError([tool,out.get('content')])
            content=out['content'][0]['text']
            if fail:return content
            return out.get('structuredContent') or json.loads(content)
        file='test.branchmap'
        a=call('create_map',file=file,title='旅行',topics=['Tickets'])
        check((maps/file).is_file() and call('list_maps')['files']==[file],'Codex creates and lists a temporary file')
        rec=call('read_map',file=file)
        edit=[dict(action='add_topic',parentId=a['topicIds'][0],title='Train')]
        call('edit_map',file=file,revision=rec['revision'],operations=edit,dryRun=True)
        check(call('read_map',file=file)==rec,'Codex dry run leaves disk unchanged')
        call('edit_map',file=file,revision=rec['revision'],operations=edit)
        check(call('search_topics',file=file,query='Train')['total']==1 and json.loads((maps/file).read_text())['sheets'][0]['root']['children'][0]['children'][0]['title']=='Train','Codex edit verified on disk and by search')
        check('conflict' in call('edit_map',True,file=file,revision=rec['revision'],operations=edit),'Codex gets a conflict on a stale revision')
        with session([str(APP),'--live-check','--lang','en'],cwd=ROOT) as (write,read):
            def ui(cmd='status'):
                write(cmd)
                s=read()
                return None if s=='waiting' else json.loads(s)
            for _ in range(100):
                if ui():break
                time.sleep(.08)
            check('MCP' in call('read_current_map',True),'Window stays private before opt-in')
            ui('connect')
            r=call('read_current_map')
            changes=call('edit_current_map',revision=r['revision'],operations=[dict(action='add_topic',title='From Codex')])
            check('From Codex' in ui()['titles'] and ui()['dirty'],'Codex edit appears in the live WKWebView')
            topic=changes['results'][0]['topicId']
            call('select_current_topic',revision=changes['revision'],topicId=topic)
            check(call('search_current_topics',query='From Codex')['total']==1 and call('read_branch_context')['tree']['topicId']==topic,'Codex selects, reads and searches the new branch')
            check('From Codex' not in ui('undo')['titles'],'Undo live edit from Codex')
            ui('disconnect');ui('review')
            r=call('read_branch_context')
            check('propose_current_changes' in call('edit_current_map',True,revision=r['revision'],operations=[dict(action='add_topic',title='Forbidden')]),'Review mode refuses direct changes from Codex')
            suggestions=[dict(reason='Sample',operation=dict(action='add_topic',title=t)) for t in ['Accept me','Skip me']]
            request=call('propose_current_changes',revision=r['revision'],title='Plan',suggestions=suggestions)
            check(ui()['pending'] and 'Accept me' not in ui()['titles'],'Codex proposal awaits review without editing')
            screen=ui('partial')
            status=call('proposal_status',proposalId=request['proposalId'])
            check(status['accepted']==[1] and 'Accept me' in screen['titles'] and 'Skip me' not in screen['titles'],'Codex receives selective approval status')
            check('issues' in call('review_current_map'),'Codex requests a map review')
            ui('disconnect')
            check('MCP' in call('read_current_map',True),'Disconnect blocks further Codex reads')
    print('PASS',COUNT,'Codex app-server checks')

if __name__=='__main__':
    (WORK/'verify').mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=WORK,prefix='codex-') as d:
        exercise(d)
