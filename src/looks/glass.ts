// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// A shared moving set of softboxes, flags and strips. The glass passes sample
// it at different angles. The empty border lets a bent ray travel past frame.
export const STUDIO_LIGHT = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn)*1.62;
    float t=u_theta*max(u_wind,u_osc);
    vec2 m=orbit(t)*min(u_R,1.4);
    vec2 q=turn(0.46+0.065*sin(t))*(p-0.13*m);
    float a=sin(u_seed.x+0.6)*0.13;
    float b=sin(2.0*t+u_seed.w)*0.135;
    float flag=q.x+0.35*q.y+0.14*sin(t+1.65*q.y);
    vec3 body=gel(u_pal[1]), key=gel(u_pal[2]);
    vec3 c=u_pal[0]+0.008*body;
    c+=body*0.29*spot((q-vec2(-0.54+a,0.32+b))*vec2(1.6,2.5));
    c+=key*0.38*spot((q-vec2(0.51+b,-0.27+a))*vec2(1.6,3.4));
    c+=key*0.18*spot((q+vec2(0.75+b,0.49))*vec2(1.25,3.1));
    c*=0.18+0.82*smoothstep(-0.45,0.15,abs(flag)-0.31);
    float beam=q.y-0.14*q.x-0.06*sin(2.0*p.x+t);
    float box=bell((beam-0.33-a)*15.0)*bell((q.x+0.59+b)*1.7);
    float blade=bell((beam+0.41+b)*30.0)*bell((q.x-0.42)*2.35);
    c+=mix(body,u_pal[3],0.68)*box*0.84;
    c+=mix(key,u_pal[3],0.61)*blade*1.36;
    c+=body*bell((flag+0.68-b)*9.0)*0.18;
    c+=key*bell((flag-0.61+a)*18.0)*0.21;
    return wfPackRadiance(c);
  }
`;

export const GLASS = RADIANCE + glsl`
  vec3 lamp(vec2 p){
    return wfUnpackRadiance(texture(u_lightField,0.5+p*vec2(u_resolution.y/u_resolution.x,1)/1.62).rgb);
  }
  // Sample the near and far ends of the spectral spread. The tint of the
  // split follows the selected palette, including fully neutral palettes.
  vec3 splitRay(vec2 p,vec2 delta){
    vec3 cold=lamp(p-delta),warm=lamp(p+delta);
    vec3 difference=gel(u_pal[2])-gel(u_pal[1]);
    return 0.46*lamp(p)+0.27*(cold+warm+0.85*difference*(warm-cold));
  }
  vec3 glassLight(vec3 c,vec2 fn){
    // Glass transmits the key through the entire pane. Vary the angle of
    // incidence very gently and compress only bright softbox reflections.
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),fn.x);
    c=balanceGel(c,tint,fn)*(0.63+0.23*dot(fn-0.5,vec2(-0.61,0.79)));
    float y=luma709(c)/0.149;
    return c*(1.0+0.096*y)/sqrt(1.0+y*y);
  }
`;

export const REEDED = GLASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float tilt=-0.115+0.036*sin(t+u_seed.y);
    mat2 rot=turn(tilt);
    vec2 q=rot*p;
    float count=u_p.x*(0.32+0.35*u_complexity);
    float offset=q.x*count+0.15*sin(t)+fract(u_seed.z);
    float x=2.0*fract(offset)-1.0;
    float aa=min(0.31,count*opticalPixel());
    float grain=grainField(p,360.0);
    vec3 normal=normalize(vec3(x,0.015*grain,sqrt(max(0.003,1.0-x*x))));
    vec3 ray=refract(vec3(0,0,-1),normal,1.0/1.51);
    vec2 delta=(ray.xy/min(-0.3,ray.z))*rot;
    vec2 bend=p-0.23*u_p.y*delta;
    // Diffusion widens in two axes as the surface is sandblasted.
    // Fine grain alone disappears at preview and distant wall sizes.
    float scatter=u_p.z*u_p.z;
    float frost=(0.012*u_p.z+0.078*scatter)*(0.74+0.68*abs(x));
    vec3 c=splitRay(bend+frost*grain,0.021*u_p.y*delta);
    vec2 span=frost*vec2(1.06,0.52);
    vec2 crossSpan=vec2(-span.y,span.x);
    vec3 soft=(lamp(bend+span)+lamp(bend-span)+lamp(bend+crossSpan)+lamp(bend-crossSpan))*0.25;
    c=mix(c,soft,0.41*u_p.z+0.36*scatter);
    float fresnel=0.034+0.88*pow(1.0-normal.z,3.0);
    vec3 reflection=lamp(p*vec2(-1,1)+vec2(-0.45*x,0.14*x));
    c=mix(c,reflection,fresnel);
    float ridge=1.0-smoothstep(0.82-aa,1.0+aa,abs(x));
    float bevel=bell((x+0.77)/(0.047+aa))*0.056/(0.056+aa);
    float glint=bell((x-0.32-0.21*sin(4.0*q.y+t))/(0.14+aa));
    float v=0.32+0.68*bell(4.5*(q.y-0.22*sin(3.0*q.x-t)));
    c*=0.38+0.62*ridge;
    c+=u_p.w*(0.18+1.8*reflection)*u_pal[3]*(bevel+0.42*glint)*v;
    c+=0.025*gel(u_pal[1])*ridge;
    c=mix(c,soft*0.79+u_pal[3]*0.073,0.72*scatter);
    return glassLight(c*(0.79+grain*0.37*u_p.z),fn);
  }
`;

