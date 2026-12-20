import {Court} from './scene'
import {Game} from '../shared/game'
import {mouse,pose} from '../shared/pose'
const court=new Court(),game=new Game(location.search.includes('machine')?'machine':'bot')
let paddle=pose(),then=performance.now()
onpointermove=e=>paddle=mouse(e.clientX/innerWidth,e.clientY/innerHeight)
onpointerdown=()=>game.serve(0)
function frame(now:number){
 game.advance((now-then)/1000,[paddle]);then=now
 const f=game.f
 court.draw(f.pads[0],f.pads[1],f.ball)
 document.title=f.score.join(' : ')+' '+f.phase
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
