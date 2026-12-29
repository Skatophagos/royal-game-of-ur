// every combination of choices: games must end, pieces never share a square, counters are conserved
const E=require('../src/engine.js');
let seed=4242;const rnd=n=>{let t=seed=seed+0x6D2B79F5|0;t=Math.imul(t^t>>>15,1|t);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)%n};
const combos=g=>{let a=[{}];for(const k in E.OPTS[g])a=a.flatMap(o=>E.OPTS[g][k].map(v=>({...o,[k]:v})));const seen=new Map();a.forEach(o=>{const n=E.norm(g,o);seen.set(JSON.stringify(n),n)});return [...seen.values()]};
let bad=0,tot=0;const no=(...a)=>{bad++;if(bad<15)console.log('!!',...a)};const stats={};
function game(g,o,lvl){let s=E.start(g,rnd(2),o),turns=0,idle=0;const R=E.rules(s);
 for(;s.ph!=='over';){if(++turns>400000){no('no end',g,JSON.stringify(o));return null}
  if(s.ph==='roll'){const c=E.cast(s,rnd);s=E.rolled(s,c.v);continue}
  const seenC=new Set();for(const t of[0,1])s.p[t].forEach(p=>{if(p>0&&p<R.end){const c=R.sq[t][p];if(seenC.has(c))no('two on a square',g,JSON.stringify(o));seenC.add(c)}});
  if(g==='bm'&&s.c[0]+s.c[1]+s.pool!==50)no('counters',g);
  const c=lvl?E.choose(s,lvl,()=>rnd(1000)/1000):(()=>{const ms=E.moves(s,s.d);return ms.length?{m:ms[rnd(ms.length)]}:s.ph==='ox'?{ox:1}:{pass:1}})();
  if(c.m){if(!E.moves(s,s.d).some(m=>JSON.stringify(m)===JSON.stringify(c.m)))no('illegal choice');s=E.play(s,c.m)[0]}
  else if(c.ox){if(s.ph!=='ox')no('ox outside ox phase');const x=E.oxed(s,rnd(2)===1);if(x)s=x;else{s=E.pass(s);idle++}}
  else{if(E.moves(s,s.d).length&&s.ph==='move')no('passed with a move');s=E.pass(s);idle++}}
 if(g==='bm'&&s.c[0]+s.c[1]+s.pool!==50)no('counters at end');
 if(g==='bm'&&o.stake==='none'&&(s.c[0]!==15||s.pool!==20))no('counters moved in a plain race');
 return turns}
for(const g of['ur','bm']){const cs=combos(g);console.log(g,cs.length,'combinations');
 for(const o of cs){const k=g+' '+E.diff(g,o).map(x=>x+'='+o[x]).join(' ');const a=[];for(let i=0;i<(g==='ur'?6:3);i++){const t=game(g,o,i%2?2:0);tot++;if(t)a.push(t)}stats[k]=Math.round(a.reduce((x,y)=>x+y,0)/a.length)}}
const pick=k=>console.log(String(stats[k]).padStart(6),'steps |',k||'(defaults)');
['ur ','ur route=masters','ur n=5','ur dice=3','ur again=0','ur safe=0','ur exit=any','bm ','bm dice=sum exit=any','bm oxno=keep','bm sw=before','bm sw=wild','bm order=strict','bm order=free','bm safe=0','bm exit=any','bm stake=gain','bm stake=none','bm swpay=0','bm dice=sum order=free exit=any'].forEach(pick);
const worst=Object.entries(stats).sort((a,b)=>b[1]-a[1]).slice(0,3);console.log('longest:',JSON.stringify(worst));
// spot checks of single rules
const S=(g,o,x)=>({...E.start(g,0,o),...x});let s;
s=S('ur',{route:'masters'},{p:[[11,0,0,0,0,0,0],[16,0,0,0,0,0,0]],ph:'move',d:1});console.log('masters: my 11->12 meets a piece on its rosette 16 (safe):',JSON.stringify(E.moves(s,1).map(m=>[m.from,m.to,m.cap])));
s=S('ur',{route:'masters',safe:0},{p:[[11,0,0,0,0,0,0],[16,0,0,0,0,0,0]],ph:'move',d:1});console.log(' ...with unsafe rosettes:',JSON.stringify(E.moves(s,1).map(m=>[m.from,m.to,m.cap])));
s=S('ur',{route:'masters'},{p:[[12,0,0,0,0,0,0],[15,0,0,0,0,0,0]],ph:'move',d:1});console.log('masters: my 12->13 takes their 15:',JSON.stringify(E.moves(s,1).map(m=>[m.from,m.to,m.cap])));
s=S('ur',{exit:'any'},{p:[[13,15,15,15,15,15,15],[0,0,0,0,0,0,0]],ph:'move',d:4});console.log('any exit: 13 with a 4 ->',JSON.stringify(E.moves(s,4).map(m=>[m.from,m.to])),'exact:',E.moves(S('ur',{},{p:[[13,15,15,15,15,15,15],[0,0,0,0,0,0,0]]}),4).length);
s=S('bm',{sw:'before'},{});console.log('swallow before the rosette, throw 2:',JSON.stringify(E.moves(s,2)));
s=S('bm',{swpay:0},{});console.log('swallow unpaid on entry:',JSON.stringify(E.moves(s,2)));
s=S('bm',{order:'free'},{});console.log('free order, throw 10:',JSON.stringify(E.moves(s,10).map(m=>[m.i,m.to])),' listed order:',E.moves(S('bm',{},{}),10).length);
s=S('bm',{order:'strict'},{p:[[0,9,0,0,0],[0,0,0,0,0]],e:[2,0]});console.log('strict: swallow knocked off, throw 6 (raven):',E.moves(s,6).length,' listed:',E.moves(S('bm',{},{p:[[0,9,0,0,0],[0,0,0,0,0]],e:[2,0]}),6).length);
s=S('bm',{stake:'gain'},{p:[[7,0,0,0,0],[0,0,0,0,0]],e:[1,0]});console.log('gains only, 7->9 over a rosette:',JSON.stringify(E.moves(s,2).map(m=>[m.pay,m.gain])),' 7->8:',JSON.stringify(E.moves(s,1).map(m=>[m.pay,m.gain])));
s=E.rolled(S('bm',{oxno:'keep'},{}),2);console.log('ox says no, number kept:',JSON.stringify((x=>x&&[x.ph,x.d])(E.oxed(s,false))),' default:',E.oxed(E.rolled(S('bm',{},{}),2),false));
console.log('normalised:',JSON.stringify(E.norm('bm',{dice:'sum',exit:'exact',oxno:'keep',junk:1,sw:'nonsense'})),E.diff('bm',{dice:'sum'}));
console.log(tot,'games;',bad?'PROBLEMS '+bad:'no problems');
process.exitCode=bad?1:0;
