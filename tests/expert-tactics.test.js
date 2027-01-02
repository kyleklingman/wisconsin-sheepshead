const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine.js');
function view(hand,table=[],history=[]){
 return {turn:1,picker:0,call:'AC',shown:-1,re:-1,crack:-1,rules:{},hand,table,history,buried:[],under:'',count:[0,0,0,0,0],taken:[0,0,0,0,0],sizes:[hand.length,hand.length,hand.length,hand.length,hand.length],voids:[[],[],[],[],[]],stake:1};
}
for(const level of [1,2]){
 test('Partner schmears ace of diamonds on picker non-boss trump, level '+level,()=>{
  const v=view(['AC','AD','TD','7D'],[{p:0,c:'QS'}]);
  assert.equal(E.choose(v,level,E.random(1),0).c,'AD');
 });
 test('Partner schmears ten of diamonds, level '+level,()=>{
  const v=view(['AC','TD','7D'],[{p:0,c:'QS'}]);
  assert.equal(E.choose(v,level,E.random(1),0).c,'TD');
 });
 test('Trump-void partner schmears fail counter, level '+level,()=>{
  const v=view(['AC','AH','TS','7H'],[{p:0,c:'QS'}]);
  assert.equal(E.choose(v,level,E.random(1),0).c,'AH');
 });
 test('Defender leads boss trump with two tricks left and called ace hidden, level '+level,()=>{
  const cards=['QC','QH','QD','JC','JS','JH','JD','AD','TD','KD','9D','8D','7D','TC','KC','9C','8C','7C','AS','TS'];
  const history=Array.from({length:4},(_,i)=>cards.slice(i*5,i*5+5).map((c,p)=>({p,c})));
  const v=view(['QS','7H'],[],history);
  assert.equal(E.choose(v,level,E.random(1),0).c,'QS');
 });
}
test('Partner must follow trump rather than discard a fail ace',()=>{
 const v=view(['AC','AH','7D'],[{p:0,c:'QS'}]);
 assert.equal(E.choose(v,2,E.random(1),0).c,'7D');
});

for(const level of [1,2]){
 test('Defender returns fail rather than weak trump, level '+level,()=>{
  const v=view(['JD','7D','AH','9S','KC'],[],[[{p:0,c:'8H'},{p:1,c:'TH'},{p:2,c:'9H'},{p:3,c:'KH'},{p:4,c:'7H'}]]);
  assert.notEqual(E.suit(E.choose(v,level,E.random(1),8).c),'X');
 });
 test('Defender with only trump must lead trump, level '+level,()=>{
  const v=view(['JD','7D'],[],[[{p:1,c:'TH'}]]);
  assert.equal(E.suit(E.choose(v,level,E.random(1),0).c),'X');
 });
}

for(const level of [1,2]){
 test('Defender prioritizes called suit over longest fail, level '+level,()=>{
  const v=view(['JD','AH','9H','7H','KC'],[],[[{p:0,c:'8S'},{p:1,c:'AS'},{p:2,c:'9S'},{p:3,c:'KS'},{p:4,c:'7S'}]]);
  assert.equal(E.suit(E.choose(v,level,E.random(1),8).c),'C');
 });
}

for(const level of [1,2]){
 test('Picker wins with lower queen when possible, level '+level,()=>{
  const v=view(['QC','QS','7D','KC'],[{p:0,c:'JD'}]);
  v.picker=1;v.buried=['8H','9H'];
  assert.equal(E.choose(v,level,E.random(1),8).c,'QS');
 });
}

for(const level of [1,2]){
 test('Picker leads QC whenever holding lead, level '+level,()=>{
  const v=view(['QC','QS','7D','KC']);v.picker=1;
  assert.equal(E.choose(v,level,E.random(1),0).c,'QC');
 });
 test('Partner leads lone queen of diamonds, level '+level,()=>{
  const v=view(['AC','QD','7H','KS']);
  assert.equal(E.choose(v,level,E.random(1),0).c,'QD');
 });
 test('Partner does not lead queen of diamonds with other trump available, level '+level,()=>{
  const v=view(['AC','QD','7D','KS']);
  assert.notEqual(E.choose(v,level,E.random(1),0).c,'QD');
 });
}

for(const level of [1,2]){
 test('Maria retains 7D over AS when hearts have not been led, level '+level,()=>{
  const v=view(['7D','AS'],[{p:0,c:'AC'}],[[{p:0,c:'QC'},{p:1,c:'7H'}]]);
  v.call='AH';
  assert.equal(E.choose(v,level,E.random(1),0).c,'AS');
 });
}

