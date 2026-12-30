const STYLES={rush:'激进型',guard:'防御型',solo:'自己走自己型',chaos:'捣乱节奏型',deploy:'全力出棋型',lean:'收敛用棋型',future:'远见型',human:'真人操作'};
const AI=Object.keys(STYLES).filter(x=>x!=='human');
const AB=p=>p?'B':'A';
const endText={blocked:'无合法行动',limit:'已达模拟保护上限',repeat:'同一局面出现 6 次'};
function newMatch(config){
 const s=Game.create(config.seed);
 return {config,s,phase:0,visits:{[Game.key(s)]:1},tracker:Stats.start(s,config),end:null};
}
function advance(m,action,seconds,choices=[]){
 const before=m.s,p=m.phase%2;
 let events=[];
 if(m.phase<2){
   m.s=Game.act(before,action);
   Stats.action(m.tracker,before,action,m.s,seconds);
   m.phase=p===0?1:Game.due(m.s)?2:0;
 }else{
   const result=Game.resolve(before,p,choices);m.s=result.state;events=result.events;
   Stats.settle(m.tracker,before,p,events,m.s);
   if(m.s.winner!==null)m.end='win';else m.phase=p===0?3:0;
 }
 Game.assertState(m.s);
 if(!m.end&&m.phase<2){
   const k=Game.key(m.s);m.visits[k]=(m.visits[k]||0)+1;
   if(!Game.legal(m.s).length)m.end='blocked';
   else if(m.visits[k]>=6)m.end='repeat';
   else if(m.s.actions>=400)m.end='limit';
 }
 return events;
}
function simulate(config){
 const m=newMatch(config);
 while(!m.end){
   let a=null;
   if(m.phase<2){const d=Game.decide(Game.observation(m.s),m.visits,config.styles[m.phase]);if(!d){m.end='blocked';break;}a=d.action;}
   advance(m,a,config.think);
 }
 return Stats.finish(m.tracker,m.s,m.end);
}

