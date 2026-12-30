/* Human games share the engine's seeded deal. The order of arrival is visual only. */
let stage='ready',dealJob=null,selectedCard=null,fixedLayout=false;
const atDeck=()=>stage==='deck';
function drawDeck(el){
 el.innerHTML=net();
 XY.forEach(([x,y])=>{
  const outline=document.createElement('div');
  outline.className='vacancy';
  outline.style.left=x+'%';outline.style.top=y+'%';
  el.append(outline);
 });
 const positions=[0,1,2,3,4,5];
 if(!atDeck()){
  for(let n=5;n>0;n--){
   const k=Math.floor(Math.random()*(n+1));
   [positions[n],positions[k]]=[positions[k],positions[n]];
  }
 }
 positions.forEach((id,j)=>{
  const card=document.createElement('div');
  card.setAttribute('aria-hidden','true');
  card.className='dealPiece';
  card.style.zIndex=10-[0,3,1,4,2,5][j];
  card.style.transform=rest(j);
  card.dataset.dest=id;
  card.innerHTML='<span class="dealBack"><span class="brandArt"></span></span>';
  if(!atDeck()){
   const c=m.s.cards[id],front=document.createElement('span');
   front.className='tile dealFront';front.dataset.face=c.pair[c.side];card.append(front);
  }
  el.append(card);
 });
 if(atDeck()){
  const draw=document.createElement('button');
  draw.className='drawDeck';draw.setAttribute('aria-label','洗牌并发牌');draw.title='点击开始发牌';
  draw.onclick=()=>beginTurns(false);el.append(draw);
 }
}
function pose(x,y,angle,scale,flip=0){
 return 'translate(-50%,-50%) translate('+x+'%,'+y+'%) perspective(840px) rotate('+angle+'deg) scale('+scale+') rotateY('+flip+'deg)';
}
function rest(j){return pose((j-2.5)*2.25,j*.58,(j-2.5)*2.3,.91)}
function fly(card,j){
 const [x,y]=XY[+card.dataset.dest];
 const dx=(x-50)*100/19.25,dy=(y-81)*100/(19.25*88/63*1.16);
 const side=j%2?1:-1;
 const start=940+148*j,end=start+590,curve='cubic-bezier(.35,.05,.2,1)';
 // Cut the deck and interleave the two packets while they're physically apart.
 const frame=(time,transform,easing=curve)=>({
  offset:time/end,transform,easing,
  zIndex:time<225?10-[0,3,1,4,2,5][j]:time<680?10-[3,0,4,1,5,2][j]:10-j
 });
 return card.animate([
  frame(0,rest(j)),
  frame(225+j*12,pose(side*(52+j*2),-23-j*1.5,side*(12+j*1.9),.94)),
  frame(440+j*11,pose(-side*(8+j*1.5),-6+j,-side*(2+j),.93)),
  frame(680+j*12,pose(-side*(53+j),-19-j*2,-side*(15+j),.95)),
  frame(905,rest(j)),
  frame(start,rest(j),'cubic-bezier(.34,0,.64,1)'),
  frame(start+275,pose(dx*.54+side*8,dy*.52-15,side*7,1.055,75),'cubic-bezier(.21,.52,.26,1)'),
  frame(end,pose(dx,dy,0,1,180))
 ],{duration:end,fill:'both'});
}
function stopDeal(){
 const job=dealJob;
 if(!job)return;
 dealJob=null;clearTimeout(job.label);
 for(const animation of job.animations)animation.cancel();
 stage='deck';
}
function finishDeal(job){
 if(!job||job!==dealJob)return;
 const single=job.single;stopDeal();stage='ready';
 beginTurns(single);
}
function startDeal(single){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate){
  stage='ready';beginTurns(single);return;
 }
 stage='dealing';render();
 const job=dealJob={single,animations:[]};
 job.label=setTimeout(()=>{
  if(dealJob===job){$('who').textContent='发牌中';$('prompt').textContent='正在发出 6 张棋盘牌…'}
 },935);
 job.animations=Array.from($('board').querySelectorAll('.dealPiece'),fly);
 Promise.allSettled(job.animations.map(a=>a.finished)).then(()=>finishDeal(job));
}
function beginTurns(single){
 if(stage==='dealing'){finishDeal(dealJob);return}
 if(atDeck()){startDeal(single);return}
 started=true;
 if(single&&!(human()&&(m.phase<2||Game.options(m.s,m.phase%2,ties).length))){next();return}
 playing=true;manualStep=single;render();schedule();
}
function cancelRoute(){
 selection='';route=[];render();
}
function hideActions(focus=false){
 if(selectedCard===null)return;
 const tile=$('tile'+selectedCard);
 selectedCard=null;$('cardMenu').hidden=true;
 $('prompt').textContent='玩家 '+AB(m.phase%2)+'，请点选要操作的牌。';
 if(tile){
  tile.classList.remove('selected');tile.setAttribute('aria-expanded','false');
  if(focus)tile.focus({preventScroll:true});
 }
}
function locateActions(){
 const id=selectedCard??($('routeMenu')?route[0]:null);
 if(id!=null&&$('tile'+id))positionCardMenu($('tile'+id),$('cardMenu'));
}
function positionCardMenu(tile,pop){
 const r=tile.getBoundingClientRect(),cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;
 const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
 const boxes=q=>Array.from(document.querySelectorAll(q),e=>e.getBoundingClientRect());
 const cards=boxes('#board .tile'),slots=boxes('#board .slot'),ui=boxes('#face,.player,.topbar,.dock');
 const w=pop.offsetWidth,h=pop.offsetHeight,gap=innerWidth<700?5:9;
 let best=Infinity;
 for(const side of [cx<innerWidth/2?-1:1,cx<innerWidth/2?1:-1]){
  const near=side===1?r.right+gap:r.left-gap-w;
  const outside=side===1?Math.max(...cards.map(c=>c.right))+gap:Math.min(...cards.map(c=>c.left))-gap-w;
  for(const x of [near,near-4*side,outside]){
  if(x<4||x+w>innerWidth-4)continue;
  for(const y of [cy-h/2,r.top,r.bottom-h,...cards.flatMap(c=>[c.top-h-6,c.bottom+6])]){
   const t=clamp(y,6,innerHeight-h-6);
   const overlap=c=>Math.max(0,Math.min(x+w,c.right+3)-Math.max(x,c.left-3))*Math.max(0,Math.min(t+h,c.bottom+3)-Math.max(t,c.top-3));
   const area=list=>list.reduce((n,c)=>n+overlap(c),0);
   const shift=Math.abs(t+h/2-cy);
   const cost=area(slots)*500+area(cards)*1.5+area(ui)*.03+shift+Math.max(0,shift-h/2+15)*14+Math.abs(x-near)*25;
   if(cost>=best)continue;
   best=cost;
   pop.style.left=x+'px';pop.style.top=t+'px';
   pop.classList.toggle('detached',Math.abs(x-near)>5);
   pop.dataset.side=side===1?'right':'left';
   pop.style.setProperty('--tip',clamp(cy-t,14,h-14)+'px');
  }
  }
 }
}
function openActions(i,keyboard){
 if(selectedCard===i){hideActions(true);return}
 hideActions();
 const pop=$('cardMenu'),s=m.s,c=s.cards[i],p=m.phase%2,n=c.stack.length;
 const legal=Game.legal(s).filter(a=>(a.type==='move'?a.from:a.at)===i);
 selectedCard=i;
 const tile=$('tile'+i);
 tile.classList.add('selected');tile.setAttribute('aria-expanded','true');
 pop.setAttribute('aria-label',Game.NAMES[i]+'牌，选择行动');
 $('prompt').textContent='玩家 '+AB(p)+' · '+Game.NAMES[i]+'牌 · '+(legal.length?'请选择行动':'无可用行动，请选择其他牌');
 const actions=[
  ['actFlip','flip',s.flipStreak[p]>=2?'仅能翻转':'翻到背面',!n?'没有底棋':c.stack[0]!==p?'底棋属对手':'已连翻两次'],
  ['actPlace','place','放一枚底棋',n?'此牌已有棋':'无场外棋'],
  ['actMove','move','走 '+n+' 步',!n?'没有棋子':c.stack[n-1]!==p?'顶棋属对手':'无可走路线']
 ];
 for(const [id,type,description,reason] of actions){
  const btn=$(id),action=legal.find(a=>a.type===type);
  btn.disabled=!action;
  const detail=btn.querySelector('small');detail.id=id+'Note';
  detail.textContent=action?description:reason;
  btn.setAttribute('aria-describedby',detail.id);
  btn.onclick=()=>{
   if(selectedCard!==i||!playing||!action)return;
   if(type==='move'){
    selectedCard=null;
    selection='move';route=[i];render();
    if(keyboard)$('board').querySelector('.tile.allowed')?.focus({preventScroll:true});
   }else {hideActions();next(action)}
  };
 }
 pop.hidden=false;locateActions();
 if(keyboard)pop.querySelector('button:enabled')?.focus({preventScroll:true});
}
document.addEventListener('pointerdown',e=>{
 if(selectedCard!==null&&!e.target.closest('#cardMenu,.tile'))hideActions();
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||$('modal').open)return;
 if(selectedCard!==null)hideActions(true);
 else if(playing&&!playback.frame&&selection==='move')cancelRoute();
});
document.addEventListener('focusin',e=>{
 if(selectedCard!==null&&!e.target.closest('#cardMenu,#tile'+selectedCard))hideActions();
});
window.addEventListener('resize',locateActions);
window.addEventListener('scroll',locateActions,{passive:true});

