import {Color, Vector3} from './three-showroom.js?v=2';

const declarations = `
varying vec3 glassPoint;
uniform vec3 bottleEye;
uniform vec3 fluidMin;
uniform vec3 fluidMax;
uniform vec3 fluidColor;
uniform vec3 fluidMotion;
uniform float fluidLight;
uniform float fillHeight;
uniform float liquidSaturation;
uniform float liquidOpacity;
uniform float liquidTransmission;

void refractThroughLiquid(inout vec3 diffuseLight) {
  vec3 ray = normalize(glassPoint - bottleEye);
  vec3 safeRay = sign(ray + 0.000001) * max(abs(ray), vec3(0.0001));
  float height = max(fluidMax.y - fluidMin.y, 0.0001);
  vec3 nearPlane = (fluidMin - glassPoint) / safeRay;
  vec3 farPlane = (fluidMax - glassPoint) / safeRay;
  vec3 a = min(nearPlane, farPlane);
  vec3 b = max(nearPlane, farPlane);
  float start = max(0.0, max(max(a.x, a.y), a.z));
  float end = min(min(b.x, b.y), b.z);
  if (end <= start) return;

  vec3 center = (fluidMin + fluidMax) * 0.5;
  vec3 entry = glassPoint + ray * start;
  vec2 slope = fluidMotion.xy;
  float surfaceRipple = sin((entry.x - center.x) / height * 10.0 + fluidMotion.z * 2.9);
  float level = mix(fluidMin.y,fluidMax.y,fillHeight) + height * min(length(slope),0.22) * 0.012 * surfaceRipple;
  float vertical = ray.y - dot(slope, ray.xz);
  float crossPlane = level - glassPoint.y + dot(slope, glassPoint.xz - center.xz);
  float planeHit = crossPlane / (abs(vertical) < 0.0001 ? 0.0001 : vertical);
  float wetStart = vertical < -0.0001 ? max(start, planeHit) : start;
  float wetEnd = vertical > 0.0001 ? min(end, planeHit) : end;
  if (abs(vertical) < 0.0001 && crossPlane < 0.0) wetEnd = wetStart;
  float distanceThroughLiquid = max(0.0, wetEnd - wetStart) / height;

  // Match the reference optical appearance while compensating for the
  // warm gold photograph. Preserve transmitted scene detail and avoid a
  // flat colored overlay or a dark, repeatedly multiplied absorption layer.
  float chamberDepth = max(0.0001, fluidMax.z-fluidMin.z);
  float pathDepth = distanceThroughLiquid*height/chamberDepth;
  float wet = 1.0-exp(-pathDepth*2.65);
  float deviation = abs(entry.y - level - dot(slope, entry.xz - center.xz));
  float meniscus = 1.0 - smoothstep(height * 0.005, height * 0.012, deviation);
  vec3 incoming = max(diffuseLight,vec3(0.0));
  float luminance = dot(incoming,vec3(0.2126,0.7152,0.0722));
  float peak = max(0.001,max(fluidColor.r,max(fluidColor.g,fluidColor.b)));
  vec3 dye = fluidColor/peak;
  // Chromatic transmission stays bright in the dye's dominant channel.
  // Removing most of the incident yellow cast allows violet and teal to
  // stay true under the new warm architecture.
  vec3 compensated = mix(incoming,vec3(luminance),0.94);
  // A rich dye attenuates complementary wavelengths, not the image detail.
  float saturation=clamp(liquidSaturation,0.0,2.0);
  float opacity=clamp(liquidOpacity,0.0,0.70);
  vec3 saturatedDye=pow(max(dye,vec3(0.005)),vec3(max(0.02,saturation*1.16)));
  vec3 filterColor=mix(vec3(0.075),vec3(1.0),saturatedDye);
  // The transmitted image (including the reverse label and tube) stays sharp.
  // Transmission adjusts the light passing through, independently of dye density.
  float transmission=clamp(liquidTransmission,0.55,1.30);
  vec3 transmitted=compensated*filterColor*1.07*transmission;
  // Adjustable body density, but retain an image-bearing transmitted component
  // even at the strongest setting (labels and the dip tube remain visible).
  float haze=opacity*(1.0-exp(-pathDepth*0.65));
  vec3 bodyColor=filterColor*0.075*min(fluidLight,2.0);
  vec3 liquid=mix(transmitted,bodyColor,haze);
  diffuseLight = mix(incoming,liquid,wet*0.97)
    + fluidColor*wet*min(fluidLight,2.0)*0.012
    + mix(vec3(0.92),fluidColor,0.22)*meniscus*min(fluidLight,1.4)*0.012;
}
`;

export function addLiquidRefraction(mesh, bounds, product, fillHeight) {
  const uniforms = {
    bottleEye: {value: new Vector3()},
    fillHeight: {value:fillHeight},
    fluidMin: {value: bounds.min},
    fluidMax: {value: bounds.max},
    fluidColor: {value: new Color(product.liquid)},
    fluidMotion: {value: product.fluidMotion},
    fluidLight: product.fluidLight,
    liquidSaturation:product.liquidSaturation,
    liquidOpacity:product.liquidOpacity,
    liquidTransmission:product.liquidTransmission,
    bottleSpace: {value: mesh.matrixWorld.clone()}
  };
  mesh.userData.hasLiquidRefraction = true;
  mesh.material.userData.liquidView = uniforms.bottleEye.value;
  mesh.material.customProgramCacheKey = () => 'atelier-label-optics-v17';
  mesh.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 glassPoint; uniform mat4 bottleSpace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n glassPoint = (bottleSpace * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + declarations)
      .replace('#include <transmission_fragment>', '#include <transmission_fragment>\n refractThroughLiquid(totalDiffuse);');
  };
}

export function bindLiquidCamera(bottle) {
  const eye = new Vector3();
  bottle.traverse(mesh => {
    if (!mesh.userData.hasLiquidRefraction) return;
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      camera.getWorldPosition(eye);
      mesh.material.userData.liquidView.copy(bottle.worldToLocal(eye));
    };
  });
}
