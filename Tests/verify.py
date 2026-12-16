from pathlib import Path
import json, zipfile, posixpath, subprocess
import xml.etree.ElementTree as ET
try:
 from openpyxl import load_workbook
except ImportError:
 load_workbook=None
def sheet(name):
 with zipfile.ZipFile(base/name) as z:
  data=ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
  rows=data.findall(".//{*}row")
  cells={cell.get("r"):cell.findtext(".//{*}t") for cell in data.findall(".//{*}c")}
 if load_workbook:
  ws=load_workbook(base/name).active
  assert ws.max_row==len(rows) and all(ws[k].value==v for k,v in cells.items() if v)
 return len(rows),cells

base=Path("work/verify")
def check(value,case):
 if not value: raise AssertionError(case)
 print("通过 ",case)

for name in ["sample.docx","sample.pptx","sample.xlsx","tasks.xlsx","sample.textpack","sample.xmind"]:
 with zipfile.ZipFile(base/name) as z:
  assert z.testzip() is None
  for item in z.namelist():
   if item.endswith((".xml",".rels")):
    root=ET.fromstring(z.read(item))
    if item.endswith(".rels"):
     target=posixpath.dirname(posixpath.dirname(item))
     for rel in root:
      ref=posixpath.normpath(posixpath.join(target,rel.attrib["Target"]))
      assert ref in z.namelist(),ref
   elif item.endswith(".json"):json.loads(z.read(item))
  if name.endswith(".pptx"):
   pages=[x for x in z.namelist() if x.startswith('ppt/slides/slide') and x.endswith('.xml')]
   check(len(pages)>=6 and "产品发布计划" in z.read(pages[0]).decode(),"演示稿页面与标题")
  if name.endswith(".xmind"):
   data=json.loads(z.read("content.json"))
   check(len(data)==2 and data[1]["title"]=="时间安排" and data[0]["relationships"][0]["title"]=="确定渠道","现代导图数据及多画布目录")
  check(True,name+" 压缩包 CRC、XML 与内部引用")
for f in ["sample.svg","sample.mm","sample.opml"]:
 tree=ET.parse(base/f)
 check("产品发布计划" in ET.tostring(tree.getroot(),encoding="unicode"),f+" XML 和中文")
for f,count in [("sample.xlsx",10),("tasks.xlsx",2)]:
 rows,cells=sheet(f)
 check(rows==count and cells["F2" if count==2 else "F8"]=="小林",f+" 表格读取、行数和任务负责人")
result=subprocess.run(["/usr/bin/textutil","-convert","txt","-stdout",str(base/"sample.docx")],check=True,capture_output=True).stdout.decode()
check("产品发布计划" in result and "核实数量" in result,"macOS textutil 读取 DOCX 正文")
check("DUE;VALUE=DATE:20261225" in (base/"sample.ics").read_text(),"日历任务截止日")
check("  - 核实数量" in (base/"sample.md").read_text(),"Markdown 子级缩进")
with zipfile.ZipFile(base/'advanced.xmind') as package:
 sheets=json.loads(package.read('content.json'))
 check(len(sheets)==8 and len({s['rootTopic']['structureClass'] for s in sheets})==7,'八画布交换样本与结构类型')
 p=sheets[0]['rootTopic']['children']['attached'][0]
 check(p['children']['summary'][0]['id']==p['summaries'][0]['topicId'] and p['boundaries'][0]['range']=='(0,1)','概要 ID 一致且外框范围正确')
 path=p['children']['attached'][2]['href'][4:]
 check(path in json.loads(package.read('manifest.json'))['file-entries'] and '北码头' in package.read(path).decode(),'附件索引、内容与清单一致')
 check(sheets[0]['rootTopic']['children']['attached'][3]['href']=='xmind:#'+sheets[1]['rootTopic']['id'],'跨画布链接目标存在')
check(sheet('tasks.xlsx')[1]['L1']=='前置任务','任务表导出前置关系和工时列')
import plistlib
from os import environ
bundle=Path(environ.get("DOMU_DEST","Domu.app"))/"Contents"
with (bundle/"Info.plist").open("rb") as stream:
 info=plistlib.load(stream)
check(all(info[k]=="Domu" for k in ["CFBundleName","CFBundleDisplayName","CFBundleExecutable"]) and (bundle/"MacOS"/"Domu").is_file(),"新应用包、显示名称及可执行文件")
with zipfile.ZipFile(base/"advanced.xmind") as z:
 check(json.loads(z.read("metadata.json"))["creator"]["name"]=="Domu" and 'domu.json' in z.namelist(),"交换包创建者和补充字段使用新产品名")
print("共检查 23 项文件内容与结构")
