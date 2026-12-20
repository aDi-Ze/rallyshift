import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {EffectComposer,RenderPass,EffectPass,BloomEffect,VignetteEffect,ToneMappingEffect,ToneMappingMode} from 'postprocessing'
import {Impact} from './impact'
import type {Pose} from '../shared/pose'

function texture(draw:(c:CanvasRenderingContext2D)=>void,n=256){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 draw(canvas.getContext('2d')!)
 return new T.CanvasTexture(canvas)
}
function material(color:number,roughness=.6){
 return new T.MeshStandardMaterial({color,roughness})
}
function mesh(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){
 const o=new T.Mesh(g,m)
 parent.add(o);o.position.set(x,y,z)
 return o
}
function box(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
 return mesh(parent,new T.BoxGeometry(w,h,d),m,x,y,z)
}
function paddle(scene:T.Scene,near:boolean,neon:boolean){
 const group=new T.Group()
 scene.add(group)
 const wood=material(0xe6b77b)
 const pores=texture(c=>{
  c.fillStyle='#777';c.fillRect(0,0,256,256)
  for(let i=0;i<256;i+=4)for(let j=0;j<256;j+=4){c.fillStyle='#999';c.fillRect(i,j,2,2)}
 })
 for(const s of [-1,0,1]){
  const rubber=material(neon?0x007fa8:(s>0===near?0xb00116:0x101116),.54)
  rubber.bumpMap=pores;rubber.bumpScale=.0025;rubber.roughness=.68
  if(neon)rubber.emissive.set(0x00547e)
  const disc=mesh(group,new T.CylinderGeometry(.103,.103,s?.004:.009,80).rotateX(Math.PI/2),s?rubber:wood,0,0,s*.0065)
  disc.scale.y=1.09;disc.castShadow=true
 }
 const rim=mesh(group,new T.TorusGeometry(.103,.002,8,80),neon?new T.MeshBasicMaterial({color:new T.Color(0,3,5)}):wood)
 rim.scale.y=1.09
 const handle=mesh(group,new RoundedBoxGeometry(.045,.163,.035,4,.009),wood,0,-.157)
 handle.castShadow=true
 box(group,material(0x293a4a),0,-.156,.0175,.014,.146,.001)
 const grain=texture(c=>{
  c.fillStyle='#d99a59';c.fillRect(0,0,256,256)
  for(let i=0;i<250;i++){
   c.strokeStyle='rgba(66,25,6,'+Math.random()*.25+')';c.beginPath();c.moveTo(i,0);c.quadraticCurveTo(i-7,132,i+3,256);c.stroke()
  }
  c.fillStyle='#57251b';c.fillRect(35,0,34,256);c.fillRect(187,0,34,256)
 })
 grain.colorSpace=T.SRGBColorSpace;wood.color.set(0xffffff);wood.map=grain
 box(group,material(0xa9371d),0,-.222,.0182,.012,.012,.001)
 return group
}

