// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE } from './shared.js';

/**
 * Optical studies: transmitted glass, not illustrations of windows.
 * Four independent spatial color illuminants retain the palette's actual hues.
 * Every material has a colored transmission floor; no black masks or outlines.
 * All displacement lives on the engine's anchored torus or integer loop channels.
 * Canonical endpoints also make direct phase=1 float probes exactly identical.
 * A continuous luminance shoulder protects white text with neutral palettes too.
 * Output-space dither is already supplied by the actual engine grade pass.
 */
const OPTICS = /* glsl */ `
float sgTime() { return (u_speed == 0.0 || u_phase == 1.0) ? 0.0 : u_theta; }
float sgO() { return sgTime() * u_osc; }
float sgW() { return sgTime() * u_wind; }
float sgN(vec2 p) { return pnoise(p, sgTime(), u_R, u_seed.xy + vec2(3.7, 9.1)); }
vec2 sgRotate(vec2 p, float a) { float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
float sgG(float x, float w) { float d=x/w; return exp(-d*d); }
vec2 sgFlow(vec2 p) {
  float t=sgO()+sgW();
  return vec2(sin(2.3*p.y+t+0.7),cos(2.1*p.x-t+1.2));
}
vec3 sgStop(int i) {
  vec3 c=u_pal[i];
  // Lift even the near-black ground by its OWN chromaticity, never invent a hue.
  float low=min(c.r,min(c.g,c.b));
  c-=0.88*low;
  c=(c+vec3(0.00002))/(max(c.r,max(c.g,c.b))+0.00002);
  return c*(.35/max(luma709(c),.10));
}
vec3 sgPaint(vec2 p) {
  // Non-collinear illuminants form broad irregular jewel zones, not a 1D ramp.
  vec4 v=vec4(
    sin(2.6*p.x+1.1*p.y+0.4),
    cos(2.4*p.x-1.9*p.y+1.1),
    sin(-1.9*p.x+2.7*p.y+2.9),
    cos(2.2*p.x+2.3*p.y-0.8));
  vec4 w=exp(8.0*v);
  return (sgStop(0)*w.x+sgStop(1)*w.y+sgStop(2)*w.z+sgStop(3)*w.w)/(w.x+w.y+w.z+w.w);
}
vec3 sgOut(vec3 c, float light, vec2 fn) {
  vec2 p=(fn-.5)*u_resolution/min(u_resolution.x,u_resolution.y);
  float relief=sin(p.x*37.0+sin(p.y*24.0))*.5;
  float frost=sin(p.y*313.0+sin(p.x*187.0));
  // Internal striae and tiny softened inclusions live in the glass body.
  float stria=sin(p.x*103.0+p.y*27.0+relief*4.0);
  c *= light*3.0*(.94+.08*relief+.025*frost+.015*stria);
  // Smooth positive, asymptotic shoulder: Y < .172 for ALL colors/parameters.
  // Unlike an L mask this preserves luminous chroma over the entire canvas.
  return c*(0.172/(0.172+luma709(c)));
}
vec3 sgAir(vec2 p) {
  return sgPaint(p*0.85+vec2(0.8,-0.5))*(0.025+0.008*sin(p.x*3.2+sin(p.y*2.8)+sgO()));
}
float sgDust(vec2 p) {
  float density=5.0+7.0*u_complexity;
  vec2 q=p*density,cell=floor(q);
  vec2 h=hash22(cell+u_seed.zw);
  vec2 d=fract(q)-(.2+.6*h)-.06*vec2(sin(sgO()+h.x*TAU),cos(sgO()+h.y*TAU));
  float r=dot(d,d);
  return (exp(-r/.003)+.14*exp(-r/.025))*(.55+.45*sin(sgO()+h.x*TAU));
}
float sgGrain(vec2 p) {
  return 0.5+0.20*sin(p.x*(23.0+27.0*u_complexity)+sin(p.y*37.0));
}
`;

