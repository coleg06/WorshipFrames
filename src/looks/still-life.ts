// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { RADIANCE } from './radiance.js';
import { glsl, MATERIAL_PROVENANCE } from './shared.js';
import type { LookManifest } from '../types.js';

/** Keep the original Frame Code schema, including its parameter order. */
export function stillLife(
  original: LookManifest, material: string, subject = 'still-life', version = original.version + 1,
): LookManifest {
  return {
    ...original, material, version,
    provenance: MATERIAL_PROVENANCE,
    tags: [...new Set([...original.tags, 'photographic', subject])],
  };
}

const DAYLIGHT = glsl`
  // Window light changes much more slowly than a flame. Keep the
  // room steady on a two-second hold, even as the wick flickers.
  float roomCycle(float cycle,float start) {
    if (u_phase==0.0) return cycle;
    return cycle+min(0.0,u_loopSec*u_speed/20.0-1.0)*(cycle-start);
  }
`;

function roomSource(windowLight: boolean) {
  // Extend the same exposure to the out-of-focus room on a wide canvas.
  const windowLift = windowLight ? '\n    if(windowed) lift=roomCycle(lift,sin(0.26*u_seed.y));' : '';
  return RADIANCE + FILM_PIXEL + (windowLight ? DAYLIGHT : '') + glsl`
  // Source coordinates are top down, in native pixels. The camera never
  // stretches the subject or moves it relative to its light sources.
  vec2 camera(vec2 fn, vec2 screen, vec2 anchor, float scale) {
    vec2 delta=(fn-screen)*vec2(u_resolution.x,-u_resolution.y);
    return anchor+delta*(float(textureSize(u_material,0).y)/(scale*u_resolution.y));
  }
  float plateFootprint(float scale) {
    return float(textureSize(u_material,0).y)*filmPixel()/scale;
  }
  float detailFootprint(float scale) {
    return float(textureSize(u_material,0).y)*opticalPixel()/scale;
  }
  vec3 negativeAt(vec2 p, float footprint) {
    vec2 size=vec2(textureSize(u_material,0));
    vec2 outside=max(max(-p,p-size),vec2(0));
    float d=length(outside);
    // Continue an out-of-focus edge into black on wide screens. A clamp
    // alone would extrude the last row of wood grain or a window forever.
    float lod=log2(max(1.0,footprint+min(d*0.49,48.0)));
    vec3 c=textureLod(u_material,p/size,lod).rgb;
    return c*exp(-d*(0.011+0.006*smoothstep(0.0,54.0,d)));
  }
  // A room continues past the frame. Project the unoccupied section of
  // a wall or a table into the wings of a panoramic display. Stay on one
  // side of the still life so neither a window nor a subject is repeated.
  const int WINDOW_LEFT=0, WALL_LEFT=1, WALL_RIGHT=2, LAMPS_LEFT=3;
  vec3 roomAt(vec2 p,float footprint,vec3 fill,int setting) {
    vec2 size=vec2(textureSize(u_material,0));
    vec2 pos=p/size;
    float outside=max(-pos.x,pos.x-1.0);
    if(outside<=0.0) return negativeAt(p,footprint);
    float d=outside*size.x/size.y;
    bool rightRoom=setting==WALL_RIGHT;
    bool quiet=(pos.x>1.0)==rightRoom;
    bool windowed=setting==WINDOW_LEFT;
    float y=pos.y;
    float lift=sin(0.26*u_seed.y+(u_wind>0.0?TAU*drift():u_osc*u_theta));${windowLift}
    // Overlap the defocused edge and the deeper room. A fall to black
    // between these planes reads as a vertical join in dark ranges.
    float reach=quiet ? 0.031 : 0.011;
    float inset=reach*(1.0-exp(-d/reach));
    float lod=log2(max(footprint,1.0+min(158.0*d,49.0)));
    vec3 edge=textureLod(u_material,vec2(pos.x<0.0?inset:1.0-inset,y),lod).rgb;
    float floorMask=smoothstep(0.48,0.73,y);
    float run=0.84*d/(1.0+1.72*d);
    float sx=windowed?0.287+0.081*sin(3.73*d):0.035+run*0.72;
    float sy=y+(0.49-y)*(0.25*run);
    // The ornament has small practical lamps at the top left of its
    // frame. A wing borrows the darker paneling beneath their bulbs.
    if(setting==LAMPS_LEFT) sy+=0.287*(1.0-smoothstep(0.0,0.79,y));
    // The table is in front of the wall and has a much shallower angle.
    // Avoid the far corner of the table under the Advent wreath.
    float cloth=0.259-abs(0.259-mod(0.042+d*0.418,0.518));
    sy-=floorMask*run*(0.035+0.062*cos(3.61*d));
    if(windowed) cloth=0.088+cloth*0.22;
    sx=mix(sx,cloth,floorMask);
    vec2 back=vec2(rightRoom?1.0-sx:sx,sy);
    float defocus=1.07+7.5*run+6.4*(1.0-floorMask)+8.3*float(windowed);
    vec3 wall=textureLod(u_material,back,log2(max(footprint,defocus))).rgb;
    float shaft=bell(3.61*(d-0.86+0.381*y-0.045*lift));
    float air=spot(vec2(1.04*(d-0.61)+0.36*y,1.23*(y-0.116)));
    float filigree=0.75+0.31*brush(vec2(5.63*d,y*0.72)+u_seed.zw);
    vec3 light=mix(fill,gel(u_pal[1]),0.16)*filigree*(0.0021+0.0083*air+0.0058*shaft);
    float falloff=0.86/(1.0+0.78*d);
    vec3 wing=wall*falloff*(0.78+0.16*lift+0.34*shaft)+(1.0-floorMask)*light;
    if(!quiet) {
      // A window just out of frame continues to cast light on the
      // nearby cloth. Match that side's exposure before turning away.
      float wallDepth=0.71+0.29*y;
      vec2 door=vec2(pos.x<0.0?0.042:0.97,y+run*0.114);
      vec3 diffuse=textureLod(u_material,door,max(lod,5.65+run*3.1)).rgb;
      wing=wing*0.47+diffuse*wallDepth*exp(-4.6*d);
      edge=mix(edge,diffuse,smoothstep(0.0,0.24,d));
    }
    float depth=quiet?0.34:(windowed?0.154:0.492);
    vec3 room=mix(edge,wing,smoothstep(0.0,depth,d));
    float dy=max(0.0,max(-y,y-1.0))*size.y;
    return room*exp(-dy*(0.011+0.006*smoothstep(0.0,54.0,dy)));
  }
  // Colour the indirect and direct light separately. Keep the local colour
  // of the materials and the spectral gradient inside a flame.
  vec3 roomLight(vec3 c, float tint) {
    vec3 wall=gel(u_pal[1]), bounce=gel(u_pal[2]);
    vec3 biasLight=mix(wall,bounce,smoothstep(0.009,0.15,luma709(c)));
    vec3 light=c*(vec3(1.0)+tint*(biasLight-luma709(biasLight)));
    light+=u_pal[0]*0.046+wall*(0.00065+0.0011*u_complexity);
    return light;
  }
  vec3 fireLight() {
    return mix(vec3(1.0,0.41,0.083),gel(u_pal[3]),0.22);
  }
  `;
}

