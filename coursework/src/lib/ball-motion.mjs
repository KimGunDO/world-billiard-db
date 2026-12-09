export const BALL_RADIUS=4.5;
export function createBalls(count,width,height){
 const positions=[[.22,.3],[.72,.65],[.6,.3],[.35,.72]];
 const velocities=[[36,17],[-29,-22],[-25,27],[31,-19]];
 return positions.slice(0,count).map(([x,y],i)=>({x:x*width,y:y*height,vx:velocities[i][0],vy:velocities[i][1]}));
}
export function stepBalls(balls,width,height,elapsed){
 const r=BALL_RADIUS,diameter=2*r,steps=Math.max(1,Math.ceil(Math.min(elapsed,.05)*120)),dt=Math.min(elapsed,.05)/steps;
 const wall=b=>{if(b.x<r){b.x=r;b.vx=Math.abs(b.vx);}if(b.x>width-r){b.x=width-r;b.vx=-Math.abs(b.vx);}if(b.y<r){b.y=r;b.vy=Math.abs(b.vy);}if(b.y>height-r){b.y=height-r;b.vy=-Math.abs(b.vy);}};
 for(let k=0;k<steps;k++){
  for(const b of balls){b.x+=b.vx*dt;b.y+=b.vy*dt;wall(b);}
  for(let pass=0;pass<6;pass++){
   for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
    const a=balls[i],b=balls[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    if(d>=diameter)continue;
    const nx=d?dx/d:1,ny=d?dy/d:0,shift=(diameter-d)/2+.00001;
    a.x-=nx*shift;a.y-=ny*shift;b.x+=nx*shift;b.y+=ny*shift;
    const approach=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
    if(approach>0){a.vx-=approach*nx;a.vy-=approach*ny;b.vx+=approach*nx;b.vy+=approach*ny;}
   }
   for(const b of balls)wall(b);
  }
 }
 return balls;
}
