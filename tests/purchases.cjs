// node tests/purchases.cjs
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const math = Object.create(Math);
math.random = () => .999;
const context = vm.createContext({
  Math: math, Date: { now: () => 1700000000000 },
  setTimeout() { return 1; }, clearTimeout() {},
  NarratorBrain: class { cancel() {} line() {} landing() {} }
});
for (const file of ['data','engine']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js', file+'.js'),'utf8'),context);
}
const { Game, Finance, SQUARES } = vm.runInContext('({Game,Finance,SQUARES})',context);
function fixture() {
  const g = new Game({onChange(){},onSay(){}});
  g.hostId = 'a';
  for (const id of ['a','b','c']) g.addPlayer({id,name:id});
  g.start({minutes:0});
  assert.equal(g.cur.id,'a');
  return g;
}

// Compare the purchase preview with the engine's next rent on every street.
let cases=0;
for (const q of SQUARES.filter(q=>q.type==='street')) {
  for (const partner of ['available','owned','mortgaged','rival']) {
    for (const percent of [0,50,-25]) {
      const g=fixture(), s=g.s, p=g.cur, i=q.idx;
      const other=SQUARES.find(x=>x.group===q.group && x.idx!==i);
      if (partner!=='available') s.props[other.idx]={
        owner:partner==='rival'?'b':'a', level:0, mortgaged:partner==='mortgaged'
      };
      if (percent) s.cityEvent={group:q.group,percent};
      p.pos=i; p.money=q.price+1499;
      g._land(p);
      const before=JSON.stringify(s), offer=Finance.quote(s,p,i);
      assert.equal(offer.left,1499);
      assert.ok(offer.left<Finance.lowCash);
      assert.equal(offer.completes,partner==='owned');
      assert.equal(offer.rent,Math.round(q.baseRent*(partner==='owned'?2:1)*(100+percent)/100));
      assert.equal(offer.visits,Math.ceil(q.price/offer.rent));
      assert.equal(Finance.quote(s,p,i,310).visits,Math.ceil(310/offer.rent));
      assert.equal(JSON.stringify(s),before,'a quote mutated the room');
      g.act('a',{type:'buy'});
      assert.equal(s.props[i].paid,q.price);
      assert.equal(p.money,offer.left);
      assert.equal(Finance.rent(s,i),offer.rent);
      g.dispose(); cases++;
    }
  }
}

const g=fixture();
g.s.props[22]={owner:'a',level:0,paid:3000};
function pay(id,n) {
  const p=g.P(id), before=p.money, owner=g.P('a').money;
  g.s.challenge={id:'receipt',idx:22};
  g._pay({pid:id,to:'a',amount:n,idx:22,challengeId:'receipt',reason:'Rent'});
  assert.equal(p.money,before-n);
  assert.equal(g.P('a').money,owner+n);
  g.s.challenge=null;
}
pay('b',750); pay('c',750);
g.restore(g.snapshot());
pay('b',750); pay('b',750);
const d=g.s.props[22];
assert.equal(d.collected,d.paid);
assert.equal(d.byTenant[1],2250);
assert.equal(d.byTenant[2],750);
function transfer(from,to,give,take,takeCash) {
  g.act(from,{type:'offerTrade',to,give,take,takeCash});
  g.act(to,{type:'acceptTrade',id:g.s.trades[0].id});
  assert.equal(g.s.trades.length,0);
}
transfer('a','b',[22],[],1700);
assert.equal(d.owner,'b');
assert.equal(d.paid,1700);
assert.equal(d.collected,undefined);
assert.equal(d.byTenant,undefined);
g.s.props[1]={owner:'c',level:0,collected:70};
transfer('b','c',[22],[1],300);
assert.equal(d.owner,'c');
assert.equal(d.paid,null);
assert.equal(g.s.props[1].paid,null);
assert.equal(g.s.props[1].collected,undefined);
g.dispose();
console.log(cases+' purchase scenarios, rent across restore, direct sale and mixed trade passed.');
