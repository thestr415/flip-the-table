const $=id=>document.getElementById(id);

const music=(()=>{
 const track=$('bgm'), button=$('musicToggle'), key='wanfanju.music';
 const path=button.querySelector('path'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let volume=25, muted=false, waiting=false, playing=false, frame=0;
 try{
  const saved=JSON.parse(localStorage.getItem(key));
  if(saved?.volume>0&&saved.volume<=100&&Number.isInteger(saved.volume)){
   volume=saved.volume;
  }
 }catch{}
 function draw(time){
  const animate=playing&&!track.paused&&!muted&&!document.hidden&&!reduce.matches;
  const height=muted?0:5.4;
  const phase=animate?time*.005:0;
  let d='M';
  for(let x=0;x<=20;x++)d+=(x+2)+' '+(12-height*Math.sin(x*Math.PI/10+phase)).toFixed(2)+' ';
  path.setAttribute('d',d);
  frame=animate?requestAnimationFrame(draw):0;
 }
 function update(){
  const on=!track.paused;
  button.setAttribute('aria-pressed',String(on));
  button.setAttribute('aria-label',on?'关闭背景音乐':waiting?'点击页面即可播放背景音乐':'开启背景音乐');
  cancelAnimationFrame(frame);draw(performance.now());
 }
 function sync(){
  track.volume=volume/100;
  if(muted||document.hidden){track.autoplay=false;track.pause();update();return}
  if(track.paused){
   waiting=false;
   track.play().catch(error=>{
    if(error.name==='AbortError'||muted||document.hidden)return;
    if(error.name==='NotAllowedError')waiting=true;
    else{muted=true;notify('音乐未能播放，可点右上角的音量图标重新开启。')}
    update();
   });
  }
  update();
 }
 function set(value){
  muted=value===0;
  if(!muted)volume=value;
  try{localStorage.setItem(key,JSON.stringify({volume}))}catch{}
  sync();
 }
 button.onclick=()=>set(track.paused?volume:0);
 function unlock(e){
  if(waiting&&!muted&&!button.contains(e.target))sync();
 }
 track.addEventListener('playing',()=>{waiting=false;playing=true;update()});
 for(const event of ['waiting','pause','ended','error']){
  track.addEventListener(event,()=>{playing=false;update()});
 }
 window.addEventListener('pageshow',sync);
 window.addEventListener('pointerup',unlock,true);
 window.addEventListener('pointerdown',unlock,true);
 window.addEventListener('click',unlock,true);
 window.addEventListener('keydown',unlock,true);
 document.addEventListener('visibilitychange',sync);
 reduce.addEventListener('change',update);
 sync();
 return {set,level:()=>muted?0:volume};
})();

// Native modal dialogs make everything outside them inert. Keep the actual
// navigation inside the dialog while selecting a mode, without moving the board.
const header=document.querySelector('header.topbar');
const spacer=document.createElement('div');
spacer.className='topbar';
spacer.setAttribute('aria-hidden','true');
function placeHeader(){
 const dialog=$('modal');
 const lobby=dialog.open&&dialog.classList.contains('matchSetup')&&!dialog.classList.contains('guided');
 if(lobby&&!dialog.contains(header)){
  header.replaceWith(spacer);
  dialog.prepend(header);
 }else if(!lobby&&dialog.contains(header)){
  spacer.replaceWith(header);
 }
}
new MutationObserver(placeHeader).observe($('modal'),{attributeFilter:['class','open']});

let demo=false,manualStep=false;
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const visibleStyles=(selected,aiOnly=false)=>Object.entries(STYLES).filter(([k])=>!aiOnly||k!=='human').map(([k,v])=>'<option value="'+k+'" '+(k===selected?'selected':'')+'>'+(k==='human'?'真人操作':'AI · '+v)+'</option>').join('');
let records=[],database=null,saveError=false;
let toastId;
function notify(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastId);toastId=setTimeout(()=>$('toast').hidden=true,3600)}
const ready=new Promise(resolve=>{
 function fail(){saveError=true;resolve();}
 try{const req=indexedDB.open('wanfanju-sim-v3',1);req.onupgradeneeded=()=>req.result.createObjectStore('matches',{keyPath:'id'});req.onerror=fail;req.onsuccess=()=>{database=req.result;const r=database.transaction('matches').objectStore('matches').getAll();r.onsuccess=()=>{records=r.result.filter(Stats.valid);resolve()};r.onerror=fail;};}catch{fail()}
});
async function save(matches){
 await ready;
 const ids=new Set(records.map(r=>r.id)),incoming=matches.filter(r=>{if(ids.has(r.id)||!Stats.valid(r))return false;ids.add(r.id);return true});
 records.push(...incoming);
 if(database&&incoming.length)try{const t=database.transaction('matches','readwrite');const store=t.objectStore('matches');incoming.forEach(r=>store.put(r));t.onabort=()=>{saveError=true;notify('浏览器未能保存，请在数据页备份记录。')}}catch{saveError=true}
 if(saveError&&incoming.length)notify('记录只保留在当前页面，请在数据页备份。');
 return incoming.length;
}
function download(obj,name){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200)}
let cfg={styles:['human','human'],mode:'pvp',think:0,seed:4,source:'live'},m,playing=false,started=false,clock=0,spent=0,timer=null,selection='',route=[],ties=[],message='',highlight=[],log=[],batch=null;
const playback=createPlayback(liveMatch,animateFlip);
const human=()=>cfg.styles[m.phase%2]==='human';
const now=()=>performance.now();
const randomSeed=()=>Math.floor(1+Math.random()*9999999);
function stopClock(){if(clock){spent+=(now()-clock)/1000;clock=0;}}
function stopMatch(){playback.cancel();playing=false;manualStep=false;clearTurn();stopClock();hideActions();stopDeal()}
function pause(){if(!liveMatch())stopMatch()}
function runClock(){if(playing&&!m.end&&human()&&m.phase<2&&!clock)clock=now()}
function reset(config,fixed=true){
 stopMatch();undoPoint=null;playback.reset();cfg=config;fixedLayout=fixed;m=newMatch(cfg);stage=cfg.styles.includes('human')?'deck':'ready';
 selection='';route=[];ties=[];message='';highlight=[];log=[];started=false;spent=0;render();
}
function next(a){
 if(playback.frame&&(!liveMatch()||a))return;
 if(m.end||stage!=='ready')return;
 const s=m.s,p=m.phase%2,resolving=m.phase>=2,round=resolving?s.actions/2:Math.floor(s.actions/2)+1;
 if(!resolving&&!a){
  if(human())return;
  a=Game.decide(Game.observation(s),m.visits,cfg.styles[p],cfg.difficulty).action;
 }
 if(resolving&&human()&&Game.options(s,p,ties).length)return;
 clearTurn();stopClock();started=true;
 if(!resolving&&human())saveUndo();
 const sec=resolving?0:human()?spent:cfg.think;
 const before=playback.capture();
 before.step=log.at(-1);
 const animate=playback.frame||$('arena').hidden?null:playback.prepare(a,before,p);
 if(playback.frame)playback.cancel();
 const events=advance(m,a,sec,ties);
 playback.remember(before);
 highlight=resolving?events.map(e=>e.card):a.type==='move'?[a.from,...a.path]:[a.at];
 message=resolving?AB(p)+' 结算 · '+(events.map(e=>Game.NAMES[e.card]+' '+e.value+'（'+e.before+' → '+e.after+' 分）').join('，')||'没有生效的牌'):Game.describe(a,p);
 if(!resolving&&a.type==='flip')message+='，翻到 '+m.s.cards[a.at].pair[m.s.cards[a.at].side];
 log.push({round,actor:AB(p),action:resolving?'结算':a,events,seconds:sec,text:message,levels:[...m.s.levels]});
 selection='';route=[];ties=[];spent=0;
 if(m.end){stopMatch();undoPoint=null;if($('confirmUndo')&&$('modal').open)$('modal').close();if(!Tour.running){m.record=Stats.finish(m.tracker,m.s,m.end);save([m.record])}}
 if(m.end&&!Tour.running)announceEnd(m);
 if(manualStep)pause();
 render();
 if(resolving&&!playback.frame&&!$('arena').hidden&&animateScore(p,events))return;
 if(!animate?.())schedule();
}
function animateScore(p,events){
 const changes=events.filter(e=>e.before!==e.after);
 if(!changes.length||!Element.prototype.animate)return false;
 const speed=Number($('speed').value);
 if(!liveMatch()&&playing&&speed===20)return false;
 const track=$('p'+p).querySelector('.track'),target=track.querySelector('.stone');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const levels=[changes[0].before];
 for(const {before,after} of changes){
  const step=Math.sign(after-before);
  for(let n=before;n!==after;n+=step)levels.push(n+step);
 }
 const points=[...track.querySelectorAll('.dot')].map(dot=>dot.getBoundingClientRect());
 const end=points[levels.at(-1)];
 const ghost=target.cloneNode(true);
 ghost.classList.add('scoreFlight');
 ghost.setAttribute('aria-hidden','true');
 const color=p?'#00b4f2':'#ffd16b';
 const frames=[];
 const duration=Tour.running?900:liveMatch()||speed<0?720:Math.min(720,Math.max(160,speed*.8));
 const travel=(levels.length-1)*.72,total=travel+.28;
 function mark(n,t,scale,glow){
  const pt=points[n];
  frames.push({offset:t/total,transform:'translate('+(pt.left-end.left)+'px,'+(pt.top-end.top)+'px) scale('+scale+')',
   boxShadow:'0 0 0 1px white,0 0 '+glow+'px '+color+',0 0 '+glow*2+'px '+color,easing:'ease-in-out'});
 }
 levels.forEach((n,i)=>{
  mark(n,i*.72,i?1.38:1, i?13:3);
  if(i<levels.length-1)mark(n,i*.72+.14,1.23,9);
 });
 mark(levels.at(-1),total,1,0);
 target.after(ghost);target.style.visibility='hidden';
 const animation=ghost.animate(reduced?frames.slice(-2).map(({boxShadow})=>({boxShadow})):frames,
   {duration:reduced?240:duration*total,fill:'both'});
 return playback.runFlight([{target,ghost,animation}]);
}
function seat(p,view){
 const s=view.s,active=view.end==='win'?s.winner===p:!view.end&&view.phase%2===p;
 const style=cfg.styles[p],name=style==='human'?'真人操作':'AI · '+(cfg.mode==='pve'?levelText()+' · ':'')+STYLES[style];
 const el=$('p'+p);el.classList.toggle('on',active);
 el.innerHTML='<div class="seat">'+stone(p)+'玩家 '+AB(p)+'<small>'+(p?'后手':'先手')+'</small></div><div class="seatLabel">'+name+'</div><div class="score"><div class="scoreHead">计分牌<strong>'+s.levels[p]+' 分</strong></div><div class="track" role="img" aria-label="当前 '+s.levels[p]+' 分">'+[0,1,2,3].map(x=>'<div class="point">'+x+'<div class="dot">'+(s.levels[p]===x?stone(p):'')+'</div></div>').join('')+'</div></div><div class="reserveLabel">场外棋子 <b>'+s.reserve[p]+' / 6</b></div><div class="reserve" aria-label="场外 '+s.reserve[p]+' 枚">'+Array.from({length:6},(_,i)=>'<div class="pocket">'+(i<s.reserve[p]?stone(p):'')+'</div>').join('')+'</div>';
}
function drawBoard(allowed,view,example=false){
 const el=$('board'),face=$('face');el.dataset.stage=example?'ready':stage;
 if(!example&&stage!=='ready'){drawDeck(el);el.append(face);return}
 const interactive=!example&&playing&&!playback.frame&&human()&&m.phase<2&&!m.end&&!selection;
 el.innerHTML=net();el.append(face);
 const s=view.s;
 const reviewing=example||!!playback.frame;
 const settling=view.phase>=2&&!view.end, actor=view.phase%2;
 const pending=settling&&!reviewing?Game.preview(s,actor,ties,cfg.styles[actor]==='human'):[];
 const recent=!reviewing&&!selection&&log.at(-1)?.events||[];
 s.cards.forEach((c,i)=>{
  const val=c.pair[c.side],b=document.createElement('button');b.type='button';b.id='tile'+i;
  b.className='tile'+(val<0?' neg':'')+(allowed.includes(i)?' allowed':'')+(!reviewing&&(route.includes(i)||ties.includes(i))?' picked':'')+((reviewing||!selection)&&(reviewing?view.highlight:highlight).includes(i)?' hit':'');
  b.style.left=XY[i][0]+'%';b.style.top=XY[i][1]+'%';
  const name=Game.NAMES[i]+'，牌面 '+val+'，'+(c.stack.length?'从底到顶 '+c.stack.map(AB).join('、'):'整张牌没有棋子');
  const clickable=interactive||allowed.includes(i);
  b.setAttribute('aria-label',name);b.title=name;b.setAttribute('aria-disabled',String(!clickable));b.tabIndex=clickable?0:-1;
  b.dataset.face=val; b.innerHTML='<div class="pile">'+[0,1,2].map(j=>'<div class="slot '+(j===c.stack.length-1?'top':'')+'" style="--y:'+(61.8-j*11.8)+'%">'+(j<c.stack.length?stone(c.stack[j]):'')+'</div>').join('')+'</div>';
  const option=settling&&allowed.includes(i);
  const active=pending.find(e=>e.card===i),done=recent.find(e=>e.card===i);
  if(option||active||done){
   const event=active||done;
   const label=option?'点选结算':active?'结算中':'已结算 '+done.value;
   b.classList.remove('hit');
   b.classList.add(option?'chooseSettle':active?'settling':'settled');
   b.style.setProperty('--actor',(option?actor:event.player)?'var(--b)':'var(--a)');
   b.insertAdjacentHTML('beforeend','<span class="settleTag">'+label+'</span>');
   b.title=name+'，'+label;b.setAttribute('aria-label',b.title);
  }
  if(interactive){
   b.classList.add('interactive');b.setAttribute('aria-controls','cardMenu');b.setAttribute('aria-expanded','false');
   b.onclick=e=>openActions(i,e.detail===0);
  }else if(clickable)b.onclick=()=>pick(i);
  el.append(b);
 });
 if(!reviewing&&route.length>1){
  const pts=route.map(i=>XY[i][0]*10+','+XY[i][1]*8.62).join(' ');
  el.insertAdjacentHTML('beforeend','<svg class="trail" viewBox="0 0 1000 862"><polyline points="'+pts+'" stroke="var(--tone)" fill="none" stroke-width="6" stroke-dasharray="11 9"/></svg>');
 }
}
function matching(){return Game.legal(m.s).filter(a=>a.type==='move'&&route.every((n,i)=>[a.from,...a.path][i]===n))}
function pick(i){
 if(!playing||!human()||playback.frame)return;
 if(m.phase>=2){ties.push(i);if(Game.options(m.s,m.phase%2,ties).length)render();else next();return}
 if(selection==='move'){
  route.push(i);
  if(m.s.cards[route[0]].stack.length===1){
   $('tile'+route[0]).classList.remove('lifting');
   next(matching()[0]);
  }else render();
  return;
 }
}
function choice(text,fn,active=false,disabled=false){const b=document.createElement('button');b.textContent=text;b.onclick=fn;b.disabled=disabled;if(active)b.className='chosen';$('choices').append(b)}
function render(){
 hideActions();
 // A replay frame shows the result of the logged step, before the next turn.
 const frame=playback.frame,step=frame?.step;
 const view=step?{...frame,phase:(step.action==='结算'?2:0)+(step.actor==='B'?1:0)}:frame||m;
 const s=view.s,p=view.phase%2,phase=view.phase,round=step?.round??((phase>=2||view.end)?Math.ceil(s.actions/2):Math.floor(s.actions/2)+1);
 $('face').dataset.round=round%2?1:2;$('face').textContent='';$('face').setAttribute('aria-label','回合牌 '+$('face').dataset.round+' 面');$('round').textContent='第 '+round+' 回合';
 $('due').textContent=view.end?'对局结束':round<5?'第 6 回合后首次结算':round%2?'下回合后结算':'本回合后手玩家行动后结算';
 $('who').textContent=view.end?(view.end==='win'?'玩家 '+AB(s.winner)+' 获胜':'本局未决'):'玩家 '+AB(p)+(phase>=2?' 结算':' 行动');
 document.body.style.setProperty('--tone',(view.end==='win'?s.winner:p)?'var(--b)':'var(--a)');
 seat(0,view);seat(1,view);
 const hand=playing&&!playback.frame&&human()&&!view.end,ask=phase>=2&&hand?Game.options(s,p,ties):[];
 let allowed=[],note=message||'双方轮流行动，按 1 → 2 → 3 得分。先到 3 分获胜。';
 $('choices').innerHTML='';
 $('playArea').classList.toggle('moving',hand&&selection==='move');
 if(stage!=='ready'){
  $('who').textContent=atDeck()?'准备开局':'洗牌中';
  note=atDeck()?'点击底部牌堆或「开始对局」洗牌发牌。':'正在洗牌…';
 }else if(hand&&phase<2){
  if(selection==='move'){
   const stack=s.cards[route[0]].stack,done=route.length>stack.length;
   allowed=done?[]:matching().map(a=>a.path[route.length-1]);
   note=stack.length===1?'点亮起的相邻牌，直接移动。':done?'核对落点后，点「确认移动」。':'请选择第 '+route.length+' 个落点，共 '+stack.length+' 步。';
  }else note='玩家 '+AB(p)+'，请点选要操作的牌。';
 }else if(ask.length){allowed=ask;note='玩家 '+AB(p)+'，请从圈出的同分牌中选择一张结算'}
 if(view.end){note=(view.end==='win'?'玩家 '+AB(s.winner)+' 获胜':endText[view.end]+'，未判胜负')+'　'+s.levels.join(' ∶ ')+'　·　'+message;if(m.record)choice('导出本局 JSON',exportLog)}
 $('choices').hidden=!$('choices').children.length;$('prompt').textContent=note;drawBoard(allowed,view);
 $('play').innerHTML=stage==='dealing'?icon('step')+'跳过动画':icon(playing?'pause':'play')+(view.end?'再来一局':playing?'暂停':started?'继续':'开始对局');
 $('step').disabled=!!view.end||stage==='dealing';
 $('step').title='推进一次行动或一位玩家的结算';
 playback.controls();matchControls();Tour.tip();
 if($('routeMenu')){ $('routeMenu').remove();if(!hand||selection!=='move')$('cardMenu').hidden=true }
 if(hand&&selection==='move')showRoute(s);

}
function exportLog(){exportRecords([m.record],'本局-'+cfg.seed,{config:cfg,steps:log,state:Game.observation(m.s),reason:m.end})}
$('play').onclick=()=>{
 if(stage==='dealing'){finishDeal(dealJob);return}
 if(liveMatch()){if(m.end)setup();return}
 if(playback.frame){playback.latest();if(m.end){render();return}}else playback.cancel();
 if(m.end){setup();return}
 if(playing){pause();render()}else beginTurns(false);
};
$('step').onclick=()=>{if(playback.frame){playback.forward();return}if(!liveMatch()){pause();beginTurns(true)}};
$('speed').onchange=()=>{if(!liveMatch()){clearTurn();schedule()}};
$('undo').onclick=askUndo;
const requiredModal=()=>firstSetup&&$('dataPage').hidden;
$('close').onclick=()=>{if(!requiredModal())$('modal').close()};
$('modal').oncancel=e=>{if(requiredModal())e.preventDefault()};
$('modal').onclick=e=>{
 if(!requiredModal()&&e.target===$('modal')){
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
 }
};
const input=(id,label,value,min,max)=>'<label>'+label+'<input id="'+id+'" type="number" required value="'+value+'" min="'+min+'" max="'+max+'"></label>';
const seedField=(v)=>input('newSeed','布局编号',v,1,99999999);
const thinkField=()=>input('think','AI 每步估算时间（秒）',cfg.mode==='ava'?cfg.think:15,1,300);
$('reset').onclick=setup;$('settings').onclick=settings;
function ruleBook(){
 modal('玩翻局 · 规则书','<div class="readerTools"><button id="bookPrev">上一页</button><b id="pageNo" aria-live="polite"></b><button id="bookNext">下一页</button><a href="rules/rulebook.pdf" target="_blank" rel="noopener">打开原 PDF ↗</a></div><div id="pageView"><img id="bookPage"></div><div class="ruleUpdate">试玩补充 · 自己连翻两次后，下次须放置或移动，除非两者都不可行。对手行动和结算翻面不影响计数。</div>');
 $('modalBody').insertAdjacentHTML('afterbegin','<button class="readGuide">查看图解操作</button>');
 $('modalBody').querySelector('.readGuide').onclick=()=>Tour.reader();
 let page=1;
 function show(n){
  page=Math.max(1,Math.min(8,n));
  $('bookPage').src='rules/page-'+page+'.png';
  $('bookPage').alt='玩翻局规则书第 '+page+' 页';
  $('pageNo').textContent=page+' / 8';
  $('bookPrev').disabled=page===1;$('bookNext').disabled=page===8;
  $('pageView').scrollTo(0,0);$('bookPage').classList.remove('zoom');
 }
 $('bookPrev').onclick=()=>show(page-1);$('bookNext').onclick=()=>show(page+1);
 $('bookPage').onclick=()=>$('bookPage').classList.toggle('zoom');
 show(1);$('modal').scrollTop=0;
};
$('modal').addEventListener('keydown',e=>{
 if(!$('bookPage'))return;
 if(e.key==='ArrowLeft')$('bookPrev').click();
 if(e.key==='ArrowRight')$('bookNext').click();
});
$('backup').insertAdjacentHTML('beforebegin','<button id="demo">查看 210 局样本</button>');
$('demo').onclick=()=>{demo=!demo;showRecords()};
function showRecords(){
 $('dbNote').textContent=demo?'旧规则只读样本（不限连续翻转）· 布局 4–8，每个布局交换先后手共 42 局，每步按 15 秒估算。':(saveError?'当前为临时存储，请备份记录。':'保存在此浏览器，换设备或移动文件前请备份。')+' 共 '+records.length+' 局。';
 $('demo').textContent=demo?'回到我的记录':'查看 210 局样本';
 $('backup').hidden=$('restore').hidden=$('batchBtn').hidden=demo;
 $('backup').disabled=!records.length;
 if(!demo)$('dbNote').textContent+=' 分享或换设备请导出 JSON，CSV 表格仅供查看。';
 Stats.render($('stats'),demo?examples:records,demo?null:exportRecords);
}
let lobbyForm=null;
$('dataBtn').onclick=async()=>{
 if($('modal').open&&$('newForm')){
  lobbyForm=$('newForm');
  $('modal').close();
 }
 if(!liveMatch()){pause();render()}else hideActions();const data=$('dataPage').hidden;$('arena').hidden=data;$('phaseTop').hidden=data;$('dataPage').hidden=!data;$('dataBtn').innerHTML=icon(data?'back':'chart')+(data?'返回棋盘':'数据');window.scrollTo(0,0);
 if(data){await ready;showRecords()}
 else if(lobbyForm){setup(lobbyForm);lobbyForm=null}
 else{render();schedule()}
};
function exportRecords(rows,label,extra={}){
 if(!rows.length)return;
 download({...extra,format:'wanfanju-v3',records:rows},'玩翻局-'+label+'-'+rows.length+'局-'+Date.now()+'.json');
}
$('backup').onclick=()=>exportRecords(records,'全部记录');
$('restore').onclick=()=>$('upload').click();
$('upload').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 e.target.value='';
 if(/\.csv$/i.test(f.name)){notify('CSV 只供查看。请回到原浏览器，点击「导出全部 JSON」。');return}
 try{const data=JSON.parse(await f.text());if(data.format!=='wanfanju-v3'||!Array.isArray(data.records)||!data.records.every(Stats.valid))throw Error();const count=await save(data.records);showRecords();notify('新增 '+count+' 局，重复记录已跳过')}catch{notify('请选择「导出全部 JSON」「导出筛选结果 JSON」「导出本局 JSON」或旧版统计备份文件')}e.target.value=''};