// Rose Window: extremely close, unfocused rippled glass; the rose is a diffuse
// transmitted light source outside the crop, never a radial wheel silhouette.
const ROSE = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  float size=u_p.y/0.36;
  vec2 p=uv/(0.70*size)*(.72+.56*u_complexity);
  p+=0.12*sgFlow(p);
  float n=sgN(p*2.2),m=sgN(p*5.0+3.1);
  vec2 lens=p+vec2(n,m)*(.18+.26*u_p.z);
  float fold=sin(5.0*lens.x+2.7*sin(2.4*lens.y)+n*2.0);
  float fold2=sin(6.1*lens.y+1.8*cos(3.0*lens.x));
  float caust=sgG(fold,0.20)+0.7*sgG(fold2,0.18);
  vec3 c=sgPaint(lens*1.4)*(.06+.20*(.5+.5*n));
  c+=sgPaint(lens+vec2(.10,-.05))*(.38*caust);
  c+=sgAir(p)*(.5+u_p.z);
  c*=.86+.25*u_p.w*sgGrain(lens);
  return sgOut(c,u_p.x/0.75,fn);
}`;

// Lancet Sunbeams: chromatic collimated light scattering through hazy air.
const LANCET = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=uv+0.06*sgFlow(uv);
  float n=sgN(p*2.0);
  float s=p.x+u_p.y*p.y+0.04*n;
  float density=4.0+5.0*u_complexity;
  float beam=pow(.5+.5*sin(s*density+0.16*sin(sgO())),6.0);
  float fine=pow(.5+.5*sin(s*density*2.03+1.0),12.0);
  float width=.60+.27*p.y;
  vec3 c=sgPaint(vec2(s*1.5,p.y*.7))*(.032+.65*beam+.15*fine);
  c+=sgAir(p)*(.5+u_p.w);
  c+=sgPaint(vec2(s*1.8+.2,p.y))*(u_p.z*.50*sgDust(p));
  c*=.80+.20*exp(-p.y*p.y/max(width*width,.06));
  return sgOut(c,u_p.x,fn);
}`;

// Rose Caustics: defocused overlapping curved folds on textured stone mist.
const CAUSTICS = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=sgRotate(uv,.35)/(u_p.y*.85);
  p+=.09*sgFlow(p);
  vec2 bend=vec2(sgN(p*1.8),sgN(p*1.8+8.0));
  vec2 q=p+bend*.35;
  float d=(5.0+5.0*u_complexity)/u_p.z;
  float a=sin(q.x*d+1.2*sin(q.y*3.7));
  float b=cos(q.y*d*.83+1.1*sin(q.x*4.1));
  float caust=sgG(a,.17)+sgG(b,.20);
  vec3 c=sgPaint(q*1.6)*(.06+.43*caust);
  c+=sgPaint(q*1.6+vec2(.05,-.03))*.05*sgG(a-.13,.12);
  c+=sgAir(p)*(1.0+u_p.w);
  c*=.87+.20*sgN(p*14.0);
  return sgOut(c,u_p.x,fn);
}`;

// Clerestory: long, soft, oblique planes of light, through opalescent haze.
const CLERESTORY = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=sgRotate(uv,u_p.y)+.06*sgFlow(uv);
  float n=sgN(p*2.4);
  float d=7.0+9.0*u_complexity;
  float s=p.x+.045*n;
  float beam=pow(.5+.5*cos(s*d),mix(18.0,3.0,(u_p.z-.35)/.45));
  float veil=.5+.5*sin(p.y*3.0+n*1.2);
  vec3 c=sgPaint(vec2(s*1.7,p.y*.8))*(.035+.70*beam*(.65+.35*veil));
  c+=sgAir(p)*.85;
  c+=sgPaint(p+1.7)*(.50*u_p.w*sgDust(p));
  return sgOut(c,u_p.x,fn);
}`;

