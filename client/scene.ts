import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {EffectComposer,RenderPass,EffectPass,BloomEffect,VignetteEffect,ToneMappingEffect,ToneMappingMode} from 'postprocessing'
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
  const rubber=material(neon?0x007fa8:(s>0===near?0x111319:0xce0d25),.54)
  rubber.bumpMap=pores;rubber.bumpScale=.001
  if(neon)rubber.emissive.set(0x00547e)
  const disc=mesh(group,new T.CylinderGeometry(.103,.103,s?.004:.009,80).rotateX(Math.PI/2),s?rubber:wood,0,0,s*.0065)
  disc.scale.y=1.09;disc.castShadow=true
 }
 const rim=mesh(group,new T.TorusGeometry(.103,.002,8,80),neon?new T.MeshBasicMaterial({color:new T.Color(0,3,5)}):wood)
 rim.scale.y=1.09
 const handle=mesh(group,new RoundedBoxGeometry(.045,.163,.035,4,.009),wood,0,-.157)
 handle.castShadow=true
 box(group,material(0x293a4a),0,-.156,.0175,.014,.146,.001)
 if(near){
  const glove=material(0x202a38,.87)
  mesh(group,new RoundedBoxGeometry(.084,.096,.061,5,.027),glove,.019,-.198,-.008)
  for(let i=0;i<4;i++)mesh(group,new RoundedBoxGeometry(.056,.019,.032,5,.009),glove,-.004,-.164-i*.019,.021)
  mesh(group,new RoundedBoxGeometry(.029,.083,.031,5,.014),glove,.025,-.157,.032).rotation.z=.48
  mesh(group,new RoundedBoxGeometry(.075,.24,.06,4,.025),glove,.03,-.34).rotation.z=.08
  box(group,material(0x16b5d4),.029,-.25,.001,.077,.009,.063)
 }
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
 constructor(neon=false){
  const {renderer:r,scene:s,camera,composer}=this
  document.body.prepend(r.domElement)
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
  s.background=new T.Color(0x081423);s.fog=new T.FogExp2(0x071225,.17)
  const pm=new T.PMREMGenerator(r),room=new RoomEnvironment()
  s.environment=pm.fromScene(room,.03).texture;s.environmentIntensity=.58
  room.dispose();pm.dispose()
  const light=new T.SpotLight(0xfff6ec,48,10,.94,.75)
  light.position.set(-1.3,3.6,1.4);light.castShadow=true;light.shadow.mapSize.set(1024,1024)
  light.shadow.bias=-.0002;light.shadow.radius=3
  s.add(light,light.target)
  const fill=new T.PointLight(0x9edfff,16,7);fill.position.set(2,2,-2);s.add(fill)
  const steel=material(0x152739),wall=material(0x101c2d)
  const strip=new T.MeshBasicMaterial({color:new T.Color(.15,1.4,2)})
  box(s,wall,0,-.8,0,16,.08,16).receiveShadow=true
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
   for(const end of [-1,1])box(s,steel,side*.65,-.4,end*1.19,.064,.77,.065)
  }
  const top=new T.MeshPhysicalMaterial({color:neon?0x03437b:0x12734c,roughness:.38,clearcoat:.36,clearcoatRoughness:.26})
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
  this.net=mesh(s,new T.PlaneGeometry(1.746,.1525,50,6),new T.MeshBasicMaterial({color:neon?0x49eeff:0x101524,alphaMap:alpha,alphaTest:.32,side:T.DoubleSide}),0,.07625)
  box(s,white,0,.152,0,1.746,.012,.003)
  this.near=paddle(s,true,neon);this.far=paddle(s,false,neon)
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
 draw(a:Pose,b:Pose,ball:number[]){
  const [x,y,z]=ball
  const {camera,near,far}=this
  camera.position.set(a.x*.22+Math.max(0,z)*x*.06,.65,2.1)
  camera.lookAt(a.x*.14,.085,.32)
  near.position.set(a.x,a.y,a.z);far.position.set(-b.x,b.y,-b.z)
  near.rotation.set(a.pitch,a.yaw,(a.left?-.76:.76)+a.roll,'YXZ')
  near.scale.x=a.left?-1:1
  far.rotation.set(b.pitch,-b.yaw,-.72-b.roll)
  this.ball.position.set(x,y,z)
  this.shadow.visible=Math.abs(x)<.76&&Math.abs(z)<1.37
  this.shadow.position.set(x,.002,z)
  this.shadow.scale.setScalar(.55+y*1.65)
  ;(this.shadow.material as T.MeshBasicMaterial).opacity=.7/(1+4*y)
  this.composer.render()
 }
}
