// SPDX-License-Identifier: Apache-2.0
import { LENS } from './lens.js';
import { LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

// Fine runs of melted wax spread down the cylindrical wall. Each run
// ends in a bead. The faster falloff on one side catches the backlight.
const WAX = LENS + LIGHT_RESPONSE + glsl`
  float rivulet(vec2 v,float run,float r,float aa){
    float joint=clamp(-v.y/run,0.0,1.0);
    float thickness=r*(0.81+0.65*exp(-7.4*joint)+0.49*bell((joint-1.0)*12.0));
    v.y+=run*joint;
    float d=length(v)-thickness;
    float edge=1.0-smoothstep(-aa,aa,d);
    float slope=(0.32*v.x-0.29*v.y)/r;
    return (edge*(0.18+slope)+0.21*bell((d-0.006)/(aa+0.009)))*smoothstep(0.0,0.19,joint);
  }
  vec3 pillar(vec3 back,vec2 p,float radius,float depth,float seed,
              vec3 wax,float flutter,float size,float power,float focus){
    vec2 q=p/radius;
    float t=TAU*drift()+seed;
    float aa=0.76/(radius*u_resolution.y)+0.045*(1.0-focus);
    float h=1.05+flutter*(0.053*sin(3.0*t)+0.066*sin(5.0*t+1.23));
    float pulse=0.94+0.11*flutter*sin(4.0*t+1.42);
    float bend=flutter*(0.12*sin(2.0*t+0.92)+0.061*sin(7.0*t));
    vec3 amber=gel(u_pal[3]),dyeWax=gel(u_pal[2]);
    vec3 fire=mix(dyeWax,amber,0.84);
    vec3 core=mix(amber,vec3(1.0),0.76);
    vec2 halo=q-vec2(0.51*bend,0.53);
    vec3 haze=fire*power*pulse*(0.31*spot(halo*vec2(1.23,0.97))+0.127*exp(-length(halo)/size));
    haze+=core*0.34*spot(halo*vec2(2.56,1.78));
    if(abs(q.x)>1.17+aa||q.y>1.62+aa||q.y < -depth-0.28-aa)return back+haze;
    float x=abs(q.x);
    float front=sqrt(max(0.0,1.0-q.x*q.x));
    float lip=0.042*sin(4.13*q.x+seed)+0.014*sin(9.7*q.x-seed)
             +0.009*q.x-0.028*brush(vec2(q.x*3.6,seed));
    float y=q.y-lip;
    float cap=length(vec2(q.x,y*5.17));
    float top=1.0-smoothstep(0.98-aa,1.0+aa,cap);
    float outline=x-1.0+0.004*brush(q*vec2(2.31,9.1)+seed);
    float mask=1.0-smoothstep(-aa,aa,max(outline,max(y-0.19*front,-depth-q.y-0.09*front)));
    float down=max(0.0,-y-0.18*front);
    float light=exp(-1.89*down)*pulse;
    float relief=0.0;
    vec2 surface=vec2(asin(clamp(q.x,-1.0,1.0)),y+0.19*front);
    surface.x+=0.008*sin(q.y*12.1+4.01*seed)+0.015*sin(3.4*q.y-seed);
    for(int j=0;j<5;j++){
      vec2 rn=hash22(vec2(float(j)+0.36,seed+1.51));
      float lane=0.51*(float(j)-2.0)+0.39*(rn.x-0.5);
      float run=0.16+rn.y*rn.y*1.27;
      relief+=rivulet(surface-vec2(lane,0.05),run,0.038+0.051*rn.x,aa);
    }
    float turnLight=bell((q.x-0.64)*4.7);
    float waxGrain=brush(q*vec2(44.0,5.21)+seed)+0.46*brush(q*32.1+seed);
    float fleck=grainField(q*radius,347.0);
    vec3 body=wax*(0.0042+0.030*front*front+0.048*turnLight);
    body*=exp2(0.18*waxGrain+0.19*fleck+0.72*relief);
    // The wax is lit from within, and a thin film of molten wax reflects
    // the tip of the flame along the back of the well.
    float attenuation=0.24+0.76*front*front;
    body+=mix(fire,wax,0.42)*0.69*light*attenuation*(1.0+relief*0.66);
    body+=mix(core,wax,0.34)*max(0.0,relief)*(0.037+0.26*light);
    body+=fire*0.28*bell((x-0.949)*24.6)*light;
    body+=core*0.31*bell((y+0.19*front)*28.0)*(0.56+0.44*front);
    float rim=bell((cap-0.87)/(0.069+aa));
    vec3 bowl=fire*(0.28+0.32*(1.0-min(1.0,cap))+0.27*rim);
    bowl+=core*(0.81*rim+0.68*bell(q.x*4.3))*smoothstep(-0.22,0.16,y);
    bowl+=core*bell(q.x*10.8)*0.88;
    vec3 c=mix(back,mix(body,bowl,top),mask);

    // The outer envelope narrows above the brighter inner flame. The
    // charred tip interrupts the blue base rather than floating below it.
    float wickX=q.x+0.041*sin(6.43*q.y);
    vec2 v=vec2(q.x,(q.y-0.053)/h);
    v.x-=bend*v.y*v.y+0.017*sin(7.84*v.y-2.0*t)*flutter;
    float age=clamp(v.y,0.0,1.0);
    float width=0.533*sqrt(age)*(1.0-age)*(1.0-0.52*age);
    float sd=max(abs(v.x)-width,max(-v.y,v.y-1.0));
    float flame=1.0-smoothstep(-aa-0.007,aa+0.009,sd);
    float heart=smoothstep(0.021,0.29,v.y)*bell((v.x+0.011)*8.63);
    float blue=1.0-smoothstep(0.09,0.31,v.y);
    vec3 tip=mix(fire,mix(gel(u_pal[1]),vec3(0.24,0.33,0.91),0.63),blue);
    c+=pulse*flame*(tip*(1.21+0.74*age)+core*(4.9*heart+0.28));
    float stem=max(abs(wickX)-0.021,max(0.005-q.y,q.y-0.254));
    vec3 ember=vec3(0.002)+fire*1.47*smoothstep(0.143,0.24,q.y);
    c=mix(c,ember,1.0-smoothstep(-aa,aa,stem));
    return c+haze*mix(1.0,0.16,mask);
  }

  // Soft pools of light behind the subject, with a little camera parallax.
  vec3 vigil(vec2 p,vec2 fn,float tint){
    float t=TAU*drift();
    vec3 base=velvet(p,fn,0.9,0.47);
    float arc=0.29-0.45*fn.x+0.049*cos(4.4*p.x)+0.007*sin(t);
    vec2 u=p+0.012*orbit(t);
    float beam=brush(vec2((u.x-0.51*u.y)*4.8+u_seed.y,0.17*cos(t)));
    vec3 top=mix(gel(u_pal[1]),gel(u_pal[2]),tint);
    base+=top*(0.056+0.033*beam)*spot((fn-vec2(0.07,0.97))*vec2(2.9,2.46));
    float cluster=0.25+0.75*smoothstep(0.11,0.5,abs(fn.x-0.48));
    base+=bulbs(p,fn,1.93,0.28,0.27,0.094,0.49,true)*(0.14+0.48*bell((p.y-arc)*6.31))*cluster;
    for(int i=0;i<6;i++){
      float k=float(i);
      vec2 rn=hash22(vec2(k+3.4,u_seed.x));
      float loc=0.057+k*0.078+0.083*(rn.x-0.5);
      vec2 q=u-vec2((loc-0.5)*u_resolution.x/u_resolution.y,-0.31+0.18*rn.y);
      vec3 fire=mix(gel(u_pal[2]),gel(u_pal[3]),0.87);
      float pulse=0.78+0.21*sin(3.0*t+31.3*rn.x);
      float aperture=pupil(q/(0.013+0.027*rn.y),fn-0.5,0.22);
      vec3 blaze=fire*(0.089*spot(q*11.53)+aperture*0.43)+vec3(0.43)*spot(q*vec2(62,37));
      base+=blaze*pulse*(1.0-1.53*loc);
    }
    return base;
  }
`;

export const CANDLELIGHT = WAX + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 c=vigil(p,fn,0.14)*0.69;
    vec2 q=p-vec2(0.231*u_resolution.x/u_resolution.y,-0.166+0.18*u_p.y);
    q+=0.009*orbit(t+u_seed.x);
    float width=mix(0.086,0.163,smoothstep(0.61,1.76,u_resolution.x/u_resolution.y));
    vec3 wax=mix(gel(u_pal[2]),gel(u_pal[3]),0.53);
    c=pillar(c,q,width,6.5,u_seed.w,mix(wax,vec3(0.93,0.71,0.54),0.79),
             0.95,0.72+1.51*u_p.x,0.39+1.01*u_p.w,u_p.z);
    return exposeLight(c,fn)+c*(0.26*smoothstep(0.19,0.85,luma709(c)));
  }
