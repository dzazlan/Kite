import {test} from 'node:test';
import assert from 'node:assert/strict';
import {KiteBarInput} from '../ui/bar.js';
test('bar pull increases power and push depowers',()=>{
 let i=new KiteBarInput();i.setBar(.5,.78);assert.ok(i.snapshot().sheet>.99);i.setBar(.5,.27);assert.equal(i.snapshot().sheet,0);
});
test('drag left/right maps to normalized steering',()=>{
 let i=new KiteBarInput();i.setBar(.12,.525);assert.equal(i.snapshot().steer,-1);i.setBar(.88,.525);assert.equal(i.snapshot().steer,1);
});
test('S pulls and W pushes',()=>{
 let i=new KiteBarInput();let p=i.sheet;i.keyDown('s');i.step(.1);assert.ok(i.sheet>p);i.keyUp('s');i.keyDown('w');i.step(.1);assert.ok(Math.abs(i.sheet-p)<1e-10);
});
test('keys steer and center on release',()=>{
 let i=new KiteBarInput();i.keyDown('d');i.step(.1);let s=i.steer;assert.ok(s>0);i.keyUp('d');i.step(.1);assert.ok(i.steer<s);
});
test('release zeroes controls and reconnect restores a safe initial sheet',()=>{
 let i=new KiteBarInput();i.setBar(1,1);i.setReleased(true);assert.deepEqual(i.snapshot(),{steer:0,sheet:0,edge:0,jump:false,released:true,dragging:false});i.setReleased(false);assert.equal(i.sheet,.4);
});
test('pause clears held keys and prevents changes',()=>{
 let i=new KiteBarInput();i.keyDown('a');i.setEnabled(false);let p=i.snapshot();i.setBar(1,1);i.step(.1);assert.deepEqual(i.snapshot(),p);
});
test('action requests use non-repeating keys',()=>{
 let a=[],i=new KiteBarInput({onAction:x=>a.push(x)});i.keyDown(' ');i.keyDown(' ',true);i.keyDown('r');i.keyDown('escape');i.keyDown('c');assert.deepEqual(a,['jump','release','pause','camera']);
});
test('pulled anywhere on the picture: sideways steers, down adds power to what there was, letting go straightens the bar only',()=>{
 let i=new KiteBarInput({initialSheet:.5});i.grab(7);i.pull(7,45,0);assert.ok(Math.abs(i.snapshot().steer-.5)<.01);assert.equal(i.snapshot().sheet,.5);i.pull(7,-300,50);assert.equal(i.snapshot().steer,-1);assert.ok(i.snapshot().sheet>.7);i.pull(8,90,0);assert.equal(i.snapshot().steer,-1,'another finger');const p=i.sheet;i.letGo(7);assert.equal(i.snapshot().steer,0);assert.equal(i.snapshot().sheet,p);assert.ok(!i.dragging);
});
