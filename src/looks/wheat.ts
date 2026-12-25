// SPDX-License-Identifier: Apache-2.0
import { STARS } from './cosmos.js';
import { glsl } from './shared.js';

// A low lens looking back into the sun. Project stalks at several focus
// distances. Only the near ears resolve individual grains and awns.
export const HARVEST = STARS + glsl`
  // Two 16-bit variates are enough for an individual seed or far stalk.
  vec2 grainHash(float row,float seed){
    uint h=wfHash(floatBitsToUint(seed)^uint(int(row))*1597334677u);
    return vec2(h&65535u,h>>16)/65535.0;
  }
  float straw(float offset,float radius,float blur) {
    float width=sqrt(radius*radius+blur*blur);
    return (1.0-smoothstep(0.39*width,1.55*width,abs(offset)))*radius/width;
  }

  // Work in lengths of one ear, from tip down to the neck. The spikelets
  // overlap in two staggered rows around the central stem. Their husks
  // catch the light on the curled outer lip.
  vec3 spikelets(vec2 q,float seed,float blur,float facing) {
    float side=sign(q.x);
    float across=abs(q.x);
    float phase=side*0.23+0.12*sin(seed);
    float rank=(q.y+1.23*(across-0.025))*9.0+phase-0.62;
    float cover=0.0,backlit=0.0,luster=0.0;
    for(int n=0;n<2;n++){
      float j=floor(rank)+float(n);
      if(j<0.0||j>8.0)continue;
      vec2 h=grainHash(j,seed+side);
      float center=(j-phase+0.55+0.19*h.y)/9.0;
      float span=(0.63+0.50*bell((center-0.58)*3.81))*(0.84+0.29*h.x);
      vec2 g=vec2(across-0.024*span,q.y-center);
      g=turn(-0.23-0.19*h.y)*g;
      float tip=clamp(-g.y/(0.104*span),-1.0,1.0);
      float radius=span*(0.031-0.011*tip);
      float d=(length(vec2(g.x/radius,g.y/(0.103*span)))-1.0)*radius;
      float zone=1.0-smoothstep(0.74,1.0,abs(rank-j));
      float husk=(1.0-smoothstep(-blur,blur,d))*zone;
      float lip=straw(d,0.0039,blur)*zone*(0.62+0.34*tip);
      lip*=0.32+0.68*smoothstep(-0.009,0.004,g.x);
      float vein=straw(g.x+0.008,0.0035,blur);
      backlit=max(backlit,husk*(0.21+0.60*h.x+0.18*tip));
      luster=max(luster,(0.28+0.72*facing)*(lip+0.19*husk*vein));
      cover=max(cover,husk);
    }
    // Extend each husk into a finer tapered bristle. Project to the
    // adjacent row at the same inclination to keep the line antialiased.
    float slope=0.166+0.038*sin(seed+side)+0.052*q.y;
    float shoulder=0.023+0.023*bell((q.y-0.41)*3.75);
    float a=(q.y+(across-shoulder)/slope)*9.0+phase;
    float j=floor(a+0.5);
    float lengthwise=(j-phase)/9.0-q.y;
    vec2 h=grainHash(j,seed+side);
    float taper=1.0-smoothstep(0.063,0.175+0.21*h.x,lengthwise);
    float base=(a-j)*slope/9.0+(h.y-0.5)*(0.002+0.028*lengthwise);
    float hair=straw(base,0.0022*taper,blur)+0.28*straw(base-0.004,0.0014*taper,blur);
    hair*=1.0-smoothstep(0.31,0.5,abs(a-j));
    hair*=smoothstep(-0.06,0.015,lengthwise)*step(0.0,j)*step(j,8.0);
    return vec3(max(cover,hair),backlit,luster+hair*(0.41+0.78*facing));
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*drift();
    float px=opticalPixel();
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=vec2((fn.x-0.5)*aspect,fn.y);
    vec2 sun=vec2(0.221*aspect,0.598)+0.009*orbit(t);
    vec2 ray=p-sun;
    float r=length(ray);
    float glow=0.48+u_p.w;
    vec3 sky=gel(u_pal[1]),earth=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 day=mix(gold,vec3(peak3(gold)),0.44);
    vec3 amber=mix(earth,gold,0.35);
    float reflectance=1.0-0.42*smoothstep(0.54,0.92,luma709(amber));
    vec2 age=fract(vec2(drift()+0.23,drift()+0.73))-0.5;
    vec2 path=vec2(1.74,0.32);
    vec2 origin=p*vec2(2.94,13.2)+u_seed.xy;
    float blend=0.5-0.5*cos(TAU*(drift()+0.23));
    float haze=0.69*dot(normalize(vec2(blend,1.0-blend)),
                 vec2(brush(origin-age.x*path+vec2(37,19)),brush(origin-age.y*path)));
    haze+=0.29*brush(turn(0.57)*origin*2.16+0.32*orbit(t));
    float cloud=brush(p*vec2(4.12,21.5)+u_seed.zw-0.51*orbit(t));
    float clear=smoothstep(0.58,0.98,p.y+0.132*haze+0.042*cloud);
    float cirrus=brush(p*vec2(4.17,44.0)+u_seed.wz+haze*0.43+0.33*orbit(t));
    float vapor=exp2((1.25*haze+0.49*cloud+0.23*cirrus)*(0.38+0.62*clear));
    float sunset=bell((p.y-0.535)*4.57);
    vec3 c=mix(earth,sky,clear)*(0.086+0.106*sunset)*vapor;
    c+=mix(earth,amber,0.71)*sunset*(0.139+0.027*haze);
    float veil=glow*exp(-3.83*r);
    vec2 direction=ray/max(0.0001,r);
    float shaft=0.54+0.135*brush(16.43*direction+u_seed.xz+0.53*orbit(t))
                    +0.16*brush(5.21*direction+u_seed.xy-0.73*orbit(t));
    c+=mix(earth,gold,0.68)*veil*0.51*(0.45+1.12*shaft);
    // Only sample five octaves of relief near the distant horizon.
    if(p.y<0.23){
      c*=0.24;
    } else if(p.y<0.57){
      float ridge=0.406+0.036*sin(2.68*p.x+u_seed.z)+0.052*billow(p*vec2(2.62,0.23)+u_seed.wz);
      c*=0.24+0.76*smoothstep(ridge-0.033,ridge+0.011,p.y);
    }
    float mid=luma709(c)/0.179;
    c=c*inversesqrt(1.0+mid*mid);
    // Preserve a small solar disc and the saturated haze around it.
    float radius=0.026*clamp(aspect,0.61,1.0);
    float disc=1.0-smoothstep(radius-0.002-px,radius+0.002+px,r);
    c+=day*glow*(1.57*disc+0.72*exp(-r*33.0));

    float wind=0.08+0.92*u_p.y;
    float heightShift=(u_p.x-0.5)*0.28;
    float density=0.75+0.50*u_complexity;
    float glowAcross=glow*exp(-abs(ray.x)*3.5);
    float farBlur=0.010+px*0.76;
    // The distant crop is beyond the depth of field. Integrate whole ears,
    // tapering each row to a warm, soft horizon.
    for(int i=0;i<3;i++){
      float k=float(i),z=k*0.5;
      if(p.y>0.57+heightShift*0.54+0.246*z)continue;
      float pitch=(38.0-25.0*z)*density;
      float wave=sin(2.63*p.x-t+1.24*k+u_seed.w);
      float size=(0.058+0.107*z)*(0.73+0.53*u_p.z);
      float x=(p.x-(0.19+0.17*wind*wave)*p.y*p.y)*pitch+u_seed.z+4.56*k;
      for(int n=0;n<2;n++){
        float id=floor(x)+float(n);
        vec2 h=grainHash(id,k+u_seed.y);
        float top=0.38+heightShift*0.54+(h.x-0.55)*(0.08+0.31*z)+0.048*wave;
        float dx=(x-id-0.33*(h.y-0.5))/pitch;
        float spike=bell((p.y-top+size*0.46)/(size*0.46+farBlur));
        float zone=1.0-smoothstep(0.66,0.99,abs(x-id));
        float stalk=bell(dx/farBlur)*(1.0-smoothstep(top-0.93*size,top,p.y))*0.24;
        float head=bell(dx/(farBlur+size*0.038))*0.69*spike;
        float light=(0.23+0.77*spike)*glowAcross;
        vec3 pigment=earth*(0.008+0.041*h.y)+amber*light*(0.09+0.25*h.y);
        c=mix(c,pigment,zone*(stalk+head));
      }
    }
    c+=amber*veil*(0.09+0.23*shaft)*smoothstep(0.0,0.29,-ray.y);

    // Defocused reflections on the far grains follow the same moving
    // field. Broad, dim discs overlap with a smaller layer of pollen.
    vec2 flurry=p*vec2(8.3,9.7)+u_seed.xz+0.34*orbit(t);
    vec2 mist=hash22(floor(flurry)+u_seed.wz);
    vec2 soft=fract(flurry)-0.5-0.48*(mist-0.5);
    float aperture=length(soft)/(0.035+0.139*mist.x);
    float bokeh=1.0-smoothstep(0.49,1.39,aperture);
    bokeh*=smoothstep(0.31,0.88,mist.y)*bell((p.y-0.405)*5.87);
    c+=mix(gold,day,0.24)*glow*bokeh*(0.036+0.36*veil);
    // A fringe of scattered light breaks up the distant field below
    // the horizon and carries the wind between individual stalks.
    float furrow=brush(p*vec2(23.6,4.21)+u_seed.xw-0.74*orbit(t));
    float shafts=bell((p.y-0.24+0.048*furrow)*5.17);
    c+=amber*(0.007+0.15*veil)*shafts*exp2(1.42*furrow);

    float lightAcross=reflectance*glow*(0.25+0.75*exp(-2.6*abs(ray.x)));
    float high=smoothstep(-0.04,0.54,p.y);
    float sideLight=1.0-2.0*smoothstep(-0.065,0.065,ray.x);
    // Each clump rides the same travelling gust but bends according to
    // its own height and stiffness. Revisit the two closest roots so the
    // tips can overlap and cross over one another in the wind.
    for(int i=0;i<5;i++){
      float k=float(i),z=min(1.0,k/3.0);
      float pitch=(11.2*exp(-0.58*k))*density;
      float wave=2.76*p.x-t+u_seed.y+0.36*k;
      float gust=0.21*sin(wave)+0.047*cos(2.0*wave-0.43*k);
      float x=(p.x-(0.145+wind*gust)*p.y*p.y)*pitch+u_seed.w+3.37*k;
      bool focal=i==3;
      float cell=floor(x);
      for(int m=0;m<2;m++){
        if(focal&&m>0)break;
        float id=focal?1.0:cell+float(m);
        vec2 h=hash22(vec2(id,k)+u_seed.xy);
        float top=0.416+0.15*z+(0.22+0.32*z)*(h.x-0.46)+heightShift;
        float lengthEar=(0.108+0.24*z)*(0.65+0.67*u_p.z)*(0.82+0.36*h.y);
        if(focal){
          top=0.765+heightShift*0.64+0.036*(h.x-0.5);
          lengthEar=0.393*(0.71+0.58*u_p.z);
        }
        if(p.y>top+lengthEar*0.47+0.04)continue;
        vec2 v=hash22(vec2(k,id)+u_seed.wz);
        float bend=(v.x-0.5)*(0.53+0.56*p.y)+0.065*wind*sin(2.0*t+7.17*v.y);
        float dx=(x-id-0.54*(h.y-0.5)-bend*p.y*p.y)/pitch;
        if(focal){
          float lean=0.346+wind*(0.103*sin(t+u_seed.x)+0.047*cos(2.0*t+u_seed.y));
          dx=p.x+0.342*aspect-(lean*p.y+0.068)*p.y*clamp(0.65*aspect,0.29,1.0);
        }
        float blur=px*0.71+(i==4?0.018:(i==0?0.0067:0.00074))+0.0024*v.y*v.y;
        if(focal)blur=px*0.59+0.00031;
        if(abs(dx)>lengthEar*0.46+2.0*blur)continue;
        float bias=focal?1.0:1.0-smoothstep(0.83,0.99,abs(x-id));
        vec2 q=vec2(dx,top-p.y)/lengthEar;
        // The flag leaf rises from a node on the stem, then arches out.
        float along=1.35+0.52*v.y-q.y;
        float leafFade=smoothstep(0.0,0.13,along)*(1.0-smoothstep(0.37,0.63+0.26*h.y,along));
        float side=v.x>0.52 ? 1.0 : -1.0;
        float blade=side*(0.057+(0.31+0.26*h.x)*along)*along;
        float leafDist=(q.x-blade)*lengthEar;
        float light=lightAcross*(0.63+0.37*v.y);
        if(leafFade>0.0){
          float leaf=straw(leafDist,0.032*lengthEar*leafFade,blur);
          float leafEdge=straw(abs(leafDist)-0.016*lengthEar,0.0013,blur);
          c=mix(c,earth*(0.016+0.056*high)+gold*light*leafEdge*0.31,leaf*bias);
        }
        if(abs(dx)>lengthEar*0.149+2.0*blur)continue;
        float facing=0.5+0.5*sideLight*dx*inversesqrt(dx*dx+blur*blur);
        float stemRadius=lengthEar*(0.0095+0.009*clamp(q.y,0.0,1.4));
        float stem=straw(dx,stemRadius,blur)*smoothstep(0.02,0.21,q.y);
        vec3 head=vec3(0);
        if(i==0||i==4){
          float profile=bell((q.y-0.49)*2.82);
          float size=lengthEar*0.043;
          float form=profile*bell(dx/(blur+size));
          float edge=profile*bell((dx-sideLight*size)/(blur+0.32*size));
          stem*=1.0-0.62*profile;
          head=vec3(0.76*form,form*0.43,0.073*edge);
        } else if(q.y<1.16){
          head=spikelets(q,h.x*19.3,blur/lengthEar,facing);
        }
        float cover=min(1.0,max(stem,head.x));
        float rim=straw(abs(dx)-stemRadius,0.00112,blur)*stem*facing;
        vec3 body=earth*(0.006+0.021*h.y+0.027*high);
        body+=amber*light*high*(0.019+0.38*head.y);
        c=mix(c,body*high,cover*bias);
        c+=mix(amber,gold,0.74)*light*high*bias*(0.79*rim+2.43*head.z);
      }
    }
    c+=stars(p+0.053*orbit(t),13.17,3.1,t,0.16,0.45,day)*(0.17+veil);
    c+=amber*veil*(0.045*bell(ray.y*4.34)+0.19*exp(-r*21.0));
    // A roll-off for broad diffuse highlights. The solar image and the
    // finest specular glints retain several stops above the shoulder.
    c+=u_pal[0]*0.35;
    float y=luma709(c);
    float shoulder=0.084+0.073*(1.0-exp(-max(0.0,y-0.084)/0.073));
    float specular=smoothstep(0.32,0.87,y);
    c*=mix(min(1.0,shoulder/max(0.0001,y)),1.0,specular);
    float aureole=0.34*bell(r/(radius*1.61))+0.061*exp(-r/(radius*3.14));
    return c+glow*aureole*mix(amber,day,0.46);
  }
`;
