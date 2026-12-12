// SPDX-License-Identifier: Apache-2.0
export const FULLSCREEN_VERTEX = `#version 300 es
precision highp float;
out vec2 v_fragNorm;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_fragNorm = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
export const FRAGMENT_PREAMBLE = `#version 300 es
precision highp float;
precision highp int;
in vec2 v_fragNorm;
out vec4 outColor;
uniform vec2 u_resolution;
uniform vec2 u_outputRes;
uniform float u_pxScale;
uniform float u_phase;
uniform float u_theta;
uniform float u_loopSec;
uniform float u_speed;
uniform float u_complexity;
uniform float u_R;
uniform float u_wind;
uniform float u_osc;
uniform float u_frameIndex;
uniform vec4 u_seed;
uniform vec3 u_pal[4];
uniform vec4 u_p;
uniform vec4 u_fp;
uniform float u_cameraSafe;
uniform float u_composition;
const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;
`;
/** Original lattice-gradient noise, derived from multilinear interpolation and quintic easing.
 * No simplex lookup tables or third-party shader source. Sixteen independent 4D gradients.
 */
export const GLSL_STDLIB = `
uint wfHash(uint x) {
  x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; return x ^ (x >> 16);
}
uint wfHash4(ivec4 p) {
  return wfHash(uint(p.x) ^ wfHash(uint(p.y) + 0x9e3779b9u) ^ wfHash(uint(p.z) + 0x85ebca6bu) ^ wfHash(uint(p.w) + 0xc2b2ae35u));
}
float hash12(vec2 p) { return float(wfHash4(ivec4(floatBitsToInt(p.x), floatBitsToInt(p.y), 19, 71)) >> 8) / 16777216.0; }
vec2 hash22(vec2 p) { return vec2(hash12(p), hash12(p + vec2(17.17, 43.71))); }
vec4 wfGradient(ivec4 p) {
  uint h = wfHash4(p);
  vec4 g = vec4(float(h & 255u), float((h >> 8) & 255u), float((h >> 16) & 255u), float(h >> 24)) / 127.5 - 1.0;
  return g * inversesqrt(max(dot(g,g), 0.00001));
}
float snoise4(vec4 v) {
  ivec4 cell = ivec4(floor(v)); vec4 f = fract(v);
  vec4 fade = f*f*f*(f*(f*6.0-15.0)+10.0);
  float result = 0.0;
  for (int i=0; i<16; i++) {
    ivec4 corner = ivec4(i & 1, (i >> 1) & 1, (i >> 2) & 1, (i >> 3) & 1);
    vec4 blend = mix(vec4(1.0)-fade, fade, vec4(corner));
    result += dot(wfGradient(cell+corner), f-vec4(corner)) * blend.x*blend.y*blend.z*blend.w;
  }
  return result * 1.7;
}
float pnoise(vec2 p, float theta, float R, vec2 center) {
  return snoise4(vec4(p, center + R * vec2(cos(theta)-1.0, sin(theta))));
}
// Spatial complexity never changes the torus, winding, phase or pixel pitch.
float wfDensity() { return u_complexity <= 0.5 ? mix(0.55,1.0,u_complexity*2.0) : mix(1.0,1.8,(u_complexity-0.5)*2.0); }
float pfbm(vec2 p, float theta, float R, int octaves, float beta, vec2 seed) {
  float a=0.5, f=wfDensity(), sum=0.0, r=R;
  for(int i=0; i<6; i++) {
    if(i>=min(octaves+1,6)) break;
    float detailWeight = i < octaves ? 1.0 : max(0.0,(u_complexity-0.5)*2.0);
    if (detailWeight == 0.0) break;
    vec2 center = mod(seed + hash22(vec2(float(i),17.0))*48.0, 64.0);
    sum += detailWeight*a*pnoise(p*f,theta,r,center);
    f*=2.0; a*=mix(0.12,0.5,min(u_complexity*2.0,1.0)); r*=clamp(beta,1.0,1.4);
  }
  return sum;
}
vec2 pcurl(vec2 p, float theta, float R, vec2 seed) {
  const float e=0.003;
  float dx=pnoise(p+vec2(e,0),theta,R,seed)-pnoise(p-vec2(e,0),theta,R,seed);
  float dy=pnoise(p+vec2(0,e),theta,R,seed)-pnoise(p-vec2(0,e),theta,R,seed);
  return vec2(dy,-dx)/(2.0*e);
}
vec3 linearToOklab(vec3 c) {
  vec3 lms=mat3(0.4122214708,0.2119034982,0.0883024619, 0.5363325363,0.6806995451,0.2817188376, 0.0514459929,0.1073969566,0.6299787005)*c;
  lms=sign(lms)*pow(abs(lms),vec3(1.0/3.0));
  return mat3(0.2104542553,1.9779984951,0.0259040371, 0.7936177850,-2.4285922050,0.7827717662, -0.0040720468,0.4505937099,-0.8086757660)*lms;
}
vec3 oklabToLinear(vec3 c) {
  vec3 lms=mat3(1.0,1.0,1.0, 0.3963377774,-0.1055613458,-0.0894841775, 0.2158037573,-0.0638541728,-1.2914855480)*c;
  lms=lms*lms*lms;
  return mat3(4.0767416621,-1.2684380046,-0.0041960863, -3.3077115913,2.6097574011,-0.7034186147, 0.2309699292,-0.3413193965,1.7076147010)*lms;
}
vec3 samplePalette(float t) {
  float x=clamp(t,0.0,1.0)*3.0; int i=min(int(floor(x)),2);
  float f=smoothstep(0.0,1.0,x-float(i));
  return max(vec3(0),oklabToLinear(mix(linearToOklab(u_pal[i]),linearToOklab(u_pal[i+1]),f)));
}
float luma709(vec3 c) { return dot(c,vec3(0.2126,0.7152,0.0722)); }
vec2 aspectUv(vec2 p) { return (p-0.5)*u_resolution/min(u_resolution.x,u_resolution.y); }
float wfIgn(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
float wfTpdf(vec2 p) {
  vec2 key = p + vec2(u_frameIndex*0.754877666, u_frameIndex*0.569840296);
  // One low-discrepancy interleaved-gradient sample and one independent
  // integer-hashed uniform sample: triangular PDF, bounded to +/-0.5 LSB.
  return (wfIgn(key)-hash12(key+vec2(71.0,37.0)))*0.5/255.0;
}
`;
export function lookFragment(source: string): string {
  return FRAGMENT_PREAMBLE + GLSL_STDLIB + source + `
uniform float u_fallbackDither;
void main(){ vec3 c=renderLook(aspectUv(v_fragNorm),v_fragNorm); outColor=vec4(max(vec3(0),c+wfTpdf(gl_FragCoord.xy)*u_fallbackDither),1); }`;
}
export function finishFragment(source: string): string {
  return FRAGMENT_PREAMBLE + GLSL_STDLIB + `uniform sampler2D u_tex;\nuniform sampler2D u_bloomTex;\n` + source + `
void main(){ outColor=vec4(applyFinish(u_tex,v_fragNorm,aspectUv(v_fragNorm)),1); }`;
}
export const BLOOM_THRESHOLD_FRAGMENT = FRAGMENT_PREAMBLE + `uniform sampler2D u_tex;
void main(){vec3 c=texture(u_tex,v_fragNorm).rgb; float y=max(max(c.r,c.g),c.b); outColor=vec4(c*max(y-0.85,0.0)/max(y,0.00001),1);}`;
export const BLOOM_DOWNSAMPLE_FRAGMENT = FRAGMENT_PREAMBLE + `uniform sampler2D u_tex;
void main(){vec2 d=1.0/vec2(textureSize(u_tex,0)); vec3 c=texture(u_tex,v_fragNorm).rgb*4.0;
c+=texture(u_tex,v_fragNorm+d).rgb+texture(u_tex,v_fragNorm-d).rgb;
c+=texture(u_tex,v_fragNorm+vec2(d.x,-d.y)).rgb+texture(u_tex,v_fragNorm+vec2(-d.x,d.y)).rgb; outColor=vec4(c/8.0,1);}`;
export const BLOOM_UPSAMPLE_FRAGMENT = FRAGMENT_PREAMBLE + `uniform sampler2D u_tex;
void main(){vec2 d=1.0/vec2(textureSize(u_tex,0));vec3 c=vec3(0);
c+=texture(u_tex,v_fragNorm+vec2(-2.0*d.x,0)).rgb+texture(u_tex,v_fragNorm+vec2(2.0*d.x,0)).rgb;
c+=texture(u_tex,v_fragNorm+vec2(0,-2.0*d.y)).rgb+texture(u_tex,v_fragNorm+vec2(0,2.0*d.y)).rgb;
c+=2.0*(texture(u_tex,v_fragNorm+d).rgb+texture(u_tex,v_fragNorm-d).rgb+texture(u_tex,v_fragNorm+vec2(d.x,-d.y)).rgb+texture(u_tex,v_fragNorm+vec2(-d.x,d.y)).rgb);outColor=vec4(c/12.0,1);}`;
export function gradeFragment(overlay = ''): string {
  return FRAGMENT_PREAMBLE + GLSL_STDLIB + overlay + `
uniform sampler2D u_tex;
uniform vec4 u_grade; // EV, contrast, saturation, warmth
uniform vec4 u_gradeFx; // lyric room, grain, vignette, zone
uniform vec4 u_bgFill; // linear RGB background fill color, alpha = blend strength [0..1]
float hybrid(float x){return x<=0.8?x:0.8+0.2*(1.0-exp(-(x-0.8)/0.2));}
vec3 srgb(vec3 c){return mix(12.92*c,1.055*pow(max(c,vec3(0)),vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));}
void main(){
 vec3 c=texture(u_tex,v_fragNorm).rgb;
 if(u_cameraSafe>0.5){
   // Gaussian sigma=1.2 output pixels. Separable product kernel, normalized.
   vec2 d=vec2(1.2)/(u_resolution*u_pxScale); vec3 sum=vec3(0);float weight=0.0;
   for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
     float w=exp(-0.5*float(x*x+y*y));sum+=texture(u_tex,v_fragNorm+vec2(float(x),float(y))*d).rgb*w;weight+=w;
   } c=sum/weight;
 }
 c*=exp2(u_grade.x);c=(c-0.18)*u_grade.y+0.18;
 float y=luma709(c);c=mix(vec3(y),c,u_grade.z);c*=vec3(1.0+u_grade.w*0.08,1.0,1.0-u_grade.w*0.08);
 c=max(c,vec3(0));
 if(u_bgFill.a>0.0){
   // Optical screen-lift fill: fills black/shadow areas with chosen background color while preserving bright foreground hues.
   vec3 bg=u_bgFill.rgb*u_bgFill.a;
   c=c+bg*(1.0-min(c,vec3(1.0)));
 }
 ${overlay ? 'c=applyOverlay(c,v_fragNorm);' : ''}
 c=vec3(hybrid(c.r),hybrid(c.g),hybrid(c.b));
 float band=1.0;
 if(u_gradeFx.w<0.5)band=1.0-smoothstep(0.29,0.40,abs(v_fragNorm.y-0.5));
 else if(u_gradeFx.w<1.5)band=1.0-smoothstep(0.17,0.28,abs(v_fragNorm.y-0.19));
 c*=1.0-u_gradeFx.z*smoothstep(0.15,0.72,length(v_fragNorm-0.5))*0.7;
 y=luma709(c);c*=mix(1.0,min(1.0,0.18/max(y,0.000001)),band*u_gradeFx.x);
 if(u_cameraSafe>0.5)c*=min(1.0,0.85/max(luma709(c),0.000001));
 vec3 encoded=srgb(max(c,vec3(0)));
 float grain=(hash12(floor(gl_FragCoord.xy*u_pxScale)+vec2(u_frameIndex*37.0,u_frameIndex*17.0))-0.5)*0.08*u_gradeFx.y;
 // Attenuate grain smoothly near pure black so stage black stays silent.
 encoded=clamp(encoded+grain*smoothstep(0.0,0.08,encoded)+wfTpdf(gl_FragCoord.xy),0.0,1.0);
 outColor=vec4(encoded,1);
}`;
}
export const GRADE_FRAGMENT = gradeFragment();
export const SEAM_DIFFERENCE_FRAGMENT = FRAGMENT_PREAMBLE + `uniform sampler2D u_tex;uniform sampler2D u_previous;
void main(){outColor=vec4(abs(texture(u_tex,v_fragNorm).rgb-texture(u_previous,v_fragNorm).rgb)*8.0,1);}`;
export const COPY_FRAGMENT = FRAGMENT_PREAMBLE + `uniform sampler2D u_tex;uniform vec2 u_cropOffset;uniform vec2 u_cropScale;
void main(){outColor=texture(u_tex,u_cropOffset+v_fragNorm*u_cropScale);}`;
export const CONTRAST_FRAGMENT = FRAGMENT_PREAMBLE + `uniform sampler2D u_tex;
vec3 linearize(vec3 c){return mix(c/12.92,pow((c+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),c));}
void main(){float y=dot(linearize(texture(u_tex,v_fragNorm).rgb),vec3(0.2126,0.7152,0.0722));outColor=vec4(y,y,y,1);}`;
// Descriptive aliases for host integrations.
export const vertexShader = FULLSCREEN_VERTEX;
export const fragmentPreamble = FRAGMENT_PREAMBLE;
export const stdlib = GLSL_STDLIB;
