// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { MOVING_AIR } from './house-lights.js';
import { WINDOW_DYES } from './window-dyes.js';

// A pointed arch assembled from bevel-cut crystal, foil and coloured
// lozenges. The point dial changes the angle of view of the entire
// panel. All prisms and solder joints stay fixed relative to the lead.
export const CHANCEL = STILL_LIFE + WINDOW_DYES + MOVING_AIR + glsl`
  vec2 panelPlane(vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.83,4.37,aspect);
    float point=(u_p.z-1.6)/0.6;
    float slope=0.317*point;
    float span=min(941.0,1624.0/aspect);
    float tilt=1.0+slope*fn.y;
    float scale=min(1.0,1.0+slope);
    float width=span*aspect*scale;
    // Keep the miter centred in vertical output. Leave the outer
    // margin of the photographed frame clear of the camera gate.
    float center=835.0;
    float y=(1.0-fn.y)/tilt;
    // Protect the complete miter, including its outer gold return.
    float crown=wide*(98.0-4.17*point);
    return vec2(center+(fn.x-0.5)*width/tilt,y*span+crown);
  }
  vec3 prism(vec2 p,vec2 normal,float pixel,float separation) {
    vec3 c=negativeAt(p,pixel);
    vec2 d=normal*separation;
    // Wavelengths refract at slightly different angles. Conserve the
    // broad transmitted colour across each clear facet.
    vec3 split=vec3(negativeAt(p-d,pixel).r,c.g,negativeAt(p+1.17*d,pixel).b);
    return mix(c,split,0.473);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=panelPlane(fn);
    float pixel=max(length(dFdx(p)),length(dFdy(p)))*u_resolution.y*filmPixel();
    float t=u_theta*max(1.0,u_osc);
    vec2 q=p-vec2(835.0,949.0);
    vec2 arc=vec2(abs(q.x)+378.0,q.y);
    float d=length(arc)-854.0;
    float bezel=1.0-smoothstep(34.0,76.0,abs(d));
    float clear=1.0-smoothstep(-83.0,-41.0,d);
    vec2 normal=normalize(arc)*vec2(sign(q.x),1.0);
    float tilt=atan(-q.y/arc.x);
    float along=mix(q.x*0.00117,sign(q.x)*(1.112-tilt),smoothstep(0.0,91.0,abs(q.x)));
    float lamp=0.917*sin(t+0.913)+0.089*sin(u_theta-1.37);
    float light=bell((along-lamp)/(0.057+0.231*u_p.y));
    float side=bell((along+0.913*cos(t-0.17))/(0.093+0.137*u_p.y));
    float span=1.17+4.13*light+2.83*side;
    vec3 plate=prism(p,normal,pixel,bezel*u_p.y*span);
    vec3 broad=negativeAt(p,pixel+19.1);
    vec3 farField=negativeAt(p,pixel+71.0);
    vec3 jewel=stainedGlass(plate);
    float color=smoothstep(0.013,0.287,peak3(plate));
    vec3 dyed=mix(gel(u_pal[1]),gel(u_pal[2]),color);
    vec3 lead=plate*mix(vec3(1),gel(u_pal[3]),0.279);
    // Clear cut jewels and metal retain the colour of the light.
    // Only saturated panes take up the user's glass colour.
    float minimum=min(plate.r,min(plate.g,plate.b));
    float chroma=1.0-minimum/max(0.003,peak3(plate));
    float enamel=smoothstep(0.69,0.94,chroma);
    // The small cool quarries have cloudy, almost clear streaks
    // within the same pane. Dye them together, retaining the clear
    // fraction of each grain instead of switching to a second hue.
    float cool=smoothstep(0.017,0.18,(max(plate.g,plate.b)-plate.r)/max(0.003,peak3(plate)));
    enamel=max(enamel,cool*smoothstep(0.139,0.479,chroma));
    float brass=smoothstep(0.21,0.57,plate.g/max(0.003,plate.r));
    brass*=smoothstep(0.0,0.25,(plate.r-plate.b)/max(0.003,peak3(plate)));
    enamel*=1.0-0.967*brass;
    vec3 berry=mix(gel(u_pal[1]),gel(u_pal[3]),0.053);
    vec3 coolGlass=minimum+berry*(luma709(plate)-minimum)/max(0.27,luma709(berry));
    vec3 colored=mix(jewel,dyed*luma709(plate)*1.93,0.477);
    colored=mix(colored,coolGlass,cool);
    vec3 tile=mix(plate,colored,enamel);
    float weather=carry(p*vec2(0.0027,0.0047)+u_seed.yw,vec2(-1.893,0.739),0.21);
    float sky=exp2(1.231*weather);
    float pass=bell((p.x-0.51*p.y-531.0-969.0*cos(t-0.91))/417.0);
    pass+=0.713*bell((p.x+0.331*p.y-1013.0-871.0*sin(t-0.17))/219.0);
    float bounce=(0.243+2.273*pass)*exp2(0.79*weather)+0.31*u_p.w*sky;
    vec3 body=tile*bounce;
    vec3 crystal=lead*(0.31+1.737*light+1.19*side)*u_p.x;
    vec3 c=mix(body,crystal,bezel);
    // A facet returns a bright glint only while the narrowest angle
    // of the source crosses it. Diffuse scatter spans several jewels.
    float sharp=bell((along-lamp)/0.073);
    float sparkle=bell((along+0.913*cos(t-0.17))/0.071);
    float high=max(0.0,luma709(plate)-0.631*luma709(broad));
    vec3 pearl=mix(vec3(1.0,0.911,0.81),gel(u_pal[3]),0.291);
    float flash=(5.33*sharp+2.53*sparkle)*u_p.x;
    c+=pearl*high*bezel*(0.43*u_p.x+flash);
    vec3 halo=stainedGlass(broad)*0.081+stainedGlass(farField)*0.131;
    c+=halo*(1.0-0.51*brass)*(0.27+sky*u_p.w)*(0.73+bezel*light*u_p.x);
    // Grazing light reveals fine ripples in the dark central sheet.
    float inner=bell((d+93.0)/113.0);
    float relief=max(0.0,plate.r-0.73*broad.r);
    float lines=brush(p*vec2(0.037,0.071)+u_seed.xw);
    float reflection=inner*u_p.w*(0.091+0.97*light+0.51*side);
    vec3 pane=gel(u_pal[1])*(0.0017+0.013*sky*u_p.w);
    pane+=pearl*(0.019+0.0091*lines+0.961*relief)*reflection;
    c=mix(c,c*0.43+pane,clear);
    float edge=smoothstep(0.131,0.47,abs(fn.x-0.5));
    float knee=0.119+0.317*edge+0.437*smoothstep(0.67,0.95,fn.y);
    vec3 diffuse=c/(1.0+luma709(c)/knee);
    // A narrow spectral return on the cut faces rides above the
    // diffusion shoulder. The much larger lozenges stay translucent.
    float tiny=bezel*smoothstep(0.047,0.411,high);
    return diffuse+pearl*tiny*(0.037+0.113*flash);
  }
`;
