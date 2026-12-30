const levels={easy:'简单',medium:'中等',hard:'困难'};
const modes={pvp:'人人对局',pve:'人机对局',ava:'机机对局'};
const tips={easy:'强烈建议新手先体验简单模式！更关注眼前的得分机会，偶尔会漏掉对手的威胁。',medium:'会预判对手的下一步，兼顾抢分和防守。',hard:'会推演双方接下来的几步，提前防守和布局。作者自己还没赢过这个难度 😭 诚邀品鉴和挑战！'};
const liveMatch=()=>cfg.mode!=='ava';
const levelText=()=>levels[cfg.difficulty]||'';
let deadline=0,undoPoint=null,firstSetup=true;
function clearTurn(){
 clearTimeout(timer);timer=null;deadline=0;
 $('countdown').hidden=true;
}
function showWait(){
 const bar=$('countdown');
 if(!deadline||cfg.mode!=='pve'||m.phase>=2||human()){bar.hidden=true;return}
 const ms=Math.max(0,deadline-now());
 bar.hidden=false;
 bar.textContent='AI '+AB(m.phase%2)+' 思考中 · '+Math.ceil(ms/1000)+' 秒';
 bar.style.setProperty('--remaining',Math.min(100,100*ms/(1000*cfg.think))+'%');
}
function schedule(){
 if(Tour.running)return;
 if(!playing||m.end||stage!=='ready')return;
 if(!liveMatch()&&playback.frame)return;
 if(playback.busy&&!playback.frame&&!deadline)return;
 if(human()&&(m.phase<2||Game.options(m.s,m.phase%2,ties).length)){
  runClock();return;
 }
 clearTimeout(timer);
 const delay=liveMatch()?(m.phase<2?cfg.think*1000:850):observerDelay();
 if(!deadline)deadline=now()+delay;
 const match=m,phase=m.phase,turn=m.s.actions;
 function tick(){
  if(m!==match||m.phase!==phase||turn!==m.s.actions||!playing||!deadline)return;
  showWait();
  const left=deadline-now();
  if(left<=0){next();return}
  timer=setTimeout(tick,Math.max(1,Math.ceil(Math.min(left,liveMatch()?200:left))));
 }
 tick();
}
function observerDelay(){
 const speed=+$('speed').value;
 return m.phase<2?(speed===-1?cfg.think*1000:speed):(speed===-1?1200:Math.max(100,speed*1.22));
}
function matchControls(){
 const live=liveMatch(),past=!!playback.frame,dealing=stage==='dealing';
 $('play').hidden=live&&!dealing&&(!m.end||past);
 $('step').hidden=dealing;
 if(live){
  $('step').disabled=!past;
  $('step').title=past?'查看下一步':'已经是最新一步';
 }
 $('speed').closest('label').hidden=live;
 $('undo').hidden=!live||dealing||!!m.end;
 $('undo').disabled=!undoPoint||past;
 $('undo').title=past?'回到当前局面后可悔棋':undoPoint?'撤销最近一次真人行动':'暂时没有可撤销的真人行动';
 $('previous').hidden=dealing;
 $('playArea').classList.toggle('live-match',live);
 showWait();
}
function saveUndo(){
 undoPoint={match:structuredClone(m),length:log.length,message,highlight:highlight.slice()};
}
function askUndo(){
 if(!liveMatch()||playback.frame||!undoPoint||m.end)return;
 const point=undoPoint,p=point.match.phase%2;
 const info=cfg.mode==='pve'?'回到你上一次行动前。若 AI 已应手，该步也会一起撤回。':'撤回玩家 '+AB(p)+' 刚才的行动，由该玩家重新行动。';
 modal('确认悔棋？','<div class="undoSummary"><b>第 '+(Math.floor(point.match.s.actions/2)+1)+' 回合</b><p>'+log[point.length].text+'</p></div><p>'+info+'相关结算也会撤回，不能连续悔棋。</p><div class="confirmRow"><button id="cancelUndo">取消</button><button id="confirmUndo" class="primary">确认悔棋</button></div>');
 $('cancelUndo').onclick=()=>$('modal').close();
 $('cancelUndo').focus();
 $('confirmUndo').onclick=()=>{
  $('modal').close();
  if(undoPoint!==point||m.end)return;
  clearTurn();stopClock();playback.truncate(point.length);
  m=point.match;log.length=point.length;message=point.message;highlight=point.highlight;
  selection='';route=[];ties=[];spent=0;undoPoint=null;
  playing=true;manualStep=false;render();schedule();
 };
}
function modal(title,body){
 if(!liveMatch()){pause();render()}else hideActions();
 $('close').hidden=false;$('modal').classList.remove('matchSetup');
 $('modalTitle').textContent=title;$('modalBody').innerHTML=body;
 if(!$('modal').open)$('modal').showModal();
}
function settings(){
 const desc=cfg.mode==='pve'?' · '+levelText()+' · AI 每步 '+cfg.think+' 秒':'';
 modal('本局设置','<p><b>'+modes[cfg.mode]+desc+'</b></p><p>布局编号 #'+cfg.seed+'。如需更改模式、难度或思考时间，请从「新对局」重新开始。</p><button id="log" class="primary">导出当前行动记录</button>');
 $('log').insertAdjacentHTML('beforebegin','<label class="musicSetting">背景音乐<input type="range" id="musicVolume" min="0" max="100" step="1"><output for="musicVolume"></output></label>');
 const volume=$('musicVolume');
 volume.value=music.level();
 volume.nextElementSibling.value=volume.value+'%';
 volume.oninput=()=>{
  volume.nextElementSibling.value=volume.value+'%';
  music.set(+volume.value);
 };
 $('log').onclick=exportLog;
}
function setup(savedForm){
 if(savedForm instanceof HTMLFormElement){
  modal('选择对局模式','');
  $('modalBody').append(savedForm);
  $('modal').classList.add('matchSetup');$('close').hidden=firstSetup;
  return;
 }
 const person='<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>';
 const machine='<rect x="3" y="6" width="18" height="14" rx="4"/><path d="M12 6V2M10 2h4M9 11v2m6-2v2M10 17h4"/>';
 const glyph=x=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+(x==='p'?person:machine)+'</svg>';
 const modeButtons=Object.keys(modes).map(key=>'<button type="button" data-mode="'+key+'" aria-pressed="false"><span>'+glyph(key[0])+glyph(key[2])+'</span><b>'+modes[key].slice(0,2)+'</b><small>'+({pvp:'同屏双人',pve:'挑战 AI',ava:'观看 AI 对弈'})[key]+'</small></button>').join('');
 const levelButtons=Object.entries(levels).map(([key,v])=>'<button type="button" data-level="'+key+'" aria-pressed="false">'+v+'</button>').join('');
 const aiSelect=(n,k)=>'<select id="'+n+'">'+visibleStyles(k,true)+'</select>';
 const options='<div id="pveOptions" hidden><h3>选择难度</h3><div class="modeGrid levels">'+levelButtons+'</div><p id="levelHint" aria-live="polite">选择 AI 的棋力，思考时间可单独设置。</p><div class="row"><label>我的座次<select id="humanSeat"><option value="0">先手 A · 金色</option><option value="1">后手 B · 蓝色</option></select></label><label>AI 思考时间（秒）<input id="think" type="number" min="1" max="300" value="3" required></label></div><label class="styleField">AI 风格'+aiSelect('opponent','guard')+'</label></div>'+
 '<div id="avaOptions" hidden><h3>选择 AI 风格</h3><div class="row"><label>先手 A'+aiSelect('botA','rush')+'</label><label>后手 B'+aiSelect('botB','guard')+'</label></div>'+input('estimated','每步估算时间（秒）',15,1,300)+'</div>';
 const more='<div id="layoutOptions" hidden><label>布局编号<div class="seedRow"><input id="newSeed" type="number" min="1" max="99999999" value="'+randomSeed()+'" required><button id="shuffle" type="button">随机</button>'+(firstSetup?'':'<button id="same" type="button">用本局</button>')+'</div></label></div>';
 const beginner='<div id="beginner"><span><b>第一次玩？</b><br>跟着教程走一局，学会走棋和得分。</span><button type="button" id="tutorialOpen">新手教程</button></div>';
 modal('选择对局模式','<form class="form" id="newForm"><div class="modeGrid">'+modeButtons+'</div>'+beginner+options+more+(!firstSetup&&!m.end?'<p>开始新局后，本局进度将清除。</p>':'')+'<button class="primary" id="start" disabled>开始对局</button></form>');
 $('modal').classList.add('matchSetup');$('close').hidden=firstSetup;
 Tour.offer();
 let mode='',level='easy';
 const sync=()=>{
  $('beginner').hidden=!!mode&&mode!=='pve';
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode);
  for(const b of document.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',b.dataset.level===level);
  $('pveOptions').hidden=mode!=='pve';$('avaOptions').hidden=mode!=='ava';
  $('think').disabled=mode!=='pve';$('estimated').disabled=mode!=='ava';
  $('layoutOptions').hidden=!mode;
  $('levelHint').textContent=tips[level]||'选择 AI 的棋力，思考时间可单独设置。';
  $('start').disabled=!mode||(mode==='pve'&&!level);
 };
 $('newForm').prepareLesson=()=>{
  mode='pve';level='easy';$('humanSeat').value='1';$('opponent').value='guard';$('think').value='3';sync();
 };
 for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;sync()};
 for(const b of document.querySelectorAll('[data-level]'))b.onclick=()=>{level=b.dataset.level;sync()};
 $('shuffle').onclick=()=>$('newSeed').value=randomSeed();
 if($('same'))$('same').onclick=()=>$('newSeed').value=cfg.seed;
 $('newForm').onsubmit=e=>{
  e.preventDefault();if($('start').disabled)return;
  const styles=mode==='ava'?[$('botA').value,$('botB').value]:['human','human'];
  if(mode==='pve')styles[1-(+$('humanSeat').value)]=$('opponent').value;
  const config={mode,styles,think:mode==='pve'?+$('think').value:mode==='ava'?+$('estimated').value:0,
   difficulty:mode==='pve'?level:undefined,seed:+$('newSeed').value,source:'live'};
  if(Tour.active){Tour.begin(config);return}
  firstSetup=false;$('modal').close();$('close').hidden=false;
  reset(config);$('speed').value='1100';beginTurns(false);
 };
 sync();
}
