// SPDX-License-Identifier: Apache-2.0
import { STARS } from './cosmos.js';
import { LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

const EVERGREEN = STARS + glsl`
  vec2 clearing(){
    return vec2(u_p.x*u_resolution.x/u_resolution.y,0.142+0.028*sin(TAU*drift()+u_seed.y));
  }
  // Grow a trunk from its root, taper it towards the crown. Branches
  // inherit a tree's lean and move as one with the trunk in parallax.
  vec2 treeLine(vec2 p,float pitch,float layer,float base){
    float t=TAU*drift();
    float x=p.x*pitch+8.78*layer+u_seed.w;
    vec2 h=hash22(vec2(floor(x),layer)+u_seed.yz);
    float height=p.y-base+0.061*h.x;
    float trunk=fract(x)-0.5+(h.x-0.5)*0.54;
    trunk+=height*(h.y-0.5)*0.19+0.027*height*height*sin(t+4.8*h.y);
    float width=(0.033+0.096*h.y)*(1.09-clamp(height,0.0,1.0)*0.37);
    float foot=0.34*width*exp(-33.7*abs(height));
    float bark=brush(vec2(trunk*30.4,height*1.91)+h*23.71);
    float d=abs(trunk)-width-foot-0.007*bark;
    float limb=height+0.69*abs(trunk)/pitch;
    vec2 needles=vec2(trunk,limb*pitch)+3.11*h;
    float shoots=brush(needles*vec2(4.31,11.41)+vec2(0.051*sin(t),0));
    float tips=brush(needles*vec2(23.3,48.5)+0.117*orbit(t));
    float crown=clamp(5.03*(height-0.27-0.48*h.y),0.0,1.0);
    float tier=0.39+0.51*cos((limb+0.035*shoots)*(37.46+9.81*h.x));
    float bough=width+crown*(0.103+0.17*tier+0.13*shoots+0.077*tips)-abs(trunk);
    float aa=0.65*pitch/u_resolution.y;
    float silhouette=smoothstep(-aa,aa,max(-d,bough))*smoothstep(-0.021,0.01,height);
    silhouette*=1.0-smoothstep(0.418,0.5,abs(fract(x)-0.5));
    float side=sign(clearing().x-p.x);
    float light=bell((trunk-side*width)*37.3)*(0.73+0.32*bark);
    light+=0.21*step(0.0,d)*crown*(0.53+0.44*tips);
    return vec2(silhouette,light);
  }
  float clearingFloor(vec2 p,float k){
    return -0.147-0.058*k+0.064*sin(2.4*p.x+1.77*k+u_seed.w)+0.087*abs(p.x);
  }
`;

// The empty space between the trees is the source for the shaft pass.
// The shadows therefore belong to the same forest that the camera sees.
export const CEDARS = EVERGREEN + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 sun=clearing();
    vec2 wind=reach()*orbit(u_theta*max(u_wind,u_osc));
    vec2 ray=p-sun;
    float fog=stream(p*vec2(2.43,5.19)+u_seed.xy,vec2(1.16,0.21),drift()+0.19);
    float shaft=exp2(1.19*fog);
    float light=exp(-3.17*length(ray));
    vec3 forest=gel(u_pal[1]),gold=gel(u_pal[2]),day=gel(u_pal[3]);
    vec3 c=u_pal[0]+forest*0.11*shaft;
    c+=day*(0.023*shaft+1.54*light*shaft)+gold*0.21*bell((p.y+0.13)*4.7);
    for(int i=0;i<5;i++){
      float k=float(i),z=k/4.0;
      vec2 q=p+vec2(1.19*k,0.0)+u_p.z*(0.011+z*z*0.062)*wind;
      float floorY=clearingFloor(p,k);
      vec2 tree=treeLine(q,mix(22.4,4.38,sqrt(z))*u_p.y,k,floorY);
      float gap=length(ray*vec2(1.83,0.74));
      float clearingMask=smoothstep(0.006,0.049+0.022*z,gap);
      float ground=1.0-smoothstep(floorY-0.03,floorY,p.y+0.012*fog);
      float block=max(tree.x*clearingMask,ground);
      vec3 bark=forest*(0.022+0.061*(1.0-z))*shaft;
      bark+=gold*light*(0.013+0.18*tree.y);
      bark+=day*light*(0.16+0.101*shaft)*(1.0-z);
      c=mix(c,bark,block);
      c+=day*(1.0-z)*0.016*light*shaft;
    }
    c+=day*(1.24*exp(-length(ray)*23.75)+3.67*spot(ray*54.1));
    return wfPackRadiance(c);
  }
