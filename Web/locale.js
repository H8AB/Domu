'use strict'
// Both clients use the same labels. Document text and stored theme/font IDs are never translated.
const L=(()=>{
  const node=typeof module!=='undefined'
  const english=node ? process.env.DOMU_LANGUAGE==='en' : !!globalThis.domuEnglish
  const strings=!english?{}:node?require('../Localization/en.json'):globalThis.domuEnglish
  const label=key=>Object.hasOwn(strings,key)?strings[key]:key
  if(node)module.exports=label
  else {
    globalThis.domuLabel=label
    document.documentElement.lang=english?'en':'zh-CN'
    document.title=label('Domu（多木）')
  }
  return label
})()
