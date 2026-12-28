// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';
import { WIND_SHALLOWS } from './shallows.js';

// Cache the wind field in the landscape's own coordinates. Even on
// asymmetric screens the reflected mist now follows the same bank and
// the same instant as the clouds above it, with one low-resolution pass.
export const LAKE_WEATHER = WIND_LOCATION + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=metres(fn);
    float air=windAt(p*vec2(2.47,4.27)+u_seed.zy,1.58);
    float veil=windAt(p*vec2(3.86,16.71)+air*0.41,1.89);
    float v=windAt(p*vec2(11.15,47.05)+0.62*veil+u_seed.yz,3.09);
    return clamp(0.5+0.398*vec3(air,veil,v),0.0,1.0);
  }
`;

// Ray trace the bank and the sky independently at every sample. The
// horizontal line in the material locates the foot of the cliffs. Its
// existing reflection is excluded so the moving water has one image.
const LAKE = WIND_LOCATION + WIND_SHALLOWS + glsl`
  struct Coast {
    vec2 samplePoint;
    float footprint;
    float water;
    float reflectance;
    float crest;
    float fetch;
    float edge;
  };
  Coast waterAt(vec2 q,float lip,float aa,float rise,float pitch,float roughness,
                float speed,float blend,float worldScale,bool fullPeriod) {
    float water=smoothstep(-1.66*aa,2.67*aa+blend,q.y-lip);
    float size=941.0*aa;
    Coast s=Coast(q,size,water,1.0,0.0,0.0,q.y-lip);
    if(water>0.0){
      MirrorRay ray=poolRay(vec2(q.x,max(q.y,lip)),lip,rise,pitch,roughness,speed,1.0,worldScale,fullPeriod);
      s.samplePoint=ray.hit;
      s.reflectance=ray.fresnel;
      s.crest=ray.foam;
      s.fetch=ray.rough;
      // At grazing angles a pixel sees a range of facet normals. Band
      // limit their reflection so a bright rock cannot flash on and off.
      float smear=abs(ray.foam)*0.21+1.0;
      s.footprint+=ray.rough*smear*(2.38+size*0.81);
      vec2 outside=max(abs(ray.hit-0.5)-0.5,vec2(0.0));
      s.footprint+=min(36.0,length(outside)*230.0);
      s.samplePoint.y=min(lip-0.0012,s.samplePoint.y);
    }
    return s;
  }
  Coast shore(vec2 fn,float bank,float level,float focusX,float zoom,
              float rise,float pitch,float roughness,float speed,float rubble) {
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=coverage(aspect)*zoom;
    float halfFrame=0.5*aspect/(gate*aperture);
    vec2 axis=vec2(clamp(focusX,halfFrame,1.0-halfFrame),bank+(level-0.5)/aperture);
    vec2 q=filmGate(fn,aperture,axis);
    float aa=filmPixel()/aperture;
    // Broken rocks, snow and shadows create an uneven contact with
    // the lake. Stop just short of the dark contact line in the source.
    float rock=brush(vec2(39.61*q.x,2.33))+0.36*brush(vec2(122.48*q.x,0.851));
    float edge=0.5+0.49*brush(vec2(10.7*q.x,4.13));
    float lip=bank-0.0041+0.0019*rock-rubble*max(0.0,edge-0.21*rock);
    return waterAt(q,lip,aa,rise,pitch,roughness,speed,0.21*rubble,1.0,false);
  }
  // Low cloud, cold air descending a slope and warm air lifting from
  // the water travel at different rates, in the bank's world space.
  vec3 weather(vec2 q,float bank) {
    vec3 wind=(texture(u_lightField,q).rgb-0.5)/0.398;
    float air=wind.r,veil=wind.g,v=wind.b;
    float fog=exp2(1.88*veil+0.93*v+air);
    float shoreAir=bell((q.y-bank+0.019+0.021*veil)*20.61);
    return vec3(air,veil,fog*shoreAir);
  }
  // Water molecules absorb red light first. A longer path through
  // suspended minerals lets green and blue light scatter back to the lens.
  vec3 transmission(Coast s,vec3 light,vec3 mineral,float mirror) {
    float fade=0.241+0.715*sqrt(s.reflectance);
    vec3 deep=mineral*(1.0-fade)*(0.83+0.15*s.crest);
    vec3 reflected=light*vec3(0.91,0.97,1.0)*mirror*fade;
    return mix(light,reflected+deep,s.water);
  }
  vec3 highlight(vec3 rgb,float ceiling) {
    return rgb/(1.0+luma709(rgb)/ceiling);
  }
