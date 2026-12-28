// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

// These kinetic studies share a loop clock and keep their original
// parameter order so existing designs stay editable.

import { PENDULUM_ARCS } from './pendulum.js';
import { ORBITAL_COMPASS } from './wayfinder.js';
import { GYROSCOPE } from './armillary.js';
import { HEX_GRID_PULSE } from './came.js';
import { ISO_CUBE_CASCADE } from './diffuser.js';
import { COUNTER_SPIN_WEDGES } from './intarsia.js';
import { RADIAL_WAVE_SPOKES } from './corolla.js';
import { HELIX_RING_LOOM } from './weft.js';
import { HARMONIC_SPIRO_GRID } from './neon.js';
import { CATHEDRAL_ASTROLABE } from './goldwork.js';
import { GLASS_HALL } from './glass-hall.js';
import { HOUSE_AIR } from './house-lights.js';
import { RIGGING } from './rigging.js';
import { stillLife } from './still-life.js';
import { CONCENTRIC_ARC_ARRAY } from './turntable.js';
import { TESSELLATED_PRISM } from './lead-crystal.js';
import { RIBBON_INTERLACE } from './brocade.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// ---------------------------------------------------------------------------
// 173 · Stage Truss Grid
// ---------------------------------------------------------------------------

const STAGE_TRUSS_GRID_SOURCE = RIGGING + glsl`
  // The sound system is flown downstage of all three bridges. Trace
  // its silhouette in the same camera coordinates as the speaker cones.
  float arrays(vec2 p,float px) {
    float a=clamp(p.y-207.0,0.0,553.0);
    float b=clamp(p.y-381.0,0.0,443.0);
    float left=86.0-a*(0.083+0.000163*a);
    float right=217.0-a*(0.061+0.000223*a);
    float start=1510.0+b*(0.144-0.000247*b);
    float end=1606.0+b*(0.211-0.000441*b);
    float nearTop=max(181.0+0.401*(p.x-104.0),176.0-0.801*(p.x-117.0));
    float nearEnd=751.0+0.191*(p.x-111.0);
    float farTop=max(373.0+0.263*(p.x-1553.0),372.0-0.527*(p.x-1553.0));
    float farEnd=803.0+0.189*(p.x-1579.0);
    float nearRig=max(max(left-p.x,p.x-right),max(nearTop-p.y,p.y-nearEnd));
    float farRig=max(max(start-p.x,p.x-end),max(farTop-p.y,p.y-farEnd));
    float body=1.0-smoothstep(-4.0-px,2.0+px,min(nearRig,farRig));
    vec2 chain=vec2(121.1,163.0)-vec2(0.137,0.109)*p.y;
    vec2 cable=vec2(1508.0,1520.0)+vec2(0.133,0.171)*p.y;
    vec2 l=abs(p.x-chain);
    vec2 r=abs(p.x-cable);
    float rigL=cover(min(l.x,l.y),2.19,px)*(1.0-smoothstep(183.0,207.0,p.y));
    float rigR=cover(min(r.x,r.y),1.71,px)*(1.0-smoothstep(361.0,381.0,p.y));
    return max(body,max(rigL,rigR));
  }

  // The centre span recedes in mist on very wide screens. Keep the
  // photographed rafters and both flown arrays at their native scale.
  vec3 house(vec2 fn,vec2 sway) {
    float aspect=u_resolution.x/u_resolution.y;
    float wing=max(0.0,(941.0*aspect/1.033-1672.0)*0.5);
    float frame=smoothstep(0.57,1.76,aspect);
    float offset=mix(337.0,836.0,frame);
    offset=clamp(offset,min(836.0,11.0+465.0*aspect),836.0);
    vec2 q=camera(fn,vec2(0.5),vec2(offset,471.0),1.033)+sway;
    float x=q.x-836.0;
    float seam=abs(x)-wing;
    float compressed=x*219.0/(wing+219.0);
    float side=sign(x)*seam;
    float fade=smoothstep(219.0,365.0,seam);
    float ceiling=1.0-smoothstep(147.0,319.0,q.y);
    float beyond=(1.0-fade)*smoothstep(0.0,451.0,wing);
    q.x=836.0+mix(compressed,side,fade);
    return vec3(q,(0.17+0.83*ceiling)*beyond);
  }

  // Perspective lines run back to the same flypoint as the three
  // bridges. The nearest bar casts a silhouette across the other two.
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase();
    float travel=min(1.11,lightTravel(1.73));
    float yaw=swingAt(0.97,phase,travel);
    float sway=swingAt(2.17+u_seed.y,phase,travel);
    float aspect=u_resolution.x/u_resolution.y;
    vec2 truck=vec2(9.37*sway,-6.31*yaw);
    vec2 p=turn(-0.061)*(framePoint(fn)+truck*vec2(1,-1)*0.000691);
    float narrow=1.0-smoothstep(0.51,1.379,aspect);
    float fit=1.071+0.079*narrow;
    p*=fit;
    vec3 housePoint=house(fn,truck);
    float px=opticalPixel()*fit;
    float lod=max(plateFootprint(1.033),1.0+47.0*housePoint.z);
    vec3 hall=negativeAt(housePoint.xy,lod)*(1.0-0.71*housePoint.z);
    float blocked=arrays(housePoint.xy,941.0*px);
    vec3 mist=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(mist,vec3(3.21,2.01,1.17)));
    vec3 steel=gel(u_pal[1]),key=gel(u_pal[2]),rim=gel(u_pal[3]);
    vec3 wash=mix(steel,key,0.53+0.43*sin(2.73*p.x+0.37*yaw));
    vec3 c=roomLight(hall,0.393)+u_pal[0]*0.41+wash*(0.0019+0.0071*air);
    float pitch=u_p.x;
    float zoom=0.671+0.179*pitch;
    float depth=(p.y+0.029)/0.561;
    if(depth>0.283){
      float along=(p.x+0.187)/depth;
      float x=spacing(along,pitch);
      float width=0.0019+0.73*u_p.y;
      float edge=abs(x)-0.047;
      float blur=length(vec2(0.003,px/depth));
      vec3 strip=wash*0.211;
      vec3 frame=chrome(c,edge,width,blur,key,strip);
      float braces=0.047-abs(spacing(1.0/depth,0.31))*0.606;
      frame=chrome(frame,x-braces,width*0.617,blur,steel,strip*0.517);
      float reveal=0.47*smoothstep(0.283,0.617,depth);
      c=mix(c,frame,reveal*cover(x,0.047+width,blur));
    }
    for(int i=0;i<3;i++){
      float k=float(i);
      float z=exp2((k-2.0)*0.631)*zoom;
      float x=(p.x+0.187)/z+0.143*k;
      float y=(p.y+0.029)/z-0.561;
      float blur=length(vec2(px/z,0.0023+0.0023*abs(k-1.773)));
      float gap=pitch/(1.037+0.533*u_complexity);
      float pass=spacing(x/pitch-phase/TAU+0.371*k,1.0);
      float trace=u_p.w*bell(pass*9.13);
      float level=0.47+0.333*cos(2.71*x+sway)+1.741*trace;
      vec3 lamp=i==1?mix(key,rim,0.683):mix(steel,rim,0.057);
      c+=lamp*exp(-abs(y)*7.73)*air*(0.0137+0.039*trace);
      float gauge=0.0023+0.699*u_p.y;
      c=bridge(c,vec2(x,y),gauge,blur,0.31+0.69*u_p.z,0.63,steel,lamp,level);
      float angle=(i==1?-1.0:1.0)*(0.157+0.311*swingAt(1.77*k,phase,travel));
      float fan=0.291+0.211*swingAt(1.97+2.11*k,-phase,travel);
      float brightness=0.193+0.789*z;
      vec2 tilt=angle+vec2(fan,-0.71*fan);
      c=bank(c,vec2(x,-y-0.057),gap,tilt,blur,lamp,k,phase,travel,
             air,0.053+0.046*z,brightness);
    }
    vec3 speaker=roomLight(hall,0.471)*(1.013+0.53*wash);
    speaker+=wash*air*(0.0097+0.049*smoothstep(0.003,0.069,luma709(hall)));
    return stageNegative(mix(c,speaker,blocked));
  }
`;


