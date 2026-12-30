'use strict';
function createGame(){
  const PAIRS=[[1,2],[1,-1],[2,-2],[2,0],[3,1],[3,-1]];
  const NAMES=['中央','上方','右上','右下','左下','左上'];
  const ADJ=[[1,2,3,4,5],[0,2,5],[0,1,3],[0,2,4],[0,3,5],[0,4,1]];
  const top=c=>c.stack[c.stack.length-1], face=c=>c.pair[c.side];
  const due=s=>s.actions>=12 && s.actions%4===0;
  const untilSettlement=s=>s.actions<12?12-s.actions:4-s.actions%4;
  function rng(seed){
    let a=seed>>>0;
    return ()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
  }
  function create(seed=1){
    const r=rng(seed),pairs=PAIRS.map(x=>x.slice());
    for(let i=5;i>0;i--){const j=Math.floor(r()*(i+1));[pairs[i],pairs[j]]=[pairs[j],pairs[i]];}
    return {seed,actions:0,levels:[0,0],reserve:[6,6],flipStreak:[0,0],winner:null,settlements:0,lastGain:0,
      cards:pairs.map(pair=>{const side=r()<.5?0:1,seen=[null,null];seen[side]=pair[side];return {pair,side,seen,stack:[]};})};
  }
  function clone(s){
    return {...s,flipStreak:s.flipStreak.slice(),levels:s.levels.slice(),reserve:s.reserve.slice(),cards:s.cards.map(c=>({
      pair:c.pair.slice(),side:c.side,seen:c.seen.slice(),stack:c.stack.slice()
    }))};
  }
  function observation(s){
    const o=clone(s);
    for(const c of o.cards)c.pair=c.seen.slice();
    return o;
  }
  function key(s,includeStreak=true){
    return JSON.stringify([s.levels,s.reserve,...(includeStreak?[s.flipStreak]:[]),s.cards.map(c=>[c.side,c.stack,c.seen]),s.actions<12?s.actions+4:s.actions%4]);
  }
  // The three printed boxes indicate stack height. Placement always starts a new stack.
  const canPlace=(s,p,i)=>s.reserve[p]>0&&s.cards[i]?.stack.length===0;
  function legal(s,p=s.actions%2){
    if(s.winner!==null)return [];
    const out=[],counts=s.cards.map(c=>c.stack.length);
    for(let i=0;i<6;i++){
      const c=s.cards[i],n=c.stack.length;
      if(canPlace(s,p,i))out.push({type:'place',at:i});
      if(c.stack[0]===p)out.push({type:'flip',at:i});
      if(top(c)!==p)continue;
      counts[i]=0;
      const path=[];
      function walk(pos,prev){
        if(path.length===n){out.push({type:'move',from:i,path:path.slice()});return;}
        for(const j of ADJ[pos]){
          if(j===prev||counts[j]>=3)continue;
          counts[j]++;path.push(j);walk(j,pos);path.pop();counts[j]--;
        }
      }
      walk(i,-1);counts[i]=n;
    }
    // Apply the exception only after determining whether a full move is possible.
    if(s.flipStreak[p]>=2&&out.some(a=>a.type!=='flip'))return out.filter(a=>a.type!=='flip');
    return out;
  }
  function flip(c){c.side=1-c.side;c.seen[c.side]=face(c);}
  function advance(s,a){
    const p=s.actions%2;
    if(a.type==='place'){
      if(!canPlace(s,p,a.at))throw Error('放置需要场外棋子，且整张棋盘牌上必须没有棋子');
      s.reserve[p]--;s.cards[a.at].stack=[p];
    }
    else if(a.type==='flip')flip(s.cards[a.at]);
    else {
      const src=s.cards[a.from],hand=src.stack;src.stack=[];
      for(let j=0;j<hand.length;j++)s.cards[a.path[j]].stack.push(hand[j]);
    }
    // Replace the array, since simulated children can share the previous state.
    const streak=s.flipStreak.slice();
    streak[p]=a.type==='flip'?Math.min(2,streak[p]+1):0;
    s.flipStreak=streak;
    s.actions++;
    return s;
  }
  function act(s,a){
    if(!a || !legal(s).some(b=>b.type===a.type&&(b.type==='move'?
      a.from===b.from&&Array.isArray(a.path)&&a.path.length===b.path.length&&b.path.every((v,i)=>v===a.path[i]):a.at===b.at)))
      throw new Error('该行动不符合当前棋盘的规则');
    return advance(clone(s),a);
  }
  // One player's complete resolution, including mandatory losses and chained gains.
  // A query replays the supplied tie choices on a copy and stops at the first unanswered one.
  function settle(s,p,choices,query,events){
    if(s.winner!==null)return [];
    if(p===0)s.settlements++;
    let cursor=0;
    function clear(i,value){
      const c=s.cards[i],before=s.levels[p];
      s.levels[p]=value>0?value:Math.max(0,before+value);
      if(value>0)s.lastGain=s.actions;
      for(const owner of c.stack)s.reserve[owner]++;
      c.stack=[];flip(c);
      if(events)events.push({player:p,card:i,value,before,after:s.levels[p],revealed:face(c)});
    }
    for(let i=0;i<6;i++){
      const c=s.cards[i];
      if(c.stack.length!==3||top(c)!==p)continue;
      // In masked lookahead only, an unknown face on a full stack has downside risk.
      const v=face(c)??-1;
      if(v<=0)clear(i,v);
    }
    while(s.levels[p]<3){
      const target=s.levels[p]+1,ids=[];
      for(let i=0;i<6;i++){
        const c=s.cards[i];
        if(c.stack.length===3&&top(c)===p&&face(c)===target)ids.push(i);
      }
      if(!ids.length)break;
      let selected=ids[0];
      if(ids.length>1){
        if(choices&&ids.includes(choices[cursor]))selected=choices[cursor];
        else if(query)return ids;
        else{
          let best=-Infinity;
          for(const i of ids){
            const c=s.cards[i],score=(c.seen[1-c.side]===target+1?4:0)+c.stack.filter(x=>x===p).length;
            if(score>best){best=score;selected=i;}
          }
        }
        cursor++;
      }
      clear(selected,target);
      if(target===3){s.winner=p;break;}
    }
    return [];
  }
  // Stop the preview at the first unresolved human choice.
  function preview(s,p,choices=[],ask=false){
    const events=[];
    settle(clone(s),p,choices,ask,events);
    return events;
  }
  function resolve(s,p,choices=[]){
    const state=clone(s),events=[];
    settle(state,p,choices,false,events);
    return {state,events};
  }
  function options(s,p,choices=[]){return settle(clone(s),p,choices,true,null);}
  function describe(a,p){
    const who=p===0?'A':'B';
    if(a.type==='place')return who+' 在'+NAMES[a.at]+'的牌上放置 1 枚底棋';
    if(a.type==='flip')return who+' 翻转'+NAMES[a.at]+'的牌';
    return who+' 搬动 '+a.path.length+' 枚棋子，'+[a.from,...a.path].map(i=>NAMES[i]).join(' → ');
  }
  function assertState(s){
    for(let p=0;p<2;p++){
      const n=s.cards.reduce((sum,c)=>sum+c.stack.filter(x=>x===p).length,0)+s.reserve[p];
      if(n!==6||s.reserve[p]<0)throw Error('棋子总数异常');
      if(s.levels[p]<0||s.levels[p]>3)throw Error('分数越界');
    }
    if(s.cards.some(c=>c.stack.length>3))throw Error('每格最多 3 枚');
    return true;
  }
  // Search positions own their stacks and seen flags. Face pairs are immutable and masked.
  function simulate(pos,a){
    const next={...pos,levels:pos.levels.slice(),reserve:pos.reserve.slice(),
      cards:pos.cards.map(c=>({pair:c.pair,side:c.side,seen:c.seen.slice(),stack:c.stack.slice()}))};
    advance(next,a);
    if(due(next)){settle(next,0,null,false,null);if(next.winner===null)settle(next,1,null,false,null);}
    return next;
  }
  // Opponent pressure, advance, risk avoidance, deployment, long-term control.
  const styles={
    rush:   {opp:.64,go:1.65,risk:.86,field:3,  future:0},
    guard:  {opp:1.36,go:.96,risk:1.5,field:4, future:0},
    solo:   {opp:0,go:1.12,risk:1,field:0,      future:0},
    chaos:  {opp:1.45,go:.85,risk:1,field:2,    future:0},
    deploy: {opp:.86,go:1,risk:1,field:76,      future:0},
    lean:   {opp:.90,go:1,risk:1.14,field:-36,  future:0},
    future: {opp:.86,go:1,risk:1,field:3,       future:1}
  };
  const neutral={opp:1,go:1,risk:1,field:0,future:0};
  function potential(s,p,w){
    const score=s.levels[p],target=score+1,near=untilSettlement(s)<=2;
    const field=6-s.reserve[p];
    let v=score*1450+w.field*(w.field<0?Math.max(0,field-2):field);
    for(let i=0;i<6;i++){
      const c=s.cards[i],n=c.stack.length;
      if(!n)continue;
      const f=face(c),bottom=c.stack[0],t=top(c),back=c.seen[1-c.side];
      if(t===p){
        v+=11+3*n;
        if(f===target){
          v+=w.go*(n===1?38:n===2?110:355);
          if(bottom!==p)v-=n*(near?36:18);
        }else if(f>target){
          v+=n*10+w.future*(f===3?48:18)*n;
        }else if(f>0&&n===3)v-=34;
        if((f??-1)<0&&score)v-=w.risk*Math.min(score,-(f??-1))*(n===3?(near?1040:510):n===2?70:8);
        if(n===1)for(const j of ADJ[i]){
          const d=s.cards[j];
          if(face(d)===target&&d.stack.length<3)v+=d.stack.length===2?29:7;
        }
      }else{
        for(const owner of c.stack)if(owner===p)v-=8;
      }
      if(bottom===p){
        v+=5;
        if(back===target&&t===p)v+=22*n;
        if(w.future&&target<3&&(back===3||f===3))v+=27;
        if(w.opp&&t!==p&&f===s.levels[1-p]+1)v+=n*12;
      }
    }
    return v;
  }
  function preference(s,a,p,style){
    const c=s.cards[a.at??a.from],dest=s.cards[a.type==='move'?a.path[a.path.length-1]:a.at];
    let bonus=0;
    if(a.type==='flip'&&c.seen[1-c.side]===null)
      bonus+=top(c)===p&&c.stack.length===3&&s.levels[p]>0?-120:18;
    switch(style){
      case 'rush':
        if(a.type!=='flip'&&face(dest)===s.levels[p]+1)bonus+=31+14*dest.stack.length;
        break;
      case 'guard':
        if(a.type==='move'&&top(dest)===1-p&&face(dest)===s.levels[1-p]+1)bonus+=68;
        if(a.type==='flip'&&top(c)===1-p&&face(c)===s.levels[1-p]+1)bonus+=67;
        break;
      case 'chaos':
        if(a.type==='flip'&&top(c)===1-p&&face(c)>0)bonus+=72+18*c.stack.length;
        if(a.type==='move'){
          if(c.stack.includes(1-p))bonus+=58;
          if(top(dest)===1-p)bonus+=68;
        }
        break;
      case 'deploy':if(a.type==='place')bonus+=87;break;
      case 'lean':if(a.type==='place'&&s.reserve[p]<=4)bonus-=40;break;
      case 'future':if(a.type!=='flip'&&face(dest)===3&&s.levels[p]<2)bonus+=33;break;
    }
    return bonus;
  }
  // The optional human-match difficulty is measured in individual actions, including
  // this one. AI-vs-AI uses the full search with the selected style.
  function decide(state,visits={},style='rush',difficulty){
    const s=observation(state),p=s.actions%2,base=styles[style]||styles.rush;
    const easy=difficulty==='easy',medium=difficulty==='medium',hard=difficulty==='hard';
    const depth=easy?1:medium?2:4,width=4;
    const tuned=easy?{...base,opp:base.opp*.25}:hard?
      {...base,opp:.72+base.opp*.4,risk:Math.max(1,base.risk)}:base;
    // Count complete scoreless rounds only after scoring becomes possible.
    const dry=Math.max(0,Math.floor((s.actions-Math.max(12,s.lastGain))/2));
    const urgency=Math.min(1,Math.max(0,dry-3)/5);
    const deficit=style==='guard'?Math.max(0,s.levels[1-p]-s.levels[p]):0;
    const chase=deficit*(.32+.18*urgency);
    const w={...tuned,go:tuned.go+.68*urgency+chase,opp:tuned.opp*(1-.34*chase)};
    let nodes=0;
    function evaluate(pos){
      if(pos.winner!==null)return pos.winner===p?1e6:-1e6;
      return potential(pos,p,w)-(w.opp?potential(pos,1-p,neutral)*w.opp:0)
        +pos.levels[p]*(urgency*500+chase*420);
    }
    function ordered(pos){
      const sign=pos.actions%2===p?1:-1;
      return legal(pos).map(a=>{
        const next=simulate(pos,a);
        return {a,next,score:evaluate(next)};
      }).sort((x,y)=>sign*(y.score-x.score));
    }
    function search(pos,left,alpha,beta,staticScore){
      nodes++;
      if(left===0||pos.winner!==null)return staticScore;
      const maxi=pos.actions%2===p,opts=ordered(pos);
      if(!opts.length)return staticScore;
      if(left===1)return opts[0].score;
      let best=maxi?-Infinity:Infinity;
      for(let i=0;i<Math.min(width,opts.length);i++){
        const x=opts[i],value=search(x.next,left-1,alpha,beta,x.score);
        if(maxi){best=Math.max(best,value);alpha=Math.max(alpha,best);}
        else{best=Math.min(best,value);beta=Math.min(beta,best);}
        if(beta<=alpha)break;
      }
      return best;
    }
    const rank=ordered(s);
    if(!rank.length)return null;
    let best=null;
    const optionsForLearner=[];
    for(let i=0;i<rank.length;i++){
      const x=rank[i],k=key(x.next);
      const repetitions=Number(visits instanceof Map?visits.get(k):visits[k])||0;
      let score=search(x.next,depth-1,-Infinity,Infinity,x.score);
      const repeats=Math.min(5,repetitions);
      score+=x.score*(hard?.08:.15)+preference(s,x.a,p,style)*(hard?.65:1)*(1-.6*chase);
      score-=repeats*(100+55*repeats+90*urgency);
      score+=rng(s.actions*193+i*71)()*.1;
      if(!best||score>best.score)best={...x,score};
      if(easy)optionsForLearner.push({...x,score});
    }
    if(easy&&best.next.winner===null){
      // Reproducible variety without consulting the layout seed or any unseen face.
      let hash=s.actions+1;
      // Keep the learner's random draw stable for the same visible board.
      for(const ch of key(s,false))hash=(Math.imul(hash,31)+ch.charCodeAt(0))|0;
      const roll=rng(hash);
      if(roll()<.34){
        const almost=optionsForLearner.sort((a,b)=>b.score-a.score).slice(1,3)
          .filter(x=>best.score-x.score<=140&&x.next.winner===null);
        if(almost.length)best=almost[Math.floor(roll()*almost.length)];
      }
    }
    const {a,next,score}=best,src=s.cards[a.at??a.from];
    let reason='';
    if(next.winner===p)reason='争取在这次结算达到 3 分';
    else if(next.levels[p]>s.levels[p])reason='争取在这次结算升级';
    else if(a.type==='flip')reason=src.seen[1-src.side]===null?'探索未知牌面':'利用已见过的背面改变局势';
    else if(a.type==='move'&&face(src)<0&&src.stack.length===3&&s.levels[p]>0)reason='拆开负数满叠，避免退分';
    else if(a.type==='move'&&src.stack.includes(1-p))reason='搬动混合棋叠，改变棋子分布';
    else reason=a.type==='place'?'在没有棋子的牌上放置底棋':'重新分配棋子并争取顶棋';
    return {action:a,reason,score,candidates:rank.length,nodes,depth};
  }
  return {create,legal,act,resolve,preview,options,due,clone,decide,observation,key,describe,NAMES,ADJ,untilSettlement,assertState};
}
const Game=createGame();
if(typeof module!=='undefined')module.exports=Game;
