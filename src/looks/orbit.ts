// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { ORBITAL_LENS } from './orbital-optics.js';

export const ORBITAL_DAWN = ORBITAL_LENS + glsl`
  // Project the weather chart on two shells above a spherical ocean.
  // The optical footprint lengthens rapidly at grazing angles.
  // Take three samples along the elongated meridian. Blurring both
  // axes equally at the horizon wipes out the narrow sunlit cloud tops.
  float weatherMap(vec3 n,float pixel,float angle,float zoom,float front) {
    float longitude=atan(n.x,n.y)*zoom+angle+0.117*sin(u_seed.x);
    float latitude=atan(n.z,length(n.xy))*zoom;
    // Offset successive fronts in both axes so a coastline cannot
    // dissolve into a second exposure of itself a few pixels away.
    longitude*=1.0-2.0*front;
    float lat=latitude+0.237*front;
    float excess=max(0.0,abs(longitude)-1.137);
    float x=longitude-sign(longitude)*excess*excess/(0.511+excess);
    vec2 position=vec2(836.0+487.0*x,31.0+741.0*lat);
    float span=741.0*pixel*zoom/max(0.067,n.z);
    float footprint=max(487.0*pixel*zoom,span*0.391);
    vec2 stepY=vec2(0.0,span*0.317);
    return 0.437*negativeAt(position,footprint).r
          +0.2815*(negativeAt(position-stepY,footprint).r+negativeAt(position+stepY,footprint).r);
  }
  float overcast(vec3 n,float pixel,vec2 angle,float amount,float zoom) {
    // Exchange the banks locally as clouds form and dissipate. At the
    // angular wrap the incoming bank has exactly zero contribution.
    float shift=0.273*billow(n.xz*zoom*6.37+u_seed.wz);
    float w=smoothstep(0.131,0.869,amount+shift*amount*(1.0-amount)*3.91);
    if(w<=0.0) return weatherMap(n,pixel,angle.x,zoom,0.0);
    if(w>=1.0) return weatherMap(n,pixel,angle.y,zoom,1.0);
    float first=weatherMap(n,pixel,angle.x,zoom,0.0);
    float second=weatherMap(n,pixel,angle.y,zoom,1.0);
    float mixLight=mix(first,second,w);
    float edge=mixLight-0.153;
    return clamp(mixLight+0.771*edge*w*(1.0-w),0.0,1.0);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float r=u_p.y*max(1.0,pow(aspect/2.11,1.731));
    float t=lightPhase();
    float span=min(1.0,lightTravel(1.0));
    vec2 age=fract(vec2(0.5,0.0)+t/TAU)-0.5;
    vec2 angle=-0.141*age*lightTravel(1.0);
    float amount=0.5-0.5*cos(t);
    float elevation=0.47+0.327*swingAt(-1.17,t,span);
    float wide=smoothstep(0.53,1.93,aspect);
    float roll=u_p.x*(0.53-0.073*wide)*sqrt(1.379/r);
    float drop=mix(0.339,0.197,smoothstep(0.57,1.519,aspect));
    vec2 center=vec2(-r*sin(roll),-r*cos(roll)-drop);
    // The solar position control covers the portion of the limb visible
    // in this aperture, including steep tilt on tall and narrow displays.
    float cap=-0.411-center.y;
    float reach=sqrt(max(0.001,r*r-cap*cap));
    float lo=max(-0.411*aspect,center.x-reach);
    float hi=min( 0.411*aspect,center.x+reach);
    float horizontal=mix(lo,hi,(u_p.z+0.41)/0.82)-center.x;
    vec2 axis=vec2(horizontal,sqrt(max(0.001,r*r-horizontal*horizontal)))/r;
    vec2 sun=center+(r+0.0017+0.0131*elevation)*axis;
    vec2 ray=p-sun;
    float distanceSun=length(ray);
    vec2 q=p-center;
    float height=length(q)-r;
    float aa=opticalPixel();
    float gain=u_p.w*mix(0.681,1.0,wide);
    vec3 indigo=gel(u_pal[1]),aqua=gel(u_pal[2]),fire=gel(u_pal[3]);
    vec3 midnight=mix(vec3(0.083,0.277,0.719),indigo,0.47);
    vec3 horizon=mix(vec3(0.089,0.571,1.0),aqua,0.357);
    vec3 heat=mix(vec3(1.0,0.467,0.167),fire,0.339);
    vec3 white=mix(vec3(1.0,0.953,0.879),fire,0.137);
    vec2 view=skyPosition(fn);
    vec3 deep=deepField(view,midnight,indigo)+0.0063*midnight;
    vec3 stars=vacuumStars(view,17.28,31.49,0.247+0.447*u_complexity,white);
    stars+=0.637*vacuumStars(view,51.13,2.97,0.179+0.423*u_complexity,horizon);
    deep+=stars*smoothstep(0.023,0.239,height)*smoothstep(0.097,0.381,distanceSun);
    vec3 c=deep;
    vec3 normal=vec3(q/r,0.0);
    float fall=exp(-3.91*distanceSun);
    if(height<aa){
      normal.z=sqrt(max(0.0,1.0-dot(normal.xy,normal.xy)));
      vec3 light=normalize(vec3(axis*(0.371+0.051*elevation),-1.0));
      float cosine=dot(normal,light);
      float diffuse=max(0.0,cosine);
      float mirror=max(0.0,dot(normal,normalize(light+vec3(0,0,1))));
      float glint=pow(mirror,291.0);
      // Sunlight reaches the upper cloud deck before the sea beneath it.
      vec3 top=vec3(q/(r+0.0097),0.0);
      top.z=sqrt(max(0.0,1.0-dot(top.xy,top.xy)));
      float pixel=filmPixel()/r;
      float zoom=clamp(sqrt(r/1.89),1.0,2.73);
      float density=overcast(top,pixel,angle,amount,zoom);
      float cloud=pow(max(0.0,density),0.719);
      // Trace the ray from the ocean towards the sun until it reaches
      // the cloud layer. The surface in shadow lies behind that cloud.
      float shell=1.0+0.0097/r;
      float distanceCloud=sqrt(cosine*cosine+shell*shell-1.0)-cosine;
      vec3 cloudPoint=(normal+distanceCloud*light)/shell;
      float shadow=0.0;
      if(diffuse>0.0) {
        float opaque=overcast(cloudPoint,pixel,angle,amount,zoom);
        shadow=smoothstep(0.037,0.391,opaque)*smoothstep(0.0,0.039,diffuse);
      }
      float sunrise=smoothstep(-0.129,0.173,cosine);
      float scatter=exp(-2.53*normal.z);
      vec3 water=midnight*(0.0071+0.043*scatter+0.111*diffuse);
      water+=horizon*(0.071*diffuse+0.049*scatter*fall);
      water+=mix(heat,white,0.27)*glint*(0.191+0.671*fall);
      water*=1.0-shadow*0.57;
      float highLight=max(0.0,cosine+0.039);
      vec3 ice=mix(midnight,heat,sunrise*0.847)*0.067;
      ice+=mix(heat,white,smoothstep(0.013,0.331,highLight))*highLight*1.391;
      ice+=horizon*0.113*scatter;
      vec3 body=mix(water,ice,cloud);
      float surface=1.0-smoothstep(-0.73*aa,0.73*aa,height);
      c=mix(c,body,surface);
    }
    // An outer blue layer above a much thinner amber line, each
    // integrated over a pixel footprint for small preview screens.
    float scale=0.0061*sqrt(min(3.6,r));
    float airDepth=exp(-abs(height)/scale);
    float rim=bell(height/(0.00163+aa))*0.00163/(0.00163+aa);
    float under=smoothstep(-0.033,0.007,height);
    float atmosphere=(0.171+0.237*under)*airDepth+0.111*exp(-abs(height)/0.031);
    c+=horizon*atmosphere*(0.481+1.013*fall)*mix(0.691,1.0,wide);
    c+=mix(horizon,heat,fall)*(0.119+0.719*fall)*rim;
    float power=gain*(0.543+0.457*elevation);
    float visible=smoothstep(-0.0073,0.0091,length(sun-center)-r);
    vec3 dawn=heat*(0.049*fall+0.319*exp(-23.71*distanceSun));
    c+=dawn*power*(0.517+0.483*under);
    c+=glintAt(ray,0.00321,white)*power*visible;
    // A small amount of light spreads along the upper atmosphere.
    float azimuth=dot(ray,vec2(-axis.y,axis.x));
    c+=heat*power*under*airDepth*0.473*bell(azimuth/0.119);
    c+=0.33*u_pal[0]+vec3(0.00063,0.00097,0.0023);
    float knee=0.159+0.737*exp(-distanceSun/0.073);
    return c*inversesqrt(1.0+pow(luma709(c)/knee,2.0));
  }
`;
