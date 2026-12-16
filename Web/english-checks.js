'use strict'
async function englishChecks(){
 const passes=[],check=(condition,name)=>{if(!condition)throw Error(name);passes.push('PASS  '+name)}
 const wait=ms=>new Promise(done=>setTimeout(done,ms))
 try{
   const key=key=>(document.activeElement||stage).dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
   const type=t=>{editor.value=t;editor.dispatchEvent(new Event('input',{bubbles:true}));key('Enter')}
   const submit=()=>$('dialog').requestSubmit()
   check(H.s.root.title==='Central Topic'&&H.s.name==='Sheet 1'&&$('bar').innerText.includes('Save'),'English editor, toolbar and defaults')
   await $('bar').querySelector('.brand').decode()
   check($('bar').querySelector('.brand').naturalWidth>0,'Domu toolbar logo loads under the app policy')
   command('templates')
   check(document.querySelectorAll('.templates svg').length===9&&$('dialog').textContent.includes('Project Plan'),'Nine localized template previews')
   dismiss();command('help');check($('dialog').textContent.includes('Shortcuts'),'Help and shortcuts');dismiss()
   select(H.s.root.id);key(' ');type('Field journal')
   key('Tab');type('Share');const id=selection().id
   key('Tab');type('Send postcards');key('Enter');type('Photo essay')
   check(B.index(H.s).get(id).n.children.length===2,'Rename, insert child and sibling')
   key('Backspace');command('undo');command('redo')
   check(B.list(H.s).length===7,'Delete, undo and redo');command('undo')
   select(id);command('fold');check(scene.boxes.length===6,'Fold a branch');command('fold')
   command('focus');check(scene.boxes.length===3,'Focus branch');command('center');closeSide()
   command('mini');check(!$('mini').hidden&&$('mini').querySelector('svg'),'Minimap');command('mini')
   command('zen');check(zen&&getComputedStyle($('bar')).display==='none','Zen mode');command('zen')
   select(id);command('task')
   $('dialog').elements.owner.value='Mia';$('dialog').elements.due.value='2027-03-08';submit()
   command('gantt');check($('view').textContent.includes('Mia')&&$('view').textContent.includes('Gantt')&&!/[一-龥]/.test($('view').textContent),'Scheduled task in Gantt chart')
   command('outline');check(document.querySelectorAll('.outline').length===8,'Outline')
   command('map');command('present');key('ArrowRight');check(playing===1,'Presentation');key('Escape')
   command('theme:海湾');command('canvas')
   check(H.s.theme==='海湾'&&panel.textContent.includes('Bay')&&panel.textContent.includes('System'),'Stable theme and font IDs in English')
   command('cloneSheet')
   check(H.page===1&&H.s.name.endsWith('Copy')&&H.s.root.id!==H.data.sheets[0].root.id,'Duplicate sheet with independent IDs')
   command('removeSheet');submit()
   check(H.data.sheets.length===1,'Delete duplicate sheet')
   command('undo');setPage(0)
   check(H.data.sheets.length===2,'Recover sheet with undo')
   edit(s=>{s.root.title='画布 · Field journal';s.root.font='黑体'})
   const saved=JSON.stringify(H.data)
   await new Promise(done=>{verified=done;post('verify',saved)})
   check(!H.dirty&&JSON.stringify(H.data)===saved,'Save and reopen Chinese content in English')
   const round=await Formats.read(Formats.write(H.data,H.s,'xmind'),'xmind')
   check(round.sheets.length===2&&round.sheets[0].root.title==='画布 · Field journal'&&round.sheets[0].theme==='海湾','Xmind round trip with Chinese text and stable palette')
   await new Promise(done=>{verified=done;post('testOpen','legacy')})
   check(B.list(H.s).some(n=>n.title==='保留中文子主题')&&H.s.theme==='晨光','Old Chinese .branchmap opened without translating content')
   const book=B.book(),s=book.sheets[0]
   s.name='Itinerary';s.root.title='A weekend away'
   const groups=[['The coast','Tide pools','Lighthouse walk','Sunset picnic'],['Capture','Film camera','Sketchbook'],['Pack light','Rain jacket','Water bottle','Binoculars'],['Getting there','Train to the harbor','Morning ferry']]
   s.root.children.forEach((n,i)=>{n.title=groups[i][0];n.children=groups[i].slice(1).map(v=>B.node(v))})
   s.root.children[0].marker='★';s.root.children[3].children[1].todo=false
   s.root.children[2].children[0].label='Weather'
   book.sheets.push(B.sheet(2));book.sheets[1].name='Budget'
   await new Promise(done=>{verified=done;post('testTrip',JSON.stringify(book))})
   check(H.s.name==='Itinerary'&&lastTitle==='Coastal trip','Saved example title matches native window')
   select(s.root.id,false);command('assist:organize')
   $('aiRaw').value='Decision to take the first ferry\nRisk of rain on Sunday\nAction: @Alex 2027-03-10 Book tickets'
   $('aiRaw').dispatchEvent(new Event('input',{bubbles:true}));command('structureText')
   check(desk.pending?.suggestions.length===3&&panel.innerText.includes('Decisions')&&panel.innerText.includes('Risks and blockers'),'English meeting parser and review panel')
   command('aiPreview');check(document.querySelectorAll('.beforeAfter svg').length===2&&H.s.root.children.length===4,'Side-by-side preview before applying')
   dismiss();clearTimeout(toastTimer);$('toast').hidden=true;fit();await wait(220)
   await new Promise(done=>{exportReady=done;post('testFrame','review-en')})
   command('aiApply');check(B.list(H.s).some(n=>n.owner==='Alex'&&n.due==='2027-03-10'&&n.title.startsWith('@Alex')),'Apply dated action with owner')
   command('undo');check(H.s.root.children.length===4,'Undo all accepted changes in one step')
   command('live')
   check($('dialog').textContent.includes('Review suggestions')&&$('dialog').textContent.includes('unsaved'),'MCP permission and privacy dialog')
   command('mcpConfig')
   for(let i=0;i<60&&!$('clientPreview');i++)await wait(30)
   check($('clientPreview').value.includes('[mcp_servers.domu]')&&$('clientPreview').value.includes('--suggest')&&!liveEnabled,'Config preview defaults to suggestions and does not connect')
   $('dialog').elements.client.value='vscode';$('dialog').elements.access.value='window-only';$('dialog').elements.access.onchange()
   check(JSON.parse($('clientPreview').value).servers.domu.args.join(' ')==='--lang en --window-only','Client and scope change refresh the JSON')
   dismiss();post('result',passes.join('\n')+'\nPASS '+passes.length+' English app checks',{ok:true})
 }catch(e){post('result',passes.join('\n')+'\nFAIL '+e.message+' '+e.stack,{ok:false})}
}
