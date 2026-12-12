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
const screenVertex = `
  varying vec2 v;
  void main() {
    v = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }`;

// Extract bright metal reflections in linear HDR, then blur at quarter resolution.
function createBloom() {
  const options = { type: T.HalfFloatType, depthBuffer: false };
  const bright = new T.WebGLRenderTarget(1, 1, options);
  const horizontal = new T.WebGLRenderTarget(1, 1, options);
  const direction = new T.Vector2();
  const pass = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      source: { value: null },
      stepUV: { value: direction },
      extract: { value: false },
    },
    vertexShader: screenVertex,
    fragmentShader: `
      varying vec2 v;
      uniform sampler2D source;
      uniform vec2 stepUV;
      uniform bool extract;

      vec3 highlights(vec2 offset) {
        vec3 light = texture2D(source, v + stepUV * offset).rgb;
        float peak = max(light.r, max(light.g, light.b));
        return min(light, vec3(5.)) * smoothstep(.65, 1.65, peak);
      }
      void main() {
        vec3 sum;
        if (extract) {
          sum = .25 * (highlights(vec2(-1., -1.)) + highlights(vec2(1., -1.))
                     + highlights(vec2(-1., 1.)) + highlights(vec2(1., 1.)));
        } else {
          sum = texture2D(source, v).rgb * .227027;
          for (int i = -1; i <= 1; i += 2) {
            vec2 offset = float(i) * stepUV;
            sum += texture2D(source, v + offset * 1.384615).rgb * .316216;
            sum += texture2D(source, v + offset * 3.230769).rgb * .070270;
          }
        }
        gl_FragColor = vec4(sum, 1.);
      }`,
  });
  return (buffer, renderPass) => {
    const width = Math.ceil(buffer.width / 4);
    const height = Math.ceil(buffer.height / 4);
    bright.setSize(width, height);
    horizontal.setSize(width, height);
    pass.uniforms.extract.value = true;
    pass.uniforms.source.value = buffer.texture;
    direction.set(1 / buffer.width, 1 / buffer.height);
    renderPass(pass, bright);
    pass.uniforms.extract.value = false;
    pass.uniforms.source.value = bright.texture;
    direction.set(1 / width, 0);
    renderPass(pass, horizontal);
    pass.uniforms.source.value = horizontal.texture;
    direction.set(0, 1 / height);
    renderPass(pass, bright);
    return bright.texture;
  };
}

// Depth-aware contact shading gives narrow gaps between the moving parts definition.
export function composite(renderer, scene, camera, graphics, supported) {
  if (!supported) return () => renderer.render(scene, camera);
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
      bloom: { value: null },
      glow: { value: 0 },
      enhanced: { value: false },
      shadowStrength: { value: 4.8 },
      size: { value: resolution },
      near: { value: camera.near },
      far: { value: camera.far },
      fov: { value: 2 * Math.tan((camera.fov * Math.PI) / 360) },
    },
    vertexShader: screenVertex,
    fragmentShader: `
 varying vec2 v;
 uniform sampler2D color,depth,bloom;
 uniform float glow,shadowStrength;
 uniform bool enhanced;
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
 vec3 halo = glow > 0. ? texture2D(bloom, v).rgb * glow : vec3(0.);
 if(raw.a<.01){
   // Keep the CSS backdrop visible through the outer glow.
   vec3 light = min(halo * .46, vec3(.5));
   gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)));
   return;
 }
 vec3 p=positionAt(v);
 vec3 n=normalize(cross(tangent(p,vec2(1./size.x,0.)),tangent(p,vec2(0.,1./size.y))));
 float theta=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 dir=vec2(cos(theta),sin(theta));float ao=0.;
 int taps = enhanced ? 40 : 24;
 for(int i=0;i<taps;i++){
 float t=(float(i)+.5)/float(taps);
 vec2 off=dir*(1.45+(.018+.57*t*t)*size.y/(-p.z*fov))/size;
 vec3 d=positionAt(v+off)-p;
 float l=max(length(d),.0001);
 ao+=max(0.,dot(n,d)/l-.075)*max(0.,1.-l*1.36);
 dir=mat2(-.737,.675,-.675,-.737)*dir;
 }
 float shade=exp(-shadowStrength*ao/float(taps));
 vec3 surface = raw.rgb * shade / max(.15, raw.a);
 if (enhanced) {
   float edge = pow(1. - clamp(dot(n, normalize(-p)), 0., 1.), 3.);
   vec3 strip = mix(vec3(.94,.52,.22), vec3(.16,.54,1.), smoothstep(-.5,.5,n.x));
   surface += strip * edge * shade * (.12 + .18 * abs(n.x));
   surface += halo * .35;
   // Roll off bright reflections without losing the colour of the gases.
   float peak = max(surface.r, max(surface.g, surface.b));
   if (peak > 1.) surface *= (1. + .62 * log(peak)) / peak;
 }
 gl_FragColor=vec4(surface,raw.a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb*=raw.a;
 }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), shader);
  screen.add(quad);
  function renderPass(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(screen, orthographic);
  }
  let bloom;
  return () => {
    renderer.getDrawingBufferSize(resolution);
    buffer.setSize(resolution.x, resolution.y);
    renderer.setRenderTarget(buffer);
    renderer.render(scene, camera);
    const { enhanced, glow, shadows } = graphics;
    const uniforms = shader.uniforms;
    uniforms.enhanced.value = enhanced;
    uniforms.shadowStrength.value = enhanced ? 11 * shadows : 4.8;
    uniforms.glow.value = enhanced ? glow : 0;
    if (enhanced && glow > 0) {
      bloom ??= createBloom();
      uniforms.bloom.value = bloom(buffer, renderPass);
    }
    renderPass(shader, null);
  };
}