export const SPECTRAL_FOLD = GLASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=reach()*orbit(t);
    vec2 q=turn(u_p.x+0.04*sin(t))*(p-0.03*m);
    vec3 c=0.45*lamp(p)+0.54*u_pal[0];
    float pixel=0.72/u_resolution.y;
    for(int i=0;i<5;i++){
      float k=float(i);
      float flip=mod(k,2.0)*2.0-1.0;
      float tilt=flip*(0.16+0.31*k)+0.032*sin(k+t)+0.064*sin(u_seed.z+k);
      vec2 axis=vec2(cos(tilt),sin(tilt)), along=vec2(-axis.y,axis.x);
      float offset=(0.09+0.065*k)*flip+0.04*cos(u_seed.x+k)+0.033*sin(k+t);
      float plane=dot(q,axis)-offset;
      float arc=dot(q,along);
      float bevel=u_p.y*(0.75+0.55*fract(0.61*k+0.17));
      // Truncate a thick half-space against a second cut. Each face has
      // its own normal, transmission angle and projected softbox.
      vec2 cut=normalize(axis*(0.12+0.45*u_complexity)-along*flip);
      float top=dot(q,cut)+0.33+0.13*sin(t+k);
      float d=min(plane*flip,top);
      float w=pixel+0.00025+0.0017*max(0.0,2.0-k);
      float face=smoothstep(-w,w,d);
      float rim=1.0-smoothstep(bevel-w,bevel+w,d);
      vec2 edge=mix(axis*flip,cut,smoothstep(-w,w,plane*flip-top));
      vec2 n=axis*(0.048*plane+0.18*flip)-edge*0.42*rim;
      vec2 bent=0.86*p+u_p.z*n+0.075*m;
      vec3 transmission=splitRay(bent,u_p.w*(0.24*n+0.006*along));
      vec3 reflection=lamp(p-2.0*plane*axis+0.24*along+0.04*m.yx);
      vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.47*flip);
      vec3 plate=transmission*(0.60+0.64*rim)+reflection*(0.095+0.31*rim);
      plate*=mix(vec3(1.0),tint,0.32);
      float streak=bell((arc+0.41*sin(2.71*k+t))*4.1);
      float line=bell((d-bevel)/(w+0.00065))+0.86*bell(d/(w+0.001));
      float caustic=bell((d-1.45*bevel)/(0.008+w))+0.42*exp(-18.0*abs(d));
      plate+=tint*(0.012+0.41*streak*caustic);
      c*=1.0-0.62*exp(-22.0*abs(d+0.004));
      c=mix(c,plate,face*(0.76+0.17*rim));
      c+=mix(tint,u_pal[3],0.70)*line*(0.08+1.85*streak)*0.003/(w+0.002);
    }
    return glassLight(c,fn);
  }
`;

export const DICHROIC = GLASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(u_p.x+0.045*sin(t))*p;
    vec3 c=u_pal[0]+0.56*lamp(p);
    float aa=1.1/u_resolution.y;
    for(int i=0;i<5;i++){
      float k=float(i);
      vec2 dir=vec2(cos(0.145*k),sin(0.145*k));
      float z=0.043*sin(u_seed.y+k)+0.065*cos(t+k);
      float x=dot(q,dir)+(k-2.0)*(0.385-0.14*u_complexity)+z;
      float dist=0.194-abs(x);
      float w=aa+u_p.y*(0.006+0.039*abs(k-2.0));
      float mask=smoothstep(-w,w,dist);
      float facing=0.5+0.5*sin(3.4*k+q.y*2.3+t+u_seed.y);
      vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),facing);
      vec2 ray=p+dir*(x*0.72+0.14*cos(k*7.1))+0.11*orbit(t)*min(1.2,u_R);
      vec3 light=splitRay(ray,u_p.w*dir*0.045);
      vec3 film=light*mix(vec3(1),0.22+tint,0.62*u_p.w);
      film+=tint*(0.024+0.165*bell((x-0.162)/(0.038+w)));
      float shine=bell((dist-0.014)/(w+0.0015))+0.68*bell(dist/(w+0.002));
      c=mix(c,film,mask*0.87);
      c+=u_p.z*mix(tint,u_pal[3],0.53)*shine*(0.19+1.2*facing)*0.004/(w+0.004);
    }
    return glassLight(c,fn);
  }
`;

