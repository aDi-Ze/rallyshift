import {Court} from './scene'
import {mouse,pose} from '../shared/pose'
const court=new Court()
let paddle=pose()
onpointermove=e=>paddle=mouse(e.clientX/innerWidth,e.clientY/innerHeight)
function frame(){
 court.draw(paddle,pose(),[0,.3,.8])
 requestAnimationFrame(frame)
}
frame()
