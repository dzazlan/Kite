// Two thumbs on the ends of the bar. x, y in pixels of the picture, y grows towards the player. node --test tests/grips.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {Grips} from '../ui/grips.js';
const run=(g,s,dt=1/60)=>{for(let t=0;t<s;t+=dt)g.step(dt)},near=(a,b,d=.02)=>assert.ok(Math.abs(a-b)<=d,`${a} is not ${b}`);
const two=o=>{const g=new Grips({sheet:.5,rest:.2,...o});g.down(1,80,600,390);g.down(2,310,600,390);return g};
test('taking hold changes nothing, wherever the thumbs land',()=>{const g=two();g.step(1/60);near(g.sheet,.5,.001);near(g.steer,0,.001)});
test('the right end nearer steers right, the left end left; both give power, both away take it',()=>{let g=two();g.move(2,310,650);run(g,.2);assert.ok(g.steer>.4,`${g.steer}`);g=two();g.move(1,80,650);run(g,.2);assert.ok(g.steer<-.4);g=two();g.move(1,80,650);g.move(2,310,650);run(g,.2);near(g.steer,0);assert.ok(g.sheet>.85);g=two();g.move(1,80,560);g.move(2,310,560);run(g,.2);assert.ok(g.sheet<.2)});
test('fingers that cross keep their own ends',()=>{const g=two();g.move(1,330,650);g.move(2,60,600);run(g,.2);assert.ok(g.steer<-.4)});
test('from two thumbs to one: no jump in power or steering, and it goes on from there',()=>{const g=two();g.move(1,80,640);g.move(2,310,660);run(g,.1);const s=g.sheet,t=g.steer;g.up(1);g.step(1/60);near(g.sheet,s,.01);near(g.steer,t,.06);run(g,.6);near(g.steer,0,.05);near(g.sheet,s,.01);g.move(2,355,660);run(g,.1);near(g.steer,.5,.06)});
test('one thumb: sideways steers, down is power',()=>{const g=new Grips({sheet:.4});g.down(1,200,600,390);g.move(1,155,640);run(g,.1);near(g.steer,-.5,.05);assert.ok(g.sheet>.6)});
test('let go, the bar slides away to its rest and straightens, not at once',()=>{const g=two();g.move(2,310,700);run(g,.1);const s=g.sheet;g.up(1);g.up(2);g.step(1/60);assert.ok(g.sheet>s-.1&&g.sheet<=s);run(g,2);near(g.sheet,.2);near(g.steer,0)});
test('when the phone takes the fingers away it is no letting go: the power stays',()=>{const g=two();g.move(1,80,650);g.move(2,310,650);run(g,.1);const s=g.sheet;g.cancel();run(g,2);near(g.sheet,s,.001);near(g.steer,0);g.down(3,100,600,390);g.up(3);run(g,2);near(g.sheet,.2)});
test('a third finger does nothing',()=>{const g=two();assert.equal(g.down(3,200,600,390),false);g.move(3,200,900);run(g,.1);near(g.sheet,.5,.001)});
test('how far it goes can be set',()=>{const a=two({travel:200}),b=two({travel:80});for(const g of[a,b]){g.move(1,80,620);g.move(2,310,620);run(g,.1)}assert.ok(b.sheet>a.sheet+.1)});
