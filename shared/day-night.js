import * as T from '../libs/three.module.js';
import {createIslandClock,timePhase} from './island-time.js';
import {NightAccents} from './night-accents.js';
const colors=['skyTop','skyMid','skyBottom','fog','hemiSky','hemiGround','ambient','sun','fill','cloud'];
const numbers=['hemiIntensity','ambientIntensity','sunIntensity','fillIntensity','night','exposure'];
const night={skyTop:'#101D40',skyMid:'#293A61',skyBottom:'#68658D',fog:'#344466',hemiSky:'#AABADC',hemiGround:'#727D9B',ambient:'#B1BEDC',sun:'#BDCFF0',fill:'#BAC6E4',cloud:'#A2AAC8',hemiIntensity:.90,ambientIntensity:.38,sunIntensity:.68,fillIntensity:.62,night:1,exposure:1.06,sunPosition:[-8,14,-10]};
const dawn={skyTop:'#9FBED9',skyMid:'#F0C8C4',skyBottom:'#F9E3C6',fog:'#D7C7D1',hemiSky:'#E8DFE4',hemiGround:'#ACB7BC',ambient:'#E2D4D3',sun:'#FFD7AB',fill:'#C6D5E9',cloud:'#FFF0E2',hemiIntensity:1.25,ambientIntensity:.32,sunIntensity:1.60,fillIntensity:.72,night:.08,exposure:1.03,sunPosition:[-15,11,8]};
const morning={skyTop:'#79BCE7',skyMid:'#AED9EF',skyBottom:'#E6F2F7',fog:'#C9E4F0',hemiSky:'#F2F5ED',hemiGround:'#9FB9BE',ambient:'#CADFE8',sun:'#FFF0D4',fill:'#C0DFF1',cloud:'#FCF8EE',hemiIntensity:1.38,ambientIntensity:.26,sunIntensity:2.25,fillIntensity:.75,night:0,exposure:1.02,sunPosition:[-10,16,11]};
const day={skyTop:'#63ADE0',skyMid:'#98CAE9',skyBottom:'#DAEDF7',fog:'#C5E5F5',hemiSky:'#F4F7ED',hemiGround:'#96B4BD',ambient:'#BFD7E3',sun:'#FFF0D4',fill:'#BADFF1',cloud:'#F9F6ED',hemiIntensity:1.38,ambientIntensity:.25,sunIntensity:2.65,fillIntensity:.75,night:0,exposure:1.02,sunPosition:[-7,17,11]};
const sunset={skyTop:'#A69ABE',skyMid:'#EBC1C6',skyBottom:'#F4C18D',fog:'#D7B7C1',hemiSky:'#E4CAD6',hemiGround:'#AEA6B3',ambient:'#D8BFD5',sun:'#FFD09A',fill:'#C5BEDD',cloud:'#F4DCCE',hemiIntensity:1.14,ambientIntensity:.32,sunIntensity:1.65,fillIntensity:.72,night:.38,exposure:1.04,sunPosition:[12,10,9]};
// These are art keyframes, not astronomical sunrise/sunset calculations.
export const ENVIRONMENT_KEYS=Object.freeze([[0,night],[4,night],[5,dawn],[6,dawn],[7,morning],[9,morning],[11,day],[14,day],[16,{...sunset,night:.06,sunIntensity:2.1}],[17.5,sunset],[19,night],[24,night]].map(([hour,values])=>Object.freeze({hour,...values})));
function stateFrom(key){const state={};for(const k of colors)state[k]=new T.Color(key[k]);for(const k of numbers)state[k]=key[k];state.sunPosition=new T.Vector3(...key.sunPosition);return state;}
const keys=ENVIRONMENT_KEYS.map(k=>({hour:k.hour,state:stateFrom(k)}));
export function blendEnvironment(a,b,t,out={}){for(const k of colors)out[k]=(out[k]||new T.Color()).copy(a[k]).lerp(b[k],t);for(const k of numbers)out[k]=T.MathUtils.lerp(a[k],b[k],t);out.sunPosition=(out.sunPosition||new T.Vector3()).copy(a.sunPosition).lerp(b.sunPosition,t);return out;}
export function environmentAt(hour){const h=((hour%24)+24)%24,index=keys.findIndex((k,i)=>i<keys.length-1&&h>=k.hour&&h<keys[i+1].hour),a=keys[index],b=keys[index+1],u=(h-a.hour)/(b.hour-a.hour),t=u*u*(3-2*u);return blendEnvironment(a.state,b.state,t);}
function luminance(c){return .2126*c.r+.7152*c.g+.0722*c.b;}
export function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function copyComposite(background,alpha,paper='#FFFDF3'){const a=background.getRGB(new T.Color(),T.SRGBColorSpace),b=new T.Color(paper).getRGB(new T.Color(),T.SRGBColorSpace);return new T.Color().setRGB(T.MathUtils.lerp(a.r,b.r,alpha),T.MathUtils.lerp(a.g,b.g,alpha),T.MathUtils.lerp(a.b,b.b,alpha),T.SRGBColorSpace);}
export function copyTheme(state){const palette=luminance(state.skyTop)<.20?{ink:'#FFF8EB',muted:'#E4E9EF',paper:'#14243F',rgb:'20,36,63'}:{ink:'#183B50',muted:'#294D61',paper:'#FFFDF3',rgb:'255,253,243'},ink=new T.Color(palette.muted);for(let alpha=0;alpha<=1.0001;alpha+=.025){if(['skyTop','skyMid','skyBottom'].every(k=>contrast(ink,copyComposite(state[k],alpha,palette.paper))>=5))return {...palette,opacity:Math.min(1,alpha)};}return {...palette,opacity:1};}
export const copyOpacity=state=>copyTheme(state).opacity;
export class DayNightEnvironment {
  constructor(engine,{clock=createIslandClock()}={}){
    this.engine=engine;this.clock=clock;this.accents=new NightAccents();this.current=environmentAt(clock.hour());this.from=blendEnvironment(this.current,this.current,0);this.target=blendEnvironment(this.current,this.current,0);this.nextPoll=0;this.nextPaint=0;this.cloudAssignments=[];
    const original=new Map();engine.environment.traverse(n=>{if(!n.isMesh)return;const m=n.material;if(!original.has(m))original.set(m,m.clone());this.cloudAssignments.push({node:n,material:m});n.material=original.get(m);});this.cloudMaterials=[...original.values()];
    const host=engine.host;if(!document.getElementById('day-night-css')){const link=document.createElement('link');link.id='day-night-css';link.rel='stylesheet';link.href=new URL('./day-night.css',import.meta.url).href;document.head.append(link);}
    this.scope=host.parentElement;this.scope.classList.add('day-night-scope');this.sky=document.createElement('div');this.sky.className='island-celestials';this.sky.setAttribute('aria-hidden','true');const moon=document.createElement('div');moon.className='island-moon';this.sky.append(moon);
    for(let i=0;i<(engine.lowPower?16:26);i++){const star=document.createElement('i');star.className='island-star';star.style.left=`${4+(i*37.73)%92}%`;star.style.top=`${5+(i*23.17)%77}%`;star.style.transform=`scale(${i%4===0?1.35:.85})`;this.sky.append(star);}host.prepend(this.sky);this.apply();
  }
  setPreview(mode){this.clock.setPreview(mode);this.nextPoll=0;}
  bindTown(options){this.accents.bind(options);this.apply();}
  unbindTown(){this.accents.unbind();}
  update(now){
    if(now>=this.nextPoll){this.from=blendEnvironment(this.current,this.current,0,this.from);this.target=environmentAt(this.clock.hour());this.transitionStart=now;this.nextPoll=now+10000;}
    if(now<this.nextPaint)return;this.nextPaint=now+50;const u=T.MathUtils.clamp((now-(this.transitionStart??now))/2400,0,1);blendEnvironment(this.from,this.target,u*u*(3-2*u),this.current);this.apply();
  }
  apply(){
    const e=this.engine,s=this.current;e.hemisphere.color.copy(s.hemiSky);e.hemisphere.groundColor.copy(s.hemiGround);e.hemisphere.intensity=s.hemiIntensity;e.ambient.color.copy(s.ambient);e.ambient.intensity=s.ambientIntensity;e.sun.color.copy(s.sun);e.sun.intensity=s.sunIntensity;e.sun.position.copy(s.sunPosition);e.fill.color.copy(s.fill);e.fill.intensity=s.fillIntensity;e.scene.fog.color.copy(s.fog);e.renderer.toneMappingExposure=s.exposure;if(!this.shadowPosition||this.shadowPosition.distanceToSquared(e.sun.position)>.00001){e.renderer.shadowMap.needsUpdate=true;this.shadowPosition=e.sun.position.clone();}
    for(const m of this.cloudMaterials)m.color.copy(s.cloud);this.accents.setNight(s.night);
    const ui=copyTheme(s);for(const node of [e.host,this.scope]){for(const [key,value]of Object.entries({'--env-sky-top':'#'+s.skyTop.getHexString(),'--env-sky-mid':'#'+s.skyMid.getHexString(),'--env-sky-bottom':'#'+s.skyBottom.getHexString(),'--env-night':s.night.toFixed(4),'--env-copy-opacity':ui.opacity.toFixed(3),'--env-copy-rgb':ui.rgb,'--env-copy-ink':ui.ink,'--env-copy-muted':ui.muted,'--env-ui-shadow':`rgba(6,15,35,${(.14+.24*s.night).toFixed(3)})`}))node.style.setProperty(key,value);}
    e.host.dataset.timeEnvironment=timePhase(this.clock.hour());
  }
  snapshot(){return {...this.clock.snapshot(),night:Number(this.current.night.toFixed(4)),sunIntensity:Number(this.current.sunIntensity.toFixed(4)),skyTop:'#'+this.current.skyTop.getHexString(),skyMid:'#'+this.current.skyMid.getHexString(),skyBottom:'#'+this.current.skyBottom.getHexString(),copyOpacity:copyOpacity(this.current),copyInk:copyTheme(this.current).ink,accents:this.accents.counts};}
  dispose(){this.accents.dispose();for(const {node,material}of this.cloudAssignments)node.material=material;for(const m of this.cloudMaterials)m.dispose();this.sky.remove();delete this.engine.host.dataset.timeEnvironment;for(const node of [this.engine.host,this.scope])for(const name of ['--env-sky-top','--env-sky-mid','--env-sky-bottom','--env-night','--env-copy-opacity','--env-copy-rgb','--env-copy-ink','--env-copy-muted','--env-ui-shadow'])node.style.removeProperty(name);this.scope.classList.remove('day-night-scope');}
}
