import {Court} from './scene'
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
onpointerdown=()=>game.serve(0)
function frame(now:number){
 qr.hidden=phone.ready
 game.advance((now-then)/1000,[phone.ready?phone.motion.p:paddle]);then=now
 const f=game.f
 court.draw(f.pads[0],f.pads[1],f.ball)
 document.title=f.score.join(' : ')+' '+f.phase
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
