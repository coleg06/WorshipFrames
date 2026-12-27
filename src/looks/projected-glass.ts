// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// Sunlight through two groups of glass. Separate the colour of the
// transmitted light from the fine relief of the plaster. The plaster
// stays in wall coordinates as the angle of incidence changes.
export const CATHEDRAL_GLOW = STILL_LIFE + BOUNDED_LIGHT + glsl`
  vec2 choirSun(float start,float t,float travel) {
    return vec2(swingAt(start,t,travel),swingAt(start+1.5707963,t,travel));
  }
  float plaster(vec2 p,float pixel){
    // Fold only the high-frequency relief. Stagger it on the
    // adjacent wall so the grazing light reveals no mirrored edge.
    float wing=abs(p.x);
    float shift=smoothstep(691.0,947.0,wing);
    float bend=shift*(71.0*sin(0.007*p.y+0.0011*p.x));
    vec2 at=vec2(836.0,470.5)+vec2(p.x+bend,p.y);
    at.x=821.0-abs(mod(at.x,1642.0)-821.0)+13.0;
    at.y+=shift*(39.0*sin(p.x*0.0037));
    float tile=luma709(negativeAt(at,pixel));
    float bed=luma709(negativeAt(at,max(6.1,pixel)));
    float fine=clamp(log2((0.013+tile)/(0.013+bed)),-0.693,0.631);
    float edge=1.0-0.311*shift;
    return exp2(fine*edge*(0.839+1.019*u_complexity));
  }
  // As the cast image runs off the window the light disperses.
  // Fade it while the actual pattern is still inside the aperture.
  vec3 projectedPane(vec2 at,float focus,bool west){
    vec2 size=vec2(textureSize(u_material,0));
    vec2 outer=west?size-at:at;
    vec2 margin=size-outer;
    float window=smoothstep(1.0,237.0,margin.x)*smoothstep(1.0,93.0,margin.y);
    window*=smoothstep(-3.0,43.0,min(outer.x,outer.y));
    float blur=focus+13.0*(1.0-window);
    return negativeAt(at,blur)*window;
  }
  // The outer panes are seen obliquely. Project each past the edge
  // of the screen and feather its return along the slant of the rays.
  vec3 sidePane(vec2 at,float stepAcross,float focus,bool west){
    vec2 size=vec2(textureSize(u_material,0));
    vec2 p=west?size-at:at;
    vec2 ray=p-vec2(stepAcross,0.0);
    ray.x+=0.23*ray.y;
    ray.y=0.769*ray.y+113.0-0.113*(ray.x-731.0);
    float side=smoothstep(11.0,347.0,ray.x);
    float width=1.0-smoothstep(731.0,1391.0,ray.x);
    float high=1.0-smoothstep(387.0,793.0,ray.y);
    vec2 image=west?size-ray:ray;
    return negativeAt(image,focus+17.0*(1.0-width))*side*width*high;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.37,1.041);
    vec2 m=choirSun(0.39+u_seed.z,t,span);
    vec2 n=choirSun(1.31+u_seed.x,2.0*t,span);
    float flow=u_p.y,breath=u_p.z,size=u_p.x;
    float aspect=u_resolution.x/u_resolution.y;
    vec2 q=vec2(fn.x,1.0-fn.y);
    vec2 field=vec2(aspect,1.0)*813.0;
    float pixel=813.0*filmPixel();
    vec2 position=field*(q-0.5);
    float relief=plaster(position,pixel);
    float wide=smoothstep(1.91,5.33,aspect);
    vec2 rays=field*(0.743+0.257/size);
    float focus=3.1+9.3*(size-0.75);
    // Two off-axis lights fall at different angles across the wall.
    // Anchor each to its own corner on portrait and panoramic screens.
    vec2 east=vec2(77.0,57.0)+rays*q+flow*vec2(151.0*m.x,93.0*m.y);
    vec2 west=vec2(1593.0,879.0)-rays*(1.0-q)+flow*vec2(157.0*m.x,117.0*m.y);
    vec3 a=projectedPane(east,max(focus,pixel),false);
    vec3 b=projectedPane(west,max(focus*0.81,pixel),true);
    // On a broad stage a second pair of panes throws a longer,
    // softer pool of reflected colour on the side walls.
    if(wide>0.0){
      float bounce=0.149*field.x;
      a+=sidePane(east,bounce,max(pixel,17.0),false)*wide*0.513;
      b+=sidePane(west,bounce,max(pixel,19.0),true)*wide*0.447;
    }
    float morning=dot(q,vec2(0.431,0.569));
    float cool=(1.0-smoothstep(0.209,0.559,morning))*max(0.0,a.b-a.r);
    float warm=smoothstep(0.489,0.877,morning)*max(0.0,b.r-b.b);
    vec3 blue=gel(u_pal[1]),ruby=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 ice=gel(blue+vec3(blue.g,blue.b,blue.r)*0.831);
    vec3 sapphire=mix(blue,ice,smoothstep(0.037,0.637,a.g));
    vec3 fire=mix(ruby,gold,smoothstep(0.013,0.219,b.g));
    // Broad undulations survive the loss of individual plaster grains.
    float axis=position.x+0.67*position.y+(9.0+44.0*u_complexity)*brush(position*0.00173+u_seed.zx);
    float beam=bell((axis-1773.0*flow*m.x)/319.0);
    float key=bell((axis-337.0+1171.0*flow*n.y)/231.0);
    float opening=bell((axis+349.0+177.0*n.x)/181.0);
    float light=exp2(breath*(0.819*m.y+1.739*opening-0.531));
    float sun=exp2(breath*(0.713*n.x+1.937*key-0.731));
    vec3 c=blue*(0.009+0.031*beam+0.017*opening)+ruby*0.009*key;
    c+=sapphire*cool*light*0.979;
    c+=fire*warm*sun*0.617;
    c+=mix(ice,vec3(1.0),0.517)*a.g*cool*(0.371+0.917*opening);
    float clear=smoothstep(0.119,0.637,b.g);
    // Expose more of the transmitted leadwork as relief increases.
    c+=(u_complexity-0.5)*(sapphire*cool*a.g+fire*warm*b.g)*0.351;
    c+=mix(gold,vec3(1.0),0.731*clear)*b.g*warm*(0.59+0.873*key);
    c+=gold*beam*(0.003+0.007*sun);
    c*=relief;
    float y=luma709(c);
    vec3 rich=max(vec3(0.0),mix(vec3(y),c,u_p.w));
    float d=length((q-0.5)*vec2(0.711,1.43));
    float latitude=smoothstep(0.311,0.791,d);
    float limit=0.157+0.821*latitude*latitude;
    float load=luma709(rich)/limit;
    return u_pal[0]*0.51+rich*inversesqrt(1.0+load*load);
  }
`;
