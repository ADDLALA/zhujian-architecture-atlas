import * as THREE from 'three';

export class AtlasOcean{
 constructor(scene){
  this.uniforms={uTime:{value:0},uNight:{value:0},uDetail:{value:0}};
  const vertex=`varying vec3 vPosition;varying vec2 vUv;void main(){vec4 p=modelMatrix*vec4(position,1.0);vPosition=p.xyz;vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}`;
  this.material=new THREE.ShaderMaterial({uniforms:this.uniforms,vertexShader:vertex,fragmentShader:`varying vec3 vPosition;uniform float uTime,uNight,uDetail;void main(){vec2 p=vPosition.xz;float swell=sin(p.x*.027+p.y*.016)+sin(p.y*.041-p.x*.012);vec3 day=mix(vec3(.58,.82,.81),vec3(.66,.87,.84),.5+swell*.12);vec3 night=vec3(.075,.20,.25);vec3 color=mix(day,night,uNight*.94);float wave=sin(p.x*.72+p.y*.28+sin(p.y*.19-uTime*.15)*.8-uTime*.32);float sparkle=smoothstep(.96,1.,wave)*(.5+.5*sin(p.y*.75+p.x*.13));color+=vec3(.055,.065,.05)*sparkle*uDetail*(1.-uNight*.7);gl_FragColor=vec4(color,1.);}`,depthWrite:true});
  this.mesh=new THREE.Mesh(new THREE.PlaneGeometry(40000,40000),this.material);this.mesh.rotation.x=-Math.PI/2;this.mesh.position.y=-.8;scene.add(this.mesh);
  this.shoreMaterial=new THREE.ShaderMaterial({uniforms:this.uniforms,vertexShader:vertex,fragmentShader:`varying vec2 vUv;uniform float uTime,uNight,uDetail;void main(){float d=vUv.y;float edge=1.-smoothstep(.04,.95,d);vec3 shallow=mix(vec3(.76,.92,.84),vec3(.25,.46,.46),uNight*.85);float phase=fract(d*2.4-uTime*.045+sin(vUv.x*25.)*.065);float foam=smoothstep(.78,.9,phase)*(1.-smoothstep(.91,1.,phase))*(1.-d)*(.55+uDetail*.3);vec3 color=mix(shallow,vec3(.96,.98,.89)*(1.-uNight*.5),foam*.55);float alpha=edge*.6+foam*.24;gl_FragColor=vec4(color,alpha);}`,transparent:true,depthWrite:false,side:THREE.DoubleSide});
 }
 update(time,night,zoom){this.uniforms.uTime.value=time;this.uniforms.uNight.value=night;this.uniforms.uDetail.value=THREE.MathUtils.smoothstep(zoom,1,3);}
}
