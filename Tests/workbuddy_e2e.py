"""Check the marketplace ZIP, run its stdio command and optionally exercise WorkBuddy's installed MCP client."""
from pathlib import Path
import json, os, sys, tempfile, subprocess, zipfile, time, shutil
from xml.etree import ElementTree
from contextlib import contextmanager, ExitStack
from peer import Peer, root, verify
from codex_e2e import session

app=Path(sys.argv[1]).resolve()
exe=app/'Contents/MacOS/domu-mcp'
editor=app/'Contents/MacOS/Domu'
source='domu-mindmap'
with zipfile.ZipFile(sys.argv[2]) as z:
    assert z.testzip() is None
    if '.codebuddy-plugin/plugin.json' in z.namelist() and '.mcp.json' not in z.namelist():
        # Offline-first experts work independently. Exercise their optional live path using
        # the separate server config that a user can choose to connect explicitly.
        meta=json.loads(z.read('.codebuddy-plugin/plugin.json'))
        assert 'dependencies' not in meta and meta['profession']['zh']=='多木思维导图'
        assert meta['skills']==['./skills/domu-mindmap'] and 'skills/domu-mindmap/scripts/domu.cjs' in z.namelist()
        config=json.loads((root/'WorkBuddy/domu-mindmap/mcp.json').read_bytes())
    elif '.codebuddy-plugin/plugin.json' in z.namelist():
        assert set(z.namelist())=={'.codebuddy-plugin/plugin.json','agents/domu-planner.md','avatars/domu.png','README.md','.mcp.json','skills/domu-mindmap/SKILL.md'}
        meta=json.loads(z.read('.codebuddy-plugin/plugin.json'))
        assert meta['dependencies']=={'mcpServers':'./.mcp.json'} and meta['skills']==['./skills/domu-mindmap']
        config=json.loads(z.read('.mcp.json'))
        card=config['mcpServers'][source].pop('x-workbuddy')
        assert card['auth']=={'type':'none'} and card['icon']=='./'+meta['avatar']
        assert config==json.loads((root/'WorkBuddy/domu-mindmap/mcp.json').read_bytes())
    else:
        names={'connector-meta.json','mcp.json','icon.svg','skills/domu-mindmap/SKILL.md'}
        assert set(z.namelist())==names
        meta=json.loads(z.read('connector-meta.json'))
        assert meta['source']==source and meta['type']=='mcp' and 'auth_mode' not in meta
        assert all(2<=len(meta[k])<=5 for k in ['examples_zh','examples_en'])
        assert all(20<=len(meta[k])<=100 for k in ['description_zh','description_en'])
        assert ElementTree.fromstring(z.read('icon.svg')).tag.endswith('svg')
        config=json.loads(z.read('mcp.json'))
    skill=z.read('skills/domu-mindmap/SKILL.md').decode()
    assert skill.startswith('---\nname: domu-mindmap\n')
    assert list(config['mcpServers'])==[source]
    entry=config['mcpServers'][source]
    assert entry==dict(command='/Applications/Domu.app/Contents/MacOS/domu-mcp',type='stdio',args=['--lang','zh','--window-only'])
    print('PASS WorkBuddy manifest, icon, skill and scope')
# Exercise a relocated copy without installing into /Applications or registering any user profile.
entry['command']=str(exe)
env={'PATH':'/usr/bin:/bin','LANG':'en_US.UTF-8','DOMU_VERIFY':str(verify)}
generated=json.loads(subprocess.check_output([str(exe),'--config','workbuddy','--lang','zh','--window-only'],env=env))
assert generated==config
print('PASS WorkBuddy configuration matches the relocated standalone command')
if '--client' in sys.argv:
    cli=Path('/Applications/WorkBuddy.app/Contents/Resources/app.asar.unpacked/cli/dist/codebuddy-lite-wb.mjs')
    assert cli.is_file() and shutil.which('node')
    with tempfile.TemporaryDirectory(dir=root/'work') as tmp:
        box=Path(tmp)
        (box/'.codebuddy').mkdir()
        (box/'.codebuddy/mcp.json').write_text(json.dumps(config))
        private=dict(env,HOME=tmp,TMPDIR=tmp,PATH=os.environ['PATH'])
        for args in [['list'],['get',source]]:
            messages=subprocess.check_output([shutil.which('node'),str(cli),'mcp',*args],text=True,env=private,cwd=box,timeout=30,stderr=subprocess.STDOUT)
            assert 'Connected' in messages and source in messages and '--window-only' in messages,messages
            print('PASS installed WorkBuddy CLI',args[0],'connected over stdio')
