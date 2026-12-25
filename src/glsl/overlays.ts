// SPDX-License-Identifier: Apache-2.0
import type { OverlayConfig } from '../overlays.js';

// Original procedural materials. Only the selected material is linked, inside
// the grade pass and before the lyric luminance limit. All lengths are relative
// to the short side so the same plate can be framed at any output resolution.
const base = `
uniform vec4 u_surface; // mix, magnification, edge bias, travel
float plateHash(vec2 p) {
  uvec2 cell = uvec2(ivec2(p));
  return float(wfHash(cell.x + cell.y * 0x9e3779b9u) >> 8) / 16777216.0;
}
float tooth(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(plateHash(i),plateHash(i+vec2(1,0)),f.x),
             mix(plateHash(i+vec2(0,1)),plateHash(i+1.0),f.x),f.y)-0.5;
}
const mat2 turn = mat2(0.8,0.6,-0.6,0.8);
// A five-octave broken surface with the fine detail softened for previews.
float paper(vec2 p, float px) {
  float h = 0.0, w = 0.6;
  for (int i=0; i<5; i++) {
    h += w*tooth(p)*(1.0-smoothstep(0.55,1.7,px));
    p = turn*p*2.13 + 12.3;
    px *= 2.13;
    w *= 0.68;
  }
  return h;
}
// Sparse, irregularly sized dust. Integrate subpixel marks over the footprint.
float flakes(vec2 p, float px, float density) {
  vec2 cell = floor(p);
  float r = plateHash(cell);
  vec2 centre = 0.23 + vec2(plateHash(cell+17.0),plateHash(cell-93.0))*0.54;
  float radius = mix(0.032,0.19,pow(plateHash(cell+49.0),4.0));
  float width = max(px*0.65,0.018);
  return step(1.0-density,r)*(1.0-smoothstep(radius-width,radius+width,length(fract(p)-centre)))
         *min(1.0,radius/width);
}
`;

