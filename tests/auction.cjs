// node tests/auction.cjs — one host, five independent Market instances.
// Drive the production handlers without a browser, network, or wall-clock delays.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const source = name => fs.readFileSync(path.join(__dirname, '../js', name+'.js'), 'utf8');
let now = 1e6;
const clock = { Date:{ now:()=>now }, setTimeout(){}, clearTimeout(){} };
const math = Object.create(Math);
math.random = () => .999; // keep the lobby order
const engine = vm.createContext({...clock, Math:math, NarratorBrain:class { line(){} landing(){} cancel(){} }});
for (const file of ['data','engine']) vm.runInContext(source(file), engine);
const rules = vm.runInContext('({Game,Finance,SQUARES,GROUPS,RESPONSE_MS,kr})', engine);
const seats = [];
const game = new rules.Game({ onChange:broadcast, onSay(){} });
game.hostId='host';
const s = game.s;
function broadcast() {
  if (game.s.phase==='playing') for (const seat of seats) seat.refresh();
}

function client(myId) {
  const App={myId}, nodes=new Map(), events={}, sounds=[];
  const document={activeElement:null};
  const $=key=>nodes.get(key);
  // Retain only the elements the controller manipulates. Every redraw removes
  // stale IDs and actions, so a winning or broke seat cannot click old bids.
  function node(id='', tagName='DIV') {
    const children=new Map();
    const el={id,tagName,dataset:{},hidden:false,isConnected:true,style:{setProperty(k,v){this[k]=v;}},
      classList:{contains:k=>k==='hidden',toggle(){}},validity:{valid:true},
      addEventListener(k,fn){events[k]=fn;},focus(){document.activeElement=this;},
      contains(child){return child?.container===this;},
      click(){assert.ok(!this.hidden && !this.disabled); this.onclick();},
      setAttribute(k,v){this[k]=v;},prepend(){},insertBefore(child){child.parentElement=this;},
      querySelector(sel){if (sel.includes('aria-pressed')) return null;
        if (!children.has(sel)) children.set(sel,node());return children.get(sel);},
      querySelectorAll(){return [];},
      insertAdjacentHTML(_,html){this.innerHTML=html;},
      set innerHTML(html){
        for (const [key,old] of nodes) if (old.container===this) {
          nodes.delete(key);old.isConnected=false;
        }
        for (const [,tag,attrs] of html.matchAll(/<(\w+)\b([^>]*)>/g)) {
          const id=attrs.match(/\bid="([^"]+)"/)?.[1], command=attrs.match(/data-do="([^"]+)"/)?.[1];
          if (!id && !command) continue;
          const child=node(id,tag.toUpperCase());
          child.container=this; child.hidden=/\shidden\b/.test(attrs);child.disabled=/\sdisabled\b/.test(attrs);
          child.value=attrs.match(/value="([^"]*)"/)?.[1] || '';
          if (command) {
            child.dataset.do=command; child.closest=()=>child;
            child.onclick=()=>events.click({target:child});
            nodes.set('@'+command,child);
          }
        }
      }
    };
    if (id) nodes.set(id,el);
    return el;
  }
  document.body=node();
  for (const id of ['stage','panel','inspect','turnLine','turnInfo','context']) node(id);
  const env=vm.createContext({...clock,...rules,App,document,$,esc:String,icon:()=>'',avatar:()=>node(),
    displayState:state=>App.before || state,BUILDINGS:['Lot'],closePanel(){},fx:sound=>sounds.push(sound),
    addEventListener(k,fn){events[k]=fn;}, send:action=>game.act(myId,action)});
  const market=vm.runInContext(source('market')+';Market',env);
  market.init();
  $('market').firstElementChild=node();
  const key=key=>events.keydown({key,target:document.activeElement || document.body,preventDefault(){},stopPropagation(){}});
  return { $, key, document,
    openings:()=>sounds.filter(sound=>sound==='gavel').length,
    refresh(){
      const prev=App.S;
      App.S=structuredClone(s);
      App.animating=!!s.travel && now<s.travel.startedAt+s.travel.duration;
      App.before=App.animating?(App.before || prev):null;
      market.render(App.S,prev);
      market.clock();
    },
    check(expected) {
      const mode=$('market').hidden?'':$('market').dataset.mode;
      assert.equal(mode,expected,myId+' expected '+(expected||'board')+', got '+(mode||'board'));
      if (expected==='auction') {
        assert.equal($('auctionInvite').hidden,true);
        assert.equal($('marketClose').hidden,false);
      }
    },
    input(id,value){
      const target=$(id);target.focus();target.value=value;
      events.input({target});
    }
  };
}
for (const id of ['mover','poor','host','guest','out']) {
  game.addPlayer({id,name:id});seats.push(client(id));
}
const [mover,poor,host,guest,out]=seats;
game.start({minutes:0,startMoney:15000}); // fixture bankroll
game.P('poor').money=75;
game.P('out').bankrupt=true;
game.P('out').money=0;
s.props[1]={owner:'guest',level:0};
game.commit();
function roll(a,b) {
  const dice=[a,b];
  math.random=()=>dice.length?(dice.shift()-.5)/6:.999;
  game.act(game.cur.id,{type:'roll'});
}
function timeout() {now=s.deadline;game._timeUp();}
function checkRound() {
  for (const c of [mover,poor,host,guest]) {
    c.check('auction');
    assert.equal(c.$('marketTime').textContent,'18s');
  }
  out.check('');
  assert.ok(out.$('auctionInvite').hidden);
  assert.ok(!poor.$('@bid-100') && !poor.$('marketBid'),'no unaffordable bid controls');
}

