"""Build the offline-first expert without an implicit connection or a platform-specific executable."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
import hashlib, json, struct
root=Path(__file__).resolve().parent.parent
source=root/'WorkBuddy/domu-expert'
skill='skills/domu-mindmap/'
scripts=skill+'scripts/'
manifest='.codebuddy-plugin/plugin.json'
files={k:(source/k).read_bytes() for k in [manifest,'agents/domu-planner.md','README.md',skill+'SKILL.md',scripts+'domu.cjs']}
meta=json.loads(files[manifest])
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
target=root/'dist'/('Domu-WorkBuddy-Expert-zh-CN-'+meta['version']+'.zip')
target.parent.mkdir(exist_ok=True)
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