const material: Record<OverlayConfig['id'], string> = {
  // Dry ink follows the drag of a squeegee. Abrasion modulates the
  // density of the ink, with paper visible only through small chips.
  1: `
    vec2 q = turn*p;
    float pressure = paper(q*vec2(3.1,9.7),px*9.7);
    q.y += 0.018*pressure;
    float drag = paper(q*vec2(10.4,89.0),px*89.0);
    float grit = tooth(p*367.0)*fine;
    float grain = paper(turn*q*93.0,px*93.0);
    float stress = smoothstep(-0.14,0.47,pressure+0.57*drag);
    float pinhole = flakes(p*71.0,px*71.0,0.27);
    float scuff = flakes(q*vec2(27.0,162.0),px*162.0,0.22);
    float bare = smoothstep(0.41,0.65,grain+0.68*grit+0.27*drag)*stress;
    float worn = stress*(0.83*scuff+0.51*pinhole)+0.71*bare;
    vec3 ink = c*exp2(0.41*pressure+0.67*grain+0.83*drag+0.53*grit-0.18);
    vec3 stock = vec3(1.0,0.91,0.79);
    return mix(ink,stock*0.37,clamp(worn,0.0,1.0)) + stock*0.0018;
  `,
  // Short cotton fibers with sloping edges catching a grazing key light.
  2: `
    float pulp = paper(p*37.0,px*37.0);
    float grain = tooth(p*510.0)*fine;
    float fiber = tooth(turn*p*vec2(77.0,632.0)) + tooth(p*vec2(425.0,72.0));
    float height = pulp*0.46 + (grain+fiber*fine)*0.55;
    vec3 stock = vec3(1.0,0.93,0.81);
    return mix(c,vec3(luma709(c)),0.15)*stock*(1.05+height) + stock*(0.018+0.016*height);
  `,
  // Intermittent scratches from the transport, white chips and opaque debris.
  3: `
    vec2 gate = p*vec2(43.0,1.5);
    float strip = floor(gate.x);
    float line = abs(fract(gate.x)-0.5 + 0.035*tooth(p*8.0));
    float width = max(px*26.0,0.016);
    float scratch = (1.0-smoothstep(0.0,width,line))*min(1.0,0.035/width)
                    *smoothstep(0.03,0.36,tooth(vec2(strip,gate.y*2.0)))
                    *step(0.76,plateHash(vec2(strip,7.0)));
    float holes = flakes(p*64.0,px*64.0,0.091) + flakes(turn*p*139.0,px*139.0,0.082);
    float dirt = flakes(p*vec2(29.0,23.0),px*29.0,0.064);
    return c*(1.0-0.77*dirt) + vec3(1.0,0.92,0.83)*(0.32*holes+0.13*scratch);
  `,
  // Curved limewash strokes. Small changes in relief catch light on
  // opposite sides of a brush mark without painting a solid white patch.
  4: `
    float plaster = paper(p*11.6,px*11.6);
    vec2 q = turn*p;
    q.y += 0.071*plaster + 0.044*sin(4.1*q.x+u_seed.w);
    float drag = paper(q*vec2(3.86,39.7),px*39.7);
    float cross = paper(turn*q*vec2(8.6,28.3),px*28.3);
    float bristles = tooth(q*vec2(14.2,214.0))*fine;
    float grit = tooth(p*386.0)*fine;
    float chalk = paper(p*76.3,px*76.3);
    float height = 0.38*plaster+0.4*drag+0.26*cross+0.23*chalk;
    float slope = clamp((dFdx(height)-dFdy(height))*shortSide/83.0,-0.34,0.34);
    float relief = 0.88*height+0.43*slope+0.22*grit+0.36*bristles;
    vec3 lime = vec3(0.92,0.96,1.0);
    return c*exp2(relief) + lime*max(0.0,0.006+0.011*relief+0.008*chalk);
  `,
  // Three focal planes. Near motes resolve as soft discs. Far ones are sharp.
  5: `
    float motes = 0.0;
    for (int i=0; i<3; i++) {
      float z = float(i);
      float freq = 4.0+z*6.0;
      vec2 q = (p+travel*(0.10-0.028*z))*freq + 73.0*z;
      vec2 cell = floor(q);
      float rnd = plateHash(cell);
      vec2 offset = vec2(plateHash(cell+61.0),plateHash(cell-35.0))-0.5;
      offset += 0.12*u_surface.w*vec2(sin(angle+TAU*rnd),cos(angle+TAU*rnd));
      float d = length(fract(q)-0.5-offset*0.54);
      float r = mix(0.018,0.044,rnd);
      float blur = max(px*freq,0.047-0.022*z);
      float gate = smoothstep(0.48,0.84,rnd);
      motes += (1.0-smoothstep(r-blur,r+blur,d))*gate*min(1.0,r/blur)*(0.22+z*0.32);
    }
    return c + (0.065+0.43*sqrt(luma709(c)))*vec3(1.0,0.93,0.82)*motes;
  `,
  // An out-of-focus lateral slit, an amber core and a wider red penumbra.
  6: `
    float side = mix(st.x,1.0-st.x,step(0.5,fract(u_seed.x)));
    float slope = 0.29*st.y + 0.17*travel.y;
    float d = side/max(u_surface.y,0.01) + slope*slope + 0.085*travel.x;
    float falloff = exp(-6.8*abs(d));
    float flicker = 0.83+0.52*tooth(p*vec2(6.5,2.0)+travel*0.35);
    vec3 burn = vec3(0.52,0.049,0.012)*falloff + vec3(0.6,0.34,0.074)*pow(falloff,4.0);
    return c + burn*flicker*(1.0-min(c,vec3(1.0)));
  `,
};

export function overlaySource(id: OverlayConfig['id']): string {
  return base + `
  vec3 plate(vec3 c, vec2 st) {
    float shortSide = min(u_resolution.x,u_resolution.y);
    float px = mix(1.0,2.2,u_cameraSafe)/(shortSide*u_surface.y);
    float fine = 1.0-smoothstep(0.48,1.85,px*410.0);
    float angle = u_theta*max(1.0,floor(u_loopSec*u_speed/20.0+0.5))+u_seed.z;
    vec2 orbit = vec2(cos(angle)-cos(u_seed.z), sin(angle*2.0+u_seed.w)-sin(2.0*u_seed.z+u_seed.w));
    vec2 travel = u_surface.w*min(u_speed,1.0)*orbit;
    vec2 p = (st-0.5)*u_resolution/(shortSide*u_surface.y)+u_seed.xy+0.025*travel;
    ${material[id]}
  }
  vec3 applyOverlay(vec3 c, vec2 st) {
    vec2 frame = abs(st*2.0-1.0);
    float edge = smoothstep(0.34,0.99,max(frame.x,frame.y));
    float blend = u_surface.x*mix(1.0,edge,u_surface.z);
    return mix(c,max(plate(c,st),vec3(0.0)),blend);
  }`;
}
