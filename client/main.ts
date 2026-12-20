import {Match,roomPath} from './match'
import {Play} from './play'
import {Sound} from './audio'
const code=roomPath(),m=new Match(code||location.search.includes('online')?'online':'bot',code)
const sound=new Sound(),play=new Play(m,sound,false),app=document.getElementById('app')!
app.style.cssText='position:fixed;top:0;left:0'
app.innerHTML='<canvas></canvas><br><button>Mouse</button> '+m.share
m.phone.qr(app.querySelector('canvas')!)
app.querySelector('button')!.onclick=()=>{m.usingMouse=true}
onpointermove=e=>play.move(e.clientX/innerWidth,e.clientY/innerHeight)
onpointerdown=()=>{sound.unlock();m.flick()}
let then=performance.now()
function frame(now:number){
 m.step((now-then)/1000,now);then=now
 app.hidden=m.active
 if(m.active)play.draw(now)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
