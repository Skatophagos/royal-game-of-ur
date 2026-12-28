/* Where the weights in src/engine.js (UR_W, BM_W) come from: the computer plays itself under the default rules, a logistic
   regression on the positions gives a new evaluation, and the two steps are repeated three times.
   node tools/learn.js ur   or   node tools/learn.js bm   writes weights_*.json here */
// self-play -> logistic regression on position counts -> new evaluation table; repeat
const E=require('../src/engine.js');const fs=require('fs');
const g=process.argv[2],end=E.RULES[g].end;
// features (own minus opponent): one per place; for bm: hand not yet entered / re-entry by bird, money
const NF=g==='ur'?end+1:end+1+10+1;
function feat(s,me){const f=new Float64Array(NF);for(const t of[0,1]){const k=t===me?1:-1;s.p[t].forEach((p,i)=>{
  if(g==='bm'&&p===0)f[end+1+(i<s.e[t]?5:0)+i]+=k;else f[p]+=k});if(g==='bm')f[NF-1]+=k*s.c[t]/10}return f}
let W=null;
function ev(s,me){if(s.ph==='over')return s.w===me?1e3:-1e3;const f=feat(s,me);let x=0;for(let i=0;i<NF;i++)x+=W[i]*f[i];return x+(s.t===me?W[NF]:-W[NF])}
function evOld(s,me){if(s.ph==='over')return s.w===me?1e3:-1e3;let x=0;for(const t of[0,1]){const k=t===me?1:-1;s.p[t].forEach((p,i)=>{x+=k*(g==='ur'?(p===end?19:p?p+(p===8?3:0):0):(p===end?25:p?p+4:0))})}return x}
let F=evOld;
function pick(s,f,eps){const c=[];const O=E.OX;E.moves(s,s.d).forEach(m=>c.push([{m},f(E.play(s,m)[0],s.t)]));
 if(s.ph==='ox'){const sk=f(E.pass(s),s.t);const o=E.moves(s,O[s.raw]).map(m=>f(E.play(s,m)[0],s.t));c.push([{ox:1},.5*sk+.5*(o.length?Math.max(...o):sk)-(o.length?0:1e-6)]);if(!c[1])c.push([{pass:1},sk])}
 if(!c.length)return{pass:1};if(Math.random()<eps)return c[Math.random()*c.length|0][0];return c.reduce((a,b)=>b[1]>a[1]?b:a)[0]}
const roll=()=>{if(g==='bm')return 1+(Math.random()*4|0);let k=0;for(let i=0;i<4;i++)k+=Math.random()<.5;return k};
function game(fs2,eps,rec){let s=E.start(g,Math.random()<.5?0:1);const st=[];for(let n=0;n<4000&&s.ph!=='over';n++){if(rec&&Math.random()<.12)st.push([feat(s,s.t),s.t]);
 s=E.rolled(s,roll());for(;;){const c=pick(s,fs2[s.t],eps);if(c.ox){const n2=E.oxed(s,Math.random()<.5);if(!n2||!E.moves(n2,n2.d).length){s=E.pass(s);break}s=n2;continue}if(c.pass){s=E.pass(s);break}s=E.play(s,c.m)[0];break}}
 return[s.w,st]}
for(let it=0;it<3;it++){const X=[],Y=[];const NG=it?6000:5000;for(let i=0;i<NG;i++){const[w,st]=game([F,F],.06,1);for(const[f,t]of st){X.push(f);Y.push(w===t?1:0)}}
 // Adam logistic regression
 const w=new Float64Array(NF+1),m=new Float64Array(NF+1),v=new Float64Array(NF+1);const B=256;let step=0;
 for(let ep=0;ep<12;ep++)for(let b=0;b<X.length/B;b++){const gr=new Float64Array(NF+1);for(let q=0;q<B;q++){const j=Math.random()*X.length|0,x=X[j];let z=w[NF];for(let i=0;i<NF;i++)z+=w[i]*x[i];const e=1/(1+Math.exp(-z))-Y[j];for(let i=0;i<NF;i++)gr[i]+=e*x[i];gr[NF]+=e}
  step++;const lr=.01*(1-ep/13);for(let i=0;i<=NF;i++){const G=gr[i]/B+1e-5*w[i];m[i]=.9*m[i]+.1*G;v[i]=.999*v[i]+.001*G*G;w[i]-=lr*(m[i]/(1-.9**step))/(Math.sqrt(v[i]/(1-.999**step))+1e-8)}}
 const prev=F;W=w;const cur=Array.from(w);const now=(s,me)=>{W=cur;return ev(s,me)};F=now;
 let a=0,b=0;for(let i=0;i<3000;i++){const k=i%2;const r=game(k?[prev,now]:[now,prev],0)[0];a+=r===k;const r2=game(k?[evOld,now]:[now,evOld],0)[0];b+=r2===k}
 console.log(g,'iter',it,'samples',X.length,'vs prev',(a/3000).toFixed(3),'vs hand-made',(b/3000).toFixed(3));
 fs.writeFileSync('weights_'+g+'_'+it+'.json',JSON.stringify(cur.map(x=>+x.toFixed(3))))}

