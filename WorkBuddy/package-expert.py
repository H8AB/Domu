"""Build the offline-first expert without an implicit connection or a platform-specific executable."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
import hashlib, json, struct, base64, subprocess
root=Path(__file__).resolve().parent.parent
source=root/'WorkBuddy/domu-expert'
skill='skills/domu-mindmap/'
scripts=skill+'scripts/'
manifest='.codebuddy-plugin/plugin.json'
files={k:(source/k).read_bytes() for k in [manifest,'agents/domu-planner.md','README.md',skill+'SKILL.md',scripts+'domu.cjs']}
meta=json.loads(files[manifest])
# This package is distributed offline. Keep optional personal contact fields out.
assert meta.get('author')=={'name':'Domu'} and 'homepage' not in meta
assert meta['expertType']=='agent' and meta['name']==meta['plugin']=='domu-mindmap-expert'
assert 'dependencies' not in meta and meta['skills']==['./'+skill.rstrip('/')]
assert len(meta['tags'])==len(meta['quickPrompts'])==3 and meta['quickPrompts'][0]==meta['defaultInitPrompt']
assert 40<=len(meta['displayDescription']['zh'])<=50
assert meta['agents']==['./agents/'+meta['agentName']+'.md']
agent=files[meta['agents'][0][2:]].decode()
assert agent.startswith('---\nname: '+meta['agentName']+'\n') and '\ntools:' not in agent
assert meta['profession']['zh']=='多木思维导图'
for k in ('displayName','profession'):
    assert f"{k}:\n  zh: {meta[k]['zh']}\n  en: {meta[k]['en']}\n" in agent
# Check in the same 512-pixel rendering as the app so builds don't require AppKit.
avatar=(root/'Branding/Domu-512.png').read_bytes()
assert avatar[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',avatar[16:24])==(512,512) and len(avatar)<500*1024
files[meta['avatar']]=avatar
# Reuse the same model, schemas, Xmind and Markdown readers as the app. No eval or npm.
for name in ('model.js','operations.js'):
    files[scripts+name]=(root/'Web'/name).read_bytes()
files[scripts+'locale.js']=b"'use strict'\nmodule.exports=key=>key\n"
formats=(root/'Web/formats.js').read_text(encoding='utf-8')
# Node 18 doesn't expose 'deflate-raw' on DecompressionStream. Bound decompression by declared size.
start=formats.index('        const stream=new Blob')
end=formats.index('      }else if(method!==0)',start)
formats=formats[:start]+"""        data=require('node:zlib').inflateRawSync(data,{maxOutputLength:Math.max(1,n)})
"""+formats[end:]
formats=formats.replace("const xml=Diagram.xml,B=Branch","const B=Branch")
start=formats.index(' function parseXML(raw)')
end=formats.index(' function fromLines',start)
formats=formats[:start]+""" function parseXML(){throw Error('请提供带 content.json 的现代 Xmind 文件。')}
"""+formats[end:]
# Only the formats accepted by the command are reachable.
start=formats.index("   else if(ext==='textpack')")
end=formats.index("   else throw Error(L('未识别的文件格式。'))",start)
formats=formats[:start]+formats[end:]
formats=formats[:formats.index(' function write(data,s,ext)')]+" return {base64,unzip,text,bytes,read,markdown}\n})()\n"
xmind=(root/'Web/xmind.js').read_text(encoding='utf-8')
xmind=xmind[:xmind.index(' function legacy(')]+" function legacy(){throw Error('仅支持现代 Xmind 文档。')}\n"+xmind[xmind.index(' function read(files,parseXML,hash)'):]
xmind=xmind[:xmind.index(' function write(')]+" return {read}\n})()\n"
# Deterministic import IDs let a second invocation target malformed or ID-less Xmind topics.
xmind=xmind.replace('function read(files,parseXML,hash){','function read(files,parseXML,hash,seed){')
xmind=xmind.replace('function id(v){const key=localId(v)&&!used.has(v)?v:B.id();', '''let serial=0
   function id(v){let key=v;while(!localId(key)||used.has(key))key='import-'+seed.slice(7,23)+'-'+(++serial);''')
assert 'let serial=0' in xmind
formats=formats.replace('XmindIO.read(await unzip(data),parseXML,hash)','XmindIO.read(await unzip(data),parseXML,hash,name)')
files[scripts+'exchange.cjs']=("const Branch=require('./model.js'),L=require('./locale.js')\n"+xmind+formats+"module.exports=Formats\n").encode()
# Build one offline HTML shell using the desktop SVG renderer. Only the fixed
# program is executable. The embedded document is escaped inert JSON.
viewer=root/'WorkBuddy/viewer'
def read(path):return path.read_text(encoding='utf-8')
interactions=read(root/'Web/interactions.js')
spans=interactions[interactions.index('function spansFor('):interactions.index('function toggleMarker(')]
# The standalone editor also runs in embedded views without randomUUID.
model=read(root/'Web/model.js').replace("crypto.randomUUID().replaceAll('-','')",
    "Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')")
layout=read(root/'Web/layout.js').replace("isRoot?'plain':primary","isRoot?'round':primary").replace(
    "primary?accent:col(s.bg", "primary?accent:isRoot&&!n.ink?'#e2edff':col(s.bg")
assert "isRoot&&!n.ink" in layout and "getRandomValues" in model
program=';\n'.join(["'use strict';globalThis.domuLabel=x=>x",model,layout,'const D=Diagram,esc=D.xml',spans,read(root/'Web/render.js'),read(viewer/'open.js')])
assert '</script' not in program.lower()
checksum=base64.b64encode(hashlib.sha256(program.encode()).digest()).decode()
shell=read(viewer/'open.html').replace('__SCRIPT__',program).replace('__HASH__',checksum)
assert shell.count('__BOOK__')==shell.count('__OUTLINE__')==1
files[scripts+'viewer.cjs']=read(viewer/'template.cjs').replace('__SHELL__',json.dumps(shell,ensure_ascii=False)).encode()
files[scripts+'layout.js']=layout.encode()
files[scripts+'print.cjs']=(source/scripts/'print.cjs').read_bytes()
files[scripts+'delivery.cjs']=(source/scripts/'delivery.cjs').read_bytes()
target=root/'dist' /('Domu-WorkBuddy-Expert-zh-CN-'+meta['version']+'.zip')
target.parent.mkdir(exist_ok=True)
# A ready-to-open file also lets recipients load an older .branchmap on its own.
welcome=target.parent/('Domu-Open-zh-CN-'+meta['version']+'.html')
demo={'format':'BranchMap','version':1,'sheets':[dict(id='guide',name='快速上手',theme='晨光',layout='map',
    bg='#ffffff',free=[],relations=[],root=dict(id='root',title='多木思维导图',children=[
        dict(id='open',title='打开已有导图',side=1,hue=4,children=[dict(id='choose',title='点「文件」→「打开导图」选择 .branchmap 文件',children=[])]),
        dict(id='edit',title='从这里开始',side=-1,hue=2,children=[dict(id='title',title='点主题直接改字，按 Tab 添加子主题',children=[])]),
        dict(id='save',title='把导图发给朋友',side=1,hue=1,children=[dict(id='copy',title='另存为 HTML，接收方用浏览器打开',children=[])]),
        dict(id='privacy',title='离线编辑',side=-1,hue=5,children=[dict(id='local',title='所有内容都保留在文件里',children=[])])]))]}
welcome.write_bytes(subprocess.check_output(['node','-'],input=files[scripts+'viewer.cjs']+
    ('\nprocess.stdout.write(module.exports('+json.dumps(demo)+'))').encode()))
welcome.with_suffix('.html.sha256').write_bytes((hashlib.sha256(welcome.read_bytes()).hexdigest()+'  '+welcome.name+'\n').encode())
with ZipFile(target,'w') as z:
    for path,data in files.items():
        info=ZipInfo(path)
        info.create_system=3  # Stable ZIP metadata on both Windows and Unix.
        z.writestr(info,data,compress_type=ZIP_DEFLATED)
with ZipFile(target) as z:
    assert z.testzip() is None and all(z.read(k)==v for k,v in files.items())
digest=hashlib.sha256(target.read_bytes()).hexdigest()
target.with_suffix('.zip.sha256').write_bytes(f'{digest}  {target.name}\n'.encode('ascii'))
print('SHA-256',digest)
print('PASS WorkBuddy expert metadata, avatar, skill and portable document tools',target.name)