// Tiffany Ribbon Glass: polished flowing laminae, internal opal inclusions.
const TIFFANY = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=uv+vec2(u_p.w*.7,-u_p.w*.4);
  p+=.09*sgFlow(p);
  float n=sgN(p*3.1),m=sgN(p*7.1);
  float s=p.y+u_p.y*.23*sin(p.x*3.0+n*.6)+.055*m;
  float d=(8.0+8.0*u_complexity)/u_p.z;
  float flute=.5+.5*sin(d*s+1.1*sin(p.x*2.5));
  float glint=pow(flute,16.0);
  float thread=pow(.5+.5*cos(d*s*3.03+1.5*n),20.0);
  vec2 q=vec2(p.x*1.1+n*.10,s*2.0);
  vec3 c=sgPaint(q)*(.045+.16*flute+.60*glint+.10*thread);
  c+=sgPaint(q+vec2(.08,.04))*(.035*pow(.5+.5*m,2.0));
  c+=sgAir(p)*.35;
  return sgOut(c,u_p.x,fn);
}`;

// Transept Glow: immense, overlapping pools of light through fluted glass.
const TRANSEPT = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=uv/u_p.y;
  p+=.09*sgFlow(p);
  float n=sgN(p*2.1);
  float s=p.x+.16*sin(p.y*3.0+n);
  float rib=.5+.5*sin(s*(7.0+7.0*u_complexity));
  float light=sgG(p.x+.30*p.y-.15,.33*u_p.z);
  float glint=pow(rib,22.0)*(.2+u_p.w);
  float grooves=pow(.5+.5*sin(s*(23.0+24.0*u_complexity)+n*.5),18.0);
  vec3 c=sgPaint(vec2(s,p.y)*1.6)*(.04+.12*rib+.36*light+.13*grooves);
  c+=sgPaint(p*1.6+.07)*(.20*glint);
  c+=sgAir(p)*(.45+.6*u_p.z);
  return sgOut(c,u_p.x,fn);
}`;

// Faceted Medallion: macro crystal relief, cropped larger than the frame.
// Continuous trig surface gradients replace polygonal cells and black edges.
const FACETED = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=sgRotate(uv,.58+.07*sin(sgW()))/u_p.y;
  p+=.055*sgFlow(p);
  float n=sgN(p*3.0);
  float d=8.0+9.0*u_complexity;
  float a=sin(p.x*d+.55*sin(p.y*4.0)+.3*n);
  float b=sin((p.y+.45*p.x)*d*.82+.6*n);
  float bevel=sgG(a+b*.4,.12+.20*u_p.z);
  float facet=.5+.5*sin(p.x*d+p.y*d*.6);
  vec3 c=sgPaint(p*2.1+vec2(.14*a,.14*b))*(.055+.15*facet+.35*bevel);
  c+=sgPaint(p*2.1+.10)*(.09*u_p.w*sgG(a-b,.6));
  c+=sgAir(p)*.40;
  return sgOut(c,u_p.x,fn);
}`;

// Abbey Window Drift: broad moving defocus behind antique, wavy sheet glass.
const ABBEY = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=sgRotate(uv,-.18)/u_p.y;
  p+=.10*sgFlow(p);
  float n=sgN(p*2.5),m=sgN(p*6.0);
  float d=4.5+7.0*u_complexity;
  vec2 glass=p+vec2(n*.24,m*.10);
  float flank=sin(glass.x*d+sin(glass.y*2.8));
  float wash=.65+.35*sgG(flank,.4);
  vec3 c=sgPaint(glass*1.8)*(.035+.27*wash);
  c*=1.0-u_p.z*(.18+.18*sgN(p*1.8+5.0));
  c+=sgPaint(glass*1.8+.13)*(.095*u_p.w*sgG(flank-.2,.18));
  c+=sgAir(p)*.5;
  return sgOut(c,u_p.x,fn);
}`;

