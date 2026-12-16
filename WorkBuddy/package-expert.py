"""Package the optional WorkBuddy expert with the same local server and skill as the connector."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, struct
root=Path(__file__).resolve().parent.parent
source=root/'WorkBuddy/domu-expert'
connector=root/'WorkBuddy/domu-mindmap'
files={k:(source/k).read_bytes() for k in ['.codebuddy-plugin/plugin.json','agents/domu-planner.md','README.md']}
meta=json.loads(files['.codebuddy-plugin/plugin.json'])
assert meta['expertType']=='agent' and meta['name']==meta['plugin'] and meta['dependencies']=={'mcpServers':'./.mcp.json'}
assert len(meta['tags'])==len(meta['quickPrompts'])==3 and meta['quickPrompts'][0]==meta['defaultInitPrompt']
assert 40<=len(meta['displayDescription']['zh'])<=50
assert meta['agents']==['./agents/'+meta['agentName']+'.md']
agent=files[meta['agents'][0][2:]].decode()
assert agent.startswith('---\nname: '+meta['agentName']+'\n') and '\ntools:' not in agent
avatar=(root/'work/Mark.iconset/icon_512x512.png').read_bytes()
assert avatar[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',avatar[16:24])==(512,512) and len(avatar)<500*1024
files[meta['avatar']]=avatar
skill='skills/domu-mindmap/SKILL.md'
files[skill]=(connector/skill).read_bytes()
mcp=json.loads((connector/'mcp.json').read_bytes())
mcp['mcpServers']['domu-mindmap']['x-workbuddy']={
 'displayName':{'zh':'多木当前导图','en':'Domu live map'},
 'description':{'zh':'需先把 Mac 版 Domu 1.3 或更新版装到“应用程序”，打开导图并点击 MCP 授权。仅访问当前连接的窗口。','en':'Requires Domu 1.3+ in Applications on macOS. Open the map and click MCP to allow access to this window.'},
 'icon':'./'+meta['avatar'],'auth':{'type':'none'}}
files['.mcp.json']=(json.dumps(mcp,ensure_ascii=False,indent=2)+'\n').encode()
target=root/'dist'/('Domu-WorkBuddy-Expert-zh-CN-'+meta['version']+'.zip')
target.parent.mkdir(exist_ok=True)
with ZipFile(target,'w',compression=ZIP_DEFLATED) as z:
 for path,data in files.items():z.writestr(path,data)
with ZipFile(target) as z:
 assert z.testzip() is None and all(z.read(k)==v for k,v in files.items())
print('PASS WorkBuddy expert metadata, 512px avatar, Chinese agent, skill and embedded MCP',target.name)
