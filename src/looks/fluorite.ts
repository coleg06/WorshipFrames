// SPDX-License-Identifier: Apache-2.0
import { MINERAL } from './mineral-light.js';
import { glsl } from './shared.js';

// A split in a mineral sample. Use the same stepped interfaces for
// internal reflection, absorption and the small colour fringe at a fault.
export const CRYSTAL_CLEAVAGE = MINERAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float cut=u_p.x,light=u_p.y;
    float aspect=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.91,1.719,aspect);
    vec2 rnd=hash22(u_seed.yz)-0.5;
    vec2 target=vec2(0.117+0.073*portrait,0.259)+0.057*rnd;
    Stone rock=stoneAt(fn,vec2(0.153,0.29),target,0.993-0.231*cut);
    vec3 gem=textureLod(u_material,rock.st,rock.lod).rgb;
    float ink=log2(0.007+luma709(gem));
    float soft=strata(rock.st,max(rock.lod,3.17));
    float chip=ink-soft;
    float gold=smoothstep(-0.051,0.291,(gem.g-gem.b)/(0.017+gem.r));
    float facet=smoothstep(-5.91,-1.119,soft);
    float gouge=smoothstep(0.053,1.47,abs(chip));
    vec2 deep=cleavage(rock,12.391,3.91);
    vec2 scratch=cleavage(rock,1.731,1.317);
    float polish=0.079+0.097*sqrt(wfDensity());
    vec2 tilt=(0.117*deep+scratch*polish)*(0.43+cut);
    vec2 axis=turn(0.517)*vec2(0,1);
    float seam=dot(rock.p,axis);
    float along=dot(rock.p,vec2(axis.y,-axis.x));
    // Broad fractures return distinct images of a moving light box.
    vec2 prism=tilt+axis*(0.417*seam+0.213*facet-0.073);
    vec3 eye=normalize(vec3(-0.391*rock.p,1.0));
    vec3 normal=normalize(vec3(-prism,1.0));
    vec3 back=refract(-eye,normal,0.697);
    vec3 ray=reflect(-eye,normal);
    float phase=lightPhase(),travel=boundedTravel(1.139,1.039);
    vec2 sun=lampOrbit(2.173+u_seed.w,phase,travel);
    vec2 fill=lampOrbit(0.117*u_seed.z,returnPhase(phase),travel);
    float angle=0.231+0.343*fill.x;
    vec2 point=turn(angle)*(rock.p+back.xy*(0.719+0.891*cut));
    vec2 silver=turn(-angle)*ray.xy;
    float band=point.y-0.39*sun.x;
    float strip=silver.x+0.417*sun.y+0.131*along;
    float window=bell((point.x+0.437*fill.y)*2.39);
    float bounce=bell((band+0.461)*3.71);
    float beam=bell((band-0.319)*6.73);
    float focus=0.071+0.061*(1.0-cut)+0.0071*min(5.0,rock.px);
    float gleam=bell(strip/focus)*bell(2.491*(silver.y+0.371*fill.x));
    float rake=bell((0.739*point.y-0.419*point.x+0.347*fill.y)*3.71);
    vec3 ruby=gel(u_pal[1]),amber=gel(u_pal[2]),white=lampColour();
    vec3 smoke=dispersed(u_pal[1],-0.719);
    vec3 rim=mix(white,dispersed(u_pal[2],-0.613),0.491);
    vec3 body=mix(smoke,ruby,0.439+0.539*facet);
    body=mix(body,amber,0.513*gold+0.273*window);
    vec3 quartz=mix(white,vec3(1),0.43);
    body=mix(body,quartz,0.491*smoothstep(-4.79,-0.71,ink));
    float density=exp2(0.653*(soft+3.53)+0.697*chip);
    float value=0.369+0.213*window+0.371*beam+0.213*rake+0.231*bounce;
    float power=0.371+0.971*light;
    vec3 colour=body*(0.043+0.159*density)*value*power;
    colour+=mix(ruby,quartz,0.273)*(0.013+0.027*facet);
    colour+=amber*(0.021*bounce+0.039*rake)*window*power;
    float crack=gouge*(0.173+0.769*facet);
    gleam*=1.0-0.419*gouge;
    // A real inclusion changes hue only at the edge of the strip.
    float blue=bell((strip-0.071)/focus)*bell(2.491*(silver.y+0.371*fill.x));
    vec3 flash=quartz*gleam*(0.019+0.277*facet+0.191*crack);
    flash+=rim*blue*crack*0.371;
    flash+=mix(white,amber,0.37)*(beam+0.717*bounce)*max(chip,0.0)*0.171;
    float gleaming=smoothstep(-3.79,-0.517,ink);
    vec3 facets=quartz*power*gleaming*(0.34*beam+0.191*bounce+0.713*gleam);
    return facetReturn(colour,power*flash,facets,fn,1.037);
  }
`;