export class Court{
 renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(58,1,.025,32)
 composer=new EffectComposer(this.renderer,{frameBufferType:T.HalfFloatType})
 near:T.Group
 far:T.Group
 ball:T.Mesh
 shadow:T.Mesh
 net:T.Mesh
 fx=new Impact(this.scene)
 ghosts:T.Mesh[]=[]
 floor:T.Mesh<T.BufferGeometry,T.Material>
 hall?:T.Texture
 constructor(neon=false){
  const {renderer:r,scene:s,camera,composer}=this
  document.body.prepend(r.domElement)
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
  s.background=new T.Color(0x081423);s.fog=new T.FogExp2(0x071225,.17)
  const pm=new T.PMREMGenerator(r),room=new RoomEnvironment()
  s.environment=pm.fromScene(room,.03).texture;s.environmentIntensity=neon?.58:.34
  room.dispose();pm.dispose()
  const light=new T.SpotLight(0xfff6ec,35,10,.94,.75)
  light.position.set(-1.3,3.6,1.4);light.castShadow=true;light.shadow.mapSize.set(1024,1024)
  light.shadow.bias=-.0002;light.shadow.radius=3
  s.add(light,light.target)
  const fill=new T.PointLight(0xcee3ff,11,7);fill.position.set(2,2,-2);s.add(fill)
  const steel=material(0x152739),wall=material(0x101c2d)
  const strip=new T.MeshBasicMaterial({color:new T.Color(.15,1.4,2)})
  this.floor=box(s,neon?wall:material(0x942735),0,-.8,0,16,.08,16)
  this.floor.receiveShadow=true
  if(!neon){
   this.hall=new T.TextureLoader().load('/hall.png');this.hall.colorSpace=T.SRGBColorSpace
   s.background=this.hall
   this.floor.material=new T.ShadowMaterial({opacity:.42})
   s.fog=null
  }
  if(neon){
  for(let i=-12;i<=12;i++){
   box(s,wall,i*.54,1.25,-5,.51,4,.1)
   box(s,steel,i*.54,1.25,-4.94,.015,4,.05)
   box(s,strip,i*.54,1.72,-4.88,.39,.021,.03)
   box(s,steel,i*.54,-.29,-3.8,.52,.94,.1)
   box(s,strip,i*.54,.17,-3.75,.51,.009,.01)
  }
  for(const side of [-1,1]){
   for(let i=-4;i<=3;i++){
    box(s,steel,side*3,-.3,i,.12,.93,.97)
    box(s,strip,side*3,.16,i,.13,.014,.97)
    box(s,wall,side*4,1,i,.1,4,.97)
    box(s,strip,side*3.92,1.32,i,.04,1.75,.024)
   }
  }
  }
  for(const side of [-1,1]){
   box(s,steel,side*.65,-.55,0,.035,.046,2.4)
   for(const end of [-1,1])box(s,steel,side*.65,-.4,end*1.19,.064,.77,.065)
  }
  const top=new T.MeshPhysicalMaterial({color:neon?0x03437b:0x055441,roughness:.49,clearcoat:.24,clearcoatRoughness:.41})
  const fleck=texture(c=>{
   const pixels=c.createImageData(512,512)
   for(let i=0;i<pixels.data.length;i+=4){
    const v=210+Math.random()*45
    pixels.data.set([v,v,v,255],i)
   }
   c.putImageData(pixels,0,0)
  },512)
  fleck.wrapS=fleck.wrapT=T.RepeatWrapping;fleck.repeat.set(2,4);fleck.anisotropy=8
  top.map=fleck;top.bumpMap=fleck;top.bumpScale=.001
  box(s,steel,0,-.058,0,1.53,.08,2.74)
  box(s,top,0,-.01,0,1.525,.02,2.74).receiveShadow=true
  const white=neon?strip:material(0xf7fffc)
  for(const dir of [-1,1]){
   box(s,white,.7525*dir,.0005,0,.02,.001,2.74)
   box(s,white,0,.0005,1.36*dir,1.525,.001,.02)
   box(s,steel,.874*dir,.04,0,.025,.25,.03)
   box(s,white,.874*dir,.164,0,.026,.006,.031)
   box(s,steel,.82*dir,-.055,0,.14,.024,.028)
  }
  box(s,white,0,.0005,0,.004,.001,2.74)
  if(neon)for(let j=-13;j<=13;j++){
   const grid=material(0x12739a)
   if(Math.abs(j)<8)box(s,grid,j*.1,.0001,0,.001,.0002,2.74)
   box(s,grid,0,.0001,j*.1,1.525,.0002,.001)
  }
  const alpha=texture(c=>{c.fillStyle='white';c.fillRect(0,0,3,32);c.fillRect(0,0,32,3)},32)
  alpha.wrapS=alpha.wrapT=T.RepeatWrapping;alpha.repeat.set(140,12)
  this.net=mesh(s,new T.PlaneGeometry(1.746,.1525,50,6),new T.MeshBasicMaterial({color:neon?0x49eeff:0x08101a,alphaMap:alpha,alphaTest:.06,transparent:true,side:T.DoubleSide}),0,.07625)
  box(s,white,0,.152,0,1.746,.012,.003)
  this.near=paddle(s,true,neon);this.far=paddle(s,false,neon)
  for(let j=0;j<3;j++){
   const ghost=mesh(s,new T.CircleGeometry(.103,48),new T.MeshBasicMaterial({color:neon?0x46e6ff:0xb9141c,transparent:true,depthWrite:false}))
   this.ghosts.push(ghost)
  }
  this.ball=mesh(s,new T.SphereGeometry(.02,32,24),new T.MeshPhysicalMaterial({color:0xffffff,emissive:0x858585,roughness:.3,sheen:.5}))
  const shadow=texture(c=>{
   const g=c.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'black');g.addColorStop(1,'transparent')
   c.fillStyle=g;c.fillRect(0,0,256,256)
  })
  this.shadow=mesh(s,new T.PlaneGeometry(.15,.15),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}))
  this.shadow.rotation.x=-Math.PI/2
  composer.addPass(new RenderPass(s,camera))
  composer.addPass(new EffectPass(camera,new BloomEffect({intensity:.48,luminanceThreshold:1,mipmapBlur:true}),new ToneMappingEffect({mode:ToneMappingMode.ACES_FILMIC}),new VignetteEffect({darkness:.46})))
  this.resize();window.addEventListener('resize',this.resize)
 }
 resize=()=>{
  this.renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
  this.composer.setSize(innerWidth,innerHeight)
  this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix()
 }
 draw(a:Pose,b:Pose,ball:number[],replay=false){
  const [x,y,z]=ball
  const {camera,near,far}=this
  camera.position.set(a.x*.22+Math.max(0,z)*x*.06,.65,2.1)
  camera.lookAt(a.x*.14,.085,.32)
  if(this.hall){
   this.scene.background=replay?new T.Color(0x111a29):this.hall
   if((this.floor.material instanceof T.ShadowMaterial)===replay){
    this.floor.material.dispose();this.floor.material=replay?material(0x892539):new T.ShadowMaterial({opacity:.42})
   }
  }
  const k=this.fx.kick
  camera.position.x+=(Math.random()-.5)*.022*k
  camera.position.y+=(Math.random()-.5)*.018*k
  camera.fov=58+3*k;camera.updateProjectionMatrix()
  if(replay){camera.position.set(2.55,1.78,.6);camera.lookAt(0,0,0)}
  const target=new T.Vector3(a.x,a.y,a.z)
  const speed=target.distanceTo(near.position)
  this.ghosts.forEach((m,i)=>{
   m.visible=!replay&&speed>.023&&speed<.45
   m.position.copy(near.position).lerp(target,i/3);m.quaternion.copy(near.quaternion)
   ;(m.material as T.MeshBasicMaterial).opacity=.04+.043*i
  })
  near.position.copy(target);far.position.set(-b.x,b.y,-b.z)
  near.rotation.set(a.pitch,a.yaw,(a.left?-.76:.76)+a.roll,'YXZ')
  near.scale.x=a.left?-1:1
  far.rotation.set(b.pitch,-b.yaw,-.72-b.roll)
  this.ball.position.set(x,y,z)
  this.shadow.visible=Math.abs(x)<.76&&Math.abs(z)<1.37
  this.shadow.position.set(x,.002,z)
  this.shadow.scale.setScalar(.55+y*1.65)
  ;(this.shadow.material as T.MeshBasicMaterial).opacity=.7/(1+4*y)
  this.fx.update(this.ball.position,this.net)
  this.composer.render()
 }
}