`;

export const SUNLIT_GROVE = EVERGREEN + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 ray=clearing()-p;
    vec2 stepUV=ray*vec2(u_resolution.y/u_resolution.x,1.0);
    float d=length(ray);
    float jitter=clamp(0.5+grainField(p,691.0),0.0,1.0);
    vec3 shafts=vec3(0);
    for(int i=0;i<16;i++){
      float k=(float(i)+jitter)*0.0625;
      shafts+=wfUnpackRadiance(texture(u_lightField,fn+stepUV*(0.91*k)).rgb)*(0.37+0.62*k);
    }
    float glow=exp(-1.85*d);
    vec3 c=wfUnpackRadiance(texture(u_lightField,fn).rgb);
    vec3 bark=gel(u_pal[1]),amber=gel(u_pal[2]),day=gel(u_pal[3]);
    float cloud=brush(p*vec2(7.29,10.2)+u_seed.zy+0.19*orbit(t));
    // A high crown intercepts the last bank of light. Its shadow
    // projects along the same ray as the shafts through the nearer trees.
    vec2 axis=ray/max(0.0001,d);
    float shutter=brush(6.87*axis+u_seed.zw+0.22*orbit(t));
    shutter+=0.33*brush(axis*21.7+u_seed.wz+0.37*orbit(t));
    float gap=smoothstep(-0.62,0.69,shutter);
    float opening=gap*smoothstep(0.27,0.99,dot(axis,vec2(0.62,0.7846)));
    opening*=smoothstep(0.047,0.21,d);
    float raking=0.59+0.96*opening;
    c+=shafts*0.074*u_p.w*(0.61+0.49*cloud)*glow*raking;
    c+=day*(0.075+0.144*opening)*glow*u_p.w*(0.74+0.42*cloud);
    c+=day*(1.54*starburst(ray,0.218,-0.14)+0.56*exp(-12.73*d));
    c+=mix(day,vec3(1.0),0.71)*3.61*spot(ray*74.3);
    vec2 q=p+u_p.z*0.124*orbit(u_theta*max(u_wind,u_osc))*reach();
    float floorY=clearingFloor(q,4.75);
    vec2 foreground=treeLine(q,2.69*u_p.y,5.71,floorY);
    float ground=1.0-smoothstep(floorY-0.057,floorY+0.007,q.y+0.021*cloud);
    float bush=0.067*billow(q*vec2(8.76,17.3)+u_seed.xy);
    float leaf=1.0-smoothstep(floorY-0.037,floorY,q.y+bush);
    float vignette=smoothstep(0.22,0.93,length(ray*vec2(1.6,1.0)));
    float cover=max(foreground.x*vignette,max(leaf,ground));
    vec3 moss=bark*0.014*(0.83+0.49*cloud)+u_pal[0]*0.39;
    moss+=amber*0.054*glow*foreground.y;
    c=mix(c,moss,cover*0.94);
    c+=stars(p+0.079*orbit(t),18.3,4.13,t,0.25+0.36*u_complexity,0.49,day)*(0.36+glow);
    // Keep the silhouettes cool and the tight shaft highlights on a
    // separate response from the diffuse light reflected by the trees.
    vec3 sun=day*(0.82*spot(ray*81.0)+0.38*exp(-29.0*d));
    vec3 rays=day*opening*glow*(0.092+0.16*gap)*u_p.w;
    float visible=1.0-cover*0.94;
    float portrait=1.0-smoothstep(0.55,1.62,u_resolution.x/u_resolution.y);
    vec3 reflected=exposeLight(c*0.49+0.37*rays*visible,fn);
    float gain=0.93-0.19*portrait;
    return reflected*gain+(sun+0.181*rays)*visible;
  }
`;
