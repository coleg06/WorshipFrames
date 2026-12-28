// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// Grazing light in a circular blank. The outer polish returns a very
// thin strip of light. Diffusion inside the blank and a much broader
// second reflection project the coloured arc onto the dark ground.
export const CAUSTIC_HALO = SPECTRAL_LIGHT + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.137,1.073);
    vec2 a=lampOrbit(0.753+u_seed.z,t,travel);
    vec2 b=lampOrbit(-0.17+u_seed.y,returnPhase(t),travel);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.811,5.113,aspect);
    float frame=0.739+0.261*smoothstep(0.527,1.417,aspect)+0.519*wide;
    float radius=u_p.x*0.517*frame;
    float width=u_p.y*0.537*frame;
    vec2 pivot=vec2(u_p.z*(0.539*frame+0.491*wide),-0.077*frame);
    vec2 p=framePoint(fn)-pivot;
    float r=length(p);
    vec2 n=p/max(0.371*radius,r);
    vec2 normal=turn(0.53+0.41*b.y)*n;
    float d=r-radius;
    float x=d/width;
    float bore=smoothstep(0.097*radius,0.581*radius,r);
    vec3 rose=gel(u_pal[1]),flame=gel(u_pal[2]),sun=gel(u_pal[3]);
    vec3 wine=dispersed(rose,-0.717);
    vec3 blue=dispersed(rose,-1.491);
    float east=0.53*n.x+0.31*n.y+0.417*a.x;
    float bias=smoothstep(-0.539,0.671,east);
    vec3 dyeLight=mix(rose,flame,bias);
    vec3 echo=mix(blue,wine,smoothstep(-0.79,0.491,normal.y));
    // The light travels around the rim. The reflected strip crosses
    // the caustic at a different angle from the direct beam.
    vec2 lamp=turn(0.137)*a;
    float arcLight=spot((n-lamp)*1.839);
    float amber=spot((n+b)*1.69);
    float well=spot((n-turn(1.41)*lamp)*1.571);
    float air=brush(p*3.13+u_seed.xy+0.169*b);
    float depth=0.019+0.047*spot((p-0.27*b)*1.617);
    vec3 c=mix(blue,echo,bore)*depth*(0.819+0.239*air);
    // Anamorphic flare falls across the extra space on a wide wall.
    vec2 source=p-lamp*radius;
    float flare=bell(source.y*6.79)*bell(source.x*0.737);
    c+=wide*dyeLight*(0.071*flare+0.017)*bore;
    float vapour=bell((x+0.513)*0.41)*bore;
    float halo=bell((x-0.191)*1.171)*bore;
    c+=dyeLight*(0.019+0.171*arcLight+0.23*amber)*vapour;
    c+=echo*halo*(0.191+0.173*well);
    float pitch=0.619+0.461*normal.y;
    float focus=0.183+0.143*normal.x;
    float cut=grazing(d,0.071*width,pitch*width);
    float split=grazing(-d+width*0.437,focus*width,width*0.619);
    float edge=penumbra(d+0.057*width,width*0.053);
    vec3 pale=mix(sun,vec3(1.0),0.537);
    float glow=0.761*arcLight+0.479*well;
    vec3 k=dyeLight*cut*glow;
    k+=mix(echo,flame,0.341)*split*(0.053+0.31*amber);
    float bloom=bell(d/(1.53*width));
    k+=mix(flame,sun,0.71)*bloom*arcLight*0.249;
    // Reflections from the front and back of the lens travel
    // different distances. Keep the centres of both returns dark.
    float film=grainField(p,137.1)+0.31*grainField(p*vec2(1.0,0.617),39.71);
    vec3 azure=dispersed(rose,-1.917);
    for(int i=0;i<3;i++){
      float z=float(i+1);
      float angle=0.571*z+0.117*normal.x;
      float key=dot(n,turn(angle)*b);
      float centre=(0.419*z+0.373*key*z)*width;
      float front=0.031+0.079*abs(key);
      float haze=grazing(-d-centre,front*width,width*(0.431+0.317*key));
      float lipLight=penumbra(d+centre,(0.041+0.039*abs(key))*width);
      float gain=(0.437+0.59*u_complexity)*bell((key-0.169)*2.791);
      float sparkle=bell((key-0.139)*9.71);
      vec3 arc=mix(azure,flame,0.29*z);
      k+=arc*(0.371/z)*gain*haze*(1.0+0.089*film);
      k+=mix(arc,pale,0.47)*lipLight*gain*(0.137+0.829*sparkle);
    }
    float rim=d-width*(0.681+0.151*normal.x);
    float outer=grazing(rim,0.173*width,0.43*width);
    float polish=penumbra(rim,width*0.073);
    float textureLight=1.0+0.067*film;
    k+=mix(azure,rose,0.437)*outer*(0.113*amber+0.671*well)*textureLight;
    k+=mix(flame,pale,0.57)*polish*(0.451*amber*amber+0.931*arcLight*arcLight);
    vec3 base=negativeLight(c*u_p.w,k*u_p.w*bore,fn);
    float glint=spot((n-lamp)*7.31);
    vec3 gem=mix(dyeLight,pale,0.279+0.691*glint);
    vec3 spark=gem*edge*(1.179*arcLight*arcLight+3.391*glint);
    spark+=pale*penumbra(d,0.173*width)*glint*1.371;
    spark+=mix(rose,pale,0.671)*polish*0.89*well*well;
    spark*=u_p.w;
    float limit=0.043+1.031*smoothstep(0.169,0.47,abs(fn.y-0.5));
    float load=luma709(spark)/limit;
    vec3 lit=base+spark*inversesqrt(1.0+load*load);
    return max(vec3(0.0),mix(vec3(luma709(lit)),lit,1.117));
  }
`;