// Only the two interactive clients create this view. Simulations do not retain frames.
function createPlayback(liveReview=()=>false,turnCard=null){
 const frames=[];
 let index=0,flight=null;
 const back=$('previous'),step=$('step');
 const oldStep=step.innerHTML;
 const reviewing=()=>index<frames.length;
 const current=()=>reviewing()?frames[index]:m;
 function capture(){return {s:m.s,phase:m.phase,end:m.end,highlight,message}}
 function remember(before){
  const inspecting=reviewing();
  frames.push(before);if(!inspecting)index=frames.length;
 }
 function truncate(n){cancel();frames.length=n;index=n}
 function cancel(){
  if(!flight)return;
  const job=flight;flight=null;
  for(const item of job.items){
   item.animation.cancel();item.ghost.remove();item.target.style.visibility='';
   item.cleanup?.();
  }
  $('board').inert=$('choices').inert=false;
  $('arena').classList.remove('travelling');
 }
 function latest(){cancel();index=frames.length}
 function reset(){frames.length=0;latest()}
 function controls(){
  const past=reviewing();
  back.disabled=(playing&&!liveReview())||!index;
  back.title=playing&&!liveReview()?'暂停后可回看上一步':'回看上一步';
  step.disabled=past?false:step.disabled;
  if(!step.dataset.paired)step.innerHTML=past?icon('step')+'下一步':oldStep;
  $('playArea').classList.toggle('is-reviewing',past);
  if(!past)return;
  const go=document.createElement('button');go.textContent='回到当前';go.className='backLive';
  go.onclick=()=>{latest();render();if(playing)schedule()};
  const label=document.createElement('b');
  label.textContent='回看 '+index+' / '+frames.length;
  $('prompt').replaceChildren(label,document.createTextNode('　'+(frames[index].message||'开局')+'　'),go);
  $('play').innerHTML=icon('play')+(m.end?'查看结果':'继续');
  step.title='查看下一步';
 }
 const center=el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width}};
 const slot=(id,level)=>$('tile'+id)?.querySelectorAll('.slot .stone')[level];
 const reserve=(p,n)=>$('p'+p).querySelectorAll('.pocket .stone')[n-1];
 function locations(frame,action,p,atStart){
  if(action.type==='place')return [atStart?reserve(p,frame.s.reserve[p]):slot(action.at,0)];
  if(atStart)return action.path.map((_,k)=>slot(action.from,k));
  return action.path.map(id=>slot(id,frame.s.cards[id].stack.length-1));
 }
 // Record actual screen positions before the board is repainted. Each token travels
 // with the stack until its own drop, including paths that return to the source.
 function runFlight(items){
  const job=flight={items};
  $('arena').classList.add('travelling');
  $('board').inert=$('choices').inert=true;
  Promise.allSettled(items.map(x=>x.animation.finished)).then(()=>{
   if(flight!==job)return;
   cancel();
   if(playing)schedule();
  });
  return true;
 }
 function prepare(action,frame,p,reverse=false,review=false){
  cancel();
  if(!action||!['place','move','flip'].includes(action.type)||!Element.prototype.animate||
   matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
  const speed=+$('speed').value;
  const watching=!liveReview()&&!review&&playing&&!manualStep&&cfg.styles[p]!=='human';
  if(watching&&speed===20)return null;
  const pace=watching&&speed>0?Math.min(1,speed/750):1;
  if(action.type==='flip'){
   if(!turnCard)return null;
   const from=getComputedStyle($('tile'+action.at)).backgroundImage;
   return ()=>{
    const item=turnCard($('tile'+action.at),from,reverse,pace);
    return item?runFlight([item]):false;
   };
  }
  const origin=locations(frame,action,p,!reverse);
  if(origin.some(n=>!n))return null;
  const from=origin.map(center);
  return function playMotion(){
   const targets=locations(current(),action,p,reverse);
   if(targets.some(t=>!t))return false;
   const to=targets.map(center),start=reverse?to:from,land=reverse?from:to;
   const count=start.length,unit=pace*(action.type==='place'?350:count===1?305:248);
   const items=[];
   for(let k=0;k<count;k++){
    const target=targets[k],token=target.cloneNode(true);
    const points=[start[k]];
    for(let j=0;j<=k;j++){
     const pt=land[j];
     points.push({x:pt.x,y:pt.y-(k-j)*pt.w*1.16,w:pt.w});
    }
    if(reverse)points.reverse();
    const keys=[];
    function key(pt,time,scale=1){
     const transform='translate3d('+(pt.x-to[k].x)+'px,'+(pt.y-to[k].y)+'px,0) scale('+(pt.w/to[k].w*scale)+')';
     return {transform,offset:time/(points.length-1),easing:'cubic-bezier(.3,0,.3,1)'};
    }
    for(let j=0;j<points.length-1;j++){
     const a=points[j],b=points[j+1],distance=Math.hypot(a.x-b.x,a.y-b.y);
     const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2-Math.min(23,distance*.09),w:(a.w+b.w)/2};
     keys.push(key(a,j),{...key(mid,j+.48,1.11),easing:'cubic-bezier(.35,.6,.35,1)'});
     keys[keys.length-2].easing='cubic-bezier(.42,0,.7,.62)';
    }
    keys.push(key(points.at(-1),points.length-1));
    token.classList.add('flyingStone');token.setAttribute('aria-hidden','true');
    Object.assign(token.style,{position:'fixed',pointerEvents:'none',width:to[k].w+'px',height:to[k].w+'px',
     left:(to[k].x-to[k].w/2)+'px',top:(to[k].y-to[k].w/2)+'px',zIndex:20+k});
    document.body.append(token);target.style.visibility='hidden';
    const animation=token.animate(keys,{duration:unit*(k+1),delay:reverse?unit*(count-1-k):0,fill:'both'});
    items.push({target,ghost:token,animation});
   }
   return runFlight(items);
  }
 }
 function navigate(delta){
  if(playing&&!liveReview())return;
  const dest=Math.max(0,Math.min(frames.length,index+delta));
  if(dest===index)return;
  const entry=log[Math.min(index,dest)];
  const animate=prepare(entry.action,current(),entry.actor==='A'?0:1,delta<0,true);
  index=dest;render();animate?.();if(playing)schedule();
 }
 back.onclick=()=>navigate(-1);
 window.addEventListener('resize',()=>{if(flight){cancel();if(playing)schedule()}});
 return {get frame(){return reviewing()?frames[index]:null},get busy(){return !!flight},
   capture,remember,controls,prepare,runFlight,cancel,latest,reset,truncate,forward:()=>navigate(1)};
}