$('batchBtn').onclick=()=>{
 modal('批量模拟','<form class="form" id="batchForm"><label>对阵方式<select id="method"><option value="swap">指定两种风格，同布局互换先后手</option><option value="single">指定两种风格，固定先后手</option><option value="league">七种风格循环赛，每个布局 42 局</option></select></label><div class="row" id="teams">'+[0,1].map(i=>'<label>玩家 '+AB(i)+'<select id="team'+i+'">'+visibleStyles(cfg.styles[i]==='human'?(i?'guard':'rush'):cfg.styles[i],true)+'</select></label>').join('')+'</div><div class="row">'+seedField(cfg.seed)+input('boards','连续布局数',3,1,50)+'</div>'+thinkField()+'<p>从起始编号依次增加。相同布局和风格的模拟可重复，重复运行会另记一局。AI 时间只影响时长估算。</p><button id="goBatch" class="primary"></button></form>');
 const refresh=()=>{const league=$('method').value==='league';$('teams').hidden=league;$('boards').max=league?5:50;if(league&&+$('boards').value>5)$('boards').value=5;$('goBatch').textContent='模拟 '+({single:1,swap:2,league:42}[$('method').value]*+$('boards').value)+' 局'};
 $('method').onchange=refresh;$('boards').oninput=refresh;refresh();
 $('batchForm').onsubmit=e=>{e.preventDefault();const jobs=[],pair=[$('team0').value,$('team1').value],how=$('method').value;
 for(let i=0;i<+$('boards').value;i++){
  const add=styles=>jobs.push({seed:+$('newSeed').value+i,think:+$('think').value,styles,source:'batch'});
  if(how==='league'){for(const a of AI)for(const b of AI)if(a!==b)add([a,b])}
  else{add(pair);if(how==='swap')add([...pair].reverse())}
 }
 $('modal').close();batchRun(jobs)};
};
function batchRun(jobs){
 const src=[createGame,createStats,newMatch,advance,simulate].map(f=>f.toString()).join('\n')+
  '\nconst Game=createGame(),Stats=createStats();onmessage=e=>{for(const config of e.data)postMessage(simulate(config))};';
 const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));const w=new Worker(url);batch=w;URL.revokeObjectURL(url);let n=0;
 $('batchStatus').hidden=false;$('batchBtn').disabled=true;$('progress').max=jobs.length;$('progress').value=0;$('batchText').textContent='正在模拟 0 / '+jobs.length;
 function end(text){w.terminate();batch=null;$('batchStatus').hidden=true;$('batchBtn').disabled=false;showRecords();notify(text+'，已保存 '+n+' 局')}
 w.onmessage=async e=>{if(batch!==w)return;const added=await save([e.data]);if(!added){end('记录格式异常');return}n++;$('progress').value=n;$('batchText').textContent='正在模拟 '+n+' / '+jobs.length;if(n===jobs.length)end('模拟完成')};
 w.onerror=()=>end('模拟中断');$('cancelBatch').onclick=()=>end('已停止');w.postMessage(jobs);
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&!liveMatch()&&playing){pause();render()}
 else if(!document.hidden&&liveMatch()&&playing)schedule();
});
reset(cfg,false);
$('help').onclick=()=>Tour.reader($('modal').open&&$('newForm')?'setup':'game');
async function openLobby(){
 const splash=$('splash');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const image=splash.querySelector('img');
 const arena=$('arena'),bar=document.querySelector('.topbar');
 arena.inert=bar.inert=true;
 const ready=Promise.all([image.decode().catch(()=>image.parentElement.hidden=true),document.fonts.ready]);
 await Promise.all([Promise.race([ready,delay(4000)]),delay(reduced?0:1400)]);
 arena.inert=bar.inert=false;
 setup();
 Tour.first();
 // Keep the fade above the native setup dialog and the first-visit guide.
 if(!reduced&&splash.showPopover){
  splash.popover='manual';
  splash.showPopover();
  splash.getBoundingClientRect();
  splash.classList.add('ready');
  await delay(360);
 }
 splash.remove();
}
openLobby();
