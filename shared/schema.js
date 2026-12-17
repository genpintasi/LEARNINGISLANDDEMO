// Minimal public runtime. No project editing, migration, or draft persistence.
export const visible=x=>x.enabled!==false&&x.published!==false;
export const sorted=list=>[...list].sort((a,b)=>(a.order??0)-(b.order??0));
export const positions=[[-3.6,1.55,-1.25],[-1.2,1.55,-1.25],[1.2,1.55,-1.25],[3.6,1.55,-1.25],[-3.6,1.55,1.25],[-1.2,1.55,1.25],[1.2,1.55,1.25],[3.6,1.55,1.25]];
export async function loadDefault(){const r=await fetch(new URL('../projects/default-project.json',import.meta.url));if(!r.ok)throw Error('無法讀取網站資料。');return r.json();}