for(const level of [1,2]){
 test('Last-seat defender captures picker QS even without called suit, level '+level,()=>{
  const v=view(['QC','7D','AS'],[{p:0,c:'QS'},{p:1,c:'JD'},{p:2,c:'TD'},{p:3,c:'8D'}]);
  v.turn=4;v.call='AH';
  assert.equal(E.choose(v,level,E.random(1),0).c,'QC');
 });
}

for(const level of [1,2]){
 test('Opening defender leads longest fail instead of 9D, level '+level,()=>{
  const v=view(['9D','AH','9H','7H','KS','8S']);v.picker=2;
  assert.equal(E.suit(E.choose(v,level,E.random(1),0).c),'H');
 });
 test('Picker covers opening 9D and JS with QS, level '+level,()=>{
  const v=view(['QC','7D','QS','AH','9H','KS'],[{p:4,c:'9D'},{p:0,c:'JS'}]);v.picker=1;
  assert.equal(E.choose(v,level,E.random(1),0).c,'QS');
 });
}

for(const level of [1,2]){
 test('Defender leads called hearts over solid trump or longer fail, level '+level,()=>{
  const v=view(['QC','QS','7H','AS','KS','9S']);v.call='AH';
  assert.equal(E.choose(v,level,E.random(1),0).c,'7H');
 });
}

for(const level of [1,2]){
 test('Defender leads highest counter of called suit, level '+level,()=>{
  const v=view(['QC','TH','KH','7H','AS']);v.call='AH';
  assert.equal(E.choose(v,level,E.random(1),0).c,'TH');
 });
}

for(const level of [1,2]){
 test('Picker avoids overtaking known partner trump lead, level '+level,()=>{
  const v=view(['QC','QD','7D','KS'],[{p:0,c:'JD'}]);v.picker=1;v.shown=0;
  assert.equal(E.choose(v,level,E.random(1),0).c,'7D');
 });
}

for(const level of [1,2]){
 test('Picker trusts revealed partner QS and saves QC, level '+level,()=>{
  const v=view(['QC','QD','7D','AD'],[{p:0,c:'QS'}]);v.picker=1;v.shown=0;
  assert.equal(E.choose(v,level,E.random(1),0).c,'AD');
 });
}

for(const level of [1,2]){
 test('Win with diamond ace over lower diamond, level '+level,()=>{
 const v=view(['AD','TD','KD','9D'],[{p:0,c:'7D'}]);
 assert.equal(E.choose(v,level,E.random(1),0).c,'AD');
 });
 test('Win with diamond ten over lower diamond, level '+level,()=>{
 const v=view(['TD','KD','9D'],[{p:0,c:'7D'}]);
 assert.equal(E.choose(v,level,E.random(1),0).c,'TD');
 });
}

for(const level of [1,2]){
 test('Partner takes picker low trump with QS when holding both black queens, level '+level,()=>{
 const v=view(['AC','QC','QS','TD'],[{p:0,c:'7D'}]);
 assert.equal(E.choose(v,level,E.random(1),0).c,'QS');
 });
 test('Partner returns QC after winning picker lead with QS, level '+level,()=>{
 const v=view(['AC','QC','TD'],[],[[{p:0,c:'7D'},{p:1,c:'QS'},{p:2,c:'8D'},{p:3,c:'9D'},{p:4,c:'JD'}]]);
 assert.equal(E.choose(v,level,E.random(1),0).c,'QC');
 });
}

for(const level of [1,2]){
 test('Picker captures valuable fail trick with four trump, level '+level,()=>{
 const v=view(['QC','JS','8D','7D'],[{p:0,c:'KH'},{p:2,c:'AH'},{p:3,c:'JH'}]);v.turn=4;v.picker=4;v.shown=0;
 assert.equal(E.choose(v,level,E.random(1),0).c,'JS');
 });
}

for(const level of [1,2]){
 test('Picker trumps opposing spade instead of discarding club ace, level '+level,()=>{
 const v=view(['AC','JD','7D','KH'],[{p:0,c:'7S'}]);v.picker=1;v.call='AH';
 assert.equal(E.choose(v,level,E.random(1),0).c,'7D');
 });
}

for(const level of [1,2]){
 test('Defender repeats own spade lead rather than opening hearts, level '+level,()=>{
 const v=view(['QC','7D','KS','AH','KH'],[],[[{p:1,c:'7S'},{p:2,c:'AS'},{p:3,c:'8S'},{p:4,c:'9S'},{p:0,c:'TS'}]]);
 assert.equal(E.choose(v,level,E.random(1),0).c,'KS');
 });
}
