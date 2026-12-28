// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';

export const DANDELION_AIR_SOURCE = WIND_LOCATION + glsl`
  // A bristle is usually finer than a pixel. Use a normalised line
  // spread function so all parts of the crown survive a change of focus.
  float fibre(vec2 p,vec2 a,vec2 b,float radius,float aperture) {
    vec2 axis=b-a;
    float t=clamp(dot(p-a,axis)/max(dot(axis,axis),1e-8),0.0,1.0);
    vec2 d=p-(a+t*axis);
    float spread=radius*radius+aperture*aperture;
    return exp(-dot(d,d)/spread)*radius*inversesqrt(spread);
  }
  vec4 silk(vec2 p,float tilt,float spin,float aperture,float beam,float seed) {
    float width=0.000369;
    vec2 tip=vec2(0,0.081*cos(tilt));
    vec2 joint=vec2(0.0091*sin(spin),0.489*tip.y);
    float quill=fibre(p,vec2(0),joint,0.000671,aperture)
        +fibre(p,joint,tip,0.000783,aperture);
    quill*=1.0-0.759*smoothstep(0.0019,0.012,aperture);
    vec2 nose=tip+vec2(-0.0057*sin(spin),0.021);
    float achene=fibre(p,tip,nose,0.00159,aperture);
    achene+=fibre(p,tip+vec2(0.0,0.009),nose-vec2(0.0,0.003),0.00311,aperture);
    float rim=fibre(p,tip-vec2(0.002,-0.004),nose-vec2(0.003,0.0),0.00051,aperture);
    float vane=0.0;
    // Project a fanned crown of bristles around the stem axis. Only
    // the portion that faces the sun picks up a white specular glint.
    if(p.y<0.048+3.0*aperture){
      for(int i=0;i<32;i++){
        float j=float(i);
        vec2 h=hash22(vec2(j,seed));
        float a=TAU*(j+0.916*h.x)/32.0+spin;
        float lengthScale=0.0317+0.0192*h.y;
        vec2 bristle=vec2(cos(a),sin(a)*sin(tilt));
        float cone=(0.33+0.366*h.x)*cos(tilt);
        vec2 middle=(bristle-vec2(0,cone*0.683))*lengthScale*0.53;
        vec2 end=(bristle-vec2(0,cone))*lengthScale;
        end.x+=0.00819*(h.x-0.5);
        float facing=0.242+0.654*h.y+1.136*bell((sin(a)+0.41)*6.94);
        vane+=facing*(fibre(p,vec2(0),middle,width,aperture)
          +fibre(p,middle,end,width*0.81,aperture));
      }
    }
    vec3 highlight=vec3(1.0,0.683,0.34);
    vec3 cuticle=vec3(0.341,0.164,0.048);
    float base=fibre(p,vec2(0),vec2(0.0,0.0027),0.0024,aperture);
    float halo=spot((p+vec2(0.0,0.013))*vec2(27.3,41.8))*0.051;
    // A finite point-spread function integrates both the length and
    // width of the smallest bristles, even when deeply defocused.
    float cover=0.014/sqrt(0.014*0.014+aperture*aperture);
    vec3 colour=beam*cover*(highlight*(0.781*vane+0.357*quill+0.38*base+0.84*rim+halo)
                +cuticle*(0.193*achene+0.361*quill));
    return vec4(colour,min(0.87,beam*cover*achene));
  }
  vec4 carry(vec2 delta,float aa,float k,float span,float t) {
    vec2 a=hash22(vec2(k+21.39,u_seed.x));
    vec2 b=hash22(vec2(k,u_seed.y));
    vec2 h=hash22(vec2(u_seed.z,18.31+k));
    float age=fract(cycle()+(k+a.x*0.983)/16.0);
    float airborne=smoothstep(0.0,0.112,age)*(1.0-smoothstep(0.812,1.0,age));
    float count=smoothstep(0.208,0.46,h.y+0.317*u_complexity);
    float light=airborne*count;
    if(light<=0.0001)return vec4(0);
    float flight=0.452+0.983*u_p.x;
    float leeward=t+TAU*b.x;
    float gust=sin(2.0*leeward+k*4.79)+0.41*sin(3.0*leeward+h.x*11.67);
    float scale=0.448+0.667*b.y;
    float distance=mix(0.892,span,0.34+0.613*h.x);
    // Release from the leeward rim, out of the plane of the head.
    // A passing seed can occult another seed, never the attached crown.
    float x=-0.172-age*(0.394+flight*distance)-0.068*a.y+0.042*gust;
    float lift=0.329-1.051*b.x;
    float y=mix(-0.064+0.183*(h.x-0.5),lift,smoothstep(0.0,0.312+0.216*a.x,age));
    y+=(0.036+0.081*flight)*gust+(0.39-0.29*b.y)*age*age;
    float z=0.149*sin(leeward*2.0+0.609*gust)+scale;
    vec2 d=delta-vec2(x,y);
    float size=0.934*z;
    if(max(abs(d.x),abs(d.y))>0.187*size+0.071)return vec4(0);
    float turnAngle=-0.238*flight+0.798*sin(leeward+0.61*cos(leeward))
      +0.279*sin(3.0*t+k*3.711);
    float tilt=0.663*sin(leeward*2.0+3.17*b.y)+0.579;
    float spin=leeward+b.x*11.21+0.35*sin(2.0*t);
    float circle=0.0189*abs(z-0.866);
    float aperture=sqrt(aa*aa*0.5+circle*circle)/size;
    float backlit=(0.53+0.87*h.x)*(0.812+0.188*gust);
    return silk(turn(-turnAngle)*d/size,tilt,spin,aperture,
      light*backlit,k+u_seed.w);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*cycle();
    float aspect=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.59,1.31,aspect);
    float wide=smoothstep(1.891,3.97,aspect);
    float scale=(0.517+0.454*u_p.y)*(1.0-portrait*0.234);
    float aa=filmPixel()/scale;
    vec2 target=vec2(0.784-0.213*portrait,min(0.465-0.119*portrait,0.468*scale));
    vec2 d=(fn-target)*vec2(aspect,-1.0)/scale;
    vec2 q=vec2(0.781,0.528)+d/vec2(gate,1.0);
    vec2 outside=max(max(-q,q-1.0),vec2(0));
    float distance=length(metres(outside));
    // Extra wall width falls into softly lit shade beyond the macro field.
    float roll=1.0-exp(-distance*3.8);
    vec2 plate=clamp(q,0.0,1.0);
    plate.y-=0.13*outside.y*sign(q.y-0.5);
    vec3 photo=landscapeAt(plate,941.0*aa+149.0*roll*roll);
    float cloud=windAt(d*vec2(1.96,3.26),-3.741);
    float sway=windAt(2.13*vec2(d.x-0.45*d.y,d.y)+u_seed.yx,-4.14);
    vec3 bounce=mix(vec3(0.347,0.396,0.073),gel(u_pal[1]),0.127);
    float part=exp2(1.73*cloud+0.81*sway);
    vec3 backdrop=skylight(photo,0.276)*(0.73+0.261*sway);
    vec3 shade=bounce*(0.022+0.029*part);
    // Preserve the sun glancing off a strand against the softer,
    // darker part of the head, even when the centre is heavily shaded.
    float local=luma709(landscapeAt(plate,9.76+149.0*roll*roll));
    float glisten=max(0.0,luma709(photo)-local);
    float fiber=smoothstep(0.089,0.341,glisten);
    float amber=smoothstep(0.003,0.216,local);
    backdrop*=mix(vec3(0.784,0.946,1.436),vec3(1.016,1.0,0.96),amber);
    backdrop+=vec3(0.783,0.94,0.398)*0.00412;
    vec3 c=mix(backdrop,shade,roll);
    vec3 warm=mix(vec3(1.0,0.594,0.187),gel(u_pal[2]),0.139);
    float key=spot((d-vec2(0.293,-0.46))*vec2(1.973,1.75));
    c+=warm*(0.0044+part*0.087*key+0.029*part*photo.g);
    for(int j=0;j<2;j++){
      float k=float(j);
      float density=9.6+6.9*k;
      vec2 pos=d*density+u_seed.xy+13.94*k;
      pos+=vec2(1.0,0.73)*orbit(t);
      vec2 a=hash22(floor(pos));
      vec2 mote=(fract(pos)-0.5-0.612*(a-0.5))/density;
      float aperture=0.001+0.00231*a.x;
      float area=aperture*aperture;
      float disk=area+aa*aa+0.000171*pow(a.y,3.0);
      float dust=area*exp(-dot(mote,mote)/disk)/disk;
      c+=warm*0.187*dust*smoothstep(0.716,0.931,a.y+0.086*sway)*u_p.z;
    }
    float view=aspect/scale;
    vec4 seeds=vec4(0);
    for(int i=0;i<16;i++)seeds+=carry(d,aa,float(i),view,t);
    float edge=length(d*vec2(0.986,1.019));
    float clear=smoothstep(0.268,0.363,edge);
    c*=1.0-0.59*min(1.0,seeds.a)*clear;
    c+=u_p.z*seeds.rgb*clear;
    c*=0.432+0.453*u_p.z;
    float ratio=0.267-0.063*portrait+0.041*wide;
    float margin=smoothstep(0.21,0.49,abs(fn.y-0.5));
    float limit=ratio+0.161*margin;
    limit+=0.293*fiber*(1.0-0.831*portrait);
    float y=luma709(c);
    float glint=smoothstep(0.087,0.437,luma709(seeds.rgb));
    return c/(1.0+y/(limit+0.129*glint));
  }
`;