// ---------------------------------------------------------------------------
// Manifests
// ---------------------------------------------------------------------------

const MOTION = {
  version: 2,
  channels: ['W', 'E'],
  nativeRate: 0.1,
  nativeWinding: 1,
  nativeOsc: 0,
  breatheThreshold: 0.25,
  boilThreshold: 1.8,
  bitrateBoost: 1.2,
  defaultFinishId: 0,
  provenance: BEAM_SHADER_PROVENANCE,
} as const;

export const WAVE_COMPLEX_GEOMETRY_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife({
    ...MOTION,
    version: 3,
    id: 171,
    slug: 'concentric-arc-array',
    name: 'Concentric Arc Array',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 58,
    params: [
      param('tiers', 'Tiers', 3, 9, 6, true, { integer: true }),
      param('thickness', 'Thickness', 0.005, 0.018, 0.012, true),
      param('capGlow', 'Cap glow', 0, 1, 0.7, false),
      param('segLength', 'Segment length', 0, 1, 0.5, false),
    ],
    fragmentSource: CONCENTRIC_ARC_ARRAY,
    tags: ['geometry', 'arc', 'architectural', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  }, 'planished', 'metalwork'),
  stillLife({
    ...MOTION,
    id: 172,
    slug: 'helix-ring-loom',
    name: 'Helix Ring Loom',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 48,
    params: [
      param('rows', 'Rows', 1, 5, 3, true, { integer: true }),
      param('strand', 'Strand width', 0.004, 0.014, 0.0062, true),
      param('pitch', 'Ring pitch', 0.2, 0.5, 0.36, false),
      param('spark', 'Spark', 0, 1, 0.7, false),
    ],
    fragmentSource: HELIX_RING_LOOM,
    tags: ['geometry', 'rings', 'interlace', 'bold', 'multicolor', 'kinetic', 'ultrawide', 'jacquard', 'woven'],
  }, 'damask', 'textile'),
  stillLife({
    ...MOTION,
    id: 173, lightSource: HOUSE_AIR,
    slug: 'stage-truss-grid',
    name: 'Stage Truss Grid',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 117,
    params: [
      param('bay', 'Bay size', 0.45, 1.1, 0.75, true),
      param('railWidth', 'Rail width', 0.003, 0.010, 0.0048, true),
      param('braces', 'Braces', 0, 1, 0.8, false),
      param('packets', 'Light packets', 0, 1, 0.8, false),
    ],
    fragmentSource: STAGE_TRUSS_GRID_SOURCE,
    tags: ['geometry', 'architectural', 'truss', 'perspective', 'stage', 'multicolor', 'kinetic'],
  }, 'flytower', 'concert'),
  stillLife({
    ...MOTION,
    id: 174,
    slug: 'orbital-compass',
    name: 'Orbital Compass',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 46,
    params: [
      param('rings', 'Rings', 3, 6, 4, true, { integer: true }),
      param('lineWidth', 'Line width', 0.003, 0.010, 0.0055, true),
      param('crosshair', 'Crosshair', 0, 1, 0.7, false),
      param('markers', 'Markers', 0, 1, 0.7, false),
    ],
    fragmentSource: ORBITAL_COMPASS,
    tags: ['geometry', 'precision', 'dial', 'compass', 'multicolor', 'kinetic', 'bold', 'navigation', 'brass'],
  }, 'gimbal', 'instrument'),
  stillLife({
    ...MOTION,
    version: 3,
    id: 175,
    slug: 'tessellated-prism',
    name: 'Tessellated Prism',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 45,
    params: [
      param('facetSize', 'Facet size', 0.2, 0.5, 0.3, true),
      param('edgeWidth', 'Edge width', 0.003, 0.010, 0.0065, true),
      param('density', 'Density', 0, 1, 0.7, false),
      param('sparks', 'Sparks', 0, 1, 0.7, false),
    ],
    fragmentSource: TESSELLATED_PRISM,
    tags: ['geometry', 'lattice', 'prism', 'triangles', 'bold', 'multicolor', 'kinetic'],
  }, 'nacre', 'glass'),
  stillLife({
    ...MOTION,
    id: 176,
    slug: 'radial-wave-spokes',
    name: 'Radial Wave Spokes',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 42,
    params: [
      param('spokes', 'Spokes', 12, 28, 18, true, { integer: true }),
      param('spokeWidth', 'Spoke width', 0.003, 0.010, 0.0065, true),
      param('sway', 'Sway', 0.04, 0.30, 0.12, false),
      param('tips', 'Tip spark', 0, 1, 0.7, false),
    ],
    fragmentSource: RADIAL_WAVE_SPOKES,
    tags: ['geometry', 'radial', 'burst', 'harmonic', 'bold', 'multicolor', 'kinetic', 'chandelier', 'lamps'],
  }, 'loft', 'installation'),
  stillLife({
    ...MOTION,
    id: 177,
    slug: 'counter-spin-wedges',
    name: 'Counter-Spin Wedges',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 40,
    params: [
      param('tiers', 'Tiers', 3, 6, 3, true, { integer: true }),
      param('tierDepth', 'Tier depth', 0.05, 0.12, 0.09, true),
      param('lineWidth', 'Line width', 0.003, 0.009, 0.0045, false),
      param('glint', 'Glint', 0, 1, 0.7, false),
    ],
    fragmentSource: COUNTER_SPIN_WEDGES,
    tags: ['geometry', 'wedges', 'rotation', 'bold', 'multicolor', 'kinetic', 'marquetry', 'gold'],
  }, 'quartersawn', 'wood'),
  stillLife({
    ...MOTION,
    id: 178,
    slug: 'iso-cube-cascade',
    name: 'Iso Cube Cascade',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 37,
    params: [
      param('cubeSize', 'Cube size', 0.09, 0.22, 0.14, true),
      param('edgeWidth', 'Edge width', 0.003, 0.009, 0.0045, true),
      param('density', 'Density', 0, 1, 0.55, false),
      param('apex', 'Apex glow', 0, 1, 0.7, false),
    ],
    fragmentSource: ISO_CUBE_CASCADE,
    tags: ['geometry', 'isometric', 'cubes', 'parallax', 'multicolor', 'kinetic', 'acoustic', 'blocks'],
  }, 'quartersawn', 'wood'),
  stillLife({
    ...MOTION,
    id: 179,
    slug: 'pendulum-arcs',
    name: 'Pendulum Arcs',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 54,
    params: [
      param('pendulums', 'Pendulums', 6, 14, 10, true, { integer: true }),
      param('arcWidth', 'Arc width', 0.004, 0.016, 0.0095, true),
      param('trail', 'Trail', 0, 1, 0.6, false),
      param('thread', 'Thread', 0, 1, 0.6, false),
    ],
    fragmentSource: PENDULUM_ARCS,
    tags: ['geometry', 'pendulum', 'harmonic', 'arcs', 'bold', 'multicolor', 'kinetic', 'ultrawide', 'brass', 'reflection'],
  }, 'loft', 'installation'),
  stillLife({
    ...MOTION,
    id: 180,
    slug: 'hex-grid-pulse',
    name: 'Hex Grid Pulse',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 53,
    params: [
      param('cellSize', 'Cell size', 0.12, 0.30, 0.2, true),
      param('edgeWidth', 'Edge width', 0.002, 0.008, 0.0038, true),
      param('pulseWidth', 'Pulse width', 0, 1, 0.45, false),
      param('core', 'Core glow', 0, 1, 0.7, false),
    ],
    fragmentSource: HEX_GRID_PULSE,
    tags: ['geometry', 'hexagon', 'honeycomb', 'pulse', 'obsidian', 'multicolor', 'kinetic', 'kiln', 'amethyst'],
  }, 'pressed', 'glass'),
  stillLife({
    ...MOTION,
    id: 181,
    slug: 'gyroscope-rings',
    name: 'Gyroscope Rings',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 43,
    params: [
      param('rings', 'Rings', 3, 6, 4, true, { integer: true }),
      param('ringWidth', 'Ring width', 0.003, 0.010, 0.0065, true),
      param('beads', 'Beads', 0, 1, 0.7, false),
      param('pivots', 'Pivots', 0, 1, 0.6, false),
    ],
    fragmentSource: GYROSCOPE,
    tags: ['geometry', 'gyroscope', 'rings', '3d', 'orbit', 'multicolor', 'kinetic', 'bold', 'steel', 'armillary'],
  }, 'loft', 'instrument'),
  stillLife({
    ...MOTION,
    id: 182,
    slug: 'ribbon-interlace',
    name: 'Ribbon Interlace',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 41,
    params: [
      param('braids', 'Braids', 1, 3, 2, true, { integer: true }),
      param('ribbonWidth', 'Ribbon width', 0.006, 0.016, 0.01, true),
      param('amplitude', 'Amplitude', 0.15, 0.45, 0.3, false),
      param('edgeLight', 'Edge light', 0, 1, 0.8, false),
    ],
    fragmentSource: RIBBON_INTERLACE,
    tags: ['geometry', 'ribbons', 'braid', 'interlace', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  }, 'damask', 'textile'),
  stillLife({
    ...MOTION,
    id: 183, version: 3,
    slug: 'prism-corridor',
    name: 'Prism Corridor',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 123,
    params: [
      param('spacing', 'Frame spacing', 1.2, 1.5, 1.34, true),
      param('lineWidth', 'Line width', 0.003, 0.012, 0.0068, true),
      param('rails', 'Rails', 0, 1, 0.8, false),
      param('pulse', 'Pulse', 0, 1, 0.8, false),
    ],
    fragmentSource: GLASS_HALL, lightSource: HOUSE_AIR,
    tags: ['geometry', 'tunnel', 'perspective', 'octagon', 'architectural', 'multicolor', 'kinetic', 'glass', 'metal'],
  }, 'hairline', 'architecture'),
  stillLife({
    ...MOTION,
    id: 184,
    slug: 'harmonic-spiro-grid',
    name: 'Harmonic Spiro Grid',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 38,
    params: [
      param('curves', 'Curves', 1, 3, 3, true, { integer: true }),
      param('lineWidth', 'Line width', 0.003, 0.011, 0.0068, true),
      param('lobes', 'Lobes', 3, 7, 4, false, { integer: true }),
      param('loopDepth', 'Loop depth', 0, 1, 0.5, false),
    ],
    fragmentSource: HARMONIC_SPIRO_GRID,
    tags: ['geometry', 'spirograph', 'hypotrochoid', 'harmonic', 'bold', 'multicolor', 'kinetic', 'neon', 'light-art'],
  }, 'intonaco', 'installation'),
  stillLife({
    ...MOTION,
    id: 185,
    slug: 'cathedral-astrolabe',
    name: 'Cathedral Astrolabe',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 44,
    params: [
      param('ornament', 'Ornament', 1, 3, 2, true),
      param('lineWidth', 'Line width', 0.003, 0.009, 0.0045, true),
      param('meridianGlow', 'Meridian glow', 0, 1, 0.7, false),
      param('starTips', 'Star tips', 0, 1, 0.7, false),
    ],
    fragmentSource: CATHEDRAL_ASTROLABE,
    tags: ['geometry', 'astrolabe', 'celestial', 'ornate', 'sacred', 'multicolor', 'kinetic', 'brass'],
  }, 'meridian'),
] satisfies LookManifest[]);