`;

export const COPPER_LAKE = LAKE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float bank=690.0/941.0;
    float waterline=0.267+0.131*(u_p.x-0.24)+2.39*pow(max(0.0,u_p.x-0.41),2.0);
    Coast s=shore(fn,bank,waterline,0.721,1.003,0.126,u_p.y,0.53+0.18*u_p.z,0.71,0.0041);
    vec2 q=s.samplePoint;
    vec3 plate=landscapeAt(q,s.footprint);
    vec3 clouds=weather(q,bank);
    vec3 copper=mix(vec3(1.0,0.367,0.139),gel(u_pal[3]),0.19);
    vec3 cool=mix(vec3(0.439,0.697,0.845),gel(u_pal[1]),0.32);
    float dusk=smoothstep(0.007,0.19,plate.r-0.45*plate.g);
    float slope=smoothstep(0.008,0.07,plate.b);
    float rays=exp2(0.73*clouds.x+0.16*clouds.y);
    vec3 c=skylight(plate,0.32)*(0.54+0.32*rays);
    c+=copper*(0.62*plate.r+0.063)*dusk*rays;
    c+=cool*0.062*u_p.w*slope*exp2(1.54*clouds.y)*bell((q.y-0.505)*8.41);
    c+=mix(cool,copper,0.37)*clouds.z*0.051*u_p.w;
    float amber=smoothstep(0.08,0.52,c.r);
    c=highlight(c,0.33)+0.143*amber*copper;
    vec3 deep=mix(vec3(0.004,0.051,0.049),cool*0.044,0.28);
    c=transmission(s,c,deep,0.962);
    // A last low slit of sunset glints in the same waves as the trees.
    float gap=bell((q.x-0.792)*12.23);
    float gleam=smoothstep(0.33,1.073,s.crest);
    c+=copper*gap*s.fetch*u_p.z*(0.081+0.341*gleam);
    return c*mix(0.645,1.0,smoothstep(0.67,1.41,u_resolution.x/u_resolution.y));
  }
`;

export const SNOW_MIRROR = LAKE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float bank=506.0/941.0;
    float relief=(u_p.x-0.10)/0.26;
    float extent=0.503-0.066*relief;
    Coast s=shore(fn,bank,extent,0.673,1.0+0.143*relief*relief,0.144,
                  10.3+u_p.z*4.23,0.013+0.347*u_p.z,0.59,0.0017);
    vec2 q=s.samplePoint;
    vec3 plate=landscapeAt(q,s.footprint);
    vec3 fog=weather(q,bank);
    vec3 rose=mix(vec3(1.0,0.574,0.594),gel(u_pal[3]),0.21);
    vec3 ice=mix(vec3(0.415,0.614,0.868),gel(u_pal[2]),0.30);
    float sun=exp2(fog.x*1.26+fog.y*0.46);
    float snow=smoothstep(0.132,0.50,plate.r);
    float far=smoothstep(0.013,0.064,plate.g);
    float high=bell((q.y-0.139)*7.41);
    vec3 c=skylight(plate,0.33)*(0.68+0.253*sun);
    c+=ice*far*u_p.w*(0.049*exp2(1.83*fog.y)*bell((q.y-0.33)*10.2));
    c+=mix(rose,ice,0.62)*fog.z*0.054*u_p.w;
    c=highlight(c,0.29);
    c+=rose*min(1.59,sun)*snow*(0.167+0.231*high);
    vec3 deep=mix(vec3(0.004,0.038,0.054),ice*0.058,0.23);
    c=transmission(s,c,deep,0.178+u_p.y*0.821);
    return c*(1.0-0.24*wings(fn.x));
  }
