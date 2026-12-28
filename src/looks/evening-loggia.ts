// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { BOUNDED_LIGHT } from './light-motion.js';
import { LOCATION } from './location.js';
import { RETURN_LIGHT } from './spectral-light.js';
import { STARLIGHT } from './starlight.js';
import { glsl } from './shared.js';

// Twilight in a Romanesque courtyard. The tower, long arcade and
// nearest capital stay fixed. A high sheet of windblown cloud crosses
// the opening. The sky and four pools of light are metered separately.
export const CORNERS = LOCATION + BOUNDED_LIGHT + RETURN_LIGHT + STARLIGHT + glsl`
  vec2 cloisterWind(float t,float speed,float a){
    return vec2(swingAt(a,t,speed),swingAt(a+1.570796,t,speed));
  }
  vec3 courtSample(vec2 st,float size) {
    float y=min(st.y*941.0,940.0-min(43.0,size));
    vec2 uv=vec2(st.x,y/1901.0);
    return textureLod(u_material,uv,log2(max(1.0,size))).rgb;
  }
  float rockLight(vec3 sampleAt) {
    return max(0.0,sampleAt.r-1.371*sampleAt.b)
           *smoothstep(0.197,0.51,sampleAt.g);
  }
  // The second field of the material measures ice cloud density and
  // colour at dusk. Intersect the viewing ray with three wind layers.
  // The higher wisps advect faster and remain sunlit for longer.
  vec3 highAir(vec2 st,vec2 wind,vec2 upper,float px) {
    vec2 p=metres(st-0.5);
    vec3 ray=normalize(vec3(p.x,-p.y,1.317));
    float view=dot(ray,vec3(-0.037,0.173,1.0));
    float path=1.0/max(0.37,view);
    vec2 breeze=vec2(0.061*wind.x,0.019*wind.y)+vec2(0.009,-0.011)*upper;
    float width=length(vec2(0.93*px*941.0,0.91));
    float light=0.0;
    float ice=0.0;
    float clear=1.0;
    for(int i=0;i<3;i++){
      float layer=float(i)-1.0;
      float z=1.0+mix(0.039,0.127,u_complexity)*layer;
      vec3 point=z*path*ray;
      vec2 cloud=vec2(0.451,0.331)+vec2(0.49,-0.821)*point.xy;
      cloud+=breeze*(0.93+0.171*layer);
      vec2 dust=vec2(clamp(cloud.x,0.001,0.999),clamp(cloud.y,0.019,0.849));
      vec2 coord=(vec2(0,960)+dust*vec2(1672,941))/vec2(1672,1901);
      vec3 fog=textureLod(u_material,coord,log2(max(1.0,width*path))).rgb;
      float envelope=max(0.0,1.471*fog.r-1.317*fog.g+0.087*fog.b-0.139*dust.y*dust.y);
      float fray=brush(19.17*cloud+u_seed.wx+0.317*wind+layer*0.397);
      float volume=envelope*exp2((0.13+0.56*u_complexity)*fray+0.21*layer);
      volume*=0.619+0.757*u_complexity;
      float opacity=1.0-exp(-1.331*volume*path);
      float sun=0.337+0.331*layer+0.237*wind.y+0.317*upper.x;
      float tap=opacity*clear;
      light+=tap*smoothstep(-0.39,1.07,sun+1.41*volume);
      ice+=tap*fog.b;
      clear-=tap;
    }
    return vec3(light,ice,clear);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.317,1.071);
    vec2 m=cloisterWind(t,travel,1.47+u_seed.w);
    vec2 n=cloisterWind(returnPhase(t),travel,u_seed.z);
    float aspect=u_resolution.x/u_resolution.y;
    float scale=coverage(aspect);
    float halfWidth=0.5*aspect/(gate*scale);
    // Keep both belfry arches and the base of the tower inside
    // the left edge of a portrait. Leave the high open sky for text.
    float margin=mix(0.021,0.053,smoothstep(0.453,0.819,aspect));
    float x=clamp(margin+halfWidth,halfWidth,1.0-halfWidth);
    float y=min(1.0-0.5/scale,0.571);
    vec2 st=filmGate(fn,scale,vec2(x,y));
    vec2 p=metres(st-0.5);
    float px=filmPixel()/scale;
    vec3 stone=courtSample(st,941.0*px);
    vec3 estimate=vec3(0.002,0.041,0.273)+vec3(0.006,0.039,0.183)*(st.y+0.31*st.x);
    // Warm and neutral grey stone have very little excess blue.
    // Preserve the tiny open areas under the eaves and the finial.
    float clean=stone.b-1.173*stone.g+0.119*stone.r;
    float alpha=clean/(estimate.b-1.173*estimate.g);
    float sky=smoothstep(0.037,0.967,alpha)*smoothstep(0.0,0.113,stone.b-stone.r);
    vec3 night=gel(u_pal[1]),coral=gel(u_pal[2]),pearl=gel(u_pal[3]);
    vec3 candle=mix(vec3(1.0,0.347,0.119),pearl,0.371);
    vec3 violet=mix(vec3(0.239,0.347,1.0),night,0.537);
    float radius=u_p.x;
    float orbitLength=u_p.y;
    float stretch=u_p.z;
    float glaze=u_p.w;
    // Warm lamps and the last light from the western sky meet at
    // the four corners of the enclosure.
    vec3 pools=vec3(0);
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 corner=vec2(float(i%2),float(i/2));
      vec2 loc=turn(k*2.173)*m;
      vec2 drift=turn(k*1.31)*n;
      vec2 centre=corner+(0.5-corner)*0.193+orbitLength*(0.871*loc+0.171*drift);
      vec2 v=turn(0.39+0.87*k+0.37*drift.x)*(fn-centre);
      vec2 d=v*vec2(stretch,1.0)/radius;
      float lamp=spot(d*1.117);
      float glow=spot(d*0.619);
      float warmth=0.53+0.433*cos(1.71*k+u_seed.x+0.731*loc.y);
      vec3 tint=mix(violet,mix(coral,candle,0.63),warmth);
      pools+=tint*(0.23*glow+1.037*lamp);
    }
    vec3 image=max(vec3(0),stone-estimate*sky)*(1.0-sky*sky);
    float amber=max(0.0,image.r-1.137*image.g);
    float lamp=smoothstep(0.079,0.691,amber);
    float incandescent=rockLight(image);
    float bulb=smoothstep(0.53,0.891,image.g)*smoothstep(0.63,0.93,image.r);
    float warm=rockLight(courtSample(st,11.37+941.0*px));
    float bloom=rockLight(courtSample(st,37.13+941.0*px));
    float fire=max(0.0,image.r-3.17*image.b)*lamp;
    vec3 skyLight=mix(vec3(0.381,0.439,0.81),violet,0.317);
    vec3 bounce=mix(image,vec3(luma709(image)),0.43);
    image=image*(0.091+0.317*lamp)+bounce*(0.137*skyLight+0.571*glaze*pools);
    float radiance=0.673+0.167*m.x+0.079*n.y;
    image+=candle*fire*radiance*0.917;
    image+=vec3(1.0,0.49,0.201)*radiance*(0.33*incandescent+0.663*warm+0.391*bloom);
    image+=vec3(2.119,1.713,1.217)*bulb;
    if(sky>0.0) {
      vec3 vapour=highAir(st,m,n,px);
      float wash=smoothstep(0.071,0.991,st.y-0.243*st.x+0.079*n.x);
      float transmission=vapour.z;
      vec3 stars=photographStars(p,t,px,17.73,0.179);
      stars+=photographStars(p.yx+vec2(0.19,0.31),t,px,39.71,0.053);
      vec3 dusk=mix(vec3(0.031,0.083,0.237),night,0.067);
      vec3 skyBase=vec3(0.0013,0.0037,0.0137)+dusk*(0.091+0.173*wash);
      skyBase+=mix(coral,candle,0.313)*wash*wash*0.147;
      vec3 bright=mix(coral,candle,0.139+0.51*wash);
      vec3 cold=mix(skyBase,violet*0.073,0.437);
      vec3 clouds=cold*(1.0-transmission)+0.117*vapour.y*violet+bright*(0.173+0.27*wash)*vapour.x;
      vec3 haze=pools*(0.007+0.041*glaze);
      vec3 air=skyBase*transmission+clouds+haze;
      image+=sky*(air+stars*transmission*(1.0-0.79*wash));
    }
    vec3 c=image+0.317*u_pal[0];
    // Leave exposure for the practical lamps in the arcade. As
    // bright cloud crosses a tall crop keep its broad face below
    // the belfry highlights, even with silver or monochrome gels.
    float boundary=smoothstep(0.261,0.803,length((fn-0.5)*vec2(0.599,1.453)));
    float limit=0.117+0.511*boundary*boundary*boundary+1.73*bulb;
    float grey=luma709(c)/limit;
    return c*inversesqrt(1.0+grey*grey);
  }
`;