// Chancel Prism Arch: off-frame, refracted arc sweeps across the entire crop.
const CHANCEL = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=uv+.07*sgFlow(uv);
  float n=sgN(p*3.0);
  float arch=p.x+.65;
  float s=p.y+.36*arch*arch/u_p.z+.07*n;
  float d=6.0+6.0*u_complexity;
  float fluting=.5+.5*cos(s*d);
  vec2 q=vec2(p.x*1.5,s*(1.7+u_p.y));
  vec3 c=sgPaint(q)*(.055+.23*fluting);
  c+=sgPaint(q+vec2(.0,.05+.12*u_p.y))*(.40*pow(fluting,12.0));
  float filament=pow(.5+.5*cos(s*d*2.7+n*.5),18.0);
  c+=sgPaint(q+vec2(.0,.07))*(.18*filament);
  c+=sgAir(p)*(.4+u_p.w);
  return sgOut(c,u_p.x,fn);
}`;

// Leadlight Mosaic: overlapping convex glass lozenges under shallow focus.
// Smooth periodic lens height, no Voronoi tessellation or outline network.
const MOSAIC = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=sgRotate(uv,.18)/u_p.y;
  p+=.055*sgFlow(p);
  float n=sgN(p*3.0);
  vec2 q=p*(3.0+4.0*u_complexity)+.075*vec2(n,sin(p.x*4.0));
  // Periodic convex blocks: their height and normal meet smoothly at edges.
  // The seam is reflected light in clear glass, not a dark ink boundary.
  vec2 f=sin(PI*q),normal=sin(TAU*q);
  float edge=exp(-f.x*f.x/(.008+.022*u_p.w))+exp(-f.y*f.y/(.008+.022*u_p.w));
  float relief=.5+.5*cos(TAU*q.x)*cos(TAU*q.y);
  vec2 lens=p+(.055+.10*u_p.w)*normal;
  vec3 c=sgPaint(lens*1.8+vec2(.7,-.4))*(.06+.24*relief);
  c+=sgPaint(lens*1.8+vec2(.78,-.36))*(.14*edge);
  c+=sgPaint(lens*1.8+vec2(.65,-.45))*(.12*u_p.z*pow(relief,6.0));
  c+=sgAir(p)*.4;
  return sgOut(c,u_p.x,fn);
}`;

