// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// A shared moving set of softboxes, flags and strips. The glass passes sample
// it at different angles. The empty border lets a bent ray travel past frame.
export const STUDIO_LIGHT = RADIANCE + BOUNDED_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn)*1.62;
    float t=lightPhase(),travel=boundedTravel(1.779,1.137);
    // Keep the moving strips from racing across the lens together
    // at the turn of the set, especially on short high-speed loops.
    t-=0.217*sin(t);
    vec2 m=vec2(swingAt(1.57,t,travel),swingAt(0.0,t,travel));
    vec2 q=turn(0.46+0.065*m.y)*(p-0.157*m);
    float a=sin(u_seed.x+0.6)*0.13;
    float b=swingAt(u_seed.w,2.0*t,travel)*0.119;
    float flag=q.x+0.35*q.y+0.14*swingAt(1.65*q.y,t,travel);
    vec3 body=gel(u_pal[1]), key=gel(u_pal[2]);
    vec3 c=u_pal[0]+0.008*body;
    c+=body*0.29*spot((q-vec2(-0.54+a,0.32+b))*vec2(1.6,2.5));
    c+=key*0.38*spot((q-vec2(0.51+b,-0.27+a))*vec2(1.6,3.4));
    c+=key*0.18*spot((q+vec2(0.75+b,0.49))*vec2(1.25,3.1));
    c*=0.18+0.82*smoothstep(-0.45,0.15,abs(flag)-0.31);
    float beam=q.y-0.14*q.x-0.06*swingAt(2.0*p.x,t,travel);
    float box=bell((beam-0.33-a)*15.0)*bell((q.x+0.59+b)*1.7);
    float blade=bell((beam+0.41+b)*30.0)*bell((q.x-0.42)*2.35);
    c+=mix(body,u_pal[3],0.68)*box*0.84;
    c+=mix(key,u_pal[3],0.61)*blade*1.36;
    c+=body*bell((flag+0.68-b)*9.0)*0.18;
    c+=key*bell((flag-0.61+a)*18.0)*0.21;
    // Two narrow strips break up the broad washes. Light reflected
    // from the wings remains visible on wide screens.
    vec2 stand=turn(-0.831+0.173*m.x)*p;
    float wing=abs(stand.x)-1.171-0.393*m.y;
    float pool=bell((stand.y+0.091+0.419*b)/0.673);
    c+=mix(body,key,0.617)*pool*(0.271*bell(wing/0.331)+0.751*bell(wing/0.047));
    c+=mix(key,u_pal[3],0.391)*bell((q.y-0.071+0.031*m.y)/0.017)*bell((q.x+0.491)/0.791);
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

const CAST_GLASS = GLASS + BOUNDED_LIGHT + glsl`
  vec3 exposePlate(vec3 c,vec2 fn){
    float height=abs(fn.y-0.5);
    float outer=smoothstep(0.137,0.51,height);
    float side=smoothstep(0.21,0.53,abs(fn.x-0.5));
    float lift=smoothstep(0.247,0.491,height);
    float shoulder=0.14+0.391*lift*lift+0.017*side;
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),fn.x);
    vec3 photo=balanceGel(max(vec3(0.0),c),tint,fn)*(0.69+0.519*outer+0.31*side);
    float y=luma709(photo)/shoulder;
    return photo*inversesqrt(1.0+y*y)+u_pal[0]*0.139;
  }
  vec2 gatePoint(vec2 fn){
    float extra=max(0.0,u_resolution.x/u_resolution.y-1.777);
    return framePoint(fn)/vec2(1.0+0.51*extra,1.0);
  }
  float strip(float d,float w,float blur){
    float extent=length(vec2(w,blur));
    return w/extent*bell(d/extent);
  }
`;