export const STILL_LIFE = roomSource(false);
export const CANDLE_ROOM = roomSource(true);

function dustSource(field: boolean) {
  return glsl`
  // Shallow-focus dust. Each grain drifts on its own closed 3D path.
  // Conservation of area keeps subpixel grains from blinking in previews.
  float dustAt(vec2 p,float t,float footprint,float density) {
    float dust=0.0;
    for(int i=0;i<3;i++) {
      float k=float(i);
      float cells=8.1+4.4*k;
      vec2 grid=p*cells+u_seed.xy+17.65*k;
      vec2 id=floor(grid);
      vec2 uv=fract(grid)-0.5;
      vec2 rn=hash22(id+u_seed.zx+5.34*k);
      vec2 axis=hash22(id.yx+u_seed.wy+3.71*k);
      float phase=TAU*rn.x+t;
${field ? `      float rest=TAU*rn.x;
      float swing=windBend(sin(phase+0.4*sin(t)),sin(rest),gustChange());
      float lift=windBend(cos(phase+6.7*axis.y),cos(rest+6.7*axis.y),gustChange());
      uv-=0.26*(axis-0.5)+vec2(0.21*swing,0.27*lift);
      float diameter=0.008+0.026*rn.y+0.005*k;
      float depth=windBend(sin(phase),sin(rest),gustChange());
      float defocus=abs(axis.x-0.41+0.22*depth);
` : `      uv-=0.26*(axis-0.5)+vec2(0.21*sin(phase+0.4*sin(t)),0.27*cos(phase+6.7*axis.y));
      float diameter=0.008+0.026*rn.y+0.005*k;
      float defocus=abs(axis.x-0.41+0.22*sin(phase));
`}      float area=diameter*diameter;
      float disk=area+0.005*defocus*defocus+pow(cells*footprint*0.6,2.0);
      float intensity=smoothstep(0.924-0.25*density,0.99,axis.y);
      dust+=intensity*area/disk*exp(-dot(uv,uv)/disk)*(0.63+0.37*${field ? 'windBend(sin(phase*2.0+axis.x),sin(2.0*rest+axis.x),min(0.0,gustChange()))' : 'sin(phase*2.0+axis.x)'});
    }
    return dust;
  }
  float fineDust(vec2 p,float t,float footprint) {
    return dustAt(p,t,footprint,u_complexity);
  }
`;
}

export const FINE_DUST = dustSource(false);
export const FIELD_DUST = dustSource(true);
