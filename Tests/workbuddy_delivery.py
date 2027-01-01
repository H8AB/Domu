"""Check the actual expert artifact, including offline HTML and per-sheet routing."""
import base64
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile

root = Path(__file__).resolve().parent.parent
(root / 'work').mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(dir=root/'work') as tmp, zipfile.ZipFile(sys.argv[1]) as archive:
    base = Path(tmp)
    archive.extractall(base/'package')
    cli = base/'package/skills/domu-mindmap/scripts/domu.cjs'
    meta = json.loads(archive.read('.codebuddy-plugin/plugin.json'))
    assert len(meta['quickPrompts']) == 3
    for prompt, key in zip(meta['quickPrompts'], ['GPU 产业链','500 个帆布袋','500 毫升不锈钢保温杯']):
        assert key in prompt['zh'] and '我' in prompt['zh'] and prompt['en'].strip()
        assert not any(t in prompt['zh'] for t in ['等我', '先问我', '请等待', '我会贴'])
        assert 'Wait' not in prompt['en']
    assert meta['defaultInitPrompt']==meta['quickPrompts'][0]
    for name in ('agents/domu-planner.md', 'skills/domu-mindmap/SKILL.md'):
        doc = archive.read(name).decode()
        assert '零工具调用' in doc and 'pendingFacts' in doc and 'browser.output' in doc
    def run(action='create', reject=False, **args):
        result = subprocess.run(['node',str(cli),'-'],cwd=base,capture_output=True,timeout=10,
                                input=json.dumps(dict(action=action,**args)).encode())
        response = json.loads(result.stdout)
        assert (result.returncode!=0)==reject and not response['live'],response
        if reject:
            assert response['state']=='error'
        return response
    def read_file(info):
        data=(base/info['output']).read_bytes()
        assert info['verified'] and hashlib.sha256(data).hexdigest()==info['sha256']
        return data
    def html(info):
        page=read_file(info).decode()
        program,=re.findall('<script>(.*?)</script>',page,re.S)
        assert "script-src 'sha256-"+base64.b64encode(hashlib.sha256(program.encode()).digest()).decode()+"'" in page
        assert "connect-src 'none'" in page and '<script src=' not in page
        assert '下载 HTML' in page and page.count('<script')==2
        raw,=re.findall('id="book">([^<]+)</script>',page)
        return json.loads(raw)
    def sheet(title,children,**opts):
        return dict(name=title,root=dict(title=title,children=children),**opts)
    def node(title,*kids):return dict(title=title,children=kids)
    assert meta['author']==dict(name='Domu')
    for file in archive.infolist():
        assert not file.extra and not file.comment
        if file.filename.endswith(('.json','.md','.cjs','.js')):
            raw=archive.read(file)
            assert b'@users.noreply.github.com' not in raw and b'shareCode=' not in raw
    out=base/'output'
    run(output='no.branchmap',reject=True,latestRequest=meta['quickPrompts'][1]['zh'])
    empty=run(outline='  \n  ',output='no.branchmap',reject=True)
    assert '主题' in empty['error']
    missing=run(outline='# 志愿活动',reject=True)
    assert '文件名' in missing['error']
    for source in ('*','*.md','../../notes.md','./test.md'):
        run('read',source=source,reject=True)
    assert not out.exists()
    print('PASS starter policy text, missing input and wildcard rejection')
    for n, (query, expected_layout) in enumerate([
        (meta['defaultInitPrompt']['zh'], 'map'),
        (meta['defaultInitPrompt']['en'], 'map'),
        ('GPU 产业链各环节的代表企业和技术瓶颈', 'map'),
        ('按先后顺序画出 GPU 产业链各环节的制造流程', 'timeline'),
    ]):
        r = run(pages=[sheet('GPU 产业链', ['芯片设计','晶圆制造','先进封装'])],
                latestRequest=query,output=f'industry{n}.branchmap')
        check = html(r['browser'])['sheets'][0]
        assert check['layout']==expected_layout and check['numbers']==(expected_layout=='timeline'),check
    print('PASS industry results stay parallel, requested process stays ordered')
    pages=[
        sheet('水循环',[node('蒸发','受热'),node('凝结','遇冷'),'降水'],request='保留先后顺序'),
        sheet('读书会',['第'+str(i)+'步' for i in range(1,8)]),
        sheet('比较两个方案',[node('甲','费用：低','路程：远'),node('乙','费用：高','路程：近')]),
        sheet('方案对比',[node('甲','费用：低'),node('乙','路程：近')]),
        sheet('组织架构',['甲组','乙组']),sheet('故障原因分析',['硬件','软件']),
        sheet('文章目录',['摘要','正文']),sheet('出门清单',['帽子','钥匙']),
        sheet('旅游资源',['自然','人文']),sheet('里程碑',['2024年启动','2025年完成']),
        sheet('路线',['先','后'],layout='right',kind='steps',numbers=False),
        sheet('发展过程',[node('最初',node('甲','甲一')),'后来'],kind='flow'),
        sheet('主题',['一','二'],kind='ideas',request='不要安排步骤'),
        sheet('水循环',['蒸发','凝结'],request='不要编号'),
    ]
    res=run(pages=pages,latestRequest='介绍主题再给我计划',output='one.branchmap')
    doc=json.loads(read_file(res))
    assert doc==html(res['browser'])
    expected=['timeline','time','matrix','grid','org','fish','tree','table','map','timeline','right','time','map','timeline']
    for arr in (res['layouts'],res['sheets'],doc['sheets']):
        assert [t['layout'] for t in arr]==expected,arr
    assert [i for i,s in enumerate(doc['sheets']) if s['numbers']]==[0,11]
    assert [n['title'] for n in doc['sheets'][0]['root']['children']]==['蒸发','凝结','降水']
    read=run('read',source=res['output'])
    assert read['numbers'] and read['layout']=='timeline'
    converted=run('preview',source=res['output'],output='two.html')
    assert html(converted)==doc and not (out/'two.branchmap').exists()
    assert (out/'one.branchmap').read_bytes()==read_file(res)
    if len(sys.argv)>2:
        with Path(sys.argv[2]).open('xb') as dest:dest.write(read_file(res['browser']))
    print('PASS 14 sheets, matching receipts, order, numbering, standalone conversion')
    for field,value in [('kind','unknown'),('layout','constructor'),('numbers','false'),('browser',1)]:
        run(outline='# 待办\n- 自测',reject=True,output='bad.branchmap',**{field:value})
    assert not (out/'bad.branchmap').exists() and not (out/'bad.html').exists()
    for extension,other in [('html','branchmap'),('branchmap','html')]:
        path=out/('existing.'+extension)
        path.write_text('original')
        run(outline='# 导图\n- 测试',output='existing.branchmap',reject=True)
        assert path.read_text()=='original' and not (out/('existing.'+other)).exists()
        path.unlink()
    print('PASS invalid options, existing HTML and existing native files left intact')
    bad='</script><script>alert(1)</script> & $& __BOOK__ __OUTLINE__'
    one=run(pages=[sheet(bad,[bad])],output='escape.html',highlightFirst=True)
    assert one['highlight']['fill']=='#2164C4' and html(one)['sheets'][0]['root']['title']==bad
    assert not (out/'escape.branchmap').exists()
    raw=run(browser=False,output='single.branchmap',outline='# 知识\n- 例子')
    assert 'browser' not in raw and not (out/'single.html').exists()
    print('PASS HTML-only, native-only, inert markup, verified first-step styling')
    for msg,want in [('介绍海岸，给我 .branchmap','content'),('规划一次茶旅，输出 .branchmap','plan'),
                     ('读取已有的图.branchmap','map')]:
        assert run('intent',latestRequest=msg,previousIntent='notes')['intent']==want
    ref=dict(topicId='b',claim='乙：免费',url='https://example.org/fee',checkedOn='2026-01-01')
    items=[dict(id='a',title='甲·乙：免费开放的海滩'),dict(id='b',title=ref['claim'],note=ref['url']+' '+ref['checkedOn']),
           dict(id='c',title='景区',note='全天开放',label='原文'),dict(id='d',title='费用未定')]
    facts=run(output='facts.branchmap',pages=[sheet('海岸',items)],evidence=[ref])
    assert [x['topicId'] for x in facts['pendingFacts']]==['a','c']
    nodes=html(facts['browser'])['sheets'][0]['root']['children']
    assert nodes[0]['label']=='待核实' and nodes[2]['label']=='待核实 · 原文'
    assert [n['title'] for n in nodes]==[n['title'] for n in items]
    print('PASS file-format intent, combined claims, scoped citations and preservation')
