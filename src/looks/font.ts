// SPDX-License-Identifier: Apache-2.0
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { glsl } from './shared.js';

// Water in a shallow limestone bowl. In plan view the waterline is
// circular. Each wave contributes to both the surface normal and the
// change of ray direction across a small parcel of the surface.
export const BAPTISM = STILL_LIFE + FINE_DUST + glsl`
  struct Surface {
    vec2 tilt;
    float focus;
  };
  Surface smallBasin(vec2 point,float pixel,float depth) {
    vec2 slope=vec2(0);
    vec3 curvature=vec3(0);
    float span=u_loopSec*u_speed;
    float size=1.0/u_p.y;
    float draft=0.37*sin(u_theta+0.151*u_seed.y);
    // Curved trains arriving from nearby points on the bowl break
    // up the longer, almost planar waves that cross its centre.
    for(int i=0;i<11;i++) {
      float k=float(i);
      vec2 rn=hash22(vec2(0.317*k+0.71,k)+u_seed.zy);
      float frequency=(0.731+0.309*k+0.104*k*k+0.289*rn.y)*size;
      float wavenumber=TAU*frequency;
      vec2 axis=vec2(cos(2.37*k+rn.x),sin(2.37*k+rn.x));
      vec2 incident=point+(1.079+0.631*rn.y)*axis;
      float path=length(incident);
      axis=incident/max(path,0.001);
      float phase=wavenumber*path+TAU*rn.y;
      float harmonic=max(1.0,floor(span*0.287*sqrt(frequency)+0.5));
      phase-=u_theta*harmonic+draft;
      // The reflected train returns across the incoming one. High
      // frequencies vanish continuously as the footprint widens.
      float resolved=1.0-smoothstep(0.19,0.541,pixel*frequency);
      float reflected=phase+2.0*(u_theta*harmonic+draft)+3.113*rn.x;
      float height=sin(phase)+0.271*sin(reflected);
      float gradient=cos(phase)+0.271*cos(reflected);
      float amplitude=resolved*(0.0129+0.0063*rn.y)/(1.0+0.069*k*k);
      slope+=amplitude*axis*gradient;
      vec3 radial=vec3(axis.x*axis.x,axis.y*axis.y,axis.x*axis.y);
      curvature-=amplitude*wavenumber*height*radial;
      curvature+=amplitude*gradient*(vec3(1.0,1.0,0.0)-radial)/max(0.01,path);
    }
    // Project a refracted pencil of rays down to the limestone. Its
    // footprint is the determinant of the two-dimensional ray map.
    vec3 lens=vec3(1.0,1.0,0.0)-curvature*depth*1.639;
    float footprint=abs(lens.x*lens.y-lens.z*lens.z);
    float blur=0.137+0.709*min(1.0,pixel*10.37);
    float flux=inversesqrt(blur*blur+footprint*footprint);
    return Surface(slope,flux);
  }

  vec3 fontWater(vec2 p,vec2 q,float aa,vec3 mineral,vec3 sky,float light,float narrow) {
    float edge=1.0-length(q);
    float depth=smoothstep(0.0,0.173,edge);
    float pixel=aa/163.0;
    Surface water=smallBasin(q,pixel,depth);
    vec2 slope=water.tilt*smoothstep(0.0,0.087,edge);
    vec3 normal=normalize(vec3(-slope,1.0));
    vec3 look=normalize(vec3(0.131*q.x,0.968,0.251+0.057*q.y));
    vec3 reflected=reflect(-look,normal);
    float view=clamp(dot(look,normal),0.0,1.0);
    float fresnel=0.021+0.979*pow(1.0-view,5.0);
    // The window in the far wall reflects only in the glassy surface.
    // Limit the footprint to the water so no stone bleeds into the image.
    vec2 offset=vec2(reflected.x+look.x,reflected.z-look.z)*vec2(1387.0,337.0);
    float run=163.0*edge;
    offset*=min(1.0,0.731*max(0.0,run)/max(0.01,length(offset)));
    vec2 where=p+offset;
    vec2 uv=where/vec2(textureSize(u_material,0));
    float detail=max(aa,1.073);
    vec3 room=textureLod(u_material,uv,log2(max(1.0,detail))).rgb;
    float window=smoothstep(0.0097,0.083,room.b-0.97*room.r);
    float sill=bell((where.y-585.0)/164.0);
    vec3 silver=mix(sky,vec3(0.873,0.961,1.0),0.71);
    float strength=0.113+1.471*u_p.z;
    float glass=window*light*fresnel*strength;
    vec3 pool=mineral*(0.011+0.014*depth);
    pool+=room*(1.19+1.317*strength)*fresnel;
    pool+=silver*glass*(0.29+0.413*sill);
    // The shaft from above reaches the basin at an angle. Focused
    // light falls on submerged limestone, not on the raised outer rim.
    float patchLight=spot((q-vec2(-0.397+0.516*narrow,-0.013))*vec2(2.61,1.691));
    float irradiance=(0.011+0.043*patchLight)*max(0.0,water.focus-0.431);
    float energy=light*depth*(1.0-fresnel)*u_p.x;
    pool+=mix(mineral,sky,0.419)*energy*irradiance;
    pool+=silver*energy*0.041*max(0.0,water.focus-1.877)*patchLight;
    float meniscus=bell((edge-0.031)/(0.011+pixel));
    return pool+silver*glass*meniscus*0.51;
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float narrow=1.0-smoothstep(0.617,1.611,aspect);
    float wide=smoothstep(1.87,4.61,aspect);
    float zoom=1.027+0.31*wide+0.071*narrow;
    float aa=detailFootprint(zoom);
    vec2 p=camera(fn,vec2(1.0,0.331+0.071*wide-0.103*narrow),vec2(1671,616),zoom);
    vec2 q=(p-vec2(1246.0,615.7))/vec2(651.7,163.7);
    // The nearer lip is higher on the left. Its measured rise is
    // eleven source pixels, tapering away toward the centre.
    float rise=10.91*(1.0-smoothstep(641.0,1163.0,p.x));
    q.y+=rise*smoothstep(-0.019,0.137,q.y)/163.7;
    float edge=163.7*(1.0-length(q));
    vec3 stone=roomAt(p,plateFootprint(zoom),vec3(0.367,0.493,0.613),WALL_LEFT);
    vec3 wall=mix(vec3(0.317,0.437,0.593),gel(u_pal[1]),0.137);
    vec3 sky=mix(vec3(0.341,0.673,0.871),gel(u_pal[3]),0.217);
    vec3 mineral=mix(vec3(0.061,0.271,0.347),gel(u_pal[2]),0.227);
    float rate=max(1.0,u_wind);
    float travel=1.0-exp(-0.143*u_loopSec*u_speed/rate);
    vec2 film=p/941.0;
    float wind=stream(film*vec2(2.371,1.431)+u_seed.xy,vec2(1.27,-0.643)*travel,u_phase*rate);
    float light=0.561+0.547*smoothstep(-0.517,0.631,wind);
    float glow=bell((p.x-1481.0)/217.0);
    vec3 c=roomLight(stone,0.267)*(0.423+0.57*light);
    c+=sky*light*glow*stone.b*(0.21+0.749*u_p.z);
    if(edge>0.0) {
      // Only the waterline can contain the rough stone. A bright
      // reflection inside the basin belongs to the moving surface.
      float rim=(1.0-smoothstep(2.0,9.0+aa,edge))*smoothstep(0.037,0.099,luma709(stone));
      vec3 pool=fontWater(p,q,aa,mineral,sky,light,narrow);
      float weight=smoothstep(0.0,2.97+aa,edge)*(1.0-rim);
      c=mix(c,pool,weight);
    }
    // A faint moving return grazes the pillar above the stone lip.
    if(p.y<447.0 && p.x>1037.0){
      float returnLight=smallBasin(film*2.47,aa/87.0,0.71).focus;
      float haze=1.0-smoothstep(351.0,447.0,p.y);
      c+=sky*min(2.27,returnLight)*glow*haze*light*u_p.z*stone.b*0.197*smoothstep(1037.0,1257.0,p.x);
    }
    c+=wall*(0.0037+0.0031*wind);
    float dust=fineDust(film,u_theta*rate,aa/941.0);
    c+=sky*dust*light*(0.031+0.189*glow)*(1.0-smoothstep(397.0,523.0,p.y));
    float y=luma709(c);
    float knee=0.143+0.19*(1.0-narrow)+0.49*smoothstep(0.68,0.97,fn.x);
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
