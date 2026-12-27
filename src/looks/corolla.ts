// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// A radial array of curved brass stems. The tangent of each stem
// sets the orientation of the socket and of its blown-glass capsule.
// Measure across the curve in the direction of the normal so the
// rod stays the same gauge as the light opens and closes.
export const RADIAL_WAVE_SPOKES = FOUNDRY + glsl`
  vec2 bendAt(float r,vec2 m,vec2 n) {
    float k=3.713*r;
    float sweep=0.069+0.531*u_p.z;
    float wave=m.x*sin(k)+m.y*cos(k);
    float delta=m.x*cos(k)-m.y*sin(k);
    float offset=0.697*r+0.27*n.x+0.213*m.y+r*sweep*wave;
    float slope=0.697+sweep*(wave+k*delta);
    return vec2(offset,slope);
  }
  vec3 reflectionAt(vec3 normal,vec3 amber,vec3 copper,vec3 white,float cone,float pan) {
    vec3 ray=reflect(vec3(0,0,-1),normal);
    ray.xz=turn(pan)*ray.xz;
    vec3 sky=shopWindow(ray,cone);
    float key=studioBox(ray,normalize(vec3(-0.59,0.73,0.19)),0.337,cone);
    float box=softTrace(ray.y-0.53*ray.x+0.219,0.16,cone);
    float slash=softTrace(ray.y+0.53*ray.x-0.397,0.073,cone);
    vec3 c=workshopDye(sky,white,amber,amber);
    c+=white*(key*1.139+box*0.179+slash*0.173);
    c+=copper*(0.031+0.31*max(0.0,ray.y));
    c+=amber*softTrace(ray.z+0.741,0.191,cone)*0.57;
    return c;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float time=lightPhase(),travel=boundedTravel(1.247,1.053);
    vec2 m=lampOrbit(0.211*u_seed.w,time,travel);
    vec2 n=lampOrbit(1.341+0.319*u_seed.z,-time,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.61,1.19,aspect);
    float wide=smoothstep(2.193,4.71,aspect);
    vec2 p=framePoint(fn);
    float size=min(0.411+0.021*wide,0.423*aspect);
    vec2 center=vec2(-min(aspect*0.239,aspect*0.477-size),0.017+0.169*tall);
    center+=size*(0.017*m+0.023*n);
    float squash=0.869+0.077*n.y;
    vec2 q=turn(-0.451)*(p-center)/(size*vec2(squash,1));
    float aa=0.91*opticalPixel()/(size*squash);
    float count=floor(u_p.x+0.5);
    float pitch=TAU/count;
    float width=u_p.y*(1.27+0.37*u_complexity);
    float trim=1.0-0.391*smoothstep(18.0,28.0,count);
    float r=length(q),a=atan(q.y,q.x+0.000001);
    vec3 red=gel(u_pal[1]),coral=gel(u_pal[2]),peach=gel(u_pal[3]);
    float meter=1.0/(0.731+0.93*luma709(peach)+0.43*luma709(coral));
    vec3 copper=mix(coral,vec3(1,0.439,0.173),0.531);
    vec3 white=mix(lampColour(),vec3(1,0.941,0.873),0.591);
    vec3 amber=mix(peach,white,0.219);
    vec2 bend=bendAt(r,m,n);
    float pan=0.311*n.x+0.21*m.y;
    float index=floor((a-bend.x)/pitch+0.5);
    float theta=pitch*index;
    float angle=theta+bend.x;
    vec2 ray=vec2(cos(angle),sin(angle));
    vec2 across=vec2(-ray.y,ray.x);
    float roll=r*bend.y;
    float cosine=inversesqrt(1.0+roll*roll);
    float x=dot(q,across)*cosine;
    vec2 axis=(across-ray*roll)*cosine;
    float phase=theta*3.0+0.391*u_seed.x;
    float extent=0.777+0.079*cos(theta*5.0+u_seed.y)
               +0.089*(n.x*cos(phase)+n.y*sin(phase));
    float scale=0.717+0.293*width/0.013;
    float socket=0.0233*scale;
    float coneWidth=0.0241*scale;
    float bright=0.53+0.47*sin(4.0*theta+1.731*m.x+0.231*n.y);
    float watt=0.179+u_p.w*(0.393+1.37*bright);
    float haze=bell((r-0.791)*3.73);
    vec2 roomAt=0.5+gelPoint(fn)*vec2(0.291,-0.41)+0.01*m;
    vec3 room=textureLod(u_material,roomAt,5.373).rgb;
    vec3 roomTint=workshopDye(room,mix(white,red,0.53),coral,red);
    float plaster=brush(3.79*p+u_seed.yw)+0.491*grainField(p,137.1);
    float glow=spot((p-center)*vec2(1.91,2.17));
    float beam=bell((p.x+0.63*p.y-0.611-0.277*n.x)*3.31);
    vec3 c=red*(0.007+0.061*glow+0.041*beam)+roomTint*(0.091+0.193*glow);
    c*=meter*(0.837+0.149*plaster);
    c+=coral*haze*(0.009+0.019*u_p.w)*meter;
    float radial=smoothstep(0.087,0.207,r)*(1.0-smoothstep(0.57,1.037,r));
    float shadow=softTrace(x+0.021*sin(angle-1.3),width*1.71,aa+0.029);
    shadow*=smoothstep(0.0,0.271*pitch,0.5*pitch-abs(a-angle));
    c*=1.0-0.691*shadow*radial;
    vec3 emission=vec3(0.0);
    if(r>0.091 && r<1.113) {
      // Integrate an unresolved brass stem over the pixel before
      // sampling its reflected window. Keep its projected energy.
      float opticalWidth=max(width,1.071*aa);
      float distance=abs(x)-opticalWidth;
      float lengthCut=extent-r;
      float rod=(1.0-smoothstep(-aa,aa,distance))*smoothstep(-aa,aa,lengthCut)*width/opticalWidth;
      if(rod>0.0) {
        float f=clamp(x/opticalWidth,-1.0,1.0);
        vec3 normal=vec3(axis*f,sqrt(max(0.0,1.0-f*f)));
        vec3 wire=reflectionAt(normal,amber,copper,white,0.071+1.193*aa/width,pan);
        vec3 average=amber*(0.091+0.119*bell(2.719*(axis.y-0.47)))+copper*0.037;
        wire=mix(average,wire,smoothstep(0.47,1.473,width/aa));
        float glint=softTrace(x-0.41*width*sin(angle+pan),0.197*width,aa);
        wire+=amber*(0.047+0.71*glint)*watt*bell(lengthCut*4.37);
        float edge=softTrace(abs(x)-0.769*width,0.183*width,aa);
        wire+=peach*(0.19+0.29*sin(3.0*angle+pan))*edge;
        c=mix(c,wire,rod);
      }
      // A compression collar at the foot of each brass stem.
      float base=max(abs(x)-min(width*1.49,0.071*pitch),abs(r-0.187)-0.027);
      float joint=1.0-smoothstep(-aa,aa,base);
      float ring=softTrace(r-0.201,0.0037,aa);
      vec3 collar=copper*(0.091+0.53*ring)+amber*0.573*softTrace(x+0.37*width,0.49*width,aa);
      c=mix(c,collar,joint);
    }
    // A rigid socket continues along the tangent instead of bending
    // with the rest of the stem. Allow it to cross a sector boundary.
    // Sum the local glow from the adjacent two lamps before metering.
    if(r>0.317 && r<1.471)for(int i=-1;i<=1;i++) {
      float radialAngle=theta+float(i)*pitch;
      float lobe=radialAngle*3.0+0.391*u_seed.x;
      float endAt=0.777+0.079*cos(radialAngle*5.0+u_seed.y)
                 +0.089*(n.x*cos(lobe)+n.y*sin(lobe));
      vec2 tipBend=bendAt(endAt,m,n);
      vec2 outwards=vec2(cos(radialAngle+tipBend.x),sin(radialAngle+tipBend.x));
      vec2 tip=endAt*outwards;
      vec2 endAxis=normalize(outwards.yx*vec2(-1,1)-outwards*(endAt*tipBend.y));
      vec2 along=vec2(endAxis.y,-endAxis.x);
      vec2 pos=vec2(dot(q-tip,endAxis),dot(q-tip,along));
      float level=0.53+0.47*sin(4.0*radialAngle+1.731*m.x+0.231*n.y);
      float light=0.179+u_p.w*(0.393+1.37*level);
      float seat=max(abs(pos.x)-socket,abs(pos.y+0.023)-0.041);
      if(seat<aa) {
        float f=clamp(pos.x/socket,-1.0,1.0);
        vec3 normal=vec3(endAxis*f,sqrt(max(0.0,1.0-f*f)));
        float lip=softTrace(abs(pos.y+0.019)-0.027,0.0037,aa);
        vec3 lamp=reflectionAt(normal,amber,copper,white,0.071+0.69*aa/socket,pan);
        lamp+=amber*lip*0.473;
        lamp+=peach*light*0.057;
        c=mix(c,lamp,1.0-smoothstep(-aa,aa,seat));
      }
      float alongGlass=pos.y-0.031;
      vec2 capsule=vec2(pos.x,alongGlass-clamp(alongGlass,0.0,0.069*scale));
      float border=length(capsule)-coneWidth;
      float glass=1.0-smoothstep(-aa,aa,border);
      float band=softTrace(border+0.137*coneWidth,0.113*coneWidth,aa);
      float filament=softTrace(pos.x,0.29*coneWidth,aa);
      float tipHeat=bell((pos.y-0.069)*21.97);
      vec3 bulb=mix(peach,white,0.191+0.63*filament);
      bulb*=0.137+light*(0.291+1.179*filament+0.391*tipHeat);
      bulb+=white*0.33*band;
      float flare=softTrace(pos.x+0.69*coneWidth,0.131*coneWidth,aa);
      bulb+=white*0.47*flare*tipHeat;
      c=mix(c,bulb,glass);
      vec2 delta=pos-vec2(0,0.063*scale);
      float halo=spot(delta*vec2(29.37,17.19));
      float f=spot(delta*vec2(11.39,9.73));
      float veil=smoothstep(0.0,0.63*pitch,1.5*pitch-abs(a-bend.x-radialAngle));
      float glow=softTrace(border,0.0149,aa);
      float lux=light*meter*veil*trim;
      emission+=(peach*(0.067*halo+0.033*f+0.051*glow)+coral*(0.057*f))*lux;
    }
    float inner=r-0.171;
    float metal=1.0-smoothstep(-aa,aa,inner);
    if(metal>0.0){
      vec2 st=q/0.177;
      vec3 normal=normalize(vec3(st,sqrt(max(0.019,1.0-dot(st,st)))));
      float f=softTrace(r-0.149,0.0037,aa);
      float line=softTrace(r-0.121,0.0019,aa);
      vec3 lid=reflectionAt(normal,amber,copper,white,0.071+5.79*aa,pan);
      float highlight=0.61+0.39*cos(a-1.79+pan);
      vec3 knob=lid*(0.391+0.31*highlight)+amber*highlight*(0.71*f+0.391*line);
      c=mix(c,knob,metal);
    }
    float falloff=length((fn-0.5)*vec2(0.873,1.579));
    float shoulder=0.191+1.39*smoothstep(0.257,0.651,falloff);
    c*=0.837+0.193*trim;
    c+=emission+u_pal[0]*0.53;
    float luminance=luma709(c)/shoulder;
    return c*inversesqrt(1.0+luminance*luminance);
  }
`;
