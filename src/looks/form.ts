// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { stillLife } from './still-life.js';
import { MORNING_NAVE, WINDOW_AIR } from './architecture.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import { STARS } from './cosmos.js';

// Brushed metal and a thin filament follow nested eccentric curves. The
// travelling reflection runs along the actual tangent of each arc.
const ARC_SOURCE = STARS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float aspect=u_resolution.x/u_resolution.y;
    float haze=stream(p*vec2(3.51,4.46)+u_seed.zy,vec2(0.64,0.42),drift()+0.21);
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),edge=gel(u_pal[3]);
    vec3 c=u_pal[0]+cool*(0.052+0.146*u_p.z*exp2(2.23*haze));
    float px=0.8/u_resolution.y;
    float count=floor(u_p.x+0.5);
    for(int i=0;i<5;i++){
      if(float(i)>=count)break;
      float k=float(i);
      float side=i%2==0?-1.0:1.0;
      vec2 pivot=side*vec2(0.203*aspect,0.76+0.078*k);
      vec2 q=p-pivot+vec2(0.102*sin(t+0.826*k),0.027*cos(t+1.47*k))+0.049*m;
      float r=length(q);
      vec2 n=q/max(0.001,r);
      float d=r-(0.541+0.028*k);
      float thick=u_p.y*(0.95+0.34*sin(k*2.5+u_seed.x));
      float light=dot(n,vec2(cos(t+0.28*k),sin(t+0.28*k)));
      float pool=bell(2.46*(n.x-0.55*sin(t+0.73*k)));
      float radial=1.0-smoothstep(thick-px,thick+px,abs(d));
      float rim=bell((d-thick)/(0.002+px))*0.0024/(0.002+px);
      float wire=bell((d-thick*1.62)/(0.0009+px))*0.0017/(0.001+px);
      float band=smoothstep(-thick,thick,d);
      float grain=brush(vec2(d*244.0,n.x*6.7)+u_seed.wy);
      vec3 alloy=mix(cool,warm,0.26+0.65*pool);
      c*=1.0-0.82*exp(-28.0*abs(d+thick));
      c=mix(c,alloy*(0.039+0.32*band*band*pool)*(1.0+0.15*grain),radial);
      c+=edge*(0.12+u_p.w*pool*pool)*(rim+0.39*wire*u_complexity);
      c+=warm*u_p.w*exp(-abs(d-thick)*22.4)*pool*0.41;
      c+=edge*bell(d*36.7)*pow(max(0.0,light),34.0)*u_p.w*0.47;
    }
    c+=stars(p-0.062*m,22.6,2.5,t,0.29*u_complexity,0.72,edge);
    return balanceGel(c,warm,fn)*diffuseKey(fn);
  }
`;

export const FORM_LOOKS: readonly LookManifest[] = [
  {
    id: 11,
    slug: 'arc',
    name: 'Arc',
    family: 'form',
    version: 2,
    composition: 'field',
    channels: ['W', 'E'],
    nativeRate: 0.1,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.8,
    bitrateBoost: 1.1,
    defaultPaletteId: 2,
    defaultFinishId: 0,
    params: [
      param('arcCount', 'Arc count', 3, 5, 4, true, { integer: true }),
      param('thickness', 'Thickness', 0.02, 0.08, 0.04, true),
      param('haze', 'Haze', 0, 1, 0.5, false),
      param('glow', 'Glow', 0, 1, 0.5, false),
    ],
    fragmentSource: ARC_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['geometry', 'architectural', 'christmas', 'ultrawide'],
  },
  stillLife({
    id: 12,
    slug: 'nave',
    name: 'Nave',
    family: 'form',
    version: 2,
    composition: 'columns',
    channels: ['W'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.8,
    bitrateBoost: 1.1,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('spacing', 'Column spacing', 0.3, 0.8, 0.5, true),
      param('sweepWidth', 'Sweep width', 0.25, 1.0, 0.5, true),
      param('haze', 'Haze', 0, 1, 0.5, false),
      param('backLight', 'Back light', 0, 1, 0.5, false),
    ],
    fragmentSource: MORNING_NAVE, lightSource: WINDOW_AIR,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['architectural', 'columns', 'ultrawide', 'warm'],
  }, 'abbey', 'architecture', 4),
];
