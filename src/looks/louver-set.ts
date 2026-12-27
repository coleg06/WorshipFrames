// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { glsl } from './shared.js';

// A pivot on each blade. Project the front surface and the thickness
// independently. The polished return comes into view on the exposed
// side as the blade swings away from the light.
export const LOUVERS = STILL_LIFE + BOUNDED_LIGHT + glsl`
  float theatreScale() { return min(903.0,1573.0*u_resolution.y/u_resolution.x); }
  vec3 theatre(vec2 p,float blur) {
    // Widen the lens with the wall. Use the same focal length in both
    // axes so the image of a round fixture stays round.
    float focal=theatreScale();
    vec2 q=vec2(836.0,470.5)+p*vec2(focal,-focal);
    vec3 plate=negativeAt(q,max(blur,detailFootprint(1.0)));
    vec3 tungsten=gel(u_pal[1]);
    vec3 neon=gel(u_pal[2]);
    vec3 ice=gel(u_pal[3]);
    // Meter the two banks separately. A white core illuminates
    // both gels, with a little direct spill through the centre.
    // Each contribution rises monotonically towards the filament.
    float warm=plate.r;
    float cool=dot(plate.gb,vec2(0.411,0.589));
    float clear=min(plate.r,min(plate.g,plate.b));
    return tungsten*(0.617*warm)+neon*(0.611*cool)+ice*(0.419*clear);
  }
  float gleam(float x,float width,float aa) {
    float w=length(vec2(width,aa));
    return width/w*bell(x/w);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase();
    float travel=boundedTravel(3.913,1.07);
    float shift=0.379+0.149*sin(u_seed.y);
    vec2 p=framePoint(fn);
    vec2 q=turn(-shift)*p;
    float spacing=2.117/u_p.x;
    vec2 axis=vec2(cos(shift),sin(shift));
    float index=q.x/spacing;
    float blade=floor(index+0.5);
    float x=index-blade;
    float lag=blade*(0.391+0.511*u_complexity)+u_seed.x;
    float turnBy=swingAt(lag,phase,travel);
    float wobble=swingAt(0.421*lag+u_seed.y,-u_theta,travel);
    // Four waves in the usual twenty seconds, and a slow shift of
    // the baseline over the entire loop. All angles stay below pi/2.
    float angle=0.241+u_p.y*(0.913*turnBy+0.131*wobble);
    float s=sin(angle),c=cos(angle);
    float thick=0.113;
    float front=0.447*c;
    float end=thick*s;
    float radius=front+abs(end);
    float px=opticalPixel()/spacing;
    float focus=0.0017+0.0337*smoothstep(0.37,1.069,abs(q.x));
    float aa=length(vec2(1.571*px,focus));
    float outside=radius-abs(x);
    float inside=front-abs(x-end);
    // Protect the gap between blades when a pixel spans both edges.
    float gap=smoothstep(min(0.123,0.431*px),min(0.497,length(vec2(0.037,1.97*px))),0.5-abs(x));
    float pane=gap*smoothstep(-aa,aa,outside);
    float face=gap*smoothstep(-aa,aa,inside);
    float side=max(0.0,pane-face);
    float z=clamp((x-end)/front,-1.0,1.0);
    float curve=0.117*z;
    float eta=1.473;
    float ray=asin(sin(angle+curve)/eta);
    float path=sin(angle+curve-ray)/cos(ray);
    // Keep the centre of the filtered reflection inside the bevel.
    // Near an unresolved gap its outer half is occluded.
    float recess=max(0.0,min(0.773*px-0.003,0.071));
    float edge=gleam(outside-0.013-recess,0.009,aa);
    float shoulder=gleam(inside-0.021-0.74*recess,0.011,aa);
    float rib=gleam(inside-0.061,0.004,aa);
    vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),0.5+0.49*sin(0.93*lag));
    vec3 key=gel(u_pal[3]);
    float lens=0.263+0.917*u_p.z;
    // The thin crown on the front and the return on the edge
    // send a wider range of rays out than the flat glass.
    float d=path*0.217-spacing*c*z*(0.21+0.071*z*z);
    vec2 offset=axis*lens*d;
    vec2 mainRay=p-offset;
    vec3 back=theatre(p,11.171);
    // A cone of rays through the glass, with a broader footprint
    // near the curved edges. Shift the footprint along the bevel.
    vec2 split=axis*(0.057*abs(d)+0.003);
    // A lamp crossing the end of a turning blade may travel dozens
    // of texels per pixel. Integrate over its projected footprint,
    // including on the thin return. Differentiate in the blade's
    // own coordinates so a neighbour never contributes at a seam.
    float footprint=1.41*px*theatreScale();
    float slope=0.117/front;
    float incidence=angle+curve;
    float root=sqrt(eta*eta-sin(incidence)*sin(incidence));
    float pathSlope=cos(incidence)-cos(2.0*incidence)/root
                         -0.25*sin(2.0*incidence)*sin(2.0*incidence)/(root*root*root);
    float shiftSlope=0.217*slope*pathSlope-spacing*c*(0.21+0.213*z*z)/front;
    float transmitted=max(spacing,abs(spacing-lens*shiftSlope));
    float circle=length(vec2(9.371+abs(z)*5.731,footprint*transmitted));
    vec3 through=theatre(mainRay,circle)*0.5;
    through+=0.25*(theatre(mainRay+split,circle)+theatre(mainRay-split,circle));
    float mirror=max(spacing,abs(0.57*spacing-1.748*cos(2.0*incidence)*slope));
    float defocus=length(vec2(7.931+5.71*abs(s),footprint*mirror));
    vec3 reflected=theatre(vec2(0.57*q.x-0.874*sin(2.0*incidence),
      -0.983*q.y+0.073*wobble),defocus);
    float span=max(0.031,2.0*abs(end));
    float u=outside/span;
    float bevel=0.163/span;
    float endWidth=length(vec2(7.37,footprint*max(bevel,abs(spacing+0.071/front-sign(x)*bevel))));
    vec3 endRay=theatre(p+axis*(0.471*s+0.071*z+0.163*u),endWidth);
    float grazing=pow(1.0-c,2.0);
    float fall=0.437+0.54*smoothstep(-0.71,0.49,z*s);
    float fresnel=0.279+0.49*grazing;
    float box=angle+curve+0.231*q.y;
    float sky=bell((box-0.349)*12.97)+0.731*bell((box-0.917)*23.1);
    float cut=bell((box+0.447)*13.171);
    float stripe=bell((q.y-0.241*s+0.137)*5.31)+0.047;
    float light=bell((box-0.177)*5.13)+0.731*bell((box+0.671)*8.17);
    float wet=0.183+u_p.w;
    vec3 body=mix(through,reflected,fresnel)*0.671;
    body*=mix(vec3(1),tint,0.241);
    body+=reflected*(0.237+0.479*sky);
    body+=tint*(0.001+0.013*fall+0.129*sky+0.347*cut*stripe);
    body+=key*wet*(0.017*sky+0.071*cut*stripe);
    body*=1.0-0.629*gleam(inside-0.047,0.03583,aa);
    float flute=0.143+0.857*gleam(outside-0.63*max(0.031,2.0*abs(end)),0.316*max(0.031,2.0*abs(end)),aa);
    vec3 wall=(0.821*endRay+0.073*tint+0.39*tint*stripe*light)*flute;
    wall+=key*wet*gleam(outside-1.31*abs(end),0.013,aa)*stripe*(0.171+0.573*light);
    vec3 frame=back*(0.177+0.117*bell(x*5.173));
    vec3 art=frame*(1.0-pane)+body*face+wall*side;
    float shine=(0.591+1.173*stripe+0.437*sky)*(0.113+0.971*light);
    // A highlight crossing the edge of the cell must roll off as
    // gradually as the glass itself, including at preview scale.
    float glint=wet*shine*(edge+0.731*shoulder+0.319*rib)*gap;    art+=mix(tint,key,0.79)*glint;
    float y=luma709(art);
    float periphery=smoothstep(0.237,0.639,length((fn-0.5)*vec2(0.897,1.317)));
    float peak=smoothstep(0.087,0.553,y);
    // Keep the broad image of a white lamp legible on a portrait
    // screen. Only the narrow return on its polished edge can flash.
    float cap=0.123+0.391*periphery*periphery*peak+0.349*glint/(0.91+glint);
    return u_pal[0]*0.391+art*inversesqrt(1.0+(y/cap)*(y/cap));
  }
`;