`;

// Surveyed contacts in the native 1672 by 941 gate. Horizontal
// distance down the fjord is inferred from height above the horizon.
// Do not sample the fixed reflections from the lower part of the plate.
export const ICE_WALL = LAKE + glsl`
  const vec2 feet[24]=vec2[24](
    vec2(0,700),vec2(55,694),vec2(124,688),vec2(167,682),
    vec2(222,673),vec2(281,666),vec2(342,659),vec2(406,653),
    vec2(445,644),vec2(507,639),vec2(581,632),vec2(596,626),
    vec2(634,625),vec2(676,619),vec2(754,615),vec2(843,610),
    vec2(923,605),vec2(1013,600),vec2(1091,596),vec2(1150,593),
    vec2(1155,589),vec2(1241,585),vec2(1469,581),vec2(1672,578)
  );
  float calvingFront(float x){
    float u=clamp(x,0.0,1.0)*1672.0;
    int a=0,b=23;
    for(int i=0;i<5;i++){
      int m=(a+b)/2;
      if(feet[m].x<=u)a=m;
      else b=m;
    }
    vec2 l=feet[min(a,22)],r=feet[b];
    float y=mix(l.y,r.y,(u-l.x)/(r.x-l.x))-0.81;
    // The moraine at the waterline is dark. Use the measured bank as
    // a prior to stop ice highlights and dark reflections moving the lip.
    float weight=0.0,offset=0.0;
    for(int i=-4;i<=4;i++){
      float d=float(i);
      vec3 tex=landscapeAt(vec2(x,(y+d)/941.0),1.26);
      float shade=bell(d*0.34)/(0.007+tex.g);
      offset+=d*shade;
      weight+=shade;
    }
    return (y+offset/weight)/941.0;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float scale=(u_p.x-0.14)/0.28;
    float aspect=u_resolution.x/u_resolution.y;
    float lens=coverage(aspect)*(1.003+0.146*scale);
    float halfView=aspect/(2.0*gate*lens);
    float level=0.612-0.113/lens;
    vec2 axis=vec2(clamp(0.339,halfView,1.0-halfView),level+0.042*scale);
    vec2 view=filmGate(fn,lens,axis);
    float bank=calvingFront(view.x);
    float rise=bank-0.542;
    Coast s=waterAt(view,bank,filmPixel()/lens,rise,8.53,
      0.066+0.816*u_p.y,0.857,0.00117,0.126/rise,false);
    vec2 q=s.samplePoint;
    vec3 plate=landscapeAt(q,s.footprint);
    vec3 field=weather(q,bank);
    vec3 marine=mix(vec3(0.039,0.637,0.912),gel(u_pal[1]),0.241);
    vec3 sky=mix(vec3(0.713,0.827,1.0),gel(u_pal[3]),0.194);
    vec3 dawn=mix(vec3(1.0,0.461,0.254),gel(u_pal[2]),0.169);
    float sun=exp2(1.43*field.x+0.681*field.y);
    float ice=smoothstep(0.014,0.151,plate.b-plate.r);
    float blue=smoothstep(0.061,0.193,plate.b);
    float spire=smoothstep(0.023,0.227,plate.r-plate.b);
    float shelf=0.014+0.749*q.x+0.129*bell((q.x-0.32)*5.76);
    float shadow=1.0-smoothstep(0.41,0.82,q.x);
    float exposed=spot((q-vec2(0.091,0.089))*vec2(3.82,3.419))*exp2(1.36*field.x);
    float rock=(1.0-smoothstep(0.014,0.061,plate.g))*shadow;
    float face=smoothstep(-0.117,0.044,q.y-shelf);
    // Cold air spilling out of the blue crevasses. The sheet hugs
    // the receding slope and catches gold light at the high ridges.
    float plume=field.y+0.45*field.x;
    float height=bell((q.y-shelf+0.068+0.065*plume)*10.31);
    float spindrift=height*shadow*smoothstep(-0.144,0.491,plume+0.049);
    vec3 softer=landscapeAt(q,s.footprint+12.6);
    float glint=pow(max(0.0,plate.r-0.939*softer.r),0.77);
    float crack=max(0.0,softer.b-plate.b);
    vec3 c=skylight(plate,0.241)*(0.313+0.218*sun);
    c+=marine*ice*face*(0.031+0.17*crack)*blue*u_p.z;
    c+=plate*dawn*(0.492*spire+0.783*exposed)*(0.43+0.47*sun)*u_p.z;
    c+=sky*(0.027*spindrift+0.0097*field.z)*(1.0-0.553*rock);
    c+=sky*spindrift*0.136*u_p.z*sun;
    c*=1.0-0.247*spot((q-vec2(0.561,0.474))*vec2(2.79,3.72));
    // Evening light across the far slopes beneath the ceiling of cloud.
    float air=smoothstep(0.209,0.901,q.x);
    float drift=windAt(q*vec2(6.03,9.93)+field.xy*0.572,1.48);
    float edge=q.y-0.346-0.093*q.x+0.153*field.x+0.091*drift;
    float mist=bell(edge*(10.7+2.19*field.z))*smoothstep(-0.547,0.267,drift);
    c=mix(c,sky*0.142,air*mist*smoothstep(-0.317,0.613,field.y)*0.487);
    float cap=0.255+0.497*spire+0.151*shadow*smoothstep(0.22,0.47,0.5-fn.x);
    c=highlight(c,cap);
    c+=sky*glint*shadow*u_p.w*(0.117+0.113*sun);
    c*=1.0-0.378*bell(s.edge*276.0);
    c=transmission(s,c,marine*0.043,0.881);
    float capillary=smoothstep(0.97,1.84,s.crest);
    c+=sky*s.fetch*(0.017+0.043*u_p.w)*capillary;
    return c;
  }
