// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { MOVING_AIR } from './house-lights.js';
import { LEADING } from './leading.js';

// The nacre is sawn from a flat sheet in sectors; a thin strip of
// pale glass separates adjacent rings. Light refracts through the
// polished curved edge, leaving the grain and wire fixed in space.
export const OPAL_LEADLIGHT = RADIANCE + FILM_PIXEL + MOVING_AIR + LEADING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    vec2 jitter=vec2(brush(p*7.1+u_seed.xw),brush(p*9.1+u_seed.yz));
    vec2 q=p-vec2(0.217*aspect,0.139)+0.0039*jitter;
    float r=length(q);
    vec2 normal=q/max(0.00001,r);
    float stepSize=0.085+0.093*u_p.x;
    float inner=0.783*stepSize;
    float a=(r-inner)/stepSize;
    float band=floor(a);
    float ringMid=inner+(band+0.5)*stepSize;
    float count=4.0+floor((2.47+1.73*u_complexity)*(band+0.31));
    float seam=TAU/max(1.0,count);
    bool narrow=mod(band,3.0)<1.0 && fract(a)<0.171;
    float shift=fract(0.41*band+0.13+0.239*sin(band*2.71)+0.537*float(narrow));
    bool boss=r<inner;
    float angle=boss ? 0.0 : atan(q.y,q.x);
    float cell=angle/seam+shift;
    float local=(fract(cell)-0.5)*seam;
    float sector=mod(floor(cell),count);
    float center=(sector+0.5-shift)*seam;
    vec2 across=normal*sign(0.5-fract(a));
    float d=(0.5-abs(fract(a)-0.5))*stepSize;
    float fillet=0.0;
    if(boss) {
      d=inner-r;
      across=-normal;
      sector=0.0;
      center=0.0;
      ringMid=0.0;
    } else {
      // Use the perpendicular distance to a radial joint. The
      // nearest line changes at the sector centre, inside the
      // glass, where the leading no longer contributes.
      float cut=center+sign(local)*0.5*seam;
      float side=r*sin(0.5*seam-abs(local));
      if(side<d) {
        d=side;
        across=vec2(sin(cut),-cos(cut))*sign(local);
      }
      if(mod(band,3.0)<1.0) {
        float lip=(fract(a)-0.171)*stepSize;
        fillet=step(lip,0.0);
        if(abs(lip)<d) {
          d=abs(lip);
          across=normal*sign(lip);
        }
      }
    }
    vec2 index=vec2(sector,band+2.73*fillet);
    vec2 seed=hash22(index+u_seed.xw);
    vec2 offset=turn(-center)*q-vec2(ringMid,0);
    float rotation=0.971*(seed.y-0.5)+0.071*band;
    float width=boss ? inner : length(vec2(0.5*stepSize,(ringMid+0.5*stepSize)*seam*0.5));
    float fit=(0.297+0.117*seed.x)/width;
    vec2 st=0.5+0.187*(seed-0.5)+turn(rotation)*offset*fit*vec2(0.563,-1);
    float lod=log2(max(1.0,941.0*fit*filmPixel()));
    vec3 slice=textureLod(u_material,st,lod).rgb;
    vec3 soft=textureLod(u_material,st,max(lod+0.71,4.19)).rgb;
    float polish=0.71*u_p.z;
    float grain=luma709(slice)-luma709(soft);
    vec3 enamel=mix(slice,soft,polish*0.413);
    vec3 blue=gel(u_pal[1]),rose=gel(u_pal[2]),pearl=gel(u_pal[3]);
    float red=0.5+0.5*sin(1.757*band+1.313*seed.y+1.714*seed.x+0.31);
    vec3 dyeColor=mix(blue,rose,smoothstep(0.49,0.871,red));
    float gilt=boss?0.391:fillet;
    vec3 tint=mix(dyeColor,pearl,0.883*gilt);
    vec3 copper=vec3(enamel.g,enamel.r,enamel.b);
    vec3 sheet=mix(enamel,copper,smoothstep(0.537,0.871,red));
    vec3 pane=mix(sheet,tint*luma709(enamel)*2.43,0.43+0.293*red);
    pane+=max(0.0,grain)*tint*2.391;
    // A skylight behind the glass. The strip reflected on each
    // convex piece travels across its normal before the backlight.
    float t=u_theta*max(1.0,max(u_wind,u_osc));
    float sweep=0.917*sin(t-0.371)+0.137*sin(u_theta-1.13);
    float along=dot(q,vec2(0.93,-0.367))+0.29;
    float bevel=bell((d-0.009)/0.0097);
    float lens=dot(across,vec2(0.713,0.473))*bevel+0.311*grain;
    float key=along-0.793*sweep+u_p.y*(0.207*lens+0.193*offset.y/stepSize);
    float sun=bell(3.19*key)+0.37*bell(11.7*(key+0.711));
    float cloud=carry(p*vec2(2.73,3.17)+u_seed.zw,vec2(1.53,-1.13),0.17);
    float light=(0.157+1.173*sun)*exp2(cloud*2.13)*(0.417+0.913*seed.y);
    float wear=0.483+0.789*seed.x;
    float gleam=bell((0.571*sweep+0.347*key+1.617*grain+0.193*seed.y)*8.73);
    vec3 irisLight=mix(tint,pearl,0.417);
    float bloom=0.017*polish+0.673*max(0.0,grain);
    vec3 c=pane*light*wear+irisLight*bloom*(0.211+2.33*gleam)*u_p.w;
    vec3 source=normalize(vec3(cos(t+0.37),sin(t+0.37),0.71));
    c+=pearl*bevel*(0.011+0.197*gleam)*u_p.w*sun;
    // Narrow reflected streaks ride on the bowed surface and
    // split into individual flashes at the shell inclusions.
    vec2 reflection=turn(1.17*(seed.x-0.5)+0.53*seed.y)*source.xy;
    float lobe=dot(reflection,offset/stepSize);
    float silver=bell((lobe-0.317*sweep+0.417*grain+0.37*(seed.y-0.5))*7.37);
    c+=mix(tint,pearl,0.69)*(0.019+3.91*max(0.0,grain))*silver*u_p.w;
    float radius=0.00297+0.00071*brush(141.0*p);
    c=joint(c,p,d,across,radius,source,(0.41+1.97*light)*u_p.w);
    c+=u_pal[0]*0.37+pearl*(0.00073+0.0013*polish);
    float shoulder=smoothstep(0.137,0.461,abs(fn.x-0.5));
    float knee=0.151+0.249*shoulder+0.403*smoothstep(0.673,0.971,fn.y);
    float y=luma709(c)/knee;
    return c/mix(1.0+y,sqrt(1.0+y*y),0.417);
  }
`;