// A guest has a partially completed trade while another human passes.
guest.key('t');guest.check('trade');
guest.$('@lot-1').click();guest.input('marketGive','333');
roll(2,3);
now=s.readyAt;broadcast();
assert.equal(s.decision,'buy');guest.check('trade');
game.act('mover',{type:'skip'});
checkRound();
const first=s.auction.id, end=s.deadline;
now+=9000; broadcast();
for(const c of [mover,poor,host,guest]) {
  assert.equal(c.$('marketTime').textContent,'9s');
  assert.equal(c.$('market').style['--remaining'],'50%');
}
guest.key('Escape');guest.check('trade');
assert.equal(guest.$('marketGive').value,'333');
assert.equal(guest.document.activeElement,guest.$('marketGive'),'cursor returned to cash field');
assert.equal(guest.$('marketSubmit').disabled,false,'saved deed selection');
mover.$('marketClose').click();mover.check('');
host.$('@bid-100').click();
assert.equal(s.auction.leader,'host');
assert.ok(!host.$('marketBid'),'leader cannot bid against themselves');
broadcast(); // repeated packets cannot reopen the auction
guest.check('trade');mover.check('');
assert.ok(!guest.$('auctionInvite').hidden && !mover.$('auctionInvite').hidden);
guest.$('auctionInvite').click();guest.check('auction');
mover.key('a');mover.check('auction');
guest.input('marketCustom','199');assert.equal(guest.$('marketBid').disabled,true);
guest.input('marketCustom','350');
assert.match(guest.$('marketNote').textContent,/14 650 kr left/);
guest.key('Enter');
assert.equal(s.auction.leader,'guest');assert.equal(s.auction.bid,350);
assert.equal(s.deadline,end,'local UI activity did not change the deadline');
host.check('auction');assert.ok(host.$('@bid-450'));
timeout();
assert.equal(s.props[5].owner,'guest');assert.equal(game.P('guest').money,14650);
assert.equal(s.props[5].paid,350,'the winning bid sets the deed recovery target');
guest.check('trade');assert.equal(guest.$('marketGive').value,'333');
guest.key('Escape');host.check('');mover.check('');
for (const c of seats) assert.ok(c.$('auctionInvite').hidden);

// The next player cannot afford Tøyen. The snapshot already contains an
// auction while the dice are in flight. Arrival should open it exactly once.
timeout();assert.equal(game.cur.id,'poor');
roll(2,4);
assert.equal(s.decision,'auction');assert.notEqual(s.auction.id,first);
for (const c of seats) {
  c.check('');assert.ok(c.$('auctionInvite').hidden);
  assert.equal(c.openings(),c===out?0:1,'no early auction sounds');
}
now=s.readyAt;broadcast();
checkRound();assert.equal(guest.$('marketCustom').value,'');
const rejoined=client('host');rejoined.refresh();rejoined.check('auction');
host.key('Escape');host.check('');
game.act('host',{type:'bid',amount:100,id:first});
assert.equal(s.auction.bid,0,'late bid from the previous auction');
const initialDeadline=s.deadline;
now=initialDeadline-4000;
mover.$('@bid-100').click();host.check('');
assert.equal(s.deadline,initialDeadline+4500,'late bid extends bidding without reopening it');
host.key('a');host.$('@bid-200').click();
assert.equal(s.auction.leader,'host');timeout();
assert.equal(s.props[6].owner,'host');assert.equal(game.P('host').money,14800);
assert.equal(s.props[6].paid,200);
for (const c of seats) {
  c.check('');assert.ok(c.$('auctionInvite').hidden);
  assert.equal(c.openings(),c===out?0:2,'one gavel per round');
}
game.dispose();
console.log('Auction passed for five seats, two rounds, live bids, restored draft and reconnect.');