`;

export const MOONLIT_LOCH = LAKE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float bank=680.0/941.0;
    float aspect=u_resolution.x/u_resolution.y;
    float level=0.18+u_p.x*0.589-0.184*smoothstep(1.82,3.66,aspect);
    float travel=u_p.w*2.61;
    float spread=u_p.z;
    Coast s=shore(fn,bank,level,0.701,1.017,0.135,1.24*u_p.y,0.37+0.46*travel,0.34+travel,0.0021);
    vec2 q=s.samplePoint;
    vec3 plate=landscapeAt(q,s.footprint);
    vec3 field=weather(q,bank);
    vec3 silver=mix(vec3(0.908,0.968,1.0),gel(u_pal[3]),0.13);
    vec3 blue=mix(vec3(0.232,0.474,0.823),gel(u_pal[1]),0.27);
    // The moon is well above the distant hills at normal focal lengths.
    // A wall-sized frame sees grazing moonlight but can crop out the moon.
    vec2 moon=vec2(0.735,0.365);
    vec2 ray=metres(q-moon);
    float r=length(ray);
    float air=exp2(0.83*field.x+0.46*field.y);
    float visibility=smoothstep(0.011,0.070,plate.b);
    float corona=exp(-r/(0.077+0.112*spread));
    vec3 c=skylight(plate,0.47)*(0.451+0.13*air);
    c+=blue*visibility*air*(0.024+0.058*corona);
    c+=blue*field.z*0.024;
    float overcast=clamp(0.68+0.57*field.x+0.41*field.y,0.29,1.05);
    float cloud=0.58+0.56*overcast;
    // Thin stratus passes between the observer and the moon. The direct
    // beam and its image in the water share the same optical depth.
    float stratus=smoothstep(-0.11,0.54,field.y+0.47*field.x);
    float vapor=stratus*visibility*bell((q.y-0.277)*4.97);
    cloud*=exp(-0.76*vapor);
    c+=silver*(0.023+0.103*corona)*vapor;
    c=highlight(c,0.25);
    vec3 above=landscapeAt(q-vec2(0,0.0043),s.footprint+2.0);
    vec3 blur=landscapeAt(q,s.footprint+22.0);
    float clouds=smoothstep(-0.012,0.087,landscapeAt(q,s.footprint+3.3).b-blur.b);
    float streak=bell((q.y-0.392)*12.93)*exp2(0.713*field.y);
    float ridge=max(0.0,above.b-plate.b)*bell((q.y-0.558)*7.0);
    float veil=1.0-smoothstep(0.014,0.064,plate.b-blur.b);
    float sky=visibility*(1.0-smoothstep(0.47,0.537,q.y));
    c+=silver*corona*(0.057+0.132*clouds+0.047*streak)*visibility;
    c+=silver*(0.031+0.67*corona)*ridge;
    c+=blue*plate.b*field.z*0.149;
    // Sunlight on a rough lunar sphere. A faint, cool penumbra, a
    // mottled basalt surface and softened limb survive optical bloom.
    vec2 disk=ray/0.024;
    float limb=length(disk);
    float aa=min(0.35,0.048+s.footprint/22.58);
    float z=sqrt(max(0.0,1.0-dot(disk,disk)));
    float diffuse=smoothstep(-0.065,0.42,dot(vec3(disk,z),vec3(0.41,-0.13,0.902)));
    float albedo=0.782+0.235*brush(disk*2.417)+0.147*brush(disk*7.94);
    float phase=(0.09+1.21*diffuse)*albedo;
    float disc=1.0-smoothstep(0.995-aa,1.0+aa,limb);
    // Scattered moonlight remains visible over the unlit limb.
    float direct=phase*disc*sky*veil*cloud*(0.516-0.421*s.water);
    c+=silver*(direct+sky*cloud*(0.171*exp(-r*27.09)+0.079*bell(r/0.043)));
    c=transmission(s,c,blue*0.039,0.938);
    if(s.water>0.0){
      // A rough surface has subpixel slopes that the primary ray did
      // not resolve. Integrate their specular lobe around the reflection.
      float rough=0.047+0.153*spread;
      float alignment=spot(ray/vec2(rough*0.76,0.213+rough));
      float flecks=smoothstep(-0.19,0.83,s.crest);
      c+=silver*cloud*s.fetch*alignment*(0.047+0.96*flecks*flecks);
    }
    return c*mix(0.81,1.0,smoothstep(0.6,1.45,aspect));
  }
`;

