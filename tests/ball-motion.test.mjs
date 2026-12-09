import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBalls,stepBalls,BALL_RADIUS as r} from '../coursework/src/lib/ball-motion.mjs';
test('head-on collision exchanges velocities without passing through',()=>{
 const balls=[{x:40,y:30,vx:30,vy:0},{x:50,y:30,vx:-30,vy:0}];
 stepBalls(balls,200,70,.05);assert.ok(balls[0].vx<0&&balls[1].vx>0);assert.ok(balls[1].x-balls[0].x>=2*r);
});
test('three and four balls remain separated and inside cushions across frame delays',()=>{
 for(const count of [3,4])for(const width of [120,300]){
 const balls=createBalls(count,width,74);
 for(let frame=0;frame<12000;frame++){
 stepBalls(balls,width,74,frame%100===0?1:1/60);
 for(const b of balls)assert.ok(b.x>=r-.001&&b.x<=width-r+.001&&b.y>=r-.001&&b.y<=74-r+.001);
 for(let i=0;i<count;i++)for(let j=i+1;j<count;j++)assert.ok(Math.hypot(balls[i].x-balls[j].x,balls[i].y-balls[j].y)>=2*r-.001);
 }
 }
});