`;

export const ADVENT_RING = WAX + glsl`
  // Project the overlapping tips of boughs onto the plane of the
  // wreath. Each twig carries two rows of needles and a pale new shoot.
  vec4 greenery(vec2 q,float radius,vec3 indigo,vec3 rose,vec3 gold,float px){
    vec2 ground=q*vec2(1.0,2.97);
    float r=length(ground),ring=r-radius;
    if(abs(ring)>0.28)return vec4(0.0);
    float fleck=brush(q*vec2(68,131)+u_seed.xy);
    float shade=0.71+0.28*brush(ground*19.21+u_seed.wz)+0.21*fleck;
    float bulk=abs(ring)-0.055-0.053*shade;
    float cover=1.0-smoothstep(-0.018,0.022,bulk);
    vec3 spruce=mix(vec3(0.105,0.27,0.154),indigo,0.091);
    vec3 lit=mix(spruce,gold,0.32);
    vec3 band=spruce*(0.017+0.153*shade*shade)*cover;
    for(int j=0;j<6;j++){
      float k=float(j);
      float hand=mod(k,2.0)*2.0-1.0;
      vec2 plane=vec2(q.x,2.97*(q.y-0.008*k+0.016));
      float a=atan(plane.y,plane.x+1e-7);
      float n=13.0+2.0*k;
      float u=n*a/TAU+0.371*k;
      // Associate the seam with the same twig on both sides of the ring.
      vec2 st=hash22(vec2(mod(floor(u),n),k+1.32+u_seed.w));
      float along=(fract(u)-0.5)*TAU*radius/n;
      float radial=length(plane)-radius-0.044*hand-0.041*(st.x-0.5);
      float tangent=length(vec2(sin(a),0.337*cos(a)));
      vec2 v=vec2(along,radial*0.61/tangent);
      float rot=hand*(0.24+0.38*st.y);
      v=vec2(dot(v,vec2(cos(rot),sin(rot))),dot(v,vec2(-sin(rot),cos(rot))));
      float lengthAlong=0.5*TAU*radius/n;
      float base=v.x-abs(v.y)*(0.55+0.37*st.x)-0.0024*sin(98.1*v.y+3.11*st.x);
      float pitch=0.0039+0.0024*st.y;
      float side=v.y<0.0?0.91:0.0;
      float row=base/pitch+side;
      float random=hash22(vec2(floor(row+0.5)+side,st.y+0.16)).x;
      float len=(0.008+0.023*random+0.014*st.x)*(1.0-smoothstep(0.0,lengthAlong,base));
      float d=abs(fract(row+0.5)-0.5)*pitch+0.00082*smoothstep(0.0,0.031,abs(v.y));
      float blade=max(d-0.00166,max(abs(v.y)-len,abs(base)-lengthAlong*0.92));
      float stem=max(abs(v.y)-0.0013,abs(v.x)-lengthAlong*0.92);
      float twig=(1.0-smoothstep(-px,px,min(stem,blade)))*(1.0-smoothstep(0.31,0.5,abs(fract(u)-0.5)));
      float rim=smoothstep(0.002,0.029,abs(v.y));
      float glint=0.017+0.21*st.y*st.y+0.27*random*rim+0.089*smoothstep(2.0,6.0,k);
      vec3 leaf=mix(spruce,lit,0.61*rim+0.34*random)*glint;
      leaf+=gold*(0.014*st.x+0.103*smoothstep(0.966,0.998,random))*rim;
      band=mix(band,leaf,twig);
      cover=max(cover,twig);
    }
    // Clusters of holly berries appear in the spaces between the tips.
    vec2 plane=vec2(q.x,2.97*(q.y-0.018));
    float a=atan(plane.y,plane.x+1e-7);
    float id=floor(9.0*a/TAU+0.5);
    vec2 rn=hash22(vec2(mod(id,9.0),u_seed.z+0.81));
    float ang=TAU*id/9.0+0.196*(rn.x-0.5);
    vec2 center=(radius+0.037*(rn.y-0.49))*vec2(cos(ang),0.337*sin(ang));
    for(int j=0;j<3;j++){
      float h=float(j);
      vec2 uv=q-center-vec2(0,0.018);
      uv-=0.012*vec2(cos(2.1*h+rn.x),sin(2.1*h+rn.x));
      float size=0.0072+0.0037*rn.y+0.001*h;
      float berry=1.0-smoothstep(size-px,size+px,length(uv));
      uv/=size;
      vec3 skin=mix(vec3(0.72,0.033,0.022),rose,0.19);
      if(j==2&&rn.x>0.68)skin=gold;
      vec3 light=skin*(0.037+0.61*spot((uv-vec2(0.14,0.49))*1.57));
      light+=gold*1.36*spot((uv-vec2(-0.17,0.45))*4.87);
      band=mix(band,light,berry);
      cover=max(cover,berry);
    }
    return vec4(band,cover);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float width=mix(0.51,1.122,smoothstep(0.49,1.57,u_resolution.x/u_resolution.y));
    vec2 q=p/width;
    float aspect=u_resolution.x/u_resolution.y;
    q.x-=min(aspect*0.21,max(0.0,aspect*0.49-width*0.46))/width;
    q+=vec2(0.01*sin(t),0.17);
    float radius=0.19+0.17*u_p.x;
    vec3 c=vigil(p+vec2(0,-0.343),fn,0.56)*0.72;
    vec3 indigo=gel(u_pal[1]),rose=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec2 w=q*vec2(1.0,2.97);
    float r=length(w);
    float ring=r-radius;
    // A low linen-covered table with a soft contact shadow and four
    // narrow pools of light stretching towards the viewer.
    float linen=brush(q*vec2(13.6,41.2)+u_seed.xz)+0.63*brush(q*vec2(7.9,7.3)+u_seed.yw);
    float table=1.0-smoothstep(0.126,0.249,q.y+0.009*linen);
    vec3 cloth=indigo*(0.007+0.033*bell(q.x*2.43))*exp2(0.68*linen);
    cloth+=gold*0.024*spot(w*vec2(1.3,1.7));
    cloth*=1.0-0.81*bell(ring*9.37);
    cloth+=gold*(0.048+0.012*linen)*bell((abs(q.x)-0.67*radius)*19.3)*bell((q.y+0.16)*6.9);
    c=mix(c,cloth,table);
    vec4 branch=greenery(q,radius,indigo,rose,gold,0.85/(width*u_resolution.y));
    c=mix(c,branch.rgb,branch.a);
    for(int i=0;i<4;i++){
      float k=float(i);
      float angle=0.61+1.5707963*k;
      vec2 pos=radius*vec2(cos(angle),sin(angle)*0.337);
      float h=i==0?0.319:(i==1?0.406:(i==2?0.241:0.158));
      vec3 tint=i==2?mix(indigo,rose,0.54+0.46*u_p.w):indigo;
      float rad=0.041+0.049*radius;
      c*=1.0-0.81*spot((q-pos)*vec2(14.1,48.2));
      rad*=1.0+0.048*sin(2.11*k);
      c=pillar(c,q-pos-vec2(0,h),rad,h/rad,u_seed.x+3.82*k,tint,
               u_p.y,1.26+1.12*u_p.z,0.48,0.89);
    }
    c=mix(c,branch.rgb,branch.a*(1.0-smoothstep(-0.063,-0.019,q.y))
                    *smoothstep(-0.057,0.002,ring+0.022*linen));
    return exposeLight(c,fn)+c*0.23*smoothstep(0.21,1.42,luma709(c));
  }
`;
