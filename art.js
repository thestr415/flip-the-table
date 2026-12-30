const paths={play:'M6 4L20 12 6 20Z',pause:'M8 5V19M16 5V19',step:'M5 5L15 12 5 19ZM19 5V19',reset:'M4 10A8.5 8.5 0 1 1 5 17M4 4V10H10',settings:'M4 7H10M14 7H20M4 17H7M11 17H20M14 7A2 2 0 1 1 10 7A2 2 0 1 1 14 7M11 17A2 2 0 1 1 7 17A2 2 0 1 1 11 17',speed:'M3 18A10 10 0 1 1 21 18H3M12 15L17 9',chart:'M4 4V20H21M9 15V10M14 15V5M19 15V8',help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9A3 3 0 1 1 14 11L12 13V14M12 17H12.1',back:'M3 4H21V20H3ZM3 10H21M12 10V20'};
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'" fill="'+(name==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='pause'?4:1.9)+'" stroke-linecap="round" stroke-linejoin="round"/></svg>'}
const XY=[[50,50],[50,16.5],[83,40],[70.5,81.4],[29.5,81.4],[17,40]];
const star=(x,y,r,color='#fff')=>'<path transform="translate('+x+' '+y+') scale('+r+')" d="M0 -1 Q.08 -.07 .82 0 Q.07 .07 0 1Q-.07 .07 -.82 0 Q-.08 -.07 0 -1" fill="'+color+'"/>';
function net(){
 let marks='',edges='';
 for(let i=0;i<120;i++)marks+='<path d="M500 20v'+(i%10===0?16:i%5===0?10:5)+'" transform="rotate('+i*3+' 500 431)" stroke="#163457" stroke-width="1.4"/>';
 for(let i=0;i<6;i++)for(let j of Game.ADJ[i])if(j>i){const a=XY[i],b=XY[j];edges+='<line x1="'+a[0]*10+'" y1="'+a[1]*8.62+'" x2="'+b[0]*10+'" y2="'+b[1]*8.62+'" stroke="'+(i===0?'#d9bf79':'#3779e9')+'" stroke-width="2.5"/>'+star((a[0]+b[0])*5,(a[1]+b[1])*4.31,10,'#e5ca84');}
 return '<svg class="links" viewBox="0 0 1000 862" aria-hidden="true">'+marks+'<circle cx="500" cy="431" r="391" fill="none" stroke="#102440" stroke-width="1.4"/><circle cx="500" cy="431" r="360" fill="none" stroke="#102440" stroke-dasharray="4 6" stroke-width="1.5"/>'+edges+'</svg>';
}
const stone=p=>'<span class="stone '+(p?'blue':'gold')+'" aria-label="玩家 '+(p?'B':'A')+'"></span>';
