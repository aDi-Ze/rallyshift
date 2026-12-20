import {Court} from './scene'
import {Sound} from './audio'
import {Replay} from './replay'
const sound=new Sound(),replay=new Replay()
import {Phone} from './phone'
const phone=new Phone()
const qr=document.createElement('canvas')
qr.style.cssText='position:fixed;top:0;left:0;width:220px'
document.body.append(qr)
phone.qr(qr)
phone.swing=()=>game.serve(0)
import {Game} from '../shared/game'
import {mouse,pose} from '../shared/pose'
const court=new Court(),game=new Game(location.search.includes('machine')?'machine':'bot')
let paddle=pose(),then=performance.now()
onpointermove=e=>paddle=mouse(e.clientX/innerWidth,e.clientY/innerHeight)
game.emit=(kind,side,at,speed)=>{
 sound.play(kind,at,speed);court.fx.trigger(kind,at)
 if(!side)phone.link.send({cue:kind})
}
onpointerdown=()=>{sound.unlock();game.serve(0)}
function frame(now:number){
 qr.hidden=phone.ready
 game.advance((now-then)/1000,[phone.ready?phone.motion.p:paddle]);then=now
 const f=game.f
 replay.record(now,f)
 const r=replay.view(now),v=r||f
 court.draw(v.pads[0],v.pads[1],v.ball,!!r)
 document.title=f.score.join(' : ')+' '+f.phase
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
