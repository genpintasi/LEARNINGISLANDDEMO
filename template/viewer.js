import {loadDefault,visible,sorted} from '../shared/schema.js';
import {filterResources} from '../shared/resource-filter.js';
import {safeURL} from '../shared/validation.js';
import {el,button,applyTheme,toast} from '../shared/dom.js';
import {IslandScene} from '../shared/scene-engine.js';
const $=s=>document.querySelector(s);
let p,scene,selected='',level='',volume='',query='',assets={};
async function projectData(){
  
  return loadDefault();
}
function scopeText(){return `${p.educationLevels.find(x=>x.id===level)?.name||'全部教育階段'} · ${p.volumes.find(x=>x.id===volume)?.name||'全部冊別'}`;}
function volumeOptions(){const s=$('#volume');s.replaceChildren(el('option',{value:''},'全部冊別'),...sorted(p.volumes.filter(x=>visible(x)&&p.educationLevels.some(l=>l.id===x.levelId&&visible(l))&&(!level||x.levelId===level))).map(x=>el('option',{value:x.id},level?x.name:`${p.educationLevels.find(l=>l.id===x.levelId)?.name}・${x.name}`)));s.value=volume;}
function refresh(){
  $('#level-tabs').replaceChildren(...[{id:'',name:'全部'},...sorted(p.educationLevels.filter(visible))].map(x=>button(x.name,()=>{level=x.id;volume='';volumeOptions();refresh();if(selected)showVenue(selected,false);},x.id===level?'active':'',{'aria-pressed':String(x.id===level)})));
  const resources=filterResources(p,{level,volume,query}),bs=sorted(p.buildings.filter(visible));
  $('#venues').replaceChildren(...bs.map(b=>{
    const n=resources.filter(r=>r.buildingId===b.id).length;
    return button([el('span',{class:'venue-icon',style:`background:${/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#DCE8F0'}33;color:var(--navy)`},b.icon||'島'),el('span',{},[el('strong',{},b.name),el('small',{},`${n} 項學習資源`)])],()=>openVenue(b.id),'venue-card');
  }));
  $('#result-status').textContent=`${bs.length} 座場館 · ${resources.length} 項資源`;
  $('#search-results').hidden=!query;
  if(query)$('#search-results').replaceChildren(el('h3',{},`「${query}」的搜尋結果`),...(resources.length?resources.map(r=>resourceCard(r,true)):[el('p',{class:'empty'},'找不到符合條件的資源，試試其他關鍵字或教育階段。')]));
}
export function contentBlock(x){
  if(x.type==='link'){const url=safeURL(x.url);return el('div',{class:'content-block'},url?el('a',{href:url,target:'_blank',rel:'noopener noreferrer'},x.text||'前往資源'):el('span',{},`${x.text} · 資源建置中`));}
  return el(x.type==='heading'?'h3':'p',{class:`content-block ${x.type==='heading'?'heading':''}`},x.text);
}
function resourceCard(r,withBuilding=false){
  const url=safeURL(r.url),b=p.buildings.find(x=>x.id===r.buildingId);
  return el('article',{class:'resource-card'},[el('div',{class:'grow'},[withBuilding?button(b?.name||'場館',()=>openVenue(r.buildingId),'quiet small'):null,el('h3',{},r.name),el('p',{},r.description)]),url?el('a',{class:'resource-link',href:url,target:'_blank',rel:'noopener noreferrer'},'前往資源'):el('span',{class:'pending'},'資源建置中')]);
}
function openVenue(id){scene?.select(id,false);showVenue(id);}
function showVenue(id,show=true){
  const b=p.buildings.find(x=>x.id===id&&visible(x));if(!b)return;selected=id;
  const rs=filterResources(p,{buildingId:id,level,volume}),content=$('#venue-content');
  content.replaceChildren(el('span',{class:'badge'},'學習資源場館'),el('h2',{id:'venue-title'},`${b.icon||''} ${b.name}`),el('p',{class:'intro'},b.description),el('p',{class:'scope-note'},`目前篩選：${scopeText()}`));
  for(const x of sorted(p.contentBlocks.filter(x=>visible(x)&&x.buildingId===id)))content.append(contentBlock(x));
  const categories=[...new Set(rs.map(r=>r.category||'學習資源'))];
  for(const c of categories)content.append(el('h3',{class:'resource-category'},c),...rs.filter(r=>(r.category||'學習資源')===c).map(r=>resourceCard(r)));
  if(!rs.length)content.append(el('p',{class:'empty'},'目前篩選條件尚無資源，請切換教育階段或冊別。'));
  if(show&&!$('#venue-dialog').open)$('#venue-dialog').showModal();
}
async function main(){
  p=await projectData();document.title=p.websiteTitle;applyTheme(p);
  $('#hero-title').textContent=p.heroTitle||p.websiteTitle;$('#hero-kicker').textContent=p.heroKicker||'';$('#menu-title').textContent=p.menuTitle||p.websiteTitle;$('#menu-kicker').textContent=p.menuKicker||'';$('#footer-text').textContent=p.footerText||'';$('#website-title').textContent=p.websiteTitle;$('#website-subtitle').textContent=p.websiteSubtitle;$('#footer-title').textContent=p.websiteTitle;// Upgrade only the original stock copy; teachers' custom descriptions remain intact.
  $('#intro-description').textContent=p.description==='讓每一次探索，都成為學習的起點。跟著藍鯨，一起發現台語的無限可能。'?"讓每一次探索，都成為學習的起點。\n跟著豆仔與丸仔，一起發現台語的無限可能。":p.description;
  scene=new IslandScene($('#scene'),{assets,onSelect:showVenue,onWarning:m=>toast(m)});await scene.setProject(p);
  if(scene.isFallback){document.body.classList.add('text-mode');$('#text-mode').hidden=true;$('#venue-menu').prepend(el('p',{class:'scope-note',role:'status'},'此裝置使用文字瀏覽模式，所有已發布資源均可透過下方場館選單開啟。'));}
  volumeOptions();refresh();
  $('#quick-menu').replaceChildren(el('option',{value:''},'場館快速選單'),...sorted(p.buildings.filter(visible)).map(b=>el('option',{value:b.id},b.name)));
  $('#quick-menu').onchange=e=>{if(e.target.value)openVenue(e.target.value);e.target.value='';};
  const headerObserver=new ResizeObserver(()=>document.documentElement.style.setProperty('--header-height',`${$('.viewer-header').getBoundingClientRect().height}px`));headerObserver.observe($('.viewer-header'));
  $('#announcements').replaceChildren(...sorted(p.contentBlocks.filter(x=>visible(x)&&!x.buildingId)).map(contentBlock));
  $('#volume').onchange=e=>{volume=e.target.value;refresh();if(selected)showVenue(selected,false);};
  $('#search').oninput=e=>{query=e.target.value;refresh();};
  const reset=()=>{scene.reset();if($('#venue-dialog').open)$('#venue-dialog').close();selected='';};
  $('#home').onclick=reset;$('#reset').onclick=reset;$('#zoom-in').onclick=()=>scene.zoom(.84);$('#zoom-out').onclick=()=>scene.zoom(1.18);
  $('#close-venue').onclick=()=>$('#venue-dialog').close();$('#venue-dialog').addEventListener('close',()=>{selected='';});
  $('#contact').onclick=()=>{$('#contact-content').replaceChildren(...sorted(p.socialLinks.filter(visible)).map(x=>safeURL(x.url)?el('a',{href:safeURL(x.url),target:'_blank',rel:'noopener noreferrer'},x.name):el('span',{class:'pending-social'},`${x.name} · 聯絡資訊建置中`)));$('#contact-dialog').showModal();};
  $('#close-contact').onclick=()=>$('#contact-dialog').close();$('#text-mode').onclick=()=>{const mode=document.body.classList.toggle('text-mode');$('#text-mode').textContent=mode?'顯示 3D 場景':'切換文字瀏覽';if(mode)$('#venue-menu').focus();else scene.resize();};
  window.addEventListener('pagehide',()=>{headerObserver.disconnect();scene.dispose();},{once:true});
}
main().catch(e=>{$('#scene').replaceChildren(el('p',{class:'scene-loading fallback',role:'alert'},e.message));});
