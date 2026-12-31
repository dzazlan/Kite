// Front and back rolls: no line ever goes through the board, alone or together with a grab, the board off or a kite loop. node --test tests/roll.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {rollLagoon} from './rollrig.mjs';
for(const side of[1,-1])for(const roll of['front','back'])test(`${roll} roll to the ${side>0?'right':'left'}: the lines pass beside the board`,async()=>{for(const more of[null,'indy','melon','mute','stale','tail','nose','board','onefoot','one','loop',roll]){
  const q=await rollLagoon(side,roll,more);assert.ok(q.turned>5,`${roll} ${more}: he goes round, ${q.turned}`);assert.ok(q.near>0,`${roll} with ${more}: a line is ${(-q.near).toFixed(2)} m inside the board`)}});
