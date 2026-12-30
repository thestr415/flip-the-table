/* Game observations use public faces only. Track one row per match, including
   matches that ended at a simulation guard. No player intent is inferred. */
function createStats(){
  const blankPlayer = () => ({
    actions:0, place:0, move:0, flip:0, carry:0, contest:0, attempts:0, checked:0,
    effective:0, negative:0, lost:0, first:null, trailed:false, time:0
  });
  const blankBin = () => [0,0,0,0,0,0,0,0]; // n, place, move, flip, stacks 1..3, legal count
  const face = card => card.pair[card.side];
  const top = card => card.stack[card.stack.length - 1];
  const start = (s, config) => ({
    seed:s.seed, config:{ ...config, styles:[...config.styles] }, players:[blankPlayer(),blankPlayer()],
    bins:[{},{}], ownBins:[{},{}], firstRound:null, lastGain:0, longest:0, seconds:0, actions:0
  });
  function action(t,before,a,after,seconds){
    const p=before.actions%2, other=1-p, player=t.players[p];
    const sec=Number.isFinite(seconds)?Math.max(0,seconds):Math.max(0,Number(t.config.think)||0);
    player.time+=sec; t.seconds+=sec; t.actions++;
    player.actions++; player[a.type]++;
    const n=before.cards.reduce((v,c)=>v+c.stack.length,0);
    const own=6-before.reserve[p], legalCount=Game.legal(before).length;
    const groups=[t.bins[p][n] || (t.bins[p][n]=blankBin()),t.ownBins[p][own] || (t.ownBins[p][own]=blankBin())];
    for(const bin of groups){
      bin[0]++; bin[{place:1,move:2,flip:3}[a.type]]++;
      bin[7]+=legalCount;
    }
    if (a.type==='move'){
      const stack=before.cards[a.from].stack;
      for(const bin of groups)bin[3+stack.length]++;
      if(stack.includes(other)) player.carry++;
    }
    let disruption=false,contest=false;
    before.cards.forEach((c,i)=>{
      const dest=after.cards[i];
      if(top(c)!==other || face(c)!==before.levels[other]+1) return;
      if (a.type==='move' && top(dest)===p && face(dest)===before.levels[p]+1) contest=true;
      if(c.stack.length>=2 && (top(dest)!==other || face(dest)!==face(c))) disruption=true;
    });
    if (contest) player.contest++;
    if (disruption) player.attempts++;
  }
  function settle(t,before,p,events,after){
    const player=t.players[p],opponent=t.players[1-p],round=Math.ceil(after.actions/2);
    const gain=events.some(e=>e.after>e.before);
    for (const e of events){
      if(e.value<0) player.negative++;
      if(e.after<e.before) player.lost+=e.before-e.after;
    }
    if (gain){
      if(player.first===null) player.first=round;
      if(t.firstRound===null) t.firstRound=round;
      t.longest=Math.max(t.longest,round-t.lastGain-1);
      t.lastGain=round;
    } else opponent.effective+=opponent.attempts-opponent.checked;
    opponent.checked=opponent.attempts;
    // Only compare scores after both players have had their settlement.
    if (p===1 && after.levels[0]!==after.levels[1] && after.winner==null)
      t.players[after.levels[0]<after.levels[1]?0:1].trailed=true;
  }
  function finish(t,state,reason){
    const winner=state.winner,rounds=Math.ceil(state.actions/2);
    const [a,b]=t.players.map(x=>x.first);
    const first=a===b?(a===null?null:'both'):(b===null||a!==null&&a<b?0:1);
    const played=Math.floor(state.actions/2);
    return {...t, id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,11),
      date:Date.now(),reason,winner,rounds,seconds:Math.round(t.seconds*100)/100,levels:[...state.levels],
      first,comeBack:winner!=null&&t.players[winner].trailed, gap:Math.abs(state.levels[0]-state.levels[1]),
      longest:Math.max(t.longest,played-t.lastGain)};
  }
  const bySource = {batch:'批量模拟',live:'棋盘对局'};
  const reasons = {repeat:'局面重复',limit:'达到模拟上限',blocked:'无合法行动'};
  // Only accept self-contained rows emitted by this edition. All HTML and CSV
  // fields are either validated numeric data or controlled labels.
  const num = n=>Number.isFinite(n)&&n>=0&&n<=1e10;
  const integer=n=>num(n)&&Number.isInteger(n);
  const pair = a=>Array.isArray(a)&&a.length===2;
  const nullableRound = n=>n===null||integer(n);
  const validBins=(bins,max)=>pair(bins)&&bins.every(group=>group&&typeof group==='object'&&!Array.isArray(group)&&
    Object.entries(group).every(([k,v])=>String(+k)===k&&integer(+k)&&+k<=max&&Array.isArray(v)&&v.length===8&&v.every(integer)&&v[0]===v[1]+v[2]+v[3]&&v[2]===v[4]+v[5]+v[6]));
  function valid(r){
    return !!(r&&r.config&&typeof r.id==='string'&&/^[a-z0-9][a-z0-9-]{1,90}$/i.test(r.id)&&
      Number.isSafeInteger(r.date)&&r.date>0&&r.date<8640000000000000&&integer(r.seed)&&
      ['live','batch'].includes(r.config.source)&&num(r.config.think)&&
      pair(r.config.styles)&&r.config.styles.every(k=>typeof k==='string'&&['rush','guard','solo','chaos','deploy','lean','future','human'].includes(k))&&
      pair(r.levels)&&r.levels.every(v=>integer(v)&&v<=3)&&r.gap===Math.abs(r.levels[0]-r.levels[1])&&
      (r.reason==='win'?([0,1].includes(r.winner)&&r.levels[r.winner]===3):(['blocked','repeat','limit'].includes(r.reason)&&r.winner===null))&&
      typeof r.comeBack==='boolean'&&[null,0,1,'both'].includes(r.first)&&nullableRound(r.firstRound)&&
      integer(r.actions)&&integer(r.rounds)&&r.rounds===Math.ceil(r.actions/2)&&num(r.seconds)&&integer(r.longest)&&
      pair(r.players)&&r.players.every(p=>p&&typeof p.trailed==='boolean'&&nullableRound(p.first)&&num(p.time)&&
        ['actions','place','move','flip','carry','contest','attempts','checked','effective','negative','lost'].every(k=>integer(p[k]))&&p.attempts>=p.checked&&p.checked>=p.effective)&&
      validBins(r.bins,12)&&validBins(r.ownBins,6));
  }
  const labels = {carry:'携带对方棋子',contest:'争夺同一得分牌',attempts:'主动干扰',effective:'有效干扰',negative:'负数牌触发',flip:'主动翻转'};
  const sum=(arr,fn)=>arr.reduce((v,x)=>v+fn(x),0);
  const avg=(arr,fn)=>arr.length?sum(arr,fn)/arr.length:null;
  const pct=(v,n)=>n?(100*v/n).toFixed(1).replace(/\.0$/,'')+'%':'—';
  const dec=n=>n==null?'—':n.toFixed(1).replace(/\.0$/,'');
  const time=n=>n==null?'—':Math.floor(Math.round(n)/60)+'′'+String(Math.round(n)%60).padStart(2,'0')+'″';
  const side = p=>p===0?'A':p===1?'B':p==='both'?'同期':'—';
  const name = k=>Object.hasOwn(STYLES,k)?STYLES[k]:'未知';
  const stylesOf = r=>r.config.styles.map(k=>{
    const d=r.config.difficulty,labels={easy:'简单',medium:'中等',hard:'困难'};
    return name(k)+(k!=='human'&&r.config.mode==='pve'&&Object.hasOwn(labels,d)?'（'+labels[d]+'）':'');
  });
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const finished = r=>r.reason==='win' && (r.winner===0||r.winner===1);
  const result = r=>finished(r)?side(r.winner)+' 胜':reasons[r.reason]||'未决';
  const metric = (title,value,small)=>'<div class="st-metric"><span>'+title+'</span><strong>'+value+'</strong><small>'+small+'</small></div>';
  function styleStats(records){
    const map=new Map();
    records.forEach(r=>r.players.forEach((pl,i)=>{
      const k=r.config.styles[i];
      if (!map.has(k)) map.set(k,{n:0,w:0,A:0,B:0,wa:0,wb:0,neg:0,carry:0,flip:0,score:0});
      const v=map.get(k),who=side(i),won=r.winner===i;
      v.n++;v[who]++;if(won){v.w++;v[i===0?'wa':'wb']++;}
      v.neg+=pl.negative;v.carry+=pl.carry;v.flip+=pl.flip;v.score+=r.levels[i];
    }));
    return Array.from(map).sort((a,b)=>b[1].n-a[1].n);
  }
  function binsOf(records,kind='both',count='total'){
    const bins=Array.from({length:count==='self'?7:13},blankBin);
    for(const record of records)for(let i=0;i<2;i++){
      if(kind!=='both' && +kind!==i)continue;
      for (const [n,bin] of Object.entries((count==='self'?record.ownBins:record.bins)[i])) bin.forEach((v,j)=>bins[n][j]+=v);
    }
    return bins;
  }
  function download(rows,filename){
    const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
    const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}));
    const a=document.createElement('a');a.href=url;a.download=filename+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function exportMatches(records){
    const keys=['actions','place','move','flip','carry','contest','attempts','checked','effective','negative','lost','first','trailed','time'];
    const titles=['行动','放置','移动','主动翻转','携带对手','争夺','干扰尝试','已判干扰','有效干扰','负数牌','实际退分','首得回合','曾落后','耗时秒'];
    const rows=[['记录编号','记录时间','布局种子','来源','A风格','B风格','AI每步秒','结果','时长秒','回合','A分','B分','分差','首次得分回合','首得者','最长无分回合','逆转',...['A','B'].flatMap(p=>titles.map(x=>p+x))]];
    for(const r of records) rows.push([r.id,new Date(r.date).toISOString(),Number(r.seed),bySource[r.config.source],...stylesOf(r),Number(r.config.think),result(r),r.seconds,r.rounds,...r.levels,r.gap,r.firstRound,side(r.first),r.longest,finished(r)?+r.comeBack:'',...r.players.flatMap(p=>keys.map(k=>k==='trailed'?+p[k]:p[k]))]);
    download(rows,'玩翻局-逐局记录');
  }
  function exportBins(records,who,count){
    let rows=[['记录编号','布局种子','座次','风格',count==='self'?'行动前己方棋子数':'行动前全盘棋子数','行动样本','放置','移动','翻转','移动1枚','移动2枚','移动3枚','合法选择总数']];
    for (const r of records)for(let p=0;p<2;p++)if(who==='both'||+who===p)for(const [n,b] of Object.entries((count==='self'?r.ownBins:r.bins)[p]))rows.push([r.id,Number(r.seed),side(p),stylesOf(r)[p],n,...b]);
    download(rows,'玩翻局-在场棋子与行动');
  }
  const chartLegend = (labels)=>'<div class="st-legend">'+labels.map((l,i)=>'<span><i class="st-c'+i+'"></i>'+l+'</span>').join('')+'</div>';
  const stackBar=(counts,total)=>'<div class="st-track">'+counts.map((x,i)=>'<i class="st-c'+i+'" style="width:'+(total?100*x/total:0)+'%"></i>').join('')+'</div>';
  const options=(obj,all)=>'<option value="all">'+all+'</option>'+Object.entries(obj).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');
  const cols=(list)=>'<thead><tr>'+list.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead>';
  const cells=(list)=>'<tr>'+list.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
  const def='<details class="st-def"><summary>指标怎么计算？</summary><ul>'+
    '<li><b>时长</b>按每次行动累加。AI 使用设定的思考秒数，真人使用实际操作时间。暂停、摆盘和结算时间均不计入。</li>'+
    '<li><b>首次得分</b>看首次发生正数升级的回合。若双方同回合首次得分，单列为同期，首得者胜率不含这类对局。</li>'+
    '<li><b>最长连续无人得分</b>从第 1 回合开始统计，包含前 5 回合。有人触发正数升级就中断，即使本次先退分再回到原分。</li>'+
    '<li><b>落后方逆转率</b>按玩家人次计算。双方完成一次结算后，分数较低者记一次曾落后。每人每局最多记一次。最终获胜的曾落后人次 ÷ 全部曾落后人次。</li>'+
    '<li><b>携带对手</b>搬动的整叠中有对方棋子就计一次，无论携带几枚。<b>争夺同一得分牌</b>要求双方下一目标相同，移动后该牌的顶棋从对方变成自己。每次行动最多计一次。</li>'+
    '<li><b>主动干扰</b>指行动前对手用顶棋控制了至少叠 2 枚的下一目标牌，行动后该牌被夺顶或翻到另一面。每次行动最多计一次。</li>'+
    '<li><b>有效干扰率</b>按干扰行动计。到受影响者下一次结算时，若其没有获得任何正分，对应干扰记为有效。有效次数 ÷ 已等到对手结算的尝试次数。多次尝试分别计数，未等到结算的尝试剔除。这是行为近似，无法直接判断玩家意图或证明因果。</li>'+
    '<li><b>负数牌</b>只计实际结算的 −1 和 −2，即使在 0 分也计入。<b>主动翻转</b>只计花行动翻牌，不计结算翻牌和翻回合牌。</li></ul></details>';
  function occupancy(list,who,mode,count){
    const bins=binsOf(list,who,count);
    const labels=mode==='types'?['放置','移动','翻转']:['移动 1 枚','移动 2 枚','移动 3 枚'];
    return chartLegend(labels)+'<div class="st-scroll"><table class="st-bin">'+cols(['在场棋子','样本数','行动占比',...labels,'平均合法选择'])+'<tbody>'+bins.map((b,n)=>{
      const total=mode==='types'?b[0]:b[2], counts=mode==='types'?b.slice(1,4):b.slice(4,7);
      return cells([n+' 枚',total||'—',stackBar(counts,total),...counts.map(x=>pct(x,total)),b[0]?dec(b[7]/b[0]):'—']);
    }).join('')+'</tbody></table></div><p class="st-note">按落子前'+(count==='self'?'己方':'全盘')+'在场棋子数分组，不含计分棋子。'+(mode==='types'?'每次行动记一个样本。':'样本仅统计移动，按拿起的棋子数分组。')+'平均合法选择按该行全部行动计算，每条可走完的路线算一种选择。空值表示没有样本。</p>';
  }
  function trend(box,list,key){
    const rows=list.slice(0,60).reverse(), n=rows.length;
    const fmt=v=>key==='seconds'?time(v):v+(key==='gap'?' 分':' 回合');
    const max=Math.max(key==='seconds'?900:1,...rows.map(r=>r[key]));
    const x=i=>n===1?500:i*1000/(n-1),y=v=>110-100*v/max;
    const line=rows.map((r,i)=>x(i)+','+y(r[key])).join(' ');
    box.innerHTML='<div class="st-graph"><span>'+fmt(max)+'</span><span>0</span><div data-plot tabindex="0" aria-label="按时间从左到右。用方向键检查各局数据。"><svg width="100%" height="120" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">'+
      '<path d="M0 10H1000M0 60H1000M0 110H1000" stroke="#dee4ec" fill="none"/>'+
      (key==='seconds'?'<path d="M0 '+y(900)+'H1000" stroke="#c48208" stroke-width="1.5" stroke-dasharray="6 4"/>':'')+
      '<polyline points="'+line+'" stroke="#214cdc" stroke-width="2.3" fill="none" vector-effect="non-scaling-stroke"/></svg><i></i></div></div><div class="st-read"><span>近期 '+n+' 局，左旧右新'+(key==='seconds'?' · 金线为 15 分钟':'')+'</span><b></b></div>';
    const plot=box.querySelector('[data-plot]'),point=plot.querySelector('i');
    let cursor=n-1;
    function show(i){
      cursor=Math.min(n-1,Math.max(0,i));
      const r=rows[cursor];point.style.left=x(cursor)/10+'%';point.style.top=y(r[key])+'px';
      box.querySelector('b').textContent='布局 #'+r.seed+' · '+result(r)+' · '+fmt(r[key]);
    }
    plot.onpointermove=plot.onpointerdown=e=>show(Math.round((n-1)*(e.clientX-plot.getBoundingClientRect().left)/plot.clientWidth));
    plot.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(cursor+(e.key==='ArrowLeft'?-1:1));}};
    show(cursor);
  }
  function render(element,records,exportJSON){
    records=records.filter(valid);
    const root=document.createElement('div');root.className='stats';
    const prior=element.querySelector('.stats .st-filters');
    const pref=prior?Array.from(prior.querySelectorAll('select')).map(el=>el.value):[];
    root.innerHTML='<div class="st-filters"><label>记录来源<select>'+options(bySource,'全部来源')+'</select></label><label>先手 A<select>'+options(STYLES,'全部风格')+'</select></label><label>后手 B<select>'+options(STYLES,'全部风格')+'</select></label>'+(exportJSON?'<button type="button" data-st="json">导出筛选结果 JSON</button>':'')+'<button type="button" data-st="csv">逐局表格 CSV</button></div><div data-st="views"></div>';
    element.replaceChildren(root);
    const get=k=>root.querySelector('[data-st="'+k+'"]');
    const selectors=Array.from(root.querySelectorAll('.st-filters select'));
    selectors.forEach((el,i)=>{el.value=pref[i]||'all';el.onchange=update;});
    function update(){
      const [source,a,b]=selectors.map(el=>el.value);
      const subset=records.filter(r=>(source==='all'||r.config.source===source)&&(a==='all'||r.config.styles[0]===a)&&(b==='all'||r.config.styles[1]===b)).sort((a,b)=>b.date-a.date);
      const done=subset.filter(finished),size=done.length;
      if(exportJSON){
        get('json').disabled=!subset.length;
        get('json').onclick=()=>exportJSON(subset,'筛选结果');
      }
      get('csv').disabled=!subset.length;
      get('csv').onclick=()=>exportMatches(subset);
      let html='<p class="st-sub">共 '+subset.length+' 局，已分胜负 '+size+' 局，未决 '+(subset.length-size)+' 局。汇总指标只看已分胜负的对局，逐局记录保留未决局。</p>';
      if(!subset.length){
        get('views').innerHTML=html+'<section class="st-block st-empty"><h3>'+(records.length?'没有匹配的对局':'还没有对局记录')+'</h3><p>'+(records.length?'试试更换先后手或记录来源。':'完成一局或运行批量模拟后，这里会显示对局节奏、胜率和在场棋子数与走法的关系。')+'</p></section>'+def;return;
      }
      const allPlayers=done.flatMap(r=>r.players),first=done.filter(r=>typeof r.first==='number');
      const fw=first.filter(r=>r.first===r.winner).length, cw=done.filter(r=>r.comeBack).length,trail=allPlayers.filter(p=>p.trailed).length;
      const total=key=>sum(allPlayers,p=>p[key]);
      if(size){
        html+='<section class="st-block"><h3>对局节奏</h3><div class="st-metrics">'+
          metric('平均单局时长',time(avg(done,r=>r.seconds)),done.filter(r=>r.seconds<=900).length+' 局在 15 分钟内')+
          metric('平均结束回合',dec(avg(done,r=>r.rounds)),'每回合双方各行动一次')+
          metric('平均首次得分回合',dec(avg(done,r=>r.firstRound)),'从第 1 回合起算')+
          metric('最长连续无人得分',Math.max(...done.map(r=>r.longest))+' 回合','各局最长段均值 '+dec(avg(done,r=>r.longest))+' 回合')+'</div>'+
          '<div class="st-head st-charthead"><b>逐局趋势</b><select data-st="measure" aria-label="趋势指标"><option value="seconds">单局时长</option><option value="rounds">结束回合</option><option value="firstRound">首次得分回合</option><option value="longest">最长无人得分</option><option value="gap">终局分差</option></select></div><div data-st="trend"></div></section>';
        html+='<section class="st-block"><h3>胜负与平衡</h3><div class="st-metrics">'+
          metric('首得者胜率',pct(fw,first.length),fw+' 胜 / '+first.length+' 局，另有 '+(size-first.length)+' 局同期')+
          metric('落后方逆转率',pct(cw,trail),cw+' 胜 / '+trail+' 曾落后人次')+
          metric('平均终局分差',dec(avg(done,r=>r.gap))+' 分','双方最终分数之差的绝对值')+
          metric('先手胜率',pct(done.filter(r=>r.winner===0).length,size),'A 胜 '+done.filter(r=>r.winner===0).length+' 局，B 胜 '+done.filter(r=>r.winner===1).length+' 局')+'</div></section>';
        html+='<section class="st-block"><h3>对抗与机制使用</h3><div class="st-compare"><div><strong>'+pct(total('effective'),total('checked'))+'</strong><b>有效干扰率</b><p>已判定 '+total('checked')+' 次，有效 '+total('effective')+' 次。另有 '+(total('attempts')-total('checked'))+' 次未等到对手结算。</p></div><div>'+chartLegend(['先手 A','后手 B'])+
          Object.entries(labels).map(([k,v])=>{const counts=[0,1].map(i=>sum(done,r=>r.players[i][k]));
            return '<div class="st-pair"><span>'+v+'</span><b>'+counts[0]+'</b>'+stackBar(counts,total(k))+'<b>'+counts[1]+'</b><small>共 '+total(k)+'</small></div>';
          }).join('')+'</div></div>'+def+'</section>';
        const styleRows=styleStats(done);
        html+='<section class="st-block"><h3>风格表现</h3><div class="st-scroll"><table>'+cols(['行棋风格','出场','胜率','先手胜率','后手胜率','场均得分','场均携带','场均翻转','场均负数'])+'<tbody>'+styleRows.map(([k,v])=>cells([name(k),v.n,pct(v.w,v.n),pct(v.wa,v.A),pct(v.wb,v.B),dec(v.score/v.n),dec(v.carry/v.n),dec(v.flip/v.n),dec(v.neg/v.n)])).join('')+'</tbody></table></div><p class="st-note">按玩家出场人次统计。同风格对局计两人次。用上方先后手筛选指定组合，交换座次和布局后再比较胜率。</p></section>';
        html+='<section class="st-block"><div class="st-head"><h3>在场棋子与走法</h3><select data-st="who" aria-label="行动方"><option value="both">双方合计</option><option value="0">先手 A</option><option value="1">后手 B</option></select><select data-st="mode" aria-label="走法分组"><option value="types">行动类型</option><option value="steps">搬动枚数</option></select><button type="button" data-st="bins">分组表格 CSV</button></div><div data-st="chart"></div></section>';
      }else html+=def;
      html+='<section class="st-block"><div class="st-head"><h3>逐局记录</h3><span data-st="range"></span><button type="button" data-st="prev">上一页</button><button type="button" data-st="next">下一页</button></div><div class="st-scroll"><table>'+cols(['布局','对局 A / B','结果','比分','时长','回合','首次得分','最长无分','分差','逆转','携带','争夺','有效 / 已判','负数','翻转'])+'<tbody data-st="rows"></tbody></table></div><p class="st-note">按记录时间从新到旧排列。时长计入 AI 设定的思考时间及真人操作时间，不含结算。未决局显示暂停时的数据。</p></section>';
      get('views').innerHTML=html;
      if(size){
        get('measure').onchange=()=>trend(get('trend'),done,get('measure').value);
        get('measure').onchange();
        get('who').insertAdjacentHTML('afterend','<select data-st="count" aria-label="在场棋子范围"><option value="total">全盘 0–12 枚</option><option value="self">己方 0–6 枚</option></select>');
        function draw(){get('chart').innerHTML=occupancy(done,get('who').value,get('mode').value,get('count').value);}
        get('who').onchange=get('count').onchange=get('mode').onchange=draw;get('bins').onclick=()=>exportBins(done,get('who').value,get('count').value);draw();
      }
      let page=0;
      function rows(){
        const start=page*15,end=Math.min(start+15,subset.length);
        get('range').textContent=(start+1)+'–'+end+' / '+subset.length;
        get('prev').disabled=page===0;get('next').disabled=end===subset.length;
        get('rows').innerHTML=subset.slice(start,end).map(r=>{
          const both=k=>sum(r.players,p=>p[k]);
          return cells(['#'+esc(r.seed),stylesOf(r).join(' / '),result(r),r.levels.join(' ∶ '),time(r.seconds),r.rounds,r.firstRound?side(r.first)+' · 第 '+r.firstRound+' 回合':'—',r.longest,r.gap,finished(r)?(r.comeBack?'是':'否'):'—',both('carry'),both('contest'),both('effective')+' / '+both('checked'),both('negative'),both('flip')]);
        }).join('');
      }
      get('prev').onclick=()=>{page--;rows()};get('next').onclick=()=>{page++;rows()};rows();
    }
    update();
  }
  return {start,action,settle,finish,render,valid};
}
const Stats=createStats();
if(typeof module!=='undefined'&&module.exports)module.exports=Stats;