// The near reeds meet the pond in front of the distant alder grove.
// Intersect the wave plane at each depth. Reflect only the scene above
// the relevant waterline, including the same light travelling through fog.
export const REED_BANK = LAKE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float farBank=460.0/941.0;
    float lift=0.2-u_p.z;
    float zoom=coverage(aspect)*(1.011+2.06*abs(lift));
    float halfWidth=0.5*aspect/(gate*zoom);
    float aim=clamp(0.749,halfWidth,1.0-halfWidth);
    vec2 q=filmGate(fn,zoom,vec2(aim,farBank+(0.5-farBank-lift)/zoom));
    float aa=filmPixel()/zoom;
    float lip=4.73*brush(vec2(39.0*q.x,7.19))+2.21*brush(vec2(207.0*q.x,9.17));
    float contact=(513.0-65.5*q.x+lip)/941.0;
    float swell=(u_p.y-0.06)/0.12;
    float pitch=19.61-13.07*swell;
    Coast s=waterAt(q,farBank,aa,0.083,pitch,0.188+0.143*swell,0.461,0.0021,1.0,true);
    vec2 hit=s.samplePoint;
    float reed=0.0;
    vec3 stalk=vec3(0.0);
    if(q.x<0.3){
      // The same reflected ray meets the rushes partway to the shore.
      // Below their waterline, this is the ratio of the two ray lengths.
      float fraction=clamp((q.y-contact)/max(0.0001,q.y-farBank),0.0,1.0);
      vec2 nearHit=mix(q,hit,fraction);
      stalk=landscapeAt(nearHit,mix(aa*941.0,s.footprint,fraction));
      float shadow=1.0-smoothstep(0.0071,0.0391,stalk.b+0.16*stalk.g);
      reed=shadow*(1.0-smoothstep(0.218,0.249,nearHit.x))*smoothstep(farBank-0.257,farBank-0.063,q.y);
      // Reconstruct the open bank visible through gaps between stalks.
      float delta=max(0.0,0.254-hit.x);
      hit.x+=delta*(1.0+0.59*smoothstep(0.0,0.114,delta))*s.water;
    }
    vec3 plate=landscapeAt(hit,s.footprint);
    vec3 cloud=weather(hit,farBank);
    vec3 glow=mix(vec3(1.0,0.437,0.163),gel(u_pal[3]),0.176);
    vec3 cool=mix(vec3(0.312,0.597,0.741),gel(u_pal[1]),0.24);
    float warm=smoothstep(0.005,0.284,plate.r-plate.g*0.747);
    float rim=bell((hit.x-0.944)*3.62);
    float haze=exp2(0.789*cloud.x+0.38*cloud.y);
    float glade=bell(8.4*(hit.y-0.355))*smoothstep(0.017,0.094,plate.b);
    vec3 c=skylight(plate,0.228)*(0.733+0.24*haze);
    c+=glow*warm*(0.37*plate.r+0.054)*(0.792+0.52*haze);
    c+=cool*glade*0.019*haze;
    c+=mix(cool,glow,rim*0.57)*cloud.z*(0.012+0.014*rim)*(1.0-0.964*reed);
    c=highlight(c,0.466)+glow*warm*rim*0.174;
    vec3 deep=vec3(0.0071,0.0291,0.0386);
    // Reeds in front of the far bank are dry down to their own
    // contact with the water. Only the reflected stems see the pond's
    // Fresnel loss and the colour of the water below the surface.
    float gap=0.0031+1.13*aa;
    float wet=smoothstep(contact-gap,contact+gap,q.y);
    vec3 leaf=skylight(stalk,0.209)*(0.799+0.128*haze);
    // Apply the reflection to the full silhouette first. Fading it
    // in while fading the dry stalk out exposes a hairline of the
    // much brighter open bank at their intersection.
    c=mix(c,leaf,reed);
    float shade=1.0-0.59*reed*bell((q.y-contact)/0.031);
    c=transmission(s,c,deep*shade,0.36+0.784*u_p.x);
    float glints=smoothstep(0.663,1.24,s.crest);
    c+=glow*s.water*s.fetch*rim*warm*(0.032+0.32*glints);
    c=mix(c,leaf,reed*(1.0-wet));
    return c*mix(0.714,1.0,smoothstep(0.61,1.43,aspect));
  }
`;
