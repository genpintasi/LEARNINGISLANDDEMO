import {visible,sorted} from './schema.js';
export function matchesScope(r, level = '', volume = '', p=null) {
  const volumeLevel=volume&&p?.volumes.find(x=>x.id===volume)?.levelId;
  const selectedLevel=level||volumeLevel;
  return (!selectedLevel || !r.levelIds?.length || r.levelIds.includes(selectedLevel))
    && (!selectedLevel || !r.volumeIds?.length || !p || r.volumeIds.some(id=>p.volumes.some(v=>v.id===id&&v.levelId===selectedLevel)))
    && (!volume || !r.volumeIds?.length || r.volumeIds.includes(volume));
}
export function filterResources(p, {buildingId='',level='',volume='',query=''}={}) {
  const allowedLevels = new Set(p.educationLevels.filter(visible).map(x=>x.id));
  const allowedVolumes = new Set(p.volumes.filter(x=>visible(x) && allowedLevels.has(x.levelId)).map(x=>x.id));
  const buildings = new Map(p.buildings.filter(visible).map(x=>[x.id,x]));
  const q = query.trim().toLocaleLowerCase();
  return sorted(p.resources).filter(r => {
    if (!visible(r) || !buildings.has(r.buildingId) || (buildingId && r.buildingId!==buildingId)) return false;
    if (r.levelIds?.length && !r.levelIds.some(id=>allowedLevels.has(id))) return false;
    if (r.volumeIds?.length && !r.volumeIds.some(id=>allowedVolumes.has(id))) return false;
    if (!matchesScope(r,level,volume,p)) return false;
    const text = [r.name,r.description,buildings.get(r.buildingId).name,
      ...p.educationLevels.filter(x=>visible(x) && (!r.levelIds?.length || r.levelIds.includes(x.id)) && (!r.volumeIds?.length||r.volumeIds.some(id=>p.volumes.some(v=>v.id===id&&v.levelId===x.id)))).map(x=>x.name),
      ...p.volumes.filter(x=>visible(x) && allowedLevels.has(x.levelId) && (!r.levelIds?.length||r.levelIds.includes(x.levelId)) && (!r.volumeIds?.length || r.volumeIds.includes(x.id))).map(x=>x.name)].join(' ').toLocaleLowerCase();
    return !q || text.includes(q);
  });
}
