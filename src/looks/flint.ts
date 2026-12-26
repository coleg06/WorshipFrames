// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { FILM_PIXEL } from './film-gate.js';
import { RADIANCE } from './radiance.js';
import { LEADING } from './leading.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';

// A rhombus cut on two non-orthogonal axes. Measure the gap to
// the came in physical units. The width of the ground edge is
// independent of both the quarry pitch and the aspect ratio.
export const DIAMOND_QUARRY_GLASS = RADIANCE + FILM_PIXEL + LEADING + MOVING_AIR + LIGHT_MOTION + glsl`
  vec2 onSheet(vec2 cell) {
    return vec2((cell.x+cell.y)/1.60,(cell.x-cell.y)/1.20);
  }
  // Average the two neighboring facet angles across a pixel.
  // Both rows use the same filter, offset by half a facet.
  float facetCell(float angle,float footprint) {
    float seam=floor(angle+0.5);
    return seam+smoothstep(-footprint,footprint,angle-seam)-0.5;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float pitch=u_p.y*(0.303-0.109*u_complexity);
    float aa=opticalPixel();
    vec2 a=vec2(0.8,0.6),b=vec2(0.8,-0.6);
    vec2 warp=vec2(brush(p*6.1+u_seed.xw),brush(p*5.19+u_seed.yz));
    vec2 q=p+0.0031*warp+pitch*vec2(0.273,0.117);
    vec2 grid=vec2(dot(q,a),dot(q,b))/pitch;
    vec2 tile=floor(grid);
    vec2 seed=hash22(tile+u_seed.zy);
    vec2 st=fract(grid)-0.5;
    vec2 offset=onSheet(st);
    vec2 gap=(0.5-abs(st))*pitch;
    float edge=min(gap.x,gap.y);
    vec2 normal=gap.x<gap.y ? -sign(st.x)*a : -sign(st.y)*b;
    vec2 corner=floor(grid+0.5);
    vec2 rim=onSheet(grid-corner);
    float r=length(rim);
    vec2 radial=rim/max(0.00001,r);
    float bead=0.093+0.031*mod(corner.x+corner.y,2.0);
    float ring=(r-bead)*pitch;
    float width=(0.031+0.047*u_p.z)*pitch;
    float polish=smoothstep(0.0,0.0031+aa,edge-0.0037)*
                 (1.0-smoothstep(width-aa,width+aa,edge));
    float slant=(0.267+0.223*seed.y)/pitch;
    float angle=(seed.x-0.5)*2.29;
    vec2 sampleAt=0.5+0.091*(seed-0.5)+turn(angle)*offset*slant*pitch*vec2(0.561,-1);
    float lod=log2(max(1.0,941.0*slant*filmPixel()));
    vec3 sheet=textureLod(u_material,sampleAt,lod).rgb;
    vec3 smoothSheet=textureLod(u_material,sampleAt,max(4.43,lod+0.51)).rgb;
    float vein=luma709(sheet-smoothSheet);
    vec3 cold=gel(u_pal[1]),sea=gel(u_pal[2]),ice=gel(u_pal[3]);
    float silver=0.23*seed.x+0.41*mod(tile.x+tile.y,2.0)+0.31*seed.y;
    vec3 pigment=mix(cold,sea,silver);
    float clear=0.03+0.271*seed.y*seed.y;
    vec3 raw=mix(mix(vec3(luma709(sheet)),sheet,0.49)*pigment,vec3(luma709(sheet))*ice,clear);
    float weight=0.177+0.281*seed.x+0.257*silver;
    vec3 material=raw*raw*(1.27+0.61*silver)+raw*0.14;
    float t=lightPhase(),travel=lightTravel(1.0);
    float roll=0.77*swingAt(1.2808,t,travel)+0.131*swingAt(3.2808,u_theta,travel);
    float slide=0.91*swingAt(-0.41,t,travel)+0.193*swingAt(-1.417,u_theta,travel);
    vec2 sky=vec2(0.791*slide,0.347*roll);
    vec3 sun=normalize(vec3(roll,slide,0.937));
    // A clear bevel refracts a second image of the moving
    // skylight. Opposite edges pick up opposite returns.
    float relief=dot(normal,sun.xy);
    vec2 scale=vec2(2.37/max(0.83,aspect*0.53),1.77);
    vec2 lens=0.119*(seed-0.5)+0.21*vein;
    vec2 path=p-sky+lens;
    float field=spot(path*scale);
    float back=spot((path+0.307*normal)*scale);
    float mist=carry(p*vec2(2.317,3.31)+u_seed.xw,vec2(1.533,-0.777),0.331);
    float wash=exp2(1.37*mist)*(0.207+1.697*field);
    float lobe=bell((dot(offset,sun.xy)-0.41*slide+0.173*vein)*6.71);
    float facet=0.123*vein+0.159*(seed.x-0.5)+0.077*grainField(p,41.0);
    float fold=bell((relief-0.537+facet)*10.171);
    float shine=bell((relief+0.119+facet)*12.31);
    float shelf=bell((edge-width)/(0.0013+aa))*0.0013/(0.0013+aa);
    vec3 glass=material*wash*weight;
    glass+=ice*max(0.0,vein)*(0.033+1.29*lobe)*(0.163+field);
    vec3 bevel=raw*raw*(0.143+0.69*back+0.57*fold);
    bevel+=ice*(0.0037+0.223*back*fold+0.077*shine)*(0.37+1.97*sheet.r);
    glass=mix(glass,bevel,polish);
    glass+=ice*shelf*(0.007+0.091*fold);
    float lead=0.0037+0.00079*grainField(p,89.0);
    float spark=0.0;
    float crossing=bell(r/(2.67*bead));
    glass+=ice*crossing*0.011*field*u_p.w;
    if(ring<0.0) {
      // A separately ground, twelve-facet crystal pins each
      // crossing. Its cut stays fixed as the source passes by.
      vec2 pin=hash22(corner+u_seed.xw);
      float theta=r>0.0001 ? atan(radial.y,radial.x) : 0.0;
      float sector=TAU/12.0;
      float cell=theta/sector+pin.x;
      float radius=r/bead;
      float wedge=abs(2.0*fract(cell)-1.0);
      float pixel=aa/(pitch*bead);
      float filterRadius=min(0.21,0.71*pixel);
      float outer=smoothstep(-filterRadius,filterRadius,radius-0.66-0.19*wedge);
      float inner=smoothstep(-filterRadius,filterRadius,0.361+0.213*wedge-radius);
      float arc=min(0.5,filterRadius/(sector*max(radius,0.001)));
      float center=facetCell(cell,arc);
      float offsetCell=facetCell(cell+0.5,arc)-0.5;
      float cut=sector*(mix(center,offsetCell,inner+outer)-pin.x);
      vec2 face=vec2(cos(cut),sin(cut));
      float rake=0.61+0.36*outer-0.29*inner;
      vec3 axis=normalize(vec3(face*rake,1.0));
      vec3 sight=reflect(vec3(0,0,-1),axis);
      vec2 facets=0.39*face+0.17*radial*radius;
      vec2 pos=0.5+(0.31*(pin-0.5)+0.33*facets)*vec2(0.561,-1.0);
      float grade=log2(max(1.0,63.0*filmPixel()/(pitch*bead)));
      vec3 inclusion=vec3(luma709(textureLod(u_material,pos,grade).rgb));
      vec3 direction=normalize(sun+vec3(0.69*(pin-0.5),0.0));
      float key=dot(sight,direction);
      float glint=bell((1.0-key)*29.0);
      float highlight=spot((p-sky+0.33*face)*scale);
      float rimLight=bell((radius-0.771)/(0.023+aa/(pitch*bead)));
      float fill=bell((0.351+0.671*key+0.173*inner)*6.17);
      float returnLight=bell((dot(sight.xy,sun.yx)-0.219)*7.91);
      vec3 light=mix(sea,ice,0.47+0.479*pin.y);
      float level=0.019+0.43*fill+0.319*returnLight+0.371*rimLight;
      level+=0.079*inner+0.397*bell((key+0.51)*3.71);
      glass=light*inclusion*level*(0.373+1.19*wash);
      glass+=ice*inclusion*glint*(0.17+0.791*highlight)*u_p.w;
      float inside=smoothstep(lead-aa,lead+aa,-ring);
      float core=smoothstep(0.0,1.37*pixel,radius);
      glass=mix(light*0.137,glass,core);
      spark=(glint+0.317*rimLight+0.391*fill)*highlight*u_p.w*inside*core;
    }
    float circular=ring<0.0 ? 1.0 : smoothstep(-aa,aa,edge-ring);
    normal=mix(normal,radial*sign(ring),circular);
    edge=mix(edge,abs(ring),circular);
    vec3 c=joint(glass,p,edge,normal,lead,sun,0.217+0.537*field+0.139*wash);
    c+=ice*crossing*(0.0013+0.071*field)*u_p.w;
    c=c*u_p.x+u_pal[0]*0.337+ice*(0.0017+0.0011*mist);
    float shoulder=smoothstep(0.23,0.481,abs(fn.x-0.5));
    float knee=0.141+0.187*shoulder+0.371*smoothstep(0.671,0.971,fn.y);
    float y=luma709(c)/knee;
    vec3 key=mix(ice,vec3(1.0),0.371);
    return c/mix(1.0+y,sqrt(1.0+y*y),0.513)+key*(0.417*spark/(1.0+0.39*spark));
  }
`;
