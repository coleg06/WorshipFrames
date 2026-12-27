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
uniform highp sampler2D u_lightField;
uniform highp sampler2D u_material;
const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;
// Float targets carry radiance directly. With only eight bits per channel,
// reserve precision for the toe while retaining several stops above white.
// Vector data such as water normals never uses this transfer function.
vec3 wfPackRadiance(vec3 c) {
#ifdef WF_RGBA8
  vec3 v=max(c,vec3(0));
  return sqrt(v/(1.0+v));
#else
  return c;
#endif
}
vec3 wfUnpackRadiance(vec3 c) {
#ifdef WF_RGBA8
  vec3 v=c*c;
  return v/max(vec3(1.0/128.0),1.0-v);
#else
  return c;
#endif
}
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
float hash12(vec2 p) {
  // floor(-0) and floor(+0) must address the same lattice corner.
  ivec2 bits = floatBitsToInt(mix(p,vec2(0),equal(p,vec2(0))));
  return float(wfHash4(ivec4(bits, 19, 71)) >> 8) / 16777216.0;
}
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
  lms=sign(lms)*pow(max(abs(lms),vec3(1e-20)),vec3(1.0/3.0));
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
// Only post-processing shaders sample exclusively linear colour textures.
// Keep the existing texture() contract, including for host-supplied Finishes.
// Grade writes sRGB, so display, loupe, seam and contrast passes skip this.
const COLOR_INPUT = `
#ifdef WF_RGBA8
vec4 wfColorSample(highp sampler2D src,vec2 uv) {
  vec4 value=texture(src,uv);
  return vec4(wfUnpackRadiance(value.rgb),value.a);
}
#define texture wfColorSample
#endif
vec4 wfColorOutput(vec3 c){ return vec4(wfPackRadiance(c),1); }
`;
export function lookFragment(source: string, lightField = false): string {
  return FRAGMENT_PREAMBLE + GLSL_STDLIB + source + `
uniform float u_fallbackDither;
void main(){
  vec3 c=renderLook(aspectUv(v_fragNorm),v_fragNorm);
  ${lightField ? '' : 'c=wfPackRadiance(c);'}
#ifdef WF_PROFILE_ALPHA
  // This is a data texture. Dithering range or a sample coordinate
  // turns the smooth edge into a sawtooth on 8-bit render targets.
  outColor=vec4(c,WF_PROFILE_ALPHA);
#else
  outColor=vec4(max(vec3(0),c+wfTpdf(gl_FragCoord.xy)*u_fallbackDither),1);
#endif
}`;
}
export function finishFragment(source: string): string {
  return FRAGMENT_PREAMBLE + GLSL_STDLIB + COLOR_INPUT + `uniform sampler2D u_tex;
uniform sampler2D u_bloomTex;
` + source + `
void main(){ outColor=wfColorOutput(applyFinish(u_tex,v_fragNorm,aspectUv(v_fragNorm))); }`;
}
export const BLOOM_THRESHOLD_FRAGMENT = FRAGMENT_PREAMBLE + COLOR_INPUT + `uniform sampler2D u_tex;
vec3 highlights(vec2 uv) {
  vec3 c=texture(u_tex,uv).rgb;
  float peak=max(max(c.r,c.g),c.b);
  // A chromatic light can be intense even with modest photometric luma.
  // Soft onset leaves deep colours clean, then approaches unit gain.
  return c*smoothstep(0.061,0.28,peak)*(peak/(peak+0.055));
}
void main(){
  vec2 d=0.5/vec2(textureSize(u_tex,0));
  outColor=wfColorOutput(0.25*(highlights(v_fragNorm+d)+highlights(v_fragNorm-d)
                  +highlights(v_fragNorm+vec2(d.x,-d.y))+highlights(v_fragNorm+vec2(-d.x,d.y))));
}`;
// Cylindrical flare. Repeated one-dimensional kernels spread isolated
// sources into a continuous line without turning the entire frame milky.
export const BLOOM_HORIZONTAL_FRAGMENT = FRAGMENT_PREAMBLE + COLOR_INPUT + `uniform sampler2D u_tex;
uniform vec2 u_spread;
// Each pass resamples only its own axis. A low-precision target packs
// radiance nonlinearly. Interpolate the decoded taps so a narrow light
// carries the same energy between texels as it does on a texel centre.
vec3 streakTap(vec2 uv){
#ifdef WF_RGBA8
  ivec2 size=textureSize(u_tex,0);
  vec2 pos=uv*vec2(size)-0.5;
  bool vertical=u_spread.y>0.0;
  ivec2 delta=vertical?ivec2(0,1):ivec2(1,0);
  ivec2 p=ivec2(gl_FragCoord.xy);
  if(vertical)p.y=int(floor(pos.y));
  else p.x=int(floor(pos.x));
  vec3 a=wfUnpackRadiance(texelFetch(u_tex,clamp(p,ivec2(0),size-1),0).rgb);
  vec3 b=wfUnpackRadiance(texelFetch(u_tex,clamp(p+delta,ivec2(0),size-1),0).rgb);
  return mix(a,b,fract(vertical?pos.y:pos.x));
#else
  return texture(u_tex,uv).rgb;
#endif
}
void main(){
  float width=max(0.0,u_fp.y)*min(u_outputRes.x,u_outputRes.y)/u_outputRes.x;
  vec2 texel=1.0/vec2(textureSize(u_tex,0));
  vec2 d=u_spread.y>0.0 ? vec2(0.0,u_spread.y*texel.y)
                       : vec2(max(0.64*texel.x,u_spread.x*width),0.0);
  vec3 c=streakTap(v_fragNorm)*0.25;
  for(int i=1;i<=4;i++){
    vec2 shift=d*float(i);
    float w=i==1?0.20:(i==2?0.11:(i==3?0.05:0.015));
    c+=w*(streakTap(v_fragNorm-shift)+streakTap(v_fragNorm+shift));
  }
  outColor=wfColorOutput(c);
}`;
// Integrate rows of the flare in linear light. With an odd source
// height (2n-1), destination row j covers j/n of row 2j-1, all of
// row 2j, and 1-(j+1)/n of row 2j+1. A single bilinear lookup at
// the centre can skip almost the entire middle row of an odd source.
export const BLOOM_ROWS_FRAGMENT = FRAGMENT_PREAMBLE + COLOR_INPUT + `uniform sampler2D u_tex;
vec3 rowLight(int x,int y){
  return wfUnpackRadiance(texelFetch(u_tex,ivec2(x,y),0).rgb);
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  int h=textureSize(u_tex,0).y;
  int k=2*p.y;
  vec3 c=rowLight(p.x,k);
  if((h & 1)==0){
    outColor=wfColorOutput(0.5*(c+rowLight(p.x,k+1)));
  }else{
    int n=(h+1)/2;
    c*=float(n);
    c+=float(p.y)*rowLight(p.x,max(0,k-1));
    c+=float(n-p.y-1)*rowLight(p.x,min(h-1,k+1));
    outColor=wfColorOutput(c/float(h));
  }
}`;
export const BLOOM_DOWNSAMPLE_FRAGMENT = FRAGMENT_PREAMBLE + COLOR_INPUT + `uniform sampler2D u_tex;
void main(){vec2 d=1.0/vec2(textureSize(u_tex,0)); vec3 c=texture(u_tex,v_fragNorm).rgb*4.0;
c+=texture(u_tex,v_fragNorm+d).rgb+texture(u_tex,v_fragNorm-d).rgb;
c+=texture(u_tex,v_fragNorm+vec2(d.x,-d.y)).rgb+texture(u_tex,v_fragNorm+vec2(-d.x,d.y)).rgb; outColor=wfColorOutput(c/8.0);}`;
export const BLOOM_UPSAMPLE_FRAGMENT = FRAGMENT_PREAMBLE + COLOR_INPUT + `uniform sampler2D u_tex;
uniform sampler2D u_finer;
void main(){
  vec2 d=0.75/vec2(textureSize(u_tex,0));
  vec3 wide=texture(u_tex,v_fragNorm+d).rgb+texture(u_tex,v_fragNorm-d).rgb
           +texture(u_tex,v_fragNorm+vec2(d.x,-d.y)).rgb+texture(u_tex,v_fragNorm+vec2(-d.x,d.y)).rgb;
  // Constant fields stay constant irrespective of the number of levels.
  outColor=wfColorOutput(mix(texture(u_finer,v_fragNorm).rgb,wide*0.25,0.74));
}`;
export function gradeFragment(overlay = ''): string {
  return FRAGMENT_PREAMBLE + GLSL_STDLIB + COLOR_INPUT + overlay + `
uniform sampler2D u_tex;
uniform sampler2D u_softTex;
uniform vec4 u_grade; // EV, contrast, saturation, warmth
uniform vec4 u_gradeFx; // lyric room, grain, vignette, zone
uniform vec4 u_bgFill; // linear RGB background fill color, alpha = blend strength [0..1]
vec3 shoulder(vec3 c){
  // Scale all channels together through the shoulder. Reserve the white
  // core for genuinely overexposed light, not saturated palette stops.
  float peak=max(max(c.r,c.g),c.b);
  if(peak<=0.8)return c;
  float mapped=1.0-0.2*exp(-5.0*(peak-0.8));
  return mix(c/peak,vec3(1),0.72*smoothstep(1.15,4.5,peak))*mapped;
}
float emulsion(vec2 p){
  vec2 i=floor(p), f=smoothstep(vec2(0),vec2(1),fract(p));
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),
             mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y)-0.5;
}
vec3 srgb(vec3 c){return mix(12.92*c,1.055*pow(max(c,vec3(0)),vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));}
void main(){
 vec3 c=texture(u_tex,v_fragNorm).rgb;
 if(u_cameraSafe>0.5){
   // A symmetric five-by-five Gaussian. Linear sampling pairs adjacent
   // taps, so a full-resolution camera-safe frame needs nine reads.
   vec2 d=vec2(1.38)/(u_resolution*u_pxScale);
   vec2 h=vec2(d.x,0.0), v=vec2(0.0,d.y);
   vec3 sides=texture(u_tex,v_fragNorm+h).rgb+texture(u_tex,v_fragNorm-h).rgb
             +texture(u_tex,v_fragNorm+v).rgb+texture(u_tex,v_fragNorm-v).rgb;
   vec3 corners=texture(u_tex,v_fragNorm+d).rgb+texture(u_tex,v_fragNorm-d).rgb
               +texture(u_tex,v_fragNorm+h-v).rgb+texture(u_tex,v_fragNorm-h+v).rgb;
   const float mid=0.346, side=0.327;
   c=c*mid*mid+sides*mid*side+corners*side*side;
 }
 // Keep shadow texture and contrast at intermediate strengths. The full
 // setting still protects the complete lyric zone at every exposure.
 float room=u_gradeFx.x*mix(0.52,1.0,u_gradeFx.x);
 float distanceY=abs(v_fragNorm.y-0.5);
 if(u_gradeFx.w<0.5)room*=1.0-smoothstep(0.10,0.50,distanceY);
 else if(u_gradeFx.w<1.5)room*=1.0-smoothstep(0.23,0.56,v_fragNorm.y);
 if(room>0.0){
   // Keep engraved lines and filaments legible at intermediate strengths.
   // Reserve the full defocus for scenes dialled up behind dense lyrics.
   float defocus=room*(0.115+0.385*room*room*room);
   c=mix(c,texture(u_softTex,v_fragNorm).rgb,defocus);
 }
 c=max(c,vec3(0))*exp2(u_grade.x);
 // Mid-gray pivot in stops. Never subtract a constant from the shadows.
 if(u_grade.y!=1.0)c*=pow(max(luma709(c)/0.18,0.0001),u_grade.y-1.0);
 float y=luma709(c);
 c=max(vec3(0),mix(vec3(y),c,u_grade.z));
 if(u_grade.w!=0.0){
   c*=vec3(1.0+u_grade.w*0.08,1.0,1.0-u_grade.w*0.08);
   c*=y/max(luma709(c),0.000001);
 }
 if(u_bgFill.a>0.0){
   // Optical screen-lift fill: fills black/shadow areas with chosen background color while preserving bright foreground hues.
   vec3 bg=u_bgFill.rgb*u_bgFill.a;
   c=c+bg*(1.0-min(c,vec3(1.0)));
 }
 ${overlay ? 'c=applyOverlay(c,v_fragNorm);' : ''}
 c=shoulder(c);
 c*=1.0-u_gradeFx.z*smoothstep(0.15,0.72,length(v_fragNorm-0.5))*0.7;
 float guard=u_gradeFx.x;
 if(guard>0.0){
   // Feather the defocus and exposure independently from the safety rolloff.
   // At full strength the entire measured lyric zone stays below Y=0.17.
   if(u_gradeFx.w<0.5)guard*=1.0-smoothstep(0.29,0.50,distanceY);
   else if(u_gradeFx.w<1.5)guard*=1.0-smoothstep(0.36,0.58,v_fragNorm.y);
   float load=smoothstep(0.035,0.27,luma709(c));
   // Hold a small bright core until the full lyric setting. Use the
   // pixel's own intensity to avoid haloing edges against a dark ground.
   float glint=smoothstep(0.186,0.68,luma709(c));
   float shade=mix(room,room*room,glint);
   guard=mix(guard,guard*guard,glint);
   c*=1.0-(0.12+0.24*load)*shade;
   y=luma709(c);
   float knee=0.17-0.12*exp(-max(0.0,y-0.05)/0.12);
   c*=mix(1.0,min(1.0,knee/max(y,0.000001)),guard);
 }
 if(u_cameraSafe>0.5)c*=min(1.0,0.85/max(luma709(c),0.000001));
 vec3 encoded=srgb(max(c,vec3(0)));
 float grain=0.0;
 if(u_gradeFx.y>0.0){
   vec2 pos=gl_FragCoord.xy*u_pxScale/1.65+vec2(37.0,17.0)*u_frameIndex;
   grain=emulsion(pos)*0.08*u_gradeFx.y*min(1.0,1.65/u_pxScale);
   // Grain is added in display space. Leave enough headroom below the
   // white-text limit for the brightest grains and final 8-bit dither.
   grain*=1.0-0.84*guard*smoothstep(0.11,0.165,luma709(c));
 }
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
void main(){
  // Fixed stratification breaks resonance with regular LED and line pitches.
  vec2 jitter=fract(mat2(0.75488,0.56984,0.43826,0.81917)*gl_FragCoord.xy)-0.5;
  ivec2 size=textureSize(u_tex,0);
  ivec2 pixel=clamp(ivec2((v_fragNorm+jitter/u_resolution)*vec2(size)),ivec2(0),size-1);
  float y=dot(linearize(texelFetch(u_tex,pixel,0).rgb),vec3(0.2126,0.7152,0.0722));
  outColor=vec4(y,y,y,1);
}`;
// Descriptive aliases for host integrations.
export const vertexShader = FULLSCREEN_VERTEX;
export const fragmentPreamble = FRAGMENT_PREAMBLE;
export const stdlib = GLSL_STDLIB;
