// One browser clock for the environment and brand greetings; no network/time API.
export const ISLAND_TIME_ZONE='Asia/Taipei';
const formatters=new Map();
export function taipeiHour(date=new Date(),timeZone=ISLAND_TIME_ZONE){
  if(!formatters.has(timeZone))formatters.set(timeZone,new Intl.DateTimeFormat('en-GB',{timeZone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'}));
  const parts=Object.fromEntries(formatters.get(timeZone).formatToParts(date).map(p=>[p.type,p.value]));return Number(parts.hour)%24+Number(parts.minute)/60+Number(parts.second)/3600+date.getMilliseconds()/3600000;
}
export const wrapHour=h=>((h%24)+24)%24;
export function timePhase(hour){const h=wrapHour(hour);return h>=5&&h<7?'dawn':h>=7&&h<11?'morning':h>=11&&h<16?'day':h>=16&&h<19?'sunset':'night';}
export const TIME_PREVIEWS=Object.freeze({live:null,dawn:6,morning:9,day:13,sunset:17.5,night:21});
export const TIME_NAMES=Object.freeze({live:'即時臺灣時間',dawn:'清晨',morning:'早晨',day:'白天',sunset:'黃昏',night:'夜晚'});
export function preferredGreeting(hour){const h=wrapHour(hour);if(h>=19||h<5)return 'evening';if(h>=5&&h<11)return 'morning';if(h>=11&&h<14||h>=17&&h<19)return 'meal-question';return '';}
export function createIslandClock({now=()=>new Date()}={}){
  let mode='live';return {get mode(){return mode;},setPreview(value){if(!Object.hasOwn(TIME_PREVIEWS,value))throw Error('無效的時間預覽。');mode=value;},hour(){return mode==='live'?taipeiHour(now()):TIME_PREVIEWS[mode];},snapshot(){const hour=this.hour(),phase=timePhase(hour);return {mode,hour,phase,name:TIME_NAMES[phase],timeZone:ISLAND_TIME_ZONE};}};
}
