import { Effect, EffectAttribute, BlendFunction } from 'postprocessing'
import { PerspectiveCamera, Uniform } from 'three'

// March rays only on pixels belonging to the horizontal lacquer plane.
export function lacquer(c: PerspectiveCamera) {
  return new Effect(
    'TableReflections',
    `
 uniform mat4 invProj,proj,world,view;
 void mainImage(const in vec4 color,const in vec2 uv,const in float depth,out vec4 result){
   result=color;
   vec4 p=invProj*vec4(uv*2.-1.,depth*2.-1.,1.);
   p=world*(p/p.w);
   if(abs(p.y)>.0016||abs(p.x)>.76||abs(p.z)>1.37)return;
   vec3 ray=reflect(normalize(p.xyz-world[3].xyz),vec3(0.,1.,0.));
   for(int i=1;i<=22;i++){
    float d=float(i)*.047;
    vec4 clip=proj*view*vec4(p.xyz+ray*d,1.);
    vec3 q=clip.xyz/clip.w*.5+.5;
    if(any(lessThan(q.xy,vec2(0.)))||any(greaterThan(q.xy,vec2(1.))))break;
    float gap=getViewZ(readDepth(q.xy))-getViewZ(q.z);
    if(gap>0.&&gap<.065){
      result.rgb=mix(color.rgb,texture2D(inputBuffer,q.xy).rgb,.12*(1.-d*.9));
      break;
    }
   }
 }`,
    {
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ['invProj', new Uniform(c.projectionMatrixInverse)],
        ['proj', new Uniform(c.projectionMatrix)],
        ['world', new Uniform(c.matrixWorld)],
        ['view', new Uniform(c.matrixWorldInverse)],
      ]),
    },
  )
}
