export function el(tag, attrs={}, children=[]) {
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)) {
    if(k==='class') n.className=v;
    else if(k==='text') n.textContent=v;
    else if(k.startsWith('on')) n.addEventListener(k.slice(2),v);
    else if(k==='checked'||k==='disabled'||k==='selected') n[k]=v;
    else if(v!==null&&v!==undefined) n.setAttribute(k,v);
  }
  for(const c of [children].flat(Infinity)) if(c!==undefined&&c!==null) n.append(c instanceof Node?c:document.createTextNode(String(c)));
  return n;
}
export const button=(label,fn,cls='',attrs={})=>el('button',{type:'button',class:cls,onclick:fn,...attrs},label);
export function toast(text,bad=false) {
  let n=document.querySelector('#toast');
  if(!n) {n=el('div',{id:'toast',role:'status'});document.body.append(n);}
  n.textContent=text;n.className=bad?'show bad':'show';clearTimeout(n.timer);n.timer=setTimeout(()=>n.className='',4500);
}
export function applyTheme(p) {for(const [key,value] of Object.entries(p.theme||{})) if(/^#[0-9a-f]{6}$/i.test(value)) document.documentElement.style.setProperty(`--${key}`,value);}
