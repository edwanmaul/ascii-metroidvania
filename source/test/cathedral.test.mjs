import test from 'node:test';
import assert from 'node:assert/strict';
import { canRead, meltTime, meltProgress, testimony } from '../src/doctrine.js';
import { fx, updateFx } from '../src/fx.js';
import { TICK } from '../src/config.js';
import { Level } from '../src/level.js';
import { freshSave } from '../src/save.js';

test('the mural triggers only on the cathedral floor away from the bench', () => {
  const p={x:33.6, y:10.2, w:.8, h:1.8, grounded:true};
  assert.ok(canRead('kuil',p));
  assert.ok(!canRead('kuil',{...p,x:30.1}));
  assert.ok(!canRead('kuil',{...p,grounded:false}));
  assert.ok(!canRead('masuk',p));
});

test('TAK melts in order and fully disappears on a return visit', () => {
  assert.ok(meltProgress(.2,0)>meltProgress(.2,1));
  assert.equal(meltProgress(.2,2),0);
  for(let i=0;i<3;i++) assert.equal(meltProgress(meltTime,i),1);
});

test('the voice of the Book follows CUR without changing progression', () => {
  const save=freshSave();
  assert.match(testimony(save)[2][1],/Carilah CUR/);
  save.dash=true;
  assert.match(testimony(save)[2][1],/membawa CUR/);
  assert.equal(save.doctrine,false);
});

test('falling ink spreads on stone, misses open air and evaporates', () => {
  const level=new Level('    #\n##  #');
  const drop={kind:'drop',y:.99,vx:0,vy:3,grav:4,life:12,max:12};
  fx.parts=[{...drop,x:1.5},{...drop,x:2.5}];
  updateFx(TICK,level);
  assert.equal(fx.parts[0].kind,'pool');
  assert.equal(fx.parts[0].y,1);
  assert.equal(fx.parts[1].kind,'drop');
  for(let i=0;i<35;i++) updateFx(TICK,level);
  assert.equal(fx.parts.length,0);
});
