const E=require('../engine.js');
const assert=require('node:assert/strict');
const N=Number(process.argv[2]||2000), budget=Number(process.argv[3]||8);
const roles={picker:{},partner:{},defender:{},leaster:{}};
for(const x of Object.values(roles))Object.assign(x,{moves:0,audited:0,regret:0,misses:0,examples:[]});
let wins=0;
for(let seed=1;seed<=N;seed++){
 const g=E.deal(seed,seed%5,{jack:seed%2===0});
 while(g.phase==='bid')E.bid(g,E.picking(g.hands[g.turn],2,g.passes,g.rules));
 if(g.phase==='bury')E.bury(g,E.discard(g.hands[g.picker],2,g.rules));
 if(g.phase==='call'){
 const h=g.hands[g.picker],c=E.calling(h,g.buried,2);
 E.contract(g,c.replace('?',''),c.startsWith('?')?h[0]:'');
 }
 const rng=E.random(seed+1000000);
 while(g.phase==='play'){
 const v=E.view(g),p=g.turn,role=g.picker<0?'leaster':p===g.picker?'picker':p===g.partner?'partner':'defender',stats=roles[role];
 const choice=E.choose(v,2,rng,budget);
 stats.moves++;
 if(budget&&E.legal(v,v.hand,p).length>1&&rng()<0.15){
 const a=E.audit(v,choice.c,E.random(seed*31+stats.moves),budget*2);
 if(a.n){stats.audited++;stats.regret+=a.regret;if(a.regret>0.5){stats.misses++;if(stats.examples.length<10)stats.examples.push({seed,seat:p,hand:v.hand,table:v.table,history:v.history,choice:choice.c,alternative:a.alternatives[0],regret:a.regret});}}
 }
 E.play(g,choice.c);
 }
 assert.equal(g.phase,'end');assert.equal(g.history.length,6);assert.equal(g.hands.flat().length,0);
 assert.equal(g.result.d.reduce((a,b)=>a+b,0),0);
 if(g.picker>=0&&g.result.d[g.picker]>0)wins++;
}
for(const x of Object.values(roles))x.meanRegret=x.audited?x.regret/x.audited:null;
console.log(JSON.stringify({hands:N,budget,pickerWins:wins,roles},null,2));
