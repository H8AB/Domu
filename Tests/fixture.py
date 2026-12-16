from pathlib import Path
import json,zipfile
folder=Path('work/verify')
folder.mkdir(parents=True,exist_ok=True)
# A new, independently constructed deflated archive exercises the reader separately from the JS writer.
model=[{"title":"压缩样本","rootTopic":{"id":"0","title":"跨格式测试","children":{"attached":[
 {"id":"1","title":"分支测试","branch":"folded","notes":{"plain":{"content":"独立生成"}},"children":{"attached":[{"id":"2","title":"叶子"}]}},
 {"id":"3","title":"分支二","labels":["标签一","标签二"]}]}},"relationships":[{"end1Id":"1","end2Id":"3","title":"联系"}]}]
with zipfile.ZipFile(folder/'external.xmind','w',compression=zipfile.ZIP_DEFLATED) as z:
 z.writestr('content.json',json.dumps(model,ensure_ascii=False))
 z.writestr('metadata.json','{}')
 z.writestr('manifest.json','{"file-entries":{"content.json":{},"metadata.json":{}}}')
