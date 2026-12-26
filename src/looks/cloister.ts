// SPDX-License-Identifier: Apache-2.0
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { WINDOW_DYES } from './window-dyes.js';
import { glsl } from './shared.js';

const CLOISTER = STILL_LIFE + glsl`
  float aisleZoom() {
    return max(1.0,u_resolution.x/u_resolution.y*941.0/1672.0);
  }
  vec2 aisleFrame(vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float narrow=1.0-smoothstep(0.631,1.713,aspect);
    float wall=smoothstep(1.817,3.919,aspect);
    float width=941.0*aspect/aisleZoom();
    float axis=max(0.5*width,836.0-327.0*narrow);
    return camera(fn,vec2(0.5),vec2(axis,470.5+143.0*wall),aisleZoom());
  }
  // The polished stone meets the walls at these two lines. For a
  // level camera, virtual and real windows share a vertical axis.
  float floorAt(float x) {
    return 601.0+0.234*abs(x-836.0);
  }
  float churchSky(vec2 p) {
    float n=max(1.0,u_osc);
    float t=u_phase*n;
    float speed=1.0-exp(-0.119*u_loopSec*u_speed/n);
    float sky=stream(p*vec2(0.0013,0.0021)+u_seed.xw,vec2(2.611,-0.371)*speed,t);
    return exp2(0.817*sky)*(1.0-0.789*u_p.z*smoothstep(-0.771,0.617,-sky));
  }
  vec2 goldenPane() {
    float t=u_theta*max(1.0,u_osc);
    // Offset the two cycles so the illuminated patch is already
    // travelling when playback crosses the first frame.
    return vec2(27.0+3.9*sin(t+u_seed.x),221.0+13.9*sin(t+0.879)+3.13*cos(u_theta+0.27));
  }
`;

// Rays cross the actual panes, including the rows of iron leading.
// Average several adjacent directions through the glass; the course of
// stone below each opening clips the lowest part of the light volume.
export const ABBEY_AIR = CLOISTER + glsl`
  vec3 lancet(vec2 p,vec2 lamp,float scale,float slope,float pixel) {
    float x=p.x-lamp.x;
    if(x<=0.0) return vec3(0);
    float y=p.y-x*slope;
    float lift=(y-lamp.y)/scale;
    float radius=109.0*u_p.y;
    float disc=bell(lift/radius);
    float edge=1.0-smoothstep(467.0,581.0,y);
    float blur=log2(1.27+0.61*pixel+0.027*x);
    vec3 color=vec3(0);
    for(int i=-2;i<=2;i++) {
      float d=10.71*scale*float(i);
      vec2 glass=vec2(lamp.x+d,y+d*slope);
      color+=textureLod(u_material,glass/vec2(1672,941),blur).rgb;
    }
    float shadow=0.57+0.31*brush(vec2(0.0471*lift,0.127*lamp.y+u_seed.w))/(1.0+0.0017*x);
    float falloff=exp(-0.00169*x/scale)*smoothstep(23.0*scale,109.0*scale,x);
    // Stop each beam where its plane intersects the marble. Broad
    // indirect light carries into the irregular neighboring tiles.
    float floorY=floorAt(lamp.x)+0.073*x;
    float delta=p.y-floorY;
    float grain=brush(p*vec2(0.023,0.091)+u_seed.wz);
    float hit=bell((delta+11.0*scale*grain)/(29.1*scale+pixel));
    float air=1.0-smoothstep(-34.0*scale,29.0*scale,delta);
    float polish=hit*smoothstep(0.0,213.0,x/scale)*exp(-0.00081*x/scale);
    return color*(0.247*falloff*shadow*edge*disc)*(air+0.97*polish);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=aisleFrame(fn);
    vec2 sun=goldenPane();
    float slope=0.571+0.00031*(sun.y-221.0);
    float aa=detailFootprint(aisleZoom());
    vec3 light=lancet(p,sun,1.0,slope,aa);
    light+=lancet(p,vec2(363,607.0+(sun.y-607.0)*0.57),0.61,slope*0.947,aa);
    light+=lancet(p,vec2(521,607.0+(sun.y-607.0)*0.39),0.39,slope*0.93,aa);
    return min(light,vec3(1.0));
  }
`;

export const ABBEY = CLOISTER + FINE_DUST + WINDOW_DYES + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=aisleFrame(fn);
    vec2 sun=goldenPane();
    float pixel=detailFootprint(aisleZoom());
    vec3 room=negativeAt(p,plateFootprint(aisleZoom()));
    float time=u_theta*max(1.0,u_osc);
    vec3 shade=mix(vec3(0.073,0.237,0.417),gel(u_pal[1]),0.129);
    vec3 gelLight=mix(vec3(1.0,0.531,0.171),gel(u_pal[2]),0.097);
    vec3 source=mix(vec3(1.0,0.813,0.549),gel(u_pal[3]),0.183);
    float line=floorAt(p.x);
    float tile=smoothstep(-4.0-pixel,5.0+pixel,p.y-line);
    vec2 real=vec2(p.x,mix(p.y,2.0*line-p.y,tile));
    float light=churchSky(real)*u_p.x;
    float daylight=churchSky(sun)*u_p.x;
    float intensity=luma709(room);
    float glass=smoothstep(0.097,0.317,peak3(room));
    float range=abs(836.0-p.x)/836.0;
    float detail=0.013+0.111*intensity;
    float enamel=smoothstep(0.013,0.101,peak3(room));
    vec3 dyed=mix(room,stainedGlass(room),0.763*enamel);
    vec3 c=roomLight(dyed,0.147)*(0.153+light*(0.273+0.469*glass));
    c+=shade*(0.007+0.071*room.b+0.007*light);
    // Rough marble returns the window's light to the eye. Follow the
    // reflection in perspective, with a broad footprint below the sill.
    float spread=17.13+max(0.0,p.y-line)*0.137;
    vec3 smear=negativeAt(real,mix(25.0,spread,tile));
    c+=mix(smear,stainedGlass(smear),0.689)*light*(0.149+0.617*u_p.w)*mix(0.271,0.529,tile);
    c+=mix(gelLight,gel(u_pal[2]),0.437)*light*tile*dyed.r*(0.291+0.673*range);
    vec2 dist=(p-sun)/u_p.y;
    float core=spot(dist/vec2(34,65))*(0.173+0.827*glass);
    float lens=core+0.191*spot(dist/vec2(113,159));
    c+=source*lens*daylight*0.73;
    vec3 field=texture(u_lightField,fn).rgb;
    field=mix(field,stainedGlass(field),0.737);
    vec2 film=p/941.0;
    float cloud=brush(film*vec2(3.61,7.31)+u_seed.xw+0.47*orbit(time));
    float ray=daylight*exp2(0.747*cloud);
    c+=field*mix(gelLight,source,0.281)*ray*(0.191+0.471*u_p.w)*(1.0+tile*4.71*room.r);
    c+=gelLight*daylight*(0.0019+detail*bell((p.x-173.0)/391.0));
    float dust=fineDust(film,time+0.397*sin(u_theta),pixel/941.0);
    c+=source*dust*ray*(0.014+1.669*field.r);
    float y=luma709(c);
    float wing=1.0-smoothstep(33.0,293.0,abs(p.x-835.0)-551.0);
    float knee=0.093+0.099*range+0.721*lens+0.097*(1.0-wing)*glass;
    knee+=0.263*smoothstep(-31.0,31.0,p.y-line);
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