// Thin-film coatings reflect a different part of the spectrum for
// each angle of incidence. Each pane returns an image of the same
// backlight, offset by its tilt. Edge light crosses the panel with it.
export const DICHROIC = CAST_GLASS + glsl`
  // A single coarse level would project its square grid onto slanted
  // reflections. Integrate the footprint across both axes of the film.
  vec3 diffuser(vec2 p,vec2 span,float level){
    vec2 u=vec2(span.x,0),v=vec2(0,span.y);
    vec3 c=textureLod(u_material,p,level).rgb*4.0;
    c+=2.0*(textureLod(u_material,p-u,level).rgb+textureLod(u_material,p+u,level).rgb);
    c+=2.0*(textureLod(u_material,p-v,level).rgb+textureLod(u_material,p+v,level).rgb);
    c+=textureLod(u_material,p-u-v,level).rgb+textureLod(u_material,p-u+v,level).rgb;
    c+=textureLod(u_material,p+u-v,level).rgb+textureLod(u_material,p+u+v,level).rgb;
    return c*0.0625;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.779,1.137);
    // Ease the bank as the softbox passes the far edge. The panels
    // keep their initial pose and match velocity on the return.
    t-=0.197*sin(t);
    float sway=swingAt(0.13,t,travel),lift=swingAt(2.19,t,travel);
    vec2 p=gatePoint(fn);
    float tilt=u_p.x+0.057*sway;
    vec2 q=turn(tilt)*p;
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]),ice=gel(u_pal[3]);
    vec3 c=left*0.009+0.297*lamp(p);
    float aa=opticalPixel();
    float texel=float(textureSize(u_material,0).y);
    vec2 shift=vec2(0.193*lift,-0.191*sway);
    for(int i=0;i<5;i++){
      float k=float(i);
      float angle=0.143*k+0.019*swingAt(k*0.731,t,travel);
      vec2 axis=vec2(cos(angle),sin(angle));
      vec2 normal=turn(-tilt)*axis;
      float z=0.043*sin(u_seed.y+k)+0.069*swingAt(1.571+k,t,travel);
      float x=dot(q,axis)+(k-2.0)*(0.385-0.14*u_complexity)+z;
      float dist=0.194-abs(x);
      float w=aa+u_p.y*(0.003+0.057*abs(k-2.0));
      float mask=smoothstep(-w,w,dist);
      if(mask<=0.0)continue;
      float along=dot(p,vec2(-normal.y,normal.x));
      float incidence=3.417*k+2.313*along+3.71*x+1.39*lift+u_seed.y;
      float facing=0.5+0.5*sin(incidence);
      vec3 tint=dye(left,right,facing);
      vec2 ray=p+normal*(x*0.571+0.097*cos(k*7.11))+0.51*shift;
      vec3 light=splitRay(ray,u_p.w*normal*0.049);
      vec2 coord=0.5+vec2(0.417,-0.647)*(turn(-0.191+0.219*k)*(ray+0.637*shift));
      vec2 border=min(coord,1.0-coord);
      float taper=smoothstep(0.007,0.113,min(border.x,border.y));
      float lod=log2(max(2.31,texel*(0.269*w+0.419*aa)));
      vec2 span=exp2(lod)/vec2(textureSize(u_material,0));
      vec3 reflection=diffuser(coord,span,lod)*taper;
      float amber=clamp(0.691*reflection.r+0.191*reflection.g,0.0,1.0);
      vec3 fire=mix(ice,vec3(1.0,0.57,0.391),0.39*u_p.w);
      vec3 glaze=mix(tint,fire,amber);
      vec3 body=light*mix(vec3(1),0.219+tint,0.61*u_p.w);
      body+=glaze*(0.013+0.53*reflection.r+0.619*reflection.b);
      body+=reflection*(0.037+0.139*facing)*u_p.w;
      body+=tint*(0.011+0.129*bell((x-0.141)/(0.057+w)));
      float horizon=0.913*along-0.571*x-0.11*lift+0.137*k-0.31;
      float stripe=strip(horizon+0.191,0.019,w*1.37);
      float pool=bell((horizon-0.17)/0.217);
      float eclipse=bell((horizon+0.043)/0.079);
      float bevel=strip(abs(x)-0.159,0.007,w);
      float lip=strip(abs(x)-0.179,0.029,w);
      float lightband=strip(horizon+0.49*x+0.097*lift,0.059,w);
      body*=0.413+0.37*pool-0.197*eclipse+0.197*lightband;
      body+=mix(ice,tint,0.517)*stripe*(0.053+0.129*facing+0.071*amber);
      float side=0.391+0.417*x;
      float flash=bell((along+0.431*sway-0.217*z+0.179*k-0.37)/0.139);
      float rate=0.093+facing*0.517+0.431*amber+0.571*flash;
      vec3 hot=mix(glaze,ice,0.417*side+0.317*flash);
      float glint=strip(dist-0.007,0.0047,w)+0.417*strip(dist-0.017,0.0017,w);
      vec3 flare=mix(glaze,fire,0.393);
      body+=glaze*rate*lip*0.139;
      body+=flare*(0.071+0.719*lightband+0.191*stripe)*bevel*u_p.z;
      body+=glaze*(0.091+0.213*facing)*lightband*bell((x+0.071)/0.137);
      body*=1.0-0.713*strip(dist-0.021,0.0051,w);
      // The image in the previous pane survives in transmission.
      float middle=1.0-smoothstep(0.093,0.57,length((fn-0.5)*vec2(1.13,1.69)));
      float edgeLight=smoothstep(0.0,w+0.071,dist);
      float cover=0.653+0.251*side-0.107*middle;
      c=mix(c,body,mask*cover*(0.813+0.187*edgeLight));
      c+=hot*u_p.z*rate*mask*(1.0-0.39*middle)*(1.617*glint+0.071*strip(dist,0.043,w));
    }
    return exposePlate(c,fn);
  }
`;

