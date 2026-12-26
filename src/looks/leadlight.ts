// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { MOVING_AIR } from './house-lights.js';
import { WINDOW_DYES } from './window-dyes.js';

// A single leaded panel. Meter transmitted light through the glass
// independently of the travelling reflection on the raised metal.
export const MOSAIC = STILL_LIFE + WINDOW_DYES + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.873,4.611,aspect);
    float scale=max(1.0,aspect*941.0/1672.0)*(1.0+(0.371-0.317*wide)*(u_p.y-0.75));
    float pixel=plateFootprint(scale);
    vec2 halfSize=vec2(aspect,1.0)*(470.5/scale);
    vec2 pivot=vec2(max(356.0,halfSize.x+19.0),470.5-262.5*wide);
    pivot.y=min(pivot.y,halfSize.y+19.0+43.0*wide);
    // Look obliquely along the panel on a panoramic stage.
    // Set the rosette at the receding end so that its outer
    // border fits without cropping or repeating the field.
    float yaw=0.481*smoothstep(3.71,5.17,aspect);
    pivot.y=max(pivot.y,halfSize.y*sqrt(1.0+yaw));
    pivot=clamp(pivot,halfSize,vec2(1672,941)-halfSize);
    float z=1.0+yaw*fn.x;
    vec2 film=vec2(fn.x*(1.0+yaw)/z,0.5+(fn.y-0.5)*sqrt(1.0+yaw)/z);
    vec2 p=camera(film,vec2(0.5),pivot,scale);
    pixel*=sqrt(1.0+yaw)/z;
    vec3 plate=negativeAt(p,pixel);
    vec3 fog=negativeAt(p,pixel+21.71);
    vec3 halo=negativeAt(p,pixel+81.0);
    vec2 flower=p-vec2(326,208);
    float r=length(flower);
    float medallion=1.0-smoothstep(141.0,181.0,r);
    float t=u_theta*max(1.0,u_osc);
    vec2 sun=vec2(cos(t-0.371),sin(t-0.371));
    float axis=dot(flower,vec2(0.863,0.509));
    float x=axis-513.0-749.0*sin(t+1.069)-51.0*sin(u_theta-0.973);
    float wave=bell(x/257.0)+0.69*bell((x+731.0)/115.0);
    float wind=carry(p*vec2(0.0037,0.0041)+u_seed.yw,vec2(1.131,-1.413),0.17);
    float sky=exp2(1.317*wind);
    float key=(0.373+3.171*wave)*sky*u_p.x;
    // Preserve the two families of dark tiles in the ground. The
    // cobalt and blue-green tesserae respond to different dyes.
    float blue=(plate.b-plate.g)/max(peak3(plate),0.009);
    float indigo=smoothstep(0.391,0.739,blue);
    vec3 pigment=mix(gel(u_pal[1]),gel(u_pal[2]),indigo);
    float clarity=smoothstep(0.117,0.673,abs(blue));
    vec3 hue=mix(stainedGlass(plate),pigment*(luma709(plate)*2.93),0.867*clarity);
    vec3 glass=mix(plate,hue,1.0-0.81*medallion);
    float reveal=smoothstep(0.013,0.061,luma709(plate));
    float gain=mix(2.03,0.91,reveal);
    gain*=0.813+0.79*clarity;
    float petal=bell((dot(flower,sun)-73.1)/61.3);
    float rosette=0.63+0.813*petal+0.417*sin(t-0.31)+0.617*wave;
    vec3 light=glass*gain*mix(key,rosette*u_p.x,medallion);
    // Only locally raised, bright highlights respond to the narrow
    // specular source. Let the hammered lead catch it in fragments.
    float offset=1.63+3.17*u_p.w+0.37*pixel;
    float shallow=luma709(negativeAt(p+sun*offset,pixel));
    float deep=luma709(negativeAt(p-sun*offset,pixel));
    float rim=max(0.0,luma709(plate)-0.5*(shallow+deep));
    float tooth=abs(shallow-deep);
    float glint=bell((r-371.0-317.0*sin(t+0.79))/73.13);
    float facet=brush(p*0.0171+u_seed.xw)+0.714*sin(t-0.31);
    float flash=(glint+wave)*bell(4.39*facet)*u_p.z;
    vec3 pearl=mix(gel(u_pal[3]),vec3(1.0,0.897,0.69),0.49);
    light+=pearl*(rim+0.19*tooth)*(0.193+2.71*flash+0.413*wave)*key;
    vec3 diffuse=stainedGlass(fog)*0.181+stainedGlass(halo)*0.117;
    light+=diffuse*(0.067+1.17*u_p.w)*key;
    light+=gel(u_pal[1])*(0.0007+0.0017*sky);
    float side=smoothstep(0.157,0.47,abs(fn.x-0.5));
    float edge=smoothstep(0.189,0.461,abs(fn.y-0.5));
    float knee=0.117+0.313*side+0.341*edge;
    knee*=0.717-0.173*wide;
    float y=luma709(light)/knee;
    return light/mix(1.0+y,sqrt(1.0+y*y),0.51)+pearl*flash*min(0.231,rim)*0.271;
  }
`;
