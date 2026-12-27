// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { ROW_TRAVEL } from './row-travel.js';

// Sample one particle per depth in screen heights. Rigid local coordinates
// keep the bubble round and the foil square even as a column bends. The
// centre stays at least 0.26 cells from a side and 0.38 from a row edge.
export const DRIFTING_ROWS = ROW_TRAVEL + glsl`
  struct Parcel {
    vec2 local;
    vec2 grain;
    vec2 stream;
    float blink;
    float weight;
  };
  Parcel parcelAt(vec2 p,vec2 pitch,float layer,float speed,float sway,float t,float span,bool back) {
    vec2 index=u_seed.wz+vec2(11.57,13.91)*layer;
    float phase=0.61*u_seed.x+layer*1.391;
    float sweep=swingAt(phase,t,span);
    float lane=p.x/pitch.x+index.x+0.217*sway*sweep;
    vec2 stream=hash22(vec2(floor(lane),layer)+u_seed.xy);
    float seconds=u_loopSec*u_speed;
    float distance=seconds*speed*(0.73+0.53*stream.x)/pitch.y;
    float rows=max(1.0,floor(distance+0.5));
    float turns=seconds*(0.297+0.441*stream.y);
    float rotation=TAU*max(1.0,floor(turns+0.5))*u_phase;
    float start=stream.y*31.73;
    float weight=1.0;
    float fall=advance(distance,rows,stream.y);
    bool slow=rows*pitch.y<1.0+pitch.y;
    if(slow) {
      // A slow particle may still be in shot when the loop closes.
      // Two trains alternate through focus, half a loop apart. They
      // travel at the requested velocity and wrap only at zero weight.
      // Blend the two images, never their identities or positions.
      float phaseA=u_phase-step(0.5,u_phase);
      float age=back?u_phase-0.5:phaseA;
      float on=0.5+0.5*cos(u_theta);
      weight=back?1.0-on:on;
      if(back)index+=vec2(17.771,31.611);
      fall=distance*age;
      rotation=TAU*turns*age;
    }
    float course=p.y/pitch.y+start-fall;
    vec2 cell=floor(vec2(lane,course));
    // For longer travel, transfer row identity while the entire row
    // is outside the picture. No two visible rows share a particle.
    if(!slow&&cell.y+1.0<=start)cell.y+=rows;
    vec2 id=cell+index;
    vec2 grain=hash22(id);
    vec2 jitter=hash22(id.yx+u_seed.yz);
    float dy=(fract(course)-0.5-0.231*(jitter.y-0.5))*pitch.y;
    float air=swingAt(phase+TAU*stream.y+3.71*(p.y-dy),2.0*t,span);
    float dx=(fract(lane)-0.5-0.243*(jitter.x-0.5)-0.087*sway*air)*pitch.x;
    return Parcel(vec2(dx,dy),grain,stream,TAU*jitter.x+rotation,weight);
  }
`;
