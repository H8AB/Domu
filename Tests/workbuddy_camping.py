"""Offline artifact test. Synthetic input only, no GUI client or user profile."""
from pathlib import Path
import subprocess,tempfile,sys,zipfile,re,json,hashlib
root=Path(__file__).resolve().parents[1]
(root/'work').mkdir(exist_ok=True)
pages=[dict(name='露营',root=dict(title='露营准备',children=[dict(title='物资',children=['帐篷','饮用水']),dict(title='天气',children=['出发前查看天气','下雨改室内'])]))]
def labels(node):
 return [node['title']]+[x for child in node.get('children',[]) for x in labels(child)]
expected=['露营准备','物资','帐篷','饮用水','天气','出发前查看天气','下雨改室内']
with tempfile.TemporaryDirectory(dir=root/'work') as temp:
 top=Path(temp);cwd=top/'camp test';cwd.mkdir()
 with zipfile.ZipFile(sys.argv[1]) as z:
  z.extractall(top/'package')
  for f in ('agents/domu-planner.md','skills/domu-mindmap/SKILL.md'):
   text=z.read(f).decode()
   assert all(x in text for x in ('autoOutput','openFirst','openingSteps','在默认应用打开','另存为 HTML','独立保存'))
 cli=top/'package/skills/domu-mindmap/scripts/domu.cjs'
 def run(request,argv='request.json',fail=False):
  (cwd/'request.json').write_text(json.dumps(request,ensure_ascii=False),encoding='utf-8')
  proc=subprocess.run(['node',str(cli),argv],cwd=cwd,capture_output=True,timeout=12)
  assert bool(proc.returncode)==fail and not proc.stderr
  out=json.loads(proc.stdout)
  assert str(top) not in json.dumps(out,ensure_ascii=False)
  if fail:
   assert not out['verified'] and not out['live'] and 'output' not in out and 'openFirst' not in out and 'openingSteps' not in out
  return out
 def create(**k):return dict(action='create',pages=pages,**k)
 def fetch(r):
  p=Path(r['output']);assert p.parent==Path('output') and r['verified']
  raw=(cwd/p).read_bytes()
  assert hashlib.sha256(raw).hexdigest()==r['sha256']
  return raw
 def dual(r):
  native=fetch(r);web=fetch(r['browser'])
  assert r['openFirst']==r['browser']['output'] and r['openFirst'].endswith('.html')
  assert '在默认应用打开' in r['openingSteps'][1] and '浏览器' in r['openingSteps'][0]
  assert '独立保存' in r['openingSteps'][2]
  doc=json.loads(native)
  assert json.loads(re.search(r'id="book">([^<]+)</script>',web.decode())[1])==doc
  assert labels(doc['sheets'][0]['root'])==expected
  assert labels(run(dict(action='read',source=r['output']))['tree'])==expected
  return native,web
 first=run(create(autoOutput=True));native,web=dual(first)
 assert first['output']=='output/思维导图.branchmap'
 if len(sys.argv)>2:
  dest=Path(sys.argv[2]);dest.mkdir(exist_ok=False)
  (dest/'露营准备.branchmap').write_bytes(native)
  (dest/'露营准备.html').write_bytes(web)
 print('PASS first request, seven topics, complete native/HTML equivalence and opening guidance')
 out=cwd/'output';(out/'思维导图-2.html').write_bytes(b'prior sample')
 second=run(create(autoOutput=True));dual(second)
 assert second['output']=='output/思维导图-3.branchmap'
 assert not (out/'思维导图-2.branchmap').exists() and (out/'思维导图-2.html').read_bytes()==b'prior sample'
 assert fetch(first)==native
 for i,name in enumerate(['output/a.branchmap','./output/b.branchmap','output'+chr(92)+'c.branchmap',str(out/'d.branchmap'),str(cwd/'e.branchmap'),'f.branchmap']):
  dual(run(create(output=name),str(cwd/'request.json') if i==5 else './request.json'))
 print('PASS local spellings, name collisions, rollback and original protection')
 before=set(out.iterdir());marker='SyntheticPrivate'
 for name in ['../'+marker+'.branchmap','output/../'+marker+'.branchmap','sub/'+marker+'.branchmap','/outside/'+marker+'.branchmap',str(cwd)+'-other/output/'+marker+'.branchmap',str(out/'sub'/marker)+'.branchmap','output//bad.branchmap','output/./bad.branchmap','output/.hidden.branchmap','output/CON.branchmap','./output/../../test.branchmap','C:/other/a.branchmap',chr(92)*2+'share'+chr(92)+'file.branchmap']:
  ret=run(create(output=name),fail=True)
  assert marker not in ret['error']
 for a in [create(autoOutput=1),create(autoOutput=True,output='x.branchmap'),create(),dict(action='create',autoOutput=True,outline='   ')]:
  run(a,fail=True)
 run(create(autoOutput=True),str(top/'foreign.json'),fail=True)
 assert set(out.iterdir())==before
 print('PASS 13 forbidden destinations, invalid options, missing input and out-of-task request')
 single=run(create(output='output/only.html'))
 assert single['openFirst']==single['output'] and len(single['openingSteps'])==1 and '默认应用' not in str(single)
 single=run(create(browser=False,autoOutput=True))
 assert single['openFirst']==single['output'] and 'browser' not in single and '在默认应用打开' in single['openingSteps'][0]
 converted=run(dict(action='preview',source=first['output'],output='output/view.html'))
 assert converted['openFirst']==converted['output'] and len(converted['openingSteps'])==1 and fetch(converted)==web
 print('PASS browser-only, native-only and read-only conversion')
 out.rename(cwd/'parked')
 redirect=top/'untouched';redirect.mkdir();out.symlink_to(redirect,target_is_directory=True)
 run(create(autoOutput=True),fail=True)
 assert not list(redirect.iterdir())
 print('PASS output symlink refused')