// A frosted face is lit by a broad cone of rays. A short equal-area spiral
// estimates the cone over the moving softbox field. No frame history needed.
export const ACRYLIC = GLASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),pitch=u_p.y*(0.54+0.3*u_complexity);
    float angle=u_p.z+0.11*sin(t+u_seed.y);
    vec2 q=turn(angle)*p;
    float cell=q.x*pitch+0.21*sin(t)+fract(u_seed.y);
    float blade=floor(cell);
    float v=fract(cell);
    float d=min(v,1.0-v);
    float h=hash12(vec2(blade,u_seed.x));
    float aa=0.78*pitch/u_resolution.y;
    float wobble=sin(t+4.5*h);
    float grain=grainField(p,750.0);
    float blur=u_p.x*(0.38+0.52*h+0.38*d);
    vec2 shift=vec2(0.078*(h-0.5)+0.026*wobble,0.33*(h-0.5)+0.078*wobble);
    vec2 from=turn(-angle)*(q+shift)+grain*blur*0.22;
    float edge=1.0-smoothstep(0.0,0.081,d);
    float bevel=bell((v-0.017)/(0.009+aa));
    from+=turn(-angle)*vec2(0.12*edge*(v-0.5),0);
    vec2 dir=vec2(0.35,0);
    vec3 c=lamp(from);
    for(int i=1;i<=14;i++){
      dir=mat2(-0.73737,0.67549,-0.67549,-0.73737)*dir;
      c+=lamp(from+dir*sqrt(float(i))*blur);
    }
    c*=1.0/15.0;
    vec3 under=lamp(p);
    vec3 color=mix(c,under,0.22*edge);
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),h);
    float glint=bell((q.y+0.47*wobble)*3.9);
    color+=tint*(0.024+0.047*glint)*u_p.w;
    color*=0.99-0.54*bell((1.0-v)*12.8);
    color+=mix(tint,u_pal[3],0.66)*bevel*(0.052+0.36*glint)*0.015/(0.015+aa);
    color+=u_pal[3]*0.022*u_p.w;
    float frost=exp2((0.21+0.17*u_complexity)*grain);
    return u_pal[0]+glassLight(color*frost,fn);
  }
`;

export const LOUVERS = GLASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(-0.236+0.064*sin(u_seed.y))*p;
    float count=u_p.x*0.74;
    float blade=floor(q.x*count+0.5),x=q.x*count-blade;
    float phase=blade*(0.38+0.49*u_complexity)+u_seed.x;
    float angle=0.24+u_p.y*1.19*sin(phase+t+0.21*cos(1.21*phase-t)+0.21*q.y);
    float halfWidth=0.482*cos(angle);
    float aa=min(0.16,0.62*count*opticalPixel());
    float face=1.0-smoothstep(halfWidth-aa,halfWidth+aa,abs(x));
    float z=x/max(0.06,halfWidth);
    float r=0.057+0.29*sin(angle);
    vec2 ray=vec2(r-0.034*z,0.39*r)*u_p.z;
    vec3 backdrop=lamp(p);
    vec3 body=splitRay(p+ray,ray*0.099);
    vec3 reflection=lamp(vec2(p.x-0.39*sin(2.0*angle),0.17-0.66*p.y));
    reflection+=gel(u_pal[2])*0.14*bell((p.y+0.13*p.x-0.30*sin(phase+t))*8.9);
    float incidence=0.11+0.58*pow(abs(sin(angle)),3.0);
    float shade=smoothstep(-0.9,1.0,z);
    vec3 c=mix(body,reflection,incidence)*(0.58+0.49*shade);
    float shine=bell((angle-0.72+0.16*q.y)*8.1);
    float edge=bell((x+halfWidth-0.017)/(0.015+aa));
    float glint=bell((q.y+0.49*cos(angle+phase))*4.86);
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.5*sin(phase));
    c+=tint*(0.013+0.11*shine*shade);
    c+=u_pal[3]*u_p.w*0.17*shine*glint;
    c=mix(backdrop*0.36,c,face);
    c+=mix(tint,u_pal[3],0.63)*u_p.w*edge*(0.086+0.39*glint)*0.028/(0.028+aa);
    return u_pal[0]+glassLight(c,fn);
  }
`;