// The pile stays outside the 3D layer. Only the two already displayed faces are used.
function animateFlip(target,from,reverse,pace){
 const to=getComputedStyle(target).backgroundImage;
 if(from==='none'||to==='none'||from===to)return null;
 const layer=document.createElement('span');
 layer.className='turnLayer';layer.setAttribute('aria-hidden','true');
 for(const image of [from,to]){
  const side=document.createElement('span');
  side.style.backgroundImage=image;
  layer.append(side);
 }
 target.prepend(layer);target.classList.add('turning');
 const transform=(deg,scale)=>'perspective(850px) rotateY('+(reverse?-deg:deg)+'deg) scale('+scale+')';
 const animation=layer.animate([
  {transform:transform(0,1)},
  {transform:transform(90,1.045),offset:.5},
  {transform:transform(180,1)}
 ],{duration:480*pace,easing:'cubic-bezier(.36,.06,.34,1)',fill:'both'});
 return {animation,ghost:layer,target,cleanup:()=>target.classList.remove('turning')};
}

function showRoute(s){
 const start=route[0],stack=s.cards[start].stack,done=route.length>stack.length;
 $('tile'+start).classList.add('lifting');
 route.slice(1).forEach((id,i)=>{
  const slot=$('tile'+id).querySelectorAll('.slot')[id===start?0:s.cards[id].stack.length];
  slot.insertAdjacentHTML('beforeend','<span class="landing">'+stone(stack[i])+'<b>'+(i+1)+'</b></span>');
 });
 const pop=$('cardMenu');
 pop.hidden=false;
 pop.setAttribute('aria-label',Game.NAMES[start]+'牌，规划移动路径');
 const menu=document.createElement('div');
 menu.id='routeMenu';
 const cancel='<button id="routeCancel">取消移动</button>';
 menu.innerHTML=stack.length===1?cancel:
  '<button id="routeBack" aria-label="撤回上一个路径点">撤回落点</button>'+cancel+
  '<button id="routeGo" '+(done?'':'disabled')+'>确认移动</button>';
 pop.append(menu);
 $('routeCancel').onclick=cancelRoute;
 if(stack.length===1){if(!pop.style.left)locateActions();return}
 $('routeBack').disabled=route.length===1;
 $('routeBack').onclick=()=>{route.pop();render()};
 if(done)$('routeGo').onclick=()=>{
  const move=matching()[0];
  if(!move||playback.frame)return;
  document.querySelectorAll('.landing').forEach(el=>el.remove());
  $('tile'+start).classList.remove('lifting');
  next(move);
 };
 if(!pop.style.left)locateActions();
}
function announceEnd(match){
 function show(){
  if(match!==m||!m.end)return;
  if(playback.busy||playback.frame||$('modal').open||$('arena').hidden){setTimeout(show,180);return}
  const w=m.s.winner,win=m.end==='win';
  const title=!win?'本局未决':cfg.mode==='pve'?(cfg.styles[w]==='human'?'你赢了！':'对手获胜'):'玩家 '+AB(w)+' 获胜！';
  const d=document.createElement('dialog');d.id='matchResult';d.setAttribute('aria-label',title);
  d.innerHTML='<small>第 '+Math.ceil(m.s.actions/2)+' 回合 · 对局结束</small><h2>'+title+'</h2><div>'+stone(0)+' A　'+m.s.levels.join(' ∶ ')+'　B '+stone(1)+'</div><p>'+(win?'玩家 '+AB(w)+' 率先到达 3 分':endText[m.end])+'</p><button>查看棋盘</button> <button>再来一局</button>';
  document.body.append(d);d.onclose=()=>d.remove();
  d.querySelector('button').onclick=()=>d.close();
  d.lastElementChild.onclick=()=>{d.close();setup()};
  d.showModal();
 }
 setTimeout(show,300);
}
