import {useEffect,useRef} from 'react';
import {BALL_RADIUS,createBalls,stepBalls} from './lib/ball-motion.mjs';
export default function TableFelt({fourBall,moving}:{fourBall:boolean,moving:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const surface=ref.current;if(!surface)return;
  const nodes=Array.from(surface.querySelectorAll('i'));
  let width=0,height=0,balls:ReturnType<typeof createBalls>=[],frame=0,last=0;
  const paint=()=>balls.forEach((b,i)=>{nodes[i].style.left=(b.x-BALL_RADIUS)+'px';nodes[i].style.top=(b.y-BALL_RADIUS)+'px';});
  const resize=()=>{width=surface.clientWidth;height=surface.clientHeight;if(width<40||height<25)return;balls=createBalls(nodes.length,width,height);paint();};
  const observer=new ResizeObserver(resize);observer.observe(surface);resize();
  const tick=(time:number)=>{if(last&&document.visibilityState==='visible'&&width>=40&&height>=25){stepBalls(balls,width,height,(time-last)/1000);paint();}last=time;frame=requestAnimationFrame(tick);};
  if(moving)frame=requestAnimationFrame(tick);
  return()=>{observer.disconnect();cancelAnimationFrame(frame);};
 },[fourBall,moving]);
 return <div className={`felt ${fourBall?'blue':''}`} ref={ref} aria-hidden="true"><i/><i/><i/>{fourBall&&<i/>}</div>;
}
