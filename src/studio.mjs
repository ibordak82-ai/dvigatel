import * as T from "three";
export function studio(renderer) {
  const env = new T.Scene();
  env.background = new T.Color(0.042, 0.055, 0.076);
  function card(x, y, z, w, h, power, r = 1, g = 1, b = 1) {
    const o = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: new T.Color(r * power, g * power, b * power),
        side: T.DoubleSide,
      }),
    );
    o.position.set(x, y, z);
    o.lookAt(0, 0, 0);
    env.add(o);
  }
  card(-6, 6, 1, 5, 9, 2.9);
  card(-7, 0, 5, 1.6, 10, 4.1, 0.81, 0.88, 1);
  card(-4, -3, -7, 8, 2, 1.9, 0.76, 0.85, 1);
  card(0, 7, -5, 17, 3.5, 4.2, 0.83, 0.894, 1);
  card(2, 0.4, 8, 2.3, 12, 3.3, 1, 0.96, 0.92);
  card(8, 1, -3, 4, 9, 2.8, 0.72, 0.82, 1);
  card(7, -4, 5, 8, 1.6, 1.07, 0.9, 0.91, 1);
  card(0, -8, -2, 15, 8, 0.32, 0.8, 0.88, 1);
  const pm = new T.PMREMGenerator(renderer),
    texture = pm.fromScene(env, 0.01).texture;
  pm.dispose();
  env.children.forEach((o) => {
    o.geometry.dispose();
    o.material.dispose();
  });
  return texture;
}
// Depth-aware contact shading gives narrow gaps between the moving parts definition.
export function composite(renderer, scene, camera) {
  const buffer = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: renderer.getPixelRatio() > 1.45 ? 2 : 4,
    type: T.HalfFloatType,
  });
  const resolution = new T.Vector2();
  const screen = new T.Scene(),
    orthographic = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const shader = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      color: { value: buffer.texture },
      depth: { value: buffer.depthTexture },
      size: { value: resolution },
      near: { value: camera.near },
      far: { value: camera.far },
      fov: { value: 2 * Math.tan((camera.fov * Math.PI) / 360) },
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 varying vec2 v;
 uniform sampler2D color,depth;
 uniform vec2 size;
 uniform float near,far,fov;
 float distanceAt(vec2 q){float z=textureLod(depth,q,0.).x;return near*far/(far-z*(far-near));}
 vec3 positionAt(vec2 q){float d=distanceAt(q);return vec3((q-.5)*size/size.y*fov,-1.)*d;}
 vec3 tangent(vec3 p,vec2 stepUV){
 vec3 a=positionAt(v+stepUV)-p,b=p-positionAt(v-stepUV);
 return abs(a.z)<abs(b.z)?a:b;
 }
 void main(){
 vec4 raw=texture2D(color,v);
 if(raw.a<.01){gl_FragColor=vec4(0.);return;}
 vec3 p=positionAt(v);
 vec3 n=normalize(cross(tangent(p,vec2(1./size.x,0.)),tangent(p,vec2(0.,1./size.y))));
 float theta=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 dir=vec2(cos(theta),sin(theta));float ao=0.;
 for(int i=0;i<24;i++){
 float t=(float(i)+.5)/24.;
 vec2 off=dir*(1.45+(.018+.57*t*t)*size.y/(-p.z*fov))/size;
 vec3 d=positionAt(v+off)-p;
 float l=max(length(d),.0001);
 ao+=max(0.,dot(n,d)/l-.075)*max(0.,1.-l*1.36);
 dir=mat2(-.737,.675,-.675,-.737)*dir;
 }
 float shade=exp(-4.8*ao/24.);
 gl_FragColor=vec4(raw.rgb*shade/max(.15,raw.a),raw.a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb*=raw.a;
 }`,
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader));
  const supported = renderer.extensions.has("EXT_color_buffer_float");
  return () => {
    if (!supported) {
      renderer.render(scene, camera);
      return;
    }
    renderer.getDrawingBufferSize(resolution);
    buffer.setSize(resolution.x, resolution.y);
    renderer.setRenderTarget(buffer);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(screen, orthographic);
  };
}
