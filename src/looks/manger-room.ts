// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { SIDE_LIGHT } from './side-light.js';
import { glsl } from './shared.js';

// Bethlehem at blue hour. Separate the light entering the door,
// the nearby oil lamp and two distant lamps on the opposite hill.
export const MANGER_ROOM = SIDE_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.883,4.7,aspect);
    float scale=1.041+0.127*u_p.x+max(0.124*wide,aspect/4.083-1.033);
    float screen=mix(0.359,0.756,smoothstep(0.601,1.69,aspect));
    screen=max(screen,1.0-0.416*scale/aspect);
    vec2 p=roomCamera(fn,vec2(screen,0.341),vec2(1268.0,620.0),scale);
    vec2 m=(p-vec2(1351.0,557.0))/941.0;
    float t=lightPhase(), walk=boundedTravel(1.98,1.062);
    float phi=u_seed.x+0.271*u_seed.w;
    float breath=swingAt(phi,t,walk);
    float draught=swingAt(1.631*phi,3.0*t,walk);
    float flame=0.417*breath+0.294*draught+
                0.201*swingAt(2.19*phi,5.0*t,walk)+
                0.088*swingAt(3.31*phi,7.0*t,walk);
    float lens=roomFootprint(scale);
    vec3 plate=alcoveAt(p,lens,false,0.91);
    vec3 warm=mix(vec3(1.0,0.447,0.149),gel(u_pal[3]),0.23);
    vec3 dusk=mix(vec3(0.298,0.53,1.0),gel(u_pal[1]),0.39);
    float localY=luma709(plate);
    float facing=(plate.r-plate.b)/max(0.014,localY);
    float fire=smoothstep(-0.17,0.59,facing);
    float key=smoothstep(833.0,1441.0,p.x);
    // A moving shadow cast by the edge of the doorway. Use the
    // colour of each surface to attenuate it on the cool back wall.
    vec2 normal=normalize(vec2(0.381,1.0));
    float tilt=0.021*breath+0.008*draught;
    float axis=dot(m,normal)-0.067+tilt*(0.41-m.x);
    float cone=bell(axis/(0.239+0.071*abs(m.x)));
    float jamb=0.428+0.572*smoothstep(-0.103,0.051,axis+0.173);
    float strength=0.29+1.097*u_p.y;
    float lamp=strength*(1.0+flame*(0.089+0.329*u_p.w));
    float amber=fire*(0.38+0.62*key);
    vec3 base=roomLight(plate,0.397);
    vec3 c=base*mix(0.823,0.239+lamp*(0.45+0.39*cone)*jamb,amber);
    c+=plate*warm*lamp*fire*(0.079+0.127*jamb*cone);
    // Blue sky behind the stone jamb. Wisps of higher cloud cross
    // the opening without moving the silhouette of the hillside.
    float sky=smoothstep(0.041,0.133,plate.b-plate.r);
    float high=smoothstep(0.023,0.133,plate.b);
    vec2 field=m*vec2(3.61,9.13)+u_seed.zy;
    float cloud=brush(field+vec2(0.341*breath,0.143*swingAt(phi+2.17,t,walk)));
    cloud+=0.317*brush(2.31*field+0.48*draught);
    float evening=0.37+1.27*u_p.z;
    c+=dusk*(0.0037+0.0239*sky+0.165*sky*high)*evening*(0.83+0.28*cloud);
    c+=plate*sky*(0.171+0.331*cloud+0.743*u_p.z);
    // Two unresolved village lights. The blur of the lens is fixed,
    // the light reaching it varies independently for each small fire.
    vec2 a=p-vec2(1461.0,302.0);
    vec2 b=p-vec2(1496.0,307.5);
    float first=spot(a/7.53)*(0.81+0.31*swingAt(u_seed.z,4.0*t,walk));
    float second=spot(b/6.21)*(0.517+0.231*swingAt(phi+0.971,5.0*t,walk));
    c+=warm*(first+second)*0.117;
    // Keep the warm scattering above the lip of the stone trough.
    float openAir=smoothstep(1171.0,1297.0,p.x)*(1.0-smoothstep(1532.0,1561.0,p.x))
                   *(1.0-smoothstep(339.0,453.0,p.y));
    float inside=1.0-max(sky,openAir);
    float air=inside*(1.0-smoothstep(-0.052,0.039,m.y))*smoothstep(-1.133,-0.18,m.x);
    float dust=sideDust(m,normal,0.133+tilt,0.62,walk,t,opticalPixel()/scale);
    c+=warm*lamp*air*(0.0049*cone+0.00091+0.273*u_p.w*dust);
    c+=warm*lamp*inside*(0.0023+0.0171*cone)*spot((m-vec2(0.329,0.011))/vec2(0.439,0.29));
    return sideExposure(c,fn,0.106,mix(0.224,0.51,smoothstep(0.73,1.791,aspect)));
  }
`;
