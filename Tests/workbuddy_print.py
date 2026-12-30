"""Exercise the offline ZIP with synthetic data only."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import sys,subprocess,json,hashlib
with TemporaryDirectory() as tmp:
    home=Path(tmp)
    with ZipFile(sys.argv[1]) as z:z.extractall(home/'package')
    script=home/'package/skills/domu-mindmap/scripts/domu.cjs'
    def run(ok=True,**spec):
        p=subprocess.run(['node',str(script),'-'],input=json.dumps(spec).encode(),capture_output=True,cwd=home)
        res=json.loads(p.stdout)
        assert (p.returncode==0)==ok,(p.returncode,res)
        if not ok:assert res['verified']==False
        return res
    def check(receipt):
        data=(home/receipt['output']).read_bytes()
        assert hashlib.sha256(data).hexdigest()==receipt['sha256'] and receipt['verified']
        assert data.startswith(b'%PDF-') and data.endswith(b'%%EOF\n')
        assert data.count(b'/Type /Page ')==1 and b'/Annots' not in data and b'/JavaScript' not in data
        assert data[int(data.split(b'startxref\n')[1].splitlines()[0]):].startswith(b'xref')
        return data
    def contains(b,t):
        return all(('<%04x>'%ord(x)).encode() in b for x in t)
    page=dict(name='Coffee',root=dict(title='新品上架',note='密',children=[dict(title='宣传',owner='隐',children=[dict(title='预热',todo=True)]),dict(title='发货',fold=True,children=['藏'])]))
    base=dict(action='create',pages=[page],autoOutput=True,latestRequest='画一张新品上架导图，我想打印')
    r=run(**base);data=check(r['pdf'])
    assert contains(data,'新品上架宣传预热发货') and not any(contains(data,t) for t in '隐密藏')
    assert r['openFirst']==r['pdf']['output'] and r['browser']['verified']
    def location(result,editable=False):
        hint=result['openingSteps'][0]
        assert '更多操作 → 打开文件夹' in hint and ('HTML' in hint)==editable
        assert '另存为' not in hint and '已下载' not in hint
        return result
    location(r,True)
    assert 'pdfHelp' in (home/r['browser']['output']).read_text(encoding='utf8')
    pair=location(run(**base,browser=False,pdf=True))
    assert 'browser' not in pair and pair['openFirst']==pair['pdf']['output']
    assert pair['output'].endswith('.branchmap') and check(pair['pdf'])==data
    assert run(**base)['output']!=r['output']
    assert 'pdf' not in run(**dict(base,latestRequest='不要 PDF，只要原稿'))
    assert 'pdf' not in run(**dict(base,pdf=False))
    assert 'pdf' not in run(**dict(base,latestRequest='只打印一个分支'))
    print('PASS print intent, negation, no metadata, folded titles, automatic filenames')
    for layout in 'map right left brace org up tree time timeline fish table matrix grid'.split():
        check(location(run(action='create',pages=[page],output=layout+'.pdf',layout=layout)))
    q=dict(action='pdf',source=r['output'],topicId='s1-t2',output='part.pdf')
    part=check(location(run(**q)))
    assert contains(part,'宣传预热') and not any(contains(part,t) for t in '新品上架发货隐密藏')
    for name in ['part.pdf','../skip.pdf','bad.exe','/bad.pdf']:
        run(False,**dict(q,output=name))
    assert (home/'output/part.pdf').read_bytes()==part
    run(False,**dict(q,topicId='unknown',output='bad.pdf'))
    run(False,action='create',pages=[page,page],output='two.pdf')
    special=run(action='create',pages=[dict(root=dict(title='打开🌱'))],autoOutput=True,pdf=True)
    assert special['pdfWarning'] and special['browser']['verified'] and not special.get('pdf')
    other=dict(root=dict(title='隔离'))
    multi=run(action='create',pages=[page,other],autoOutput=True)
    run(False,action='pdf',source=multi['output'],output='all.pdf')
    single=check(run(action='pdf',source=multi['output'],sheetId='sheet-2',output='one.pdf'))
    assert contains(single,'隔离') and not contains(single,'新品')
    print('PASS 13 layouts, single sheet, branch, unsupported glyph fallback, collisions and paths')
