import {safeAssetPath} from '../validation.js';
import {taipeiHour,preferredGreeting} from '../island-time.js';
export const GREETING_DATA_URL=new URL('./greetings.json',import.meta.url);
export const safeGreetingAudio=path=>typeof path==='string'&&safeAssetPath(path)&&/\.(mp3|ogg|wav|m4a|aac|webm)$/i.test(path);
export function validateGreetingData(data){
  if(data?.schemaVersion!==1||!data.characters||!Array.isArray(data.phrases)||!data.phrases.length)throw Error('問候詞庫格式無效。');
  const ids=new Set();for(const p of data.phrases){
    if(!p.id||ids.has(p.id)||!p.taigi||typeof p.tailo!=='string'||typeof p.mandarin!=='string'||!p.characterIds?.length||p.characterIds.some(id=>!data.characters[id]?.name))throw Error('問候詞目或角色無效。');ids.add(p.id);
    if(!Array.isArray(p.hours)||!p.hours.length||p.hours.some(h=>!Array.isArray(h)||h.length!==2||!h.every(Number.isFinite)||h[0]<0||h[1]>24||h[0]>=h[1])||!p.contexts?.length)throw Error('問候適用時段或情境無效。');
    if(p.audio&&!safeGreetingAudio(p.audio))throw Error('問候音檔須使用 assets/ 內的本機音訊路徑。');
  }
  if(!Number.isFinite(data.displaySeconds)||data.displaySeconds<4||data.displaySeconds>6)throw Error('問候顯示時間須為 4～6 秒。');
  new Intl.DateTimeFormat('en',{timeZone:data.timeZone});return data;
}
export async function loadGreetingData(){const response=await fetch(GREETING_DATA_URL);if(!response.ok)throw Error('無法載入問候詞庫。');return validateGreetingData(await response.json());}
export function createGreetingSelector(data,{random=Math.random}={}){
  validateGreetingData(data);let last='',lastByCharacter=new Map(),used=new Set();
  return {choose(characterId,{date=new Date(),hour,context='greeting'}={}){
    const h=hour??taipeiHour(date,data.timeZone);
    const valid=data.phrases.filter(p=>p.characterIds.includes(characterId)&&p.contexts.includes(context)&&p.hours.some(([a,b])=>h>=a&&h<b));
    let candidates=valid.filter(p=>p.id!==last&&p.id!==lastByCharacter.get(characterId));if(!candidates.length)candidates=valid.filter(p=>p.id!==last);if(!candidates.length)candidates=valid;
    let fresh=candidates.filter(p=>!used.has(p.id));if(!fresh.length){used=new Set();fresh=candidates;}if(!fresh.length)return null;
    // Prefer the time-specific welcome once in each cycle, then rotate freely.
    const preferred=fresh.find(p=>p.id===preferredGreeting(h)),timed=fresh.filter(p=>p.hours.length!==1||p.hours[0][0]!==0||p.hours[0][1]!==24),pool=preferred?[preferred]:timed.length?timed:fresh;
    const phrase=pool[Math.min(pool.length-1,Math.floor(Math.max(0,random())*pool.length))];last=phrase.id;lastByCharacter.set(characterId,phrase.id);used.add(phrase.id);return phrase;
  }};
}
