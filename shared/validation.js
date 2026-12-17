export function safeURL(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try { const u = new URL(value.trim()); return ['https:','http:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; } catch { return ''; }
}
export function safeAssetPath(path) {
  return typeof path === 'string' && /^assets\/[a-zA-Z0-9_\-./\u3400-\u9fff ]+$/.test(path) && !path.split('/').some(s=>s==='..'||s==='.'||!s) && path.length < 240;
}
export function validate(p) {
  const errors=[], warnings=[];
  const fail = s=>errors.push(s);
  for (const k of ['projectId','projectName','websiteTitle']) if(typeof p[k]!=='string'||!p[k].trim()) fail(`必要欄位缺漏：${k}`);
  for (const k of ['websiteSubtitle','description','heroTitle','heroKicker','menuTitle','menuKicker','footerText']) if(p[k]!==undefined&&typeof p[k]!=='string') fail(`文字欄位格式無效：${k}`);
  const all = ['buildings','resources','contentBlocks','educationLevels','volumes','socialLinks'];
  const seen = new Set();
  for(const k of all) for(const x of p[k]||[]) {
    if(typeof x.id!=='string'||!x.id.trim()) fail(`${k} 缺少識別 ID`);
    else if(seen.has(x.id)) fail(`重複識別 ID：${x.id}`); else seen.add(x.id);
    if ('name' in x && (typeof x.name!=='string'||!x.name.trim())) fail(`${k} 有空白名稱（${x.id}）`);
    if(['buildings','resources','educationLevels','volumes','socialLinks'].includes(k)&&!('name' in x))fail(`${k} 缺少名稱（${x.id}）`);
    if(x.order!==undefined&&!Number.isFinite(x.order))fail(`無效排序值：${x.id}`);
    if ('url' in x && x.url && !safeURL(x.url)) fail(`不安全或無效網址：${x.name||x.id}`);
    else if(x.url) warnings.push(`${x.name}：網址格式正確，外部可用性須人工確認。`);
  }
  const ids = key => new Set((p[key]||[]).map(x=>x.id));
  const b=ids('buildings'),l=ids('educationLevels'),v=ids('volumes');
  for(const r of p.resources||[]) {
    if(!b.has(r.buildingId)) fail(`資源場館關聯失效：${r.name}`);
    for(const [key,set] of [['levelIds',l],['volumeIds',v]]) {
      if(r[key]!==undefined&&!Array.isArray(r[key])) {fail(`分類應為清單：${r.name}`);continue;}
      for(const id of r[key]||[]) if(!set.has(id)) fail(`分類關聯失效：${r.name} / ${id}`);
    }
    for(const id of r.volumeIds||[]) { const vol=p.volumes.find(x=>x.id===id); if(vol && r.levelIds?.length && !r.levelIds.includes(vol.levelId)) fail(`冊別與教育階段不符：${r.name}`); }
    if(!r.url) warnings.push(`${r.name}：尚未設定網址，公開時顯示「資源建置中」。`);
  }
  for(const x of p.volumes||[]) if(!l.has(x.levelId)) fail(`冊別所屬教育階段失效：${x.name}`);
  for(const x of p.contentBlocks||[]) if(x.buildingId && !b.has(x.buildingId)) fail(`文字區塊場館關聯失效：${x.id}`);
  for(const x of p.contentBlocks||[]) if(!['heading','paragraph','link'].includes(x.type)||typeof x.text!=='string')fail(`無效文字區塊：${x.id}`);
  if(p.buildings.length>8)warnings.push('目前原型僅預設 8 個地塊位置。超過 8 座場館請在 JSON 明確指定不重疊的位置。');
  for(let i=0;i<p.buildings.length;i++)for(let j=i+1;j<p.buildings.length;j++){
    const a=p.buildings[i],b=p.buildings[j];if(a.position?.length===3&&b.position?.length===3&&Math.hypot(a.position[0]-b.position[0],a.position[2]-b.position[2])<1.8*((a.scale||1)+(b.scale||1))/2)fail(`場館地塊重疊：${a.name} / ${b.name}`);
  }
  for(const x of [p.scene,...p.buildings||[]]) {
    if(x?.model && !safeAssetPath(x.model)) fail(`模型必須使用 assets/ 內的安全相對路徑：${x.id||'鯨魚'}`);
    if(x?.position && (!Array.isArray(x.position)||x.position.length!==3||x.position.some(n=>!Number.isFinite(n)||Math.abs(n)>100))) fail(`無效場館座標：${x.id}`);
    if(x?.scale!==undefined && (!Number.isFinite(x.scale)||x.scale<=0||x.scale>10)) fail(`無效場館比例：${x.id}`);
    if(x?.rotation!==undefined && !Number.isFinite(x.rotation)) fail(`無效場館角度：${x.id}`);
  }
  for (const value of Object.values(p.theme||{})) if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value)) fail('主題色必須為六位十六進位色碼。');
  return {errors:[...new Set(errors)],warnings:[...new Set(warnings)]};
}
