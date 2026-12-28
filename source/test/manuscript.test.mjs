import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSave, writeSave, freshSave } from '../src/save.js';
import { manuscriptMap, seals, intact, inscription, notes } from '../src/manuscript.js';
import { Level } from '../src/level.js';
import { ROOMS } from '../src/rooms.js';
import { fx } from '../src/fx.js';
import { fracture } from '../src/ink.js';

const v1 = 'ascii-metroidvania-save-v1', v3 = 'ascii-metroidvania-save-v3';
const legacy = JSON.stringify({
  bench:{room:'kuil',x:30.5,y:12}, dash:true, bossDead:true, copy:'HAPUSLAH DOS@',
  freed:true, visited:{masuk:true,kuil:true}, seen:{masuk:true}, extra:42,
});

test('old checkpoint and unlocks survive migration and the original stays byte-identical', () => {
  const data = new Map([[v1,legacy]]);
  globalThis.localStorage = { getItem:k=>data.get(k) ?? null, setItem:(k,v)=>data.set(k,v) };
  const save = loadSave();
  assert.deepEqual(save,{...freshSave(),...JSON.parse(legacy)});
  assert.equal(data.size,1);
  save.broken.well = save.notes.floor = true;
  assert.ok(writeSave(save));
  assert.deepEqual(loadSave(),save);
  assert.equal(data.get(v1),legacy);
  data.set(v3,'{');
  assert.equal(loadSave().dash,true);
  globalThis.localStorage.setItem=()=>{throw Error('quota');};
  assert.equal(writeSave(freshSave()),false);
  assert.equal(data.get(v1),legacy);
  delete globalThis.localStorage;
});

test('each FRG seal opens only its own cells and leaves the map reusable', () => {
  for (const seal of seals) {
    const room=ROOMS.find(r=>r.id===seal.room), save=freshSave();
    const before=new Level(manuscriptMap(room,save));
    save.broken[seal.id]=true;
    const after=new Level(manuscriptMap(room,save));
    assert.equal(intact(room.id,save).length,0);
    for(let y=0;y<before.h;y++) for(let x=0;x<before.w;x++){
      const inside=x>=seal.x && x<seal.x+seal.w && y>=seal.y && y<seal.y+seal.h;
      if(inside) assert.ok(before.solid(x,y) && !after.solid(x,y));
      else assert.equal(before.raw(x,y),after.raw(x,y));
    }
    assert.equal(manuscriptMap(room,freshSave()),room.map.trim());
  }
});

test('the shaft meets the archive and every note has a unique permanent ID', () => {
  const save=freshSave();
  save.broken.well=true;
  const [prison,archive]=['masuk','arsip'].map(id=>ROOMS.find(r=>r.id===id));
  const a=new Level(manuscriptMap(prison,save)), b=new Level(archive.map);
  assert.equal(prison.y+a.h,archive.y);
  for(let x=0;x<b.w;x++) assert.equal(a.solid(x+archive.x,a.h-1),b.solid(x,0));
  assert.equal(new Set(notes.map(n=>n.id)).size, notes.length);
});

test('enemy ink scatters the letters of its own inscription', () => {
  const word=inscription('HAPUSLAH DOS@',2);
  assert.equal(word,'·OS@');
  fracture({x:1,y:1,w:1,h:1,type:'flyer',inscription:word},1,true);
  const glyphs=fx.parts.splice(0).filter(p=>p.kind==='glyph').map(p=>p.ch);
  assert.deepEqual(new Set(glyphs), new Set(word));
});