// A frosted face is lit by a broad cone of rays. A short equal-area spiral
// estimates the cone over the moving softbox field. No frame history needed.
export const ACRYLIC = CAST_GLASS + glsl`
  // Average each face independently near the cut. Moving the light
  // carries neither the sheet's grain nor its neighbour's tint across it.
  vec3 resin(vec2 q,mat2 view,float blade,float v,float pitch,float aa,float t,float travel){
    vec2 id=hash22(vec2(blade,u_seed.x));
    float d=min(v,1.0-v);
    float wobble=swingAt(4.517*id.x,t,travel);
    vec2 plate=vec2((v-0.5)/pitch,q.y);
    vec2 address=vec2(0.171+0.649*id.x,0.49+0.037*id.y)+vec2(0.413,-0.401)*plate;
    float density=float(textureSize(u_material,0).y);
    // The embedded layer is diffused by the front face. Keep fine
    // abrasion on the surface in focus independently of that blur.
    float cone=u_p.x*(0.35+0.39*id.x+0.37*d);
    float footprint=0.473*opticalPixel()+0.059*cone;
    float lod=log2(max(1.0,density*footprint));
    vec3 stone=textureLod(u_material,address,lod).rgb;
    vec3 soft=textureLod(u_material,address,max(5.387,lod)).rgb;
    float scratch=luma709(stone-soft);
    float vein=clamp(1.19*(luma709(soft)-0.357),-0.157,1.0);
    float grain=0.47*grainField(plate+id,477.0)+0.179*grainField(plate,203.0);
    float blur=cone+u_p.x*0.219*vein;
    vec2 shift=vec2(0.117*(id.x-0.5)+0.031*wobble,0.31*(id.x-0.5)+0.057*wobble);
    float edge=1.0-smoothstep(0.0,0.093,d);
    float shoulder=strip(v-0.031,0.016,aa);
    float lip=strip(v-0.013,0.0041,aa);
    vec2 from=view*(q+shift+vec2(0.17*edge*(v-0.5),0.017*vein));
    from+=(grain*0.313+scratch*0.37)*blur;
    vec2 dir=vec2(0.35,0);
    vec3 c=lamp(from);
    for(int i=1;i<=14;i++){
      dir=mat2(-0.73737,0.67549,-0.67549,-0.73737)*dir;
      c+=lamp(from+dir*sqrt(float(i))*blur);
    }
    c*=1.0/15.0;
    vec3 under=lamp(view*q);
    vec3 color=mix(c,under,0.231*edge);
    vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),id.x);
    vec3 white=mix(tint,gel(u_pal[3]),0.691);
    float glint=bell((q.y+0.41*wobble+0.217*q.x)*3.9);
    float falloff=bell((v-0.171)/0.347);
    float flame=bell((q.y-0.417*id.y-0.197*wobble+0.137)/0.191);
    color+=tint*(0.019+0.091*glint+0.137*falloff)*u_p.w;
    color+=white*(0.013+0.091*vein)*glint*u_p.w;
    color*=0.937-0.631*bell((1.0-v)*11.19)+0.297*falloff;
    float frost=exp2(0.477*grain+0.37*scratch+0.211*(vein-0.5));
    color*=frost*(0.57+0.213*flame+0.137*id.x);
    float arc=bell((q.y-0.53*q.x+0.31*wobble)/0.171);
    color+=mix(tint,white,0.27)*arc*(0.073+0.071*falloff)*u_p.w;
    vec3 rim=mix(white,vec3(1.0,0.631,0.357),0.117+0.371*id.x);
    float source=0.053+0.331*glint+0.371*flame;
    float border=smoothstep(0.13,0.51,length(q*vec2(0.67,1.73)));
    color+=rim*source*(0.417+0.583*border)*(0.193*shoulder+1.619*lip+0.419*strip(v-0.097,0.0031,aa));
    color+=tint*(0.093+0.291*glint)*edge;
    return color;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=gatePoint(fn);
    float t=lightPhase(),travel=boundedTravel(1.771,1.17);
    float pitch=u_p.y*(0.54+0.3*u_complexity);
    float angle=u_p.z+0.097*swingAt(u_seed.y,t,travel);
    mat2 view=turn(-angle);
    vec2 q=transpose(view)*p;
    float cell=q.x*pitch+0.231*swingAt(0.0,t,travel)+fract(u_seed.y);
    float blade=floor(cell);
    float v=fract(cell);
    float aa=0.87*pitch*opticalPixel();
    vec3 c=resin(q,view,blade,v,pitch,aa,t,travel);
    float edge=min(v,1.0-v);
    if(edge<aa){
      float stepTo=v<0.5?-1.0:1.0;
      vec3 other=resin(q,view,blade+stepTo,clamp(v-stepTo,0.0,1.0),pitch,aa,t,travel);
      c=mix(other,c,smoothstep(-aa,aa,edge));
    }
    return exposePlate(c,fn);
  }
`;