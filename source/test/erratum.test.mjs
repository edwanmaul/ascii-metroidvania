import test from 'node:test';
import assert from 'node:assert/strict';
import { createRival, challenge, remember, hitRival, stepRival, stunRival, rivalStrike } from '../src/erratum.js';
import { ROOMS } from '../src/rooms.js';
import { Level } from '../src/level.js';
import { loadSave, writeSave } from '../src/save.js';

const player={x:34.6,w:.8,grounded:true,facing:1};
function until(r,phase,p=player,cur=true) {
  for(let i=0;i<200 && r.phase!==phase;i++) stepRival(r,p,cur,()=>{});
  assert.equal(r.phase,phase);
}

test('learns three recent actions, never copying unavailable CUR or raw movement',()=>{
  const r=createRival();
  for(const a of ['jump','dash','swing','swing','parry','plungeStart']) remember(r,a,false);
  assert.deepEqual(r.memory,['swing','parry','plungeStart']);
  remember(r,'dash',true);
  assert.deepEqual(r.memory,['parry','plungeStart','dash']);
  until(r,'warn');
  assert.equal(r.move,'parry');
  assert.equal(rivalStrike(r),null);
  until(r,'guard');
  const hp=r.hp;
  assert.equal(hitRival(r,2),'blocked');
  assert.equal(r.hp,hp);
  assert.equal(r.move,'swing');
  until(r,'attack');
  assert.ok(rivalStrike(r));
  stunRival(r);
  assert.equal(rivalStrike(r),null);
  assert.equal(hitRival(r,2),'hit');
  assert.equal(r.hp,hp-2);
  assert.equal(hitRival(r,1),'miss');
});

test('ink teleport warns before the copied plunge, lands and recovers',()=>{
  const r=createRival();
  remember(r,'plungeStart',true);
  until(r,'fade');
  assert.equal(hitRival(r,2),'miss');
  assert.equal(r.destination,35);
  until(r,'warn');
  assert.ok(r.y<10);
  until(r,'attack');
  assert.ok(rivalStrike(r));
  until(r,'recover');
  assert.equal(r.y,12.6);
  assert.equal(rivalStrike(r),null);
});

test('dash and teleport stay within the sealed arena on both edges',()=>{
  for(const x of [23,42]){
    const p={...player,x};
    const r=createRival();
    remember(r,'dash',true);
    until(r,'attack',p);
    assert.equal(r.move,'dash');
    assert.ok(rivalStrike(r));
    r.spent=true;
    assert.equal(rivalStrike(r),null);
    until(r,'recover',p);
    assert.ok(r.x>=23 && r.x+r.w<=43);
  }
});

test('arena stays open outside the duel, with independent victory and old saves',()=>{
  const room=ROOMS.find(r=>r.id==='jurang'), lv=new Level(room.map);
  for(const locked of [false,true,false]){
    lv.locked=locked;
    for(const x of [22,43]) assert.equal(lv.solid(x,14),locked);
  }
  const data=new Map([['ascii-metroidvania-save-v3',JSON.stringify({bossDead:true,dash:true,doctrine:true,notes:{name:true}})]]);
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  try {
    const save=loadSave();
    assert.ok(challenge({room,player,save}));
    assert.deepEqual(save.sightings,{});
    save.erratumDefeated=true;
    writeSave(save);
    assert.deepEqual(loadSave(),save);
    assert.ok(!challenge({room,player,save:loadSave()}));
  } finally { delete globalThis.localStorage; }
});
