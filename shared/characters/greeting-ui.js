import * as T from '../../libs/three.module.js';
import {el} from '../dom.js';
import {loadGreetingData,createGreetingSelector} from './greeting-data.js';
import {GreetingAudio} from './greeting-audio.js';
import {characterPoint,characterVisible,pickCharacter,placeGreeting} from './greeting-layout.js';
export class CharacterGreetings {
  constructor(scene){
    this.scene=scene;this.blockedRects=[];this.anchors=[];this.audio=new GreetingAudio({root:scene.loader.root,assets:scene.loader.assets});
    if(!document.getElementById('character-greeting-css'))document.head.append(el('link',{id:'character-greeting-css',rel:'stylesheet',href:new URL('./greetings.css',import.meta.url).href}));
    this.layer=el('div',{class:'character-greetings'});scene.host.append(this.layer);
    this.svg=document.createElementNS('http://www.w3.org/2000/svg','svg');this.svg.setAttribute('class','greeting-leader');this.svg.setAttribute('aria-hidden','true');this.line=document.createElementNS(this.svg.namespaceURI,'line');this.svg.append(this.line);
    this.name=el('div',{class:'greeting-name'});this.taigi=el('div',{class:'greeting-taigi',lang:'nan-TW'});this.tailo=el('div',{class:'greeting-tailo',lang:'nan-Latn-TW'});this.mandarin=el('div',{class:'greeting-mandarin',lang:'zh-Hant'});this.play=el('button',{type:'button',class:'greeting-play',onclick:()=>this.playAudio()},'播放問候');this.play.hidden=true;
    this.bubble=el('div',{class:'character-bubble',role:'status','aria-live':'polite','aria-atomic':'true'},[this.name,this.taigi,this.tailo,this.mandarin,this.play]);this.bubble.hidden=true;
    this.halo=el('div',{class:'greeting-hover','aria-hidden':'true'});this.halo.hidden=true;this.layer.append(this.svg,this.bubble,this.halo);this.svg.style.display='none';
    this.ready=loadGreetingData().then(data=>{if(this.disposed)return;this.data=data;this.selector=createGreetingSelector(data);}).catch(()=>{if(!this.disposed)scene.onWarning('台語問候詞庫未能載入，請重新整理。');});
  }
  bind(display,walkers){this.clear();this.anchors=display.children;this.walkers=walkers;this.layer.querySelectorAll('.greeting-access').forEach(n=>n.remove());for(const anchor of this.anchors)this.layer.append(el('button',{type:'button',class:'greeting-access',onclick:()=>this.activate(anchor)},`向${anchor.userData.characterId==='douzai'?'豆仔':'丸仔'}打招呼`));}
  pick(e){const s=this.scene;return pickCharacter({anchors:this.anchors,camera:s.camera,occluders:s.occluders||[],rect:s.renderer.domElement.getBoundingClientRect(),clientX:e.clientX,clientY:e.clientY,touch:e.pointerType==='touch'||e.pointerType==='pen'});}
  hover(anchor){this.hovered=anchor;this.scene.renderer.domElement.style.cursor=anchor?'pointer':'';this.halo.hidden=!anchor;}
  activate(anchor){
    if(!this.selector||this.active||this.walkers?.greeting)return false;const s=this.scene,id=anchor.userData.characterId,phrase=this.selector.choose(id,{hour:s.time?.hour()});if(!phrase)return false;
    const facing=()=>{const p=characterPoint(anchor,0),q=s.camera.getWorldPosition(new T.Vector3()).sub(p);return Math.atan2(q.x,q.z);};
    if(!this.walkers.requestGreeting(id,{facing,duration:this.data.displaySeconds,reduced:s.reduced}))return false;
    this.active={anchor,phrase,spoken:false};this.name.textContent=this.data.characters[id].name;this.taigi.textContent=phrase.taigi;this.tailo.textContent=phrase.tailo;this.mandarin.textContent=phrase.mandarin;this.play.hidden=!phrase.audio;return true;
  }
  async playAudio(){const active=this.active;if(!active?.phrase.audio)return;const played=await this.audio.play(active.phrase.audio);if(this.active===active)this.play.textContent=played?'重新播放':'點此播放問候';}
  clear(){this.audio.stop();this.walkers?.cancelGreeting({immediate:true});this.active=null;this.blockedRects=[];this.bubble.hidden=true;this.svg.style.display='none';this.hover(null);}
  update(dt){
    const s=this.scene,rect=s.host.getBoundingClientRect();this.blockedRects=[];
    if(this.hovered){const v=characterPoint(this.hovered,.015).project(s.camera);this.halo.hidden=Math.abs(v.x)>1||Math.abs(v.y)>1||v.z< -1||v.z>1;this.halo.style.left=`${(v.x*.5+.5)*rect.width}px`;this.halo.style.top=`${(-v.y*.5+.5)*rect.height}px`;}
    const active=this.active,g=this.walkers?.greeting;if(!active)return;
    if(!g){this.active=null;this.audio.stop();this.bubble.hidden=true;this.svg.style.display='none';return;}
    // If motion preference changes during a greeting, finish its text without
    // advancing frozen resident clocks. The reserved turn resumes when allowed.
    if(s.reduced&&!g.textOnly){active.reducedTime=(active.reducedTime||g.holdElapsed||0)+dt;if(active.reducedTime>=g.duration){this.walkers.parkGreeting();this.active=null;this.audio.stop();this.bubble.hidden=true;this.svg.style.display='none';return;}}
    const showing=!active.textDone&&(g.phase==='hold'||s.reduced),elapsed=s.reduced&&!g.textOnly?active.reducedTime:g.holdElapsed;
    if(!showing){this.bubble.hidden=true;this.svg.style.display='none';if(active.spoken)this.audio.stop();return;}
    if(!active.spoken){active.spoken=true;this.play.textContent='播放問候';this.playAudio();}
    const p=characterPoint(active.anchor,(active.anchor.userData.targetHeight||.44)+.035),v=p.project(s.camera),x=(v.x*.5+.5)*rect.width,y=(-v.y*.5+.5)*rect.height;
    if(v.z< -1||v.z>1||x<0||x>rect.width||y<0||y>rect.height||!characterVisible(active.anchor,s.camera,s.occluders||[])){this.bubble.hidden=true;this.svg.style.display='none';return;}
    const blocked=[];for(const selector of ['.canvas-title','.stage-intro','.scene-toolbar','.canvas-view-label']){const n=s.host.parentElement.querySelector(selector);if(n){const b=n.getBoundingClientRect();if(b.width&&b.height)blocked.push({left:b.left-rect.left-6,right:b.right-rect.left+6,top:b.top-rect.top-6,bottom:b.bottom-rect.top+6});}}
    for(const a of this.anchors){const h=characterPoint(a,.32).project(s.camera),hy=(-h.y*.5+.5)*rect.height,hx=(h.x*.5+.5)*rect.width;blocked.push({left:hx-12,right:hx+12,top:a===active.anchor?Math.min(y+3,hy-9):hy-9,bottom:hy+14});}
    this.bubble.hidden=false;const box=placeGreeting({x,y,width:this.bubble.offsetWidth,height:this.bubble.offsetHeight,viewport:rect,blocked,symbols:(s.projectedSymbols||[]).map(item=>item.box)});if(!box){this.bubble.hidden=true;this.svg.style.display='none';return;}
    const opacity=Math.min(1,elapsed/.20,(g.duration-elapsed)/.6);this.bubble.style.opacity=String(Math.max(0,opacity));this.bubble.style.transform=`translate(${box.left.toFixed(2)}px,${box.top.toFixed(2)}px)`;this.blockedRects=[box];this.svg.style.display='';
    const fromX=Math.max(box.left+14,Math.min(box.right-14,x)),fromY=y>box.bottom?box.bottom:Math.max(box.top+10,Math.min(box.bottom-10,y));for(const [key,val]of Object.entries({x1:fromX,y1:fromY,x2:x,y2:y-2}))this.line.setAttribute(key,val.toFixed(2));this.svg.style.opacity=String(Math.max(0,opacity));
  }
  dispose(){this.clear();this.disposed=true;this.audio.dispose();this.layer.remove();}
}
