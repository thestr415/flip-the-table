// The lesson plays through the ordinary card menus and engine, with scripted gold turns.
const Tour=(()=>{
 const key='wanfanju.tour.1';
 const read=()=>{try{return localStorage.getItem(key)}catch{return null}};
 function save(v){try{localStorage.setItem(key,String(v))}catch{}}
 const moves=[2,0,1,-1,[2,0],5,4,[5,4],2,5,-3,[4,3,0],null,null,[1,2],0];
 function play(i){
  const a=moves[i];
  next(a===null?null:Array.isArray(a)?{type:'move',from:a[0],path:a.slice(1)}:
    a<0?{type:'flip',at:-1-a}:{type:'place',at:a});
 }
 const info=(target,title,text)=>({target,title,text,info:true});
 const tap=(target,title,text,free=false)=>({target,title,text,free});
 const auto={auto:true,commit:true};
 const commit=(...args)=>({...tap(...args),commit:true});
 const opening=(title,text,art)=>({...info('#lessonArt',title,text),art});
 const threeWays='<div class="threeWays"><b>放置<small>占空牌</small></b><b>移动<small>抢顶棋</small></b><b>翻转<small>换数字</small></b></div>';
 const progress='<div class="race"><i>0</i>→<i>1</i>→<i>2</i>→<i>3</i></div>';
 const stack='<div class="stackArt"><div><em>1</em><span>顶棋</span><span>中间</span><span>底棋</span></div><b>→</b><strong>0 → 1 分</strong></div>';
 const boardStep=()=>steps.findIndex(s=>s.boardStart);

 const motion='<div class="walkDemo" role="img" aria-label="从左下搬两枚棋，先在右下放金棋，再到中央放蓝棋">'+
  '<svg viewBox="0 0 400 300"><path d="M80 214 H320 L200 75" stroke="#cc9e45" stroke-width="3" stroke-dasharray="6 4" fill="none"/></svg>'+
  [2,1,1].map(n=>'<div class="tile" data-face="'+n+'"></div>').join('')+
  '<span class="walkGold">'+stone(0)+'</span><span class="walkBlue">'+stone(1)+'</span>'+
  '<b>搬起两枚棋</b><b>① 右下放金棋</b><b>② 中央放蓝棋</b></div>';
 const steps=[
  {...info('#p1 .score','先到 3 分就赢','这是你的计分牌。蓝棋从 0 出发，沿线依次走到 1、2、3。想拿下一分，就要抢到对应数字牌的最上面。'),live:'score'},
  {...info('#lessonMenu','每次行动，三选一','点牌后，菜单会在牌旁展开。翻转能换数字，放置让新棋入场，移动能抢顶棋。每次只选一个行动。'),art:'menu'},
  opening('什么时候能得分？','结算时，1 号牌上叠满三枚，最上面是蓝棋。蓝方当前是 0 分，正好拿到第 1 分。','stack'),
  {...info('#board','先认识棋盘','六张竖牌各算一格。中央和外圈五格都相邻，外圈每格只连中央和两侧邻格。'),live:'board'},
  {...info('#face','左上角是回合牌','横牌不放棋子。双方各行动一次，回合牌就翻面。第 6 回合结束时首次结算，之后每两回合结算一次。'),live:'round'},
  opening('怎样移动？','顶棋的主人可以搬走整叠，几枚就走几步。每步走到相邻牌，先放下最底下一枚。不能进满牌，也不能立即折返。',motion),
  tap('[data-mode=pve]','现在来拿第 1 分','点「人机」。你用蓝棋，试着在第一次结算时拿到 1 分。'),
  {...info('[data-level=easy]','从简单难度开始','已为你选好简单难度。防御型 AI 先走，你执蓝棋后走。先看看对手怎么下，再试着拿到第 1 分。'),prepare:true},
  tap('#start','开始练习','这局棋盘和对手走法固定，不计入战绩。点「开始对局」。'),
  {...info('#p1 .track,#p1 .reserve','你是蓝方 B','右边是你的计分牌和场外棋子。你有 6 枚棋可用，计分的那枚不参加移动。'),boardStart:true},
  info('#phaseTop','这里看轮到谁','金棋 A 先走，蓝棋 B 后走。双方各走一次算一回合。'),
  info('#face,#round','第 6 回合结束时首次结算','之后每两回合结算一次。叠满三枚也要等到结算，先算 A，再算 B。'),
  auto,
  tap('#tile0','轮到你了','先点中央的 2，打开这张牌的行动菜单。'),
  commit('#actPlace','放置一枚蓝棋','点「放置」。只有整张牌都没有棋子时才能放。'),
  info('#tile0,#p1 .reserve','你有了第一枚底棋','场外还剩 5 枚。贴着牌面的棋叫底棋，谁的底棋谁能翻牌。'),
  auto,
  tap('#tile0','找一张 1','你得先拿到 1。点中央的 2，看看能不能翻面。'),
  commit('#actFlip','翻转','点「翻转」，牌会翻面，棋子的顺序不变。'),
  info('#tile0','翻到了 1','等到结算时，这里要叠满三枚，最上面一枚还得是你的。'),
  auto,
  info('#tile0','谁能动这叠棋？','金棋在顶，能搬走整叠。你的蓝棋在底，仍能翻这张牌。'),
  tap('#tile5','再放一枚','点左上的 2，准备从这里出发。'),
  commit('#actPlace','放置','点「放置」，把蓝棋放到左上。'),
  auto,
  tap('#tile5','试试移动','点左上的蓝棋。外圈的牌与左右邻牌、中央牌相邻。'),
  tap('#actMove','一枚走一步','点「移动」，棋盘会标出可以走到的地方。'),
  commit('#tile4','选一个落点','单枚棋点落点就会移动。点左下的 2，把蓝棋移到金棋上。'),
  info('#tile4','现在你在上面','顶棋是你的。下次移动时，你可以把下面的金棋一起带走。'),
  auto,
  tap('#tile5','自己试一次 · 放置','在一张没有棋子的 2 号牌上放置一枚蓝棋。先点牌，再选「放置」。',true),
  commit('#actPlace','自己试一次 · 放置','点「放置」，把一枚场外蓝棋放到这张 2 号牌上。',true),
  info('#face,#round','快到首次结算了','第 6 回合后手行动后首次结算。现在还差一回合。'),
  auto,
  tap('#tile4','把蓝棋送到中央','点左下的混色棋叠。这次我们要搬两枚。'),
  tap('#actMove','两枚走两步','选「移动」。每走一步，先留下最底下的一枚。'),
  tap('#tile3','第一步 · 先放金棋','点右下的 1。先把下面的金棋留在这里，第二步再去中央。'),
  tap('#tile0','第二步 · 再放蓝棋','金棋会留在右下。点中央的 1，预览蓝棋的位置。'),
  commit('#routeGo','确认移动','核对落点，先放金棋，再放蓝棋。点「确认移动」走完这两步。'),
  info('#who,#tile0','A 先结算','中央有三枚棋，但顶棋是蓝色。金棋这次不得分。'),
  auto,
  info('#tile0,#p1 .track','轮到蓝方结算','叠满三枚，顶棋是你的，牌面正好是 1。点一下，看分数怎么变。'),
  auto,
  info('#p1 .track,#tile0','你拿到第 1 分了','棋子各自回到场外，中央自动翻回 2。你接下来要拿的就是 2。'),
  info('#face','接下来每两回合结算','第 8、10、12 回合……都在后手行动后结算。'),
  auto,
  tap('#tile0','最后试一次 · 放置','在中央的 2 号牌上放置一枚蓝棋。先点牌，再选「放置」。',true),
  commit('#actPlace','最后试一次 · 放置','点「放置」，把一枚场外蓝棋放到中央。',true),
  {...info('#help','随时回顾规则','以后想复习走法，或临时查一下怎么得分，点右上角的「玩法」就能打开玩法速查。'),recap:true}
 ];
 let active=false,running=false,index=0,layer,formal,epoch=0,locked=false,showHint=false,past=false;
 const selector=()=>steps[index]?.target;
 function offer(){
  $('newForm').insertAdjacentHTML('afterbegin','<div id="learnLinks"><button type="button" id="readAtStart">图解回顾</button></div>');
  $('tutorialOpen').onclick=start;
  $('readAtStart').onclick=()=>reader('setup');
  $('modal').scrollTop=0;
 }
 function first(){
  const status=read();
  // Discard legacy step numbers while keeping the first-visit preference.
  if(status===null||/^\d+$/.test(status))save('seen');
  if(status===null)start();
 }
 function start(){
  active=true;running=false;past=false;
  $('modalBody').insertAdjacentHTML('beforeend','<div id="lessonArt"></div>');
  $('modal').classList.add('guided');$('modal').scrollTop=0;
  mount($('modal'));go(0);
 }
 function mount(parent){
  layer?.remove();
  layer=document.createElement('div');layer.id='tourLayer';
  layer.innerHTML='<svg id="veil" width="100%" height="100%" aria-hidden="true"></svg><button id="skipTour">跳过教学 →</button><aside id="coach" aria-live="polite"></aside>';
  parent.append(layer);shade([]);$('coach').hidden=true;
  $('skipTour').onclick=skip;
 }
 function begin(config){
  formal=config;running=true;locked=true;
  clearArt();$('modal').classList.remove('guided');$('modal').close();firstSetup=false;
  mount(document.body);document.body.classList.add('inLesson');
  reset({...formal,seed:11,source:'tutorial'});beginTurns(false);shade(bounds('#board'));
  const id=++epoch;
  wait(id,()=>go(boardStep()));
 }
 function wait(id,fn){
  if(id!==epoch)return;
  if(stage==='dealing'||playback.busy){setTimeout(()=>wait(id,fn),45);return}
  fn();
 }
 // Use the same layout and tile renderer without touching a game behind the dialog.
 let originalTable;
 function showTable(){
  if(originalTable)return;
  originalTable=$('tabletop');
  originalTable.replaceWith(originalTable.cloneNode(true));
  const view={s:Game.create(11),phase:0,end:null,highlight:[]};
  seat(0,view);seat(1,view);
  $('face').dataset.round='1';
  drawBoard([],view,true);
 }
 function restoreTable(){
  if(originalTable)$('tabletop').replaceWith(originalTable);
  originalTable=null;
 }
 function introArt(s){
  const art=$('lessonArt');
  $('modal').classList.toggle('lessonIntro',!!(s.live||s.art));
  $('modal').dataset.intro=s.live||'';
  art.replaceChildren();
  if(s.live||s.art)showTable();
  else restoreTable();
  if(s.art==='menu'){
   const menu=$('cardMenu').cloneNode(true);
   menu.querySelector('#routeMenu')?.remove();menu.id='lessonMenu';menu.hidden=false;menu.className='';menu.removeAttribute('style');
   [...menu.children].forEach((button,i)=>{
    button.removeAttribute('id');button.disabled=false;button.tabIndex=-1;
    button.removeAttribute('aria-describedby');
    const label=button.querySelector('small');
    label.removeAttribute('id');label.textContent=['换数字','占空牌','抢顶棋'][i];
   });
   art.append(menu);
   positionCardMenu($('tile0'),menu);
  }else if(s.art==='stack'){
   const card=$('board').querySelector('[data-face="1"]').cloneNode(true);
   card.removeAttribute('id');card.removeAttribute('style');card.setAttribute('aria-label','1 号牌，蓝色顶棋、金色中间棋、蓝色底棋');
   card.querySelectorAll('.slot').forEach((slot,i)=>{
    slot.innerHTML=stone(i===1?0:1);
    slot.insertAdjacentHTML('beforeend','<span class="pieceName">'+['底棋','中间','顶棋'][i]+'</span>');
   });
   art.innerHTML='<div class="scoreExample"><strong>0 → 1 分</strong></div>';
   art.firstChild.prepend(card);
  }else if(s.art)art.innerHTML=s.art;
 }
 function clearArt(){
  restoreTable();delete $('modal').dataset.intro;
  $('lessonArt')?.remove();$('modal').classList.remove('lessonIntro');
 }
 function cleanup(){
  clearArt();
  ++epoch;active=false;locked=false;past=false;running=false;layer?.remove();
  $('modal').classList.remove('guided');document.body.classList.remove('inLesson');
 }
 function skip(){
  const was=running;cleanup();save('skip');
  if(was){firstSetup=true;reset(formal);setup();$('newForm').prepareLesson()}
  else $('modal').scrollTop=0;
 }
 function go(i){
  const id=++epoch;index=i;locked=false;showHint=false;

  if(i>=steps.length){finish();return}
  const s=steps[i];layer.querySelector('.moveNote')?.remove();
  $('skipTour').hidden=!!s.recap;
  if(!running){
   if(s.prepare)$('newForm').prepareLesson();
   introArt(s);
   const img=$('lessonArt').querySelector('img');
   if(img)img.onload=()=>{if(id===epoch)draw()};
  }
  if(s.auto){
   locked=true;$('coach').hidden=true;
   const n=log.length;
   lightMove(n);
   setTimeout(()=>{
    if(id!==epoch)return;
    play(n);
    wait(id,()=>setTimeout(()=>{if(id===epoch)go(i+1)},moves[n]===null?550:1050));
   },180);
   return;
  }
  const target=document.querySelector(s.target);
  if(target){const r=target.getBoundingClientRect();if(r.top<44||r.bottom>innerHeight-10||!running)target.scrollIntoView({block:'center',behavior:'instant'})}
  draw();
 }
 function finish(openBook=false){
  cleanup();save('done');stopMatch();render();
  if(openBook){reader('finish');return}
  modal('你拿到第 1 分了','<div class="lessonDone"><p>放置、翻转、移动，你都试过了。正式对局从 0 开始，先到 3 分获胜。</p><button class="primary" id="realGame">开始正式对局</button><button id="againRead">回看教学</button><button id="toLobby">返回新对局</button></div>');
  firstSetup=true;$('close').hidden=true;
  $('realGame').onclick=()=>{firstSetup=false;$('modal').close();reset(formal);beginTurns(false)};
  $('againRead').onclick=()=>reader('finish');
  $('toLobby').onclick=()=>{reset(formal);setup();$('newForm').prepareLesson()};
 }

 function bounds(q){return [...document.querySelectorAll(q)].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect())}
 function shade(rects){
  const holes=rects.map(r=>'<rect x="'+(r.x-4)+'" y="'+(r.y-4)+'" width="'+(r.width+8)+'" height="'+(r.height+8)+'" rx="7"/>').join('');
  $('veil').innerHTML='<defs><mask id="windows"><rect width="100%" height="100%" fill="white"/><g fill="black">'+holes+'</g></mask></defs><rect width="100%" height="100%" fill="#060e20" opacity=".76" mask="url(#windows)"/><g fill="none" stroke="#ffdc89" stroke-width="2">'+holes+'</g>';
 }
 function lightMove(n){
  const a=moves[n],ids=Array.isArray(a)?a.map(i=>'#tile'+i):a===null?(n===12?['#who','#tile0']:['#tile0','#p1 .track','#p1 .reserve']):['#tile'+(a<0?-1-a:a)];
  shade(bounds(ids.join(',')));
  if(n%2===0&&a!==null){
   const action=Array.isArray(a)?'移动':a<0?'翻转':'放置';
   const at=Array.isArray(a)?Game.NAMES[a[0]]+' → '+Game.NAMES[a.at(-1)]:Game.NAMES[a<0?-1-a:a];
   layer.insertAdjacentHTML('beforeend','<div class="moveNote" role="status">对手执行了「'+action+'」 · '+at+'</div>');
  }
 }
 function draw(error){
  if(!active||locked)return;
  const s=steps[index],free=s.free&&!showHint;
  const preview=selection==='move'&&route.length>1&&!past;
  if(s.art==='menu')positionCardMenu($('tile0'),$('lessonMenu'));
  const rects=[...document.querySelectorAll(s.target+(preview?',.landing':''))].filter(e=>e.offsetWidth).map(el=>el.getBoundingClientRect());
  if(s.art==='menu')rects.push(...bounds('#tile0'));
  const box=$('coach'),veil=$('veil');
  if(!rects.length)return;
  box.style.maxWidth=s.live==='board'&&innerWidth>innerHeight?
   Math.max(142,Math.max(rects[0].left,innerWidth-rects[0].right)-26)+'px':'';
  shade(past?bounds('#board,#playArea,#phaseTop'):free?bounds(selectedCard===null?'#board':'#cardMenu'):rects);
  if(s.live==='score'){
   const card=rects[0],track=bounds('#p1 .track')[0],size=Math.min(34,Math.max(16,track.width*.12));
   const outside=innerWidth-track.right>size*1.65;
   const x=outside?track.right+size*1.1:track.left+track.width*.38;
   const marks=bounds('#p1 .point').map((r,i)=>{
    const y=r.top+r.height/2;
    return `<rect x="${r.x-2}" y="${r.y-2}" width="${r.width+4}" height="${r.height+4}" rx="5" fill="none" stroke="#ffcd55" stroke-width="2"/>
     <line x1="${outside?r.right+6:r.left-5}" y1="${y}" x2="${x+(outside?-1:1)*size*.48}" y2="${y}" stroke="#ffcf47" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 5"/>
     <text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="#ffda56" stroke="#14233e" stroke-width="3" paint-order="stroke">${i}</text>`;
   }).join('');
   veil.insertAdjacentHTML('beforeend','<g class="scoreMarks">'+marks+'</g>');
   if(outside)rects.push(new DOMRect(card.right,card.top,size*1.6,card.height));
  }
  box.hidden=false;
  box.innerHTML=past?'<b>回看练习</b><button id="resumeLesson">回到当前</button>':
   '<header><b>'+s.title+'</b><small>'+(running?'练习 · 第 '+Math.min(7,Math.floor(m.s.actions/2)+(m.phase<2?1:0))+' 回合':'新手教学')+'</small></header><div>'+s.text+'</div>'+(error?'<div class="coachReason">'+error+'</div>':'')+'<footer>'+
   (s.recap?'<button id="openQuick">查看速查</button>':preview?'<button id="retryPath">撤回路径点</button>':running&&log.length&&!selection&&selectedCard===null?'<button id="tourReview">上一步</button>':'')+
   (s.recap?'<button id="readOn">完成教学 ›</button>':s.info?'<button id="readOn">点击任意处继续 ›</button>':free?'<button id="tourHint">给我提示</button>':'<span>点击亮起的位置</span>')+'</footer>';
  const w=box.offsetWidth,h=box.offsetHeight,r=rects[0];
  const left=Math.min(...rects.map(r=>r.left)),right=Math.max(...rects.map(r=>r.right)),top=Math.min(...rects.map(r=>r.top)),bottom=Math.max(...rects.map(r=>r.bottom));
  const x=(r.left+r.right-w)/2,y=(r.top+r.bottom-h)/2;
  const options=[[right+18,y],[left-w-18,y],[x,bottom+16],[x,top-h-16],[10,50],[innerWidth-w-10,innerHeight-h-10],[innerWidth-w-10,50],[10,innerHeight-h-10]];
  const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
  let best=Infinity;
  for(const [a,b] of options){
   const l=clamp(a,8,innerWidth-w-8),t=clamp(b,48,innerHeight-h-8);
   const score=rects.reduce((v,k)=>v+Math.max(0,Math.min(l+w,k.right+9)-Math.max(l,k.left-9))*Math.max(0,Math.min(t+h,k.bottom+9)-Math.max(t,k.top-9)),0)+.01*(Math.abs(l-a)+Math.abs(t-b))+.02*Math.hypot(l-x,t-y);
   if(score<best){best=score;box.style.left=l+'px';box.style.top=t+'px'}
  }
  if(past){box.style.top='50px';box.style.left='10px'}
 }
 function intercept(e){
  if(!active)return;
  const el=e.target,click=e.type==='click',s=steps[index];
  if(el.closest('#skipTour'))return;
  const block=()=>{e.preventDefault();e.stopImmediatePropagation()};
  if(locked){block();return}
  if(s.recap){block();if(click)finish(!!el.closest('#help,#openQuick'));return}
  if(past){
   if(el.closest('#previous,#step,.backLive,#resumeLesson')){
    if(click){
     if(el.closest('#resumeLesson')){block();playback.latest();render()}
     setTimeout(()=>{if(!active)return;past=!!playback.frame;draw()},0)
    }
    return;
   }
   block();return;
  }
  if(el.closest('#retryPath,#routeBack:enabled')){
   block();if(click){route.pop();render();go(index-1)}return;
  }
  if(el.closest('#routeCancel')){
   block();if(click){cancelRoute();go(steps.slice(0,index).findLastIndex(step=>step.target==='#actMove')-1)}return;
  }
  if(el.closest('#tourReview,#tourHint')){
   block();if(!click)return;
   if(el.closest('#tourReview')){past=true;$('previous').click()}else showHint=true;
   draw();return;
  }
  const valid=el.closest(s.target);
  if(s.info||!valid){
   block();if(!click)return;
   if(s.info)go(index+1);
   else if(s.free){
    const tile=el.closest('#board .tile');
    if(!tile||s.target==='#actPlace')draw();
    else if(m.s.cards[Number(tile.id.slice(4))].stack.length)draw('这张牌上已经有棋子了，不能放置。');
    else draw(s.target==='#tile5'?'这里可以放，但这张牌的数字是 1。':'这次要选的是正中央那张牌。');
   }
   else if(s.target==='#tile3')draw('第一步会留下金棋，把中央留给蓝棋。');
   return;
  }
  if(!click)return;
  locked=true;$('coach').hidden=true;if(s.commit)lightMove(log.length);
  if(s.target==='#start')return; // form submission calls begin()
  const id=epoch;
  setTimeout(()=>wait(id,()=>go(index+1)),0);
 }
 for(const type of ['pointerdown','click'])window.addEventListener(type,intercept,true);
 window.addEventListener('keydown',e=>{
  if(!active)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();steps[index]?.recap?finish():skip();return}
  if(e.key==='Tab'||e.key==='Enter'||e.key===' '){
   e.preventDefault();e.stopImmediatePropagation();
   const items=[...document.querySelectorAll('#skipTour,#coach:not([hidden]) button'+(!locked&&!past&&!steps[index]?.info?','+selector():''))].filter(x=>x.offsetWidth);
   if(e.key==='Tab'){items[(items.indexOf(document.activeElement)+(e.shiftKey?-1:1)+items.length)%items.length]?.focus({preventScroll:true})}
   else (items.includes(document.activeElement)?document.activeElement:$('readOn')||document.querySelector(selector()))?.click();
  }
 },true);
 for(const name of ['scroll','resize'])window.addEventListener(name,()=>{if(active)requestAnimationFrame(()=>draw())},true);

 // Diagrams and full-board examples occupy separate frames.
 const pages=[
  ['玩法速查','', 'contents'],
  ['游戏目标','双方从 0 出发，争夺下一张得分牌的顶棋。按 1、2、3 逐级前进，先到 3 分获胜。','art',progress],
  ['每次行动，三选一','放置一枚场外棋，移动顶棋属于你的整叠棋，或翻转底棋属于你的牌。每次只能选一种。','art',threeWays],
  ['结算条件','看这张 1。叠满三枚、蓝棋在顶、蓝方正好需要 1，三个条件同时满足，蓝方才能得分。','art',stack],
  ['认识棋盘','每张牌是一格。中央与外圈五格都相邻，外圈每格只与中央和两侧邻格相邻。','pdf',3],
  ['对局界面','上方显示当前回合和行动玩家。左右两侧是双方的分数与场外棋子。每回合 A、B 各行动一次。','live','table'],
  ['放置','先点一张完全没有棋子的牌，再点「放置」。即使还有空框，只要牌上已经有棋，就不能放置。','live','place'],
  ['翻转','点底棋属于你的牌，选「翻转」。棋子顺序不变。自己连翻两次后，下次须放置或移动，除非都不可行。','live','flip'],
  ['谁能移动，谁能翻牌？','中央金棋在顶，金方可以搬走整叠，结算时也看顶棋。蓝棋在底，蓝方仍可改变牌面。','live','stack'],
  ['移动规则','拿几枚走几步，每步放下最底下一枚。不能进入满牌或立即折返。走三步可以绕回起点。','pdf',5],
  ['移动两枚棋','点左下的蓝色顶棋，选「移动」。先点右下留下金棋，再点中央。核对预览后点「确认移动」。','art',motion],
  ['结算时机','第一次结算在第 6 回合结束时，此后每两回合一次。平时叠满三枚，要等结算才生效。','pdf',6],
  ['先手 A 结算','中央虽然有一枚金棋，最上面却是蓝棋。金方这次不能用中央的牌得分。','live','a'],
  ['后手 B 结算','中央的 1 叠满三枚，蓝棋在顶。蓝方从 0 前进到 1。','live','b'],
  ['清棋与翻牌','生效后，三枚棋各自回到场外，中央自动翻成 2。蓝方下一步就要争 2。','live','result'],
  ['特殊结算','先处理负数和 0，最低退到 0。再按顺序结算正数，同一次结算可以连续前进。','pdf',7],
  ['同分牌怎么选？','这里有两张 1 可以得分。点一张虚线框中的牌，另一张保留。实线框中的负数牌会自动结算。','live','tie']
 ];
 function reader(origin='game'){
  const starting=origin!=='game';
  const savedForm=origin==='setup'?$('newForm'):null;
  const leave=()=>{if(origin==='setup')setup(savedForm);else if(origin==='finish')finish();else $('modal').close()};
  modal('图解回顾','<div id="guideBook"><div class="guideNav"><button id="leaveBook">返回</button><button id="contents">速查</button><button id="showPDF">原版规则书</button><button id="redo">新手教学</button></div><div class="film"><button id="slideBack" aria-label="上一页">‹</button><section id="slide" aria-live="polite"></section><button id="slideNext" aria-label="下一页">›</button></div><div id="slideBar"><div id="ticks"></div><b id="pageIndex"></b></div></div>');
  $('close').hidden=starting;
  const book=$('guideBook');let page=0;
  function show(n){
   page=Math.max(0,Math.min(n,pages.length-1));
   const [title,copy,kind,asset]=pages[page];
   const src=kind==='pdf'?'rules/page-'+asset+'.png':'guide/live-'+asset+'.png';
   const media=kind==='art'?'<div class="lessonDiagram">'+asset+'</div>':'<button class="frameImage" aria-label="放大图片"><img src="'+src+'" alt="'+title+'"></button>';
   $('contents').disabled=!page;
   $('slide').innerHTML=!page?
    '<section id="quick"><h3>玩法速查</h3><ol>'+
    '<li><button type="button" data-guide-page="1"><span>游戏目标</span><span aria-hidden="true">→</span></button><p>从 0 分开始，依次拿到 1、2、3 分。先到 3 分就赢。</p></li>'+
    '<li><button type="button" data-guide-page="2"><span>回合行动</span><span aria-hidden="true">→</span></button><p>每回合 A 先走，B 后走。每人从放置、移动、翻转中选一项。</p></li>'+
    '<li><button type="button" data-guide-page="3"><span>怎么得分</span><span aria-hidden="true">→</span></button><p>结算时，牌上叠满三枚棋，最上面是你的棋，牌面数字正好是你要拿的下一分，就能得分。</p></li>'+
    '</ol></section>':media+'<div class="caption"><h3>'+title+'</h3><p>'+copy+'</p></div>';
   for(const link of $('slide').querySelectorAll('[data-guide-page]')){
    link.onclick=()=>{show(Number(link.dataset.guidePage));$('contents').focus({preventScroll:true})};
   }
   $('pageIndex').textContent=(page+1)+' / '+pages.length;$('slideBack').disabled=!page;$('slideNext').disabled=page===pages.length-1;
   if(document.activeElement.disabled||!book.contains(document.activeElement))$(page===pages.length-1?'slideBack':'slideNext').focus({preventScroll:true});
   $('ticks').innerHTML=pages.map(([title],i)=>'<button aria-label="'+title+'" aria-current="'+(i===page)+'"></button>').join('');
   [...$('ticks').children].forEach((b,i)=>b.onclick=()=>show(i));
   for(const b of $('slide').querySelectorAll('.frameImage'))b.onclick=()=>{
    const z=document.createElement('dialog');z.id='guideZoom';z.innerHTML='<button>关闭 ×</button>';z.append(b.querySelector('img').cloneNode());document.body.append(z);z.showModal();z.onclick=()=>z.close();z.onclose=()=>z.remove()
   };
  }
  $('contents').onclick=()=>show(0);
  $('leaveBook').onclick=leave;
  $('showPDF').onclick=()=>{ruleBook();$('close').hidden=starting;$('modalBody').querySelector('.readGuide').onclick=()=>reader(origin)};
  $('redo').onclick=()=>{
   if(origin==='game'&&started&&!m.end&&!confirm('进入练习将结束当前对局，继续吗？'))return;
   if(!$('dataPage').hidden)$('dataBtn').click();
   setup();start();
  };
  $('slideBack').onclick=()=>show(page-1);$('slideNext').onclick=()=>show(page+1);
  book.onkeydown=e=>{if(e.key==='ArrowLeft')show(page-1);if(e.key==='ArrowRight')show(page+1)};
  let startX;
  book.ontouchstart=e=>{startX=e.touches[0].clientX};
  book.ontouchend=e=>{const dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>55)show(page+(dx<0?1:-1))};
  show(0);$('modal').scrollTop=0;$('leaveBook').focus();
 }
 const shown=new Set();
 function tip(){
  if(active||!playing||!liveMatch()||playback.frame||m.end||stage!=='ready'||read()!=='done')return;
  const p=m.phase%2;
  function once(id,copy){
   if(shown.has(id))return;
   try{if(localStorage.getItem(key+'.'+id))return;localStorage.setItem(key+'.'+id,'1')}catch{}
   shown.add(id);notify(copy);
  }
  if(selection==='move'&&m.s.cards[route[0]].stack.length>1)
   once('path','只能走相邻牌，不能进满牌或立即折返。走三步可以绕回起点。');
  else if(m.phase<2&&human()&&m.s.flipStreak[p]>=2&&Game.legal(m.s).some(a=>a.type!=='flip'))
   once('flip','你已连续翻牌两次，这次请放置或移动。');
  else if(m.phase>=2){
   const effects=Game.preview(m.s,p,ties,human());
   if(human()&&Game.options(m.s,p,ties).length)once('tie','多张牌能拿到同一分。点选其中一张结算，另一张保留。');
   else if(effects.some(e=>e.value<=0))once('minus','负数和 0 先结算，最低退到 0 分。0 不扣分，也会清棋翻面。');
   else if(effects.filter(e=>e.value>0).length>1)once('chain','满足连续的得分点时，一次结算可以连升几级。');
  }
 }
 return {first,offer,begin,reader,tip,get running(){return running},get active(){return active}};
})();
