/** Approved Santa Paws train, rendered separately from the game scene and HUD. */
export function createTrainScene(atlas, onFrame = () => {}) {
const c=document.createElement('canvas');c.width=2048;c.height=400;
let g=c.getContext('2d');g.translate(0,-704);
const trainLayer=document.createElement('canvas');trainLayer.width=2048;trainLayer.height=1104;
const trainInk=trainLayer.getContext('2d');
let start=0,running=false,disposed=false,raf=0,finish;
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
// Wheel baseline stays below the frame; the entire 482px consist parks around x=1024.
const STOP_X=783, IDLE_X=1556, BASELINE=990;
function curve(t){return {x:IDLE_X+(STOP_X-IDLE_X)*t,y:BASELINE};}
const samples=[];let length=0;for(let i=0;i<=1200;i++){let p=curve(i/1200);if(i)length+=Math.hypot(p.x-samples[i-1].x,p.y-samples[i-1].y);samples.push({...p,d:length});}
function at(d){if(d<=0)return {x:samples[0].x-d,y:samples[0].y};if(d>=length)return {...samples.at(-1)};let lo=0,hi=samples.length-1;while(hi-lo>1){let m=(lo+hi)>>1;samples[m].d<d?lo=m:hi=m;}return lerp(samples[lo],samples[hi],(d-samples[lo].d)/(samples[hi].d-samples[lo].d));}
const crop=(r,x,y,w)=>g.drawImage(atlas,...r,x,y,w,w*r[3]/r[2]);
// Static track art is cached once; wheels and steam remain animated.
const track=document.createElement('canvas');track.width=2048;track.height=1104;
const rail=track.getContext('2d');
for(let x=278;x<2048;x+=36){
  rail.fillStyle='rgba(36,65,109,.18)';rail.beginPath();rail.roundRect(x-3,983,17,34,5);rail.fill();
  rail.fillStyle='#855333';rail.beginPath();rail.roundRect(x,983,10,31,3);rail.fill();
  rail.fillStyle='#d3a16a';rail.fillRect(x+2,984,3,28);
  rail.fillStyle='#eaf7ff';rail.beginPath();rail.roundRect(x-2,983,14,5,2);rail.fill();
}
for(const y of [987,1005]){
  rail.save();rail.beginPath();rail.roundRect(270,y-4,1780,9,4);rail.clip();
  const glaze=rail.createLinearGradient(0,y-4,0,y+5);glaze.addColorStop(0,'#ffffff');glaze.addColorStop(.45,'#fff9ed');glaze.addColorStop(1,'#b9c9df');rail.fillStyle=glaze;rail.fillRect(270,y-4,1780,9);
  for(let x=260;x<2050;x+=24){rail.fillStyle='#d92c43';rail.beginPath();rail.moveTo(x,y-4);rail.lineTo(x+9,y-4);rail.lineTo(x+17,y+5);rail.lineTo(x+8,y+5);rail.closePath();rail.fill();}
  rail.fillStyle='rgba(255,255,255,.65)';rail.fillRect(270,y-3,1780,2);rail.restore();
  rail.strokeStyle='rgba(92,53,71,.35)';rail.lineWidth=1;rail.beginPath();rail.moveTo(270,y+5);rail.lineTo(2048,y+5);rail.stroke();
}
// The line starts behind the right-hand gifts and disappears under a snowdrift
// just beyond the locomotive's centre stop. Mask the cached track, not the scene.
rail.save();
rail.globalCompositeOperation='destination-in';
const buried=rail.createLinearGradient(STOP_X-100,0,STOP_X-12,0);
buried.addColorStop(0,'rgba(255,255,255,0)');
buried.addColorStop(.35,'rgba(255,255,255,.08)');
buried.addColorStop(.7,'rgba(255,255,255,.5)');
buried.addColorStop(1,'rgba(255,255,255,1)');
rail.fillStyle=buried;rail.fillRect(0,0,2048,1104);rail.restore();
// Uneven snow lips soften the rail ends instead of leaving a straight cutoff.
rail.save();rail.globalCompositeOperation='destination-out';
for(const [x,y,rx,ry] of [[STOP_X-64,987,30,6],[STOP_X-49,1005,28,6],[STOP_X-27,1013,23,4]]){
  rail.beginPath();rail.ellipse(x,y,rx,ry,-.12,0,Math.PI*2);rail.fill();
}
rail.restore();
// Foreground snow banks over the approach to the right gift; no hard rail cutoff.
rail.save();rail.globalCompositeOperation='destination-in';
const giftSnow=rail.createLinearGradient(1680,0,1772,0);
giftSnow.addColorStop(0,'rgba(255,255,255,1)');
giftSnow.addColorStop(.35,'rgba(255,255,255,.85)');
giftSnow.addColorStop(.7,'rgba(255,255,255,.2)');
giftSnow.addColorStop(1,'rgba(255,255,255,0)');
rail.fillStyle=giftSnow;rail.fillRect(0,0,2048,1104);rail.restore();
rail.save();rail.globalCompositeOperation='destination-out';
for(const [x,y,rx,ry] of [[1738,987,25,5],[1727,1005,23,5],[1718,1013,26,4]]){
  rail.beginPath();rail.ellipse(x,y,rx,ry,.15,0,Math.PI*2);rail.fill();
}
rail.restore();
const poses=[];
function draw(now){
if(disposed)return;
g.clearRect(0,0,2048,1104);
g.drawImage(track,0,0);
const elapsed=running?Math.max(0,(now-start)/1000):0, duration=3.6, u=Math.min(1,elapsed/duration); const eased=u<.7?u/.85:(.7+(u-.7)-(u-.7)*(u-.7)/.6)/.85; const travelled=length*eased,offset=[0,206,347];poses.length=0;
for(let i=0;i<3;i++){const dist=travelled-offset[i];const p=at(dist);const back=at(dist-(i?135:200));const angle=Math.atan2(p.y-back.y,p.x-back.x)-Math.PI;poses.push({...p,angle,dist,width:i?135:200});}
// Composite the whole consist through one soft foreground snow mask.
const sceneInk=g;g=trainInk;g.clearRect(0,0,2048,1104);
// Couplings attach to transformed chassis endpoints, not sprite bounding boxes.
function point(p,x,y){return {x:p.x+x*Math.cos(p.angle)-y*Math.sin(p.angle),y:p.y+x*Math.sin(p.angle)+y*Math.cos(p.angle)};}
for(let i=0;i<2;i++){let a=poses[i],b=poses[i+1];let p=point(a,a.width-16,-22),q=point(b,16,-22);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.lineCap='round';g.strokeStyle='#724912';g.lineWidth=10;g.stroke();g.strokeStyle='#f6cb63';g.lineWidth=5;g.stroke();}
for(let i=2;i>=0;i--){const p=poses[i];g.save();g.translate(p.x,p.y);g.rotate(p.angle);crop(i?[85,485,565,255]:[270,0,865,455],0,(i?-65:-112)+Math.sin(now*.015)*.65,i?135:200);if(i){crop([710,500,245,235],10,-100,50);crop([990,510,235,225],65,-108,56);}const a=-p.dist/(i?17:21);for(const x of i?[30,106]:[52,103,154]){g.save();g.translate(x,i?-6:-10);g.rotate(a);const z=i?34:42;crop([48,770,245,245],-z/2,-z/2,z);g.restore();}if(!i){
// Atlas rod eyes are at (52,54) and (427,54), not its corners.
const rodScale=102/375,pinX=52+Math.cos(a)*7,pinY=-10+Math.sin(a)*7;
crop([335,845,480,100],pinX-52*rodScale,pinY-54*rodScale,480*rodScale);
for(const x of [pinX,pinX+102]){g.beginPath();g.arc(x,pinY,3.4,0,Math.PI*2);g.fillStyle='#a86b12';g.fill();g.beginPath();g.arc(x,pinY,2.2,0,Math.PI*2);g.fillStyle='#ffe08a';g.fill();}
}g.restore();}
g.save();g.globalCompositeOperation='destination-in';
// Slightly diagonal feather follows the snow beside the gift, avoiding a vertical wipe.
const emergence=g.createLinearGradient(1744,965,1780,961);
emergence.addColorStop(0,'rgba(255,255,255,1)');
emergence.addColorStop(.45,'rgba(255,255,255,.85)');
emergence.addColorStop(1,'rgba(255,255,255,0)');
g.fillStyle=emergence;g.fillRect(0,0,2048,1104);g.restore();
g=sceneInk;g.drawImage(trainLayer,0,0);
// Occasional steam while idle, with an extra burst on stopping.
const stopAge=elapsed-duration;
const puffAge=running && stopAge>=0 && stopAge<2.4?stopAge:(now/1000)%5.5;
if(puffAge>=0 && puffAge<2.4){
  for(let i=0;i<12;i++){
    const age=puffAge-i*.035;if(age<0)continue;
    const x=poses[0].x+55+Math.sin(i*2.4)*18*age,y=BASELINE-112-age*(45+i*2);
    const radius=8+age*(12+i*.7);
    g.save();g.globalAlpha=Math.max(0,1-age/2.1)*.45;
    const cloud=g.createRadialGradient(x,y,0,x,y,radius);cloud.addColorStop(0,'white');cloud.addColorStop(.55,'rgba(255,255,255,.9)');cloud.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=cloud;g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.fill();g.restore();
  }
}
if(running && elapsed>=duration && finish){const done=finish;finish=undefined;done();}
onFrame();
raf=requestAnimationFrame(draw);
}
raf=requestAnimationFrame(draw);
return {
 canvas:c,
 play(){if(disposed)return Promise.resolve();if(finish)finish();start=performance.now();running=true;return new Promise(resolve=>{finish=resolve;});},
 reset(){running=false;start=0;if(finish){finish();finish=undefined;}},
 destroy(){disposed=true;cancelAnimationFrame(raf);if(finish)finish();}
};
}
