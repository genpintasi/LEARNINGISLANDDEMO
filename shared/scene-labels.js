const overlaps=(a,b,gap=4)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function lineHitsRect(a,b,r){
  let low=0,high=1;const dx=b.x-a.x,dy=b.y-a.y;
  for(const [p,q]of [[-dx,a.x-r.left],[dx,r.right-a.x],[-dy,a.y-r.top],[dy,r.bottom-a.y]]){if(Math.abs(p)<1e-8){if(q<0)return false;continue;}const t=q/p;if(p<0)low=Math.max(low,t);else high=Math.min(high,t);if(low>high)return false;}return true;
}
// Pure screen-space placement. Short leaders, symbol exclusion and previous
// offsets keep signs legible while the island floats or the camera rotates.
export function placeVenueLabels(entries,{width,height,blocked=[],symbols=[],selected=null,previous=new Map()}={}){
  const placed=[],out=new Map(),mobile=width<600,maxLeader=mobile?46:64;
  const sorted=[...entries].sort((a,b)=>a.id===selected?-1:b.id===selected?1:a.y-b.y||a.id.localeCompare(b.id));
  for(const e of sorted){let best=null;const w=e.width,h=e.height,last=previous.get(e.id),all=[...blocked,...symbols.map(s=>s.box),...placed.map(p=>p.box)];
    for(const dx of [0,-22,22,-44,44,-66,66,-88,88])for(const dy of [-10,-28,-46,-62,20,38,56,74]){
      const x=clamp(e.x+dx,w/2+8,width-w/2-8),y=e.y+dy,box={left:x-w/2,right:x+w/2,top:y-h,bottom:y};if(box.top<9||box.bottom>height-50||all.some(b=>overlaps(box,b,3)))continue;
      const from={x:clamp(e.x,box.left+8,box.right-8),y:clamp(e.y,box.top,box.bottom)},to={x:e.x,y:e.y},length=Math.hypot(from.x-to.x,from.y-to.y);if(length>maxLeader)continue;
      if([...blocked,...placed.map(p=>p.box)].some(b=>lineHitsRect(from,to,b)))continue;
      const continuity=last?Math.hypot(dx-last.dx,dy-last.dy)*.22:0,score=length+Math.abs(dx)*.10+(dy>0?10:0)+continuity;
      if(!best||score<best.score)best={id:e.id,x,y,dx,dy,box,from,to,length,score};
    }
    if(best){placed.push(best);out.set(e.id,best);}
  }
  return out;
}