# Standalone test windows use <cwd>/work/verify for their socket. macOS allows
# 104 bytes including the trailing NUL. A deeply nested checkout can exceed it.
@contextmanager
def test_window():
    def fits(directory):
        return len(os.fsencode(directory/'.ipc/editor.sock')) < 104
    with ExitStack() as stack:
        base=root
        runtime=verify
        if not fits(runtime):
            folder=stack.enter_context(tempfile.TemporaryDirectory(dir=os.getenv('DOMU_TEST_PARENT'),prefix='wb-'))
            base=Path(folder).resolve()
            runtime=base/'work/verify'
            if not fits(runtime):
                raise RuntimeError('Set DOMU_TEST_PARENT to a shorter writable directory for the test socket.')
            runtime.mkdir(parents=True)
        local_env=dict(env,DOMU_VERIFY=str(runtime))
        send,recv=stack.enter_context(session([str(editor),'--live-check','--lang','zh'],cwd=base,env=local_env))
        yield send,recv,runtime,local_env

with test_window() as (send,recv,runtime,live_env):
    def ui(action='status'):
        send(action)
        response=recv()
        return None if response=='waiting' else json.loads(response)
    for _ in range(100):
        if ui():break
        time.sleep(.1)
    peer=Peer.__new__(Peer)
    peer.counter=0
    peer.process=subprocess.Popen([entry['command'],*entry['args']],env=live_env,cwd=runtime,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    try:
        hello=peer.handshake()
        assert hello['serverInfo']['title']=='Domu（多木）'
        tools=peer.send('tools/list')['result']['tools']
        assert len(tools)==8 and all(t['name'] in skill for t in tools)
        assert peer.call('list_maps',True) and peer.call('read_current_map',True)
        print('PASS eight documented Chinese tools, no file access or implicit connection')
        ui('review')
        context=peer.call('read_branch_context')
        assert context['access']=='review'
        op={'action':'add_topic','title':'项目准备','parentId':context['tree']['topicId']}
        assert peer.call('edit_current_map',True,revision=context['revision'],operations=[op])
        suggestions=[dict(reason='会前核对',operation=op),dict(reason='暂不采纳',operation=dict(op,title='可选'))]
        proposal=peer.call('propose_current_changes',revision=context['revision'],title='会议安排',suggestions=suggestions)
        assert ui()['pending']
        assert '项目准备' in ui('partial')['titles']
        assert peer.call('proposal_status',proposalId=proposal['proposalId'])['accepted']==[1]
        print('PASS proposal-only permission and selective approval')
        ui('disconnect');ui('connect')
        r=peer.call('read_current_map')
        a=peer.call('edit_current_map',revision=r['revision'],operations=[dict(action='add_topic',title='确认日期')])
        assert '确认日期' in ui()['titles']
        hit=peer.call('search_current_topics',query='确认日期')['matches'][0]
        assert peer.call('select_current_topic',revision=a['revision'],topicId=hit['topicId'])['selectedTopicIds']==[hit['topicId']]
        assert 'issues' in peer.call('review_current_map')
        assert '确认日期' not in ui('undo')['titles']
        ui('disconnect')
        assert peer.call('read_current_map',True)
        print('PASS all eight window tools, live editing, undo and disconnect via a protocol peer')
    finally:peer.close()