// Nave Dust Shafts: gauzy, colored light columns dissipating into warm air.
const NAVE = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=sgRotate(uv,-.28)+.07*sgFlow(uv);
  float n=sgN(p*2.2);
  float s=p.x+.35*p.y+.035*n;
  float d=(5.0+7.0*u_complexity)*u_p.w;
  float beam=pow(.5+.5*sin(s*d+1.3),8.0);
  float reach=.45+.55*exp(-pow((p.y-.2)/u_p.y,2.0));
  vec3 c=sgPaint(vec2(s*2.3+1.7,p.y*.60+.3))*(.025+.80*beam*reach);
  c+=sgAir(p)*1.05;
  c+=sgPaint(vec2(s,p.y)*2.0+.05)*(.60*u_p.z*sgDust(p)*(.3+beam));
  return sgOut(c,u_p.x,fn);
}`;

// Gothic Tracery Sweep: traces of Gothic curvature viewed through thick glass;
// only broad luminous curved refractions remain in the macro optical crop.
const GOTHIC = /* glsl */ `
vec3 renderLook(vec2 uv, vec2 fn) {
  vec2 p=sgRotate(uv,-.28)/u_p.y;
  p+=.09*sgFlow(p);
  float n=sgN(p*2.7),m=sgN(p*6.0);
  float s=p.x+.28*sin(p.y*2.7+n*.7)+.04*m;
  float d=6.0+8.0*u_complexity;
  float curve=sin(s*d+.5*sin(p.y*3.0));
  float core=sgG(curve,.24);
  vec2 lens=vec2(s*1.7,p.y*1.35+n*.13);
  vec3 c=sgPaint(lens)*(.045+.23*(.5+.5*curve)+.42*core);
  c+=sgPaint(lens+vec2(.08,.03))*(.10*u_p.w*sgG(curve-.20,.17));
  c+=sgPaint(lens+.10)*(.06*u_p.z*pow(.5+.5*m,3.0));
  c+=sgAir(p)*.5;
  return sgOut(c,u_p.x,fn);
}`;

function opticalLook(metadata: Omit<LookManifest, 'fragmentSource' | 'provenance'>, source: string): LookManifest {
  return Object.freeze({ ...metadata, fragmentSource: OPTICS + source, provenance: BEAM_SHADER_PROVENANCE });
}

/** Stable catalog identity and saved parameter ranges; revised optical renderer. */
export const WAVE_REBUILD_STAINED_GLASS_LOOKS: readonly LookManifest[] = Object.freeze([
  opticalLook({
    "id": 38,
    "slug": "rose-window",
    "name": "Rose Window",
    "family": "pane",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.045,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.14,
    "boilThreshold": 1.3,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 61,
    "defaultFinishId": 0,
    "params": [
      {
        "key": "glassLight",
        "label": "Glass light",
        "min": 0.3,
        "max": 1,
        "defaultQuant": 164,
        "primary": true
      },
      {
        "key": "roseSize",
        "label": "Rose size",
        "min": 0.25,
        "max": 0.5,
        "defaultQuant": 112,
        "primary": true
      },
      {
        "key": "spill",
        "label": "Colour spill",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "texture",
        "label": "Glass texture",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "rose",
      "cathedral",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, ROSE),
  opticalLook({
    "id": 141,
    "slug": "lancet-sunbeams",
    "name": "Lancet Sunbeams",
    "family": "haze",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.12,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 62,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "lean",
        "label": "Beam lean",
        "min": -0.7,
        "max": 0.7,
        "defaultQuant": 197,
        "primary": true,
        "unit": "rad"
      },
      {
        "key": "dust",
        "label": "Dust motes",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "haze",
        "label": "Haze depth",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "lancet",
      "god-rays",
      "dust",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, LANCET),
  opticalLook({
    "id": 142,
    "slug": "rose-caustics",
    "name": "Rose Caustics",
    "family": "pane",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.15,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 67,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Caustic light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "rose",
        "label": "Rose size",
        "min": 0.75,
        "max": 1.2,
        "defaultQuant": 142,
        "primary": true
      },
      {
        "key": "scale",
        "label": "Caustic scale",
        "min": 0.7,
        "max": 1.6,
        "defaultQuant": 85,
        "primary": false
      },
      {
        "key": "shimmer",
        "label": "Floor glow",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "rose-window",
      "caustics",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, CAUSTICS),
  opticalLook({
    "id": 143,
    "slug": "clerestory-shafts",
    "name": "Clerestory Shafts",
    "family": "haze",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.12,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 67,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Beam light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "angle",
        "label": "Beam angle",
        "min": 0.2,
        "max": 0.9,
        "defaultQuant": 128,
        "primary": true,
        "unit": "rad"
      },
      {
        "key": "width",
        "label": "Beam width",
        "min": 0.35,
        "max": 0.8,
        "defaultQuant": 113,
        "primary": false
      },
      {
        "key": "dust",
        "label": "Golden dust",
        "min": 0,
        "max": 1,
        "defaultQuant": 153,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "clerestory",
      "beams",
      "dust",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, CLERESTORY),
  opticalLook({
    "id": 144,
    "slug": "tiffany-ribbon-glass",
    "name": "Tiffany Ribbon Glass",
    "family": "form",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.1,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 70,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "glow",
        "label": "Opal glow",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "curl",
        "label": "Ribbon curl",
        "min": 0.6,
        "max": 1.6,
        "defaultQuant": 102,
        "primary": true
      },
      {
        "key": "width",
        "label": "Ribbon width",
        "min": 0.7,
        "max": 1.4,
        "defaultQuant": 109,
        "primary": false
      },
      {
        "key": "seed",
        "label": "Ribbon set",
        "min": 0,
        "max": 1,
        "defaultQuant": 0,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "art-nouveau",
      "ribbon",
      "opalescent",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, TIFFANY),
  opticalLook({
    "id": 145,
    "slug": "transept-glow",
    "name": "Transept Glow",
    "family": "pane",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.1,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 63,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Window light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "window",
        "label": "Window width",
        "min": 0.7,
        "max": 1.25,
        "defaultQuant": 139,
        "primary": true
      },
      {
        "key": "vault",
        "label": "Vault depth",
        "min": 0.6,
        "max": 1.3,
        "defaultQuant": 146,
        "primary": false
      },
      {
        "key": "rim",
        "label": "Rib rim light",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "transept",
      "vault",
      "warm-cool",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, TRANSEPT),
  opticalLook({
    "id": 146,
    "slug": "faceted-medallion",
    "name": "Faceted Medallion",
    "family": "form",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "W"
    ],
    "nativeRate": 0.08,
    "nativeWinding": 1,
    "nativeOsc": 0,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 68,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Jewel light",
        "min": 0.6,
        "max": 1.4,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "size",
        "label": "Medallion size",
        "min": 0.75,
        "max": 1.3,
        "defaultQuant": 116,
        "primary": true
      },
      {
        "key": "bevel",
        "label": "Bevel width",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "halo",
        "label": "Halo",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "medallion",
      "facets",
      "bevel",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, FACETED),
  opticalLook({
    "id": 147,
    "slug": "abbey-window-drift",
    "name": "Abbey Window Drift",
    "family": "pane",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.12,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 61,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Sunlight",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "sun",
        "label": "Sun size",
        "min": 0.6,
        "max": 1.5,
        "defaultQuant": 113,
        "primary": true
      },
      {
        "key": "clouds",
        "label": "Cloud cover",
        "min": 0,
        "max": 1,
        "defaultQuant": 140,
        "primary": false
      },
      {
        "key": "spill",
        "label": "Mullion spill",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "abbey",
      "clouds",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, ABBEY),
  opticalLook({
    "id": 148,
    "slug": "chancel-prism-arch",
    "name": "Chancel Prism Arch",
    "family": "form",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.08,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 66,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Rim light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "spread",
        "label": "Prism spread",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "point",
        "label": "Arch point",
        "min": 1.1,
        "max": 2.2,
        "defaultQuant": 116,
        "primary": false
      },
      {
        "key": "glow",
        "label": "Chancel glow",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "arch",
      "prism",
      "tracery",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, CHANCEL),
  opticalLook({
    "id": 149,
    "slug": "leadlight-mosaic",
    "name": "Leadlight Mosaic",
    "family": "pane",
    "version": 2,
    "composition": "field",
    "channels": [
      "O"
    ],
    "nativeRate": 0,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 68,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Wave light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "cells",
        "label": "Cell size",
        "min": 0.75,
        "max": 1.35,
        "defaultQuant": 106,
        "primary": true
      },
      {
        "key": "sparkle",
        "label": "Sparkle",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "bevel",
        "label": "Bevel glow",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "mosaic",
      "leadlight",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, MOSAIC),
  opticalLook({
    "id": 150,
    "slug": "nave-dust-shafts",
    "name": "Nave Dust Shafts",
    "family": "haze",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.12,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 64,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Shaft light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "reach",
        "label": "Shaft reach",
        "min": 0.4,
        "max": 1.4,
        "defaultQuant": 153,
        "primary": true
      },
      {
        "key": "dust",
        "label": "Dust density",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "pillars",
        "label": "Pillar weight",
        "min": 0.6,
        "max": 1.6,
        "defaultQuant": 102,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "nave",
      "shafts",
      "dust",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, NAVE),
  opticalLook({
    "id": 151,
    "slug": "gothic-tracery-sweep",
    "name": "Gothic Tracery Sweep",
    "family": "pane",
    "version": 2,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.08,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 67,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Glass light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "scale",
        "label": "Tracery scale",
        "min": 0.7,
        "max": 1.3,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "sparkle",
        "label": "Sparkle",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "rim",
        "label": "Stone rim light",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "tracery",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, GOTHIC),
]);
