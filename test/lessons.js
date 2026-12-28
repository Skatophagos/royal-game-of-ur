// plays both lessons through the engine and checks that every step is what the text says it is
const E=require('../src/engine.js'),L=require('../src/tutor.js');let bad=0;const no=(...a)=>{bad++;console.log('!!',...a)};
for(const g in L){console.log('==',g,L[g].length,'steps');L[g].forEach((st,k)=>{const s=st.s,R=E.RULES[g];let o=`${k+1} ${st.want}`;
 const seen=new Set();s.p.forEach((a,t)=>a.forEach(p=>{if(p>0&&p<R.end){const key=E.isShared(g,p)?'c'+p:t+'.'+p;if(seen.has(key))no('overlap',o);seen.add(key)}}));
 if(g==='bm'&&s.c[0]+s.c[1]+s.pool!==50)no('sum',o);
 const want2={next:1,end:1,roll:st.pass?2:(st.x[0].length),move:2,ox:st.x[0].length,watch:2}[st.want];for(const x of st.x)if(x.length!==want2&&!(st.want==='roll'||st.want==='ox'))no('texts',o,x.length);
 if(st.x.length!==3||new Set(st.x.map(x=>x.length)).size!==1)no('lang',o);
 if(st.want==='roll'){if(s.ph!=='roll'||s.t!==0)no('state',o);o+=` v=${st.v}`+(st.pass?' pass':'');if(st.pass&&E.moves(E.rolled(s,st.v),st.v).length)no('pass but can move',o)}
 if(st.want==='ox'){if(s.ph!=='ox'||s.t!==0)no('state',o);o+=` sheep ${s.raw} -> ${st.yes?E.OX[s.raw]:'no'}; could use sheep: ${JSON.stringify(E.moves(s,s.d).map(m=>[m.i,m.from,m.to]))}`}
 if(st.want==='move'){if(s.ph==='roll'||s.t!==0)no('state',o);const all=E.moves(s,s.d),ms=all.filter(m=>m.i===st.only);if(ms.length!==1)no('not one move',o);const[n,ev]=E.play(s,ms[0]);o+=` d=${s.d} all=${JSON.stringify(all.map(m=>[m.i,m.from,m.to,m.cap>=0?'x':'']))} plays ${JSON.stringify(ev)}`+(n.c?` c=${n.c} pool=${n.pool}`:'')+` next t=${n.t}`}
 if(st.want==='watch'){if(s.ph!=='roll'||s.t!==1)no('state',o);const nx=L[g][k+1].s;o+=` opp ${JSON.stringify(st.opp)} -> dark ${JSON.stringify(nx.p[1])}`+(nx.c?` c=${nx.c} pool=${nx.pool}`:'');if(nx.t!==0)no('opp keeps turn',o)}
 console.log(o,'| mine',JSON.stringify(s.p[0]),'dark',JSON.stringify(s.p[1]))})}
console.log(bad?'PROBLEMS '+bad:'all good');
process.exitCode=bad?1:0;
