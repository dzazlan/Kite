import test from 'node:test';import assert from 'node:assert/strict';import {flow} from '../map.js';
const R=60,q={a:0,p:.5},ends=turn=>{const l=flow(q,R,8,0,turn),a=l[0],b=l[l.length-1];return[b[0]-a[0],b[1]-a[1]]};

test('a wind line runs the way the wind blows on the dial, whichever way the dial is turned',()=>{for(const turn of[0,Math.PI/2,Math.PI,-Math.PI/2,2.3]){const[x,y]=ends(turn),l=Math.hypot(x,y);
  assert.ok((x*Math.sin(turn)-y*Math.cos(turn))/l>.93,`${turn}: ${x} ${y}`)}});
test('more wind, longer lines',()=>{const len=ms=>{const l=flow(q,R,ms,0,0);return l[0][1]-l[l.length-1][1]};assert.ok(len(12)>len(4)*1.5)});
