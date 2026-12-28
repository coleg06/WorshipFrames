// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';
import { PARADE } from './parade.js';

// Strips of tissue and foil in six planes. An oblique fold catches a
// different light on each face. The nearer and farther pieces have a
// larger circle of confusion than the ones at the focus distance.
export const SPARK_DRIFT = SPECTRAL_LIGHT + RETURN_LIGHT + PARADE + glsl`
  float paperCoverage(float distance,float halfWidth,float spread) {
    // Integrate a box with a soft footprint. A piece turning edge-on
    // loses light instead of popping back to a full pixel.
    return smoothstep(-spread,spread,distance+halfWidth)
          -smoothstep(-spread,spread,distance-halfWidth);
  }
  // The four overlapping footprints integrate the aperture even
  // between mip levels. A single coarse texel squares off the lamps.
  float lampBank(vec2 p,float lod) {
    vec2 spread=vec2(0.653*exp2(lod))/vec2(textureSize(u_material,0));
    vec3 c=textureLod(u_material,p+spread,lod).rgb+textureLod(u_material,p-spread,lod).rgb;
    spread.y=-spread.y;
    c+=textureLod(u_material,p+spread,lod).rgb+textureLod(u_material,p-spread,lod).rgb;
    return luma709(c*0.25);
  }
  // Banks of lamps stand beyond the falling foil. Keep the lamps
  // round and the banks against the wings, even on a tall screen.
  float cove(vec2 fn,vec2 key,vec2 air){
    float aspect=u_resolution.x/u_resolution.y;
    float rack=9.71+3.37*key.y;
    float lod=log2(max(float(textureSize(u_material,0).y)*opticalPixel(),2.37+rack));
    vec2 dist=vec2(fn.x,1.0-fn.x)*(aspect*0.551);
    float y=0.99-0.98*fn.y;
    float left=lampBank(vec2(0.01+dist.x,y),lod);
    float right=lampBank(vec2(0.99-dist.y,y),lod);
    // On narrow stages the blurred sources can meet in the centre.
    // Keep the exposure on its own wing without distorting the lenses.
    vec2 fade=1.0-smoothstep(vec2(0.231),vec2(0.461),dist);
    fade*=1.0-smoothstep(vec2(0.051),vec2(0.347),vec2(fn.x,1.0-fn.x));
    float dust=brush(2.173*framePoint(fn)+u_seed.zx+0.17*air);
    vec2 outputLight=vec2(left,right)*(0.879+0.233*key);
    return dot(fade,outputLight)*(0.79+0.173*dust);
  }
  // A broken strip light in the wings runs past the crease as the
  // mirror foil turns. Widen the highlight when it leaves focus.
  vec2 mirrorStrip(vec2 h,float theta,float x,float y,float blur){
    vec2 at=vec2(0.5+0.441*sin(theta+0.717*h.x)+0.051*x,
                 0.5+0.327*cos(theta-1.69*h.y)+0.153*y);
    float lod=3.57+log2(1.0+4.17*blur);
    float light=luma709(textureLod(u_material,at,lod).rgb);
    float w=0.179+0.37*blur;
    float hot=bell(sin(theta+0.017*x)/w);
    float rim=bell(sin(theta-0.341-0.057*x)/(0.31*w+0.051));
    return vec2(hot+0.73*rim,light);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase();
    float travel=boundedTravel(1.097,1.073);
    vec2 key=lampOrbit(u_seed.z+1.29,phase,travel);
    vec2 air=lampOrbit(u_seed.x+0.637,returnPhase(phase),travel);
    vec2 p=framePoint(fn);
    float px=opticalPixel();
    vec2 n=2.0*fn-1.0;
    float wing=smoothstep(0.41,1.13,length(n*vec2(0.937,1.073)));
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 purple=dispersed(right,-0.89);
    vec3 white=mix(vec3(1),gold,0.291);
    float sweep=0.319*key.x;
    float side=smoothstep(-0.813,0.723,n.x+sweep-0.29*n.y);
    vec3 wash=mix(left,purple,side);
    float haze=0.87*billow(p*2.11+u_seed.xy+air*0.39);
    float rig=cove(fn,key,air);
    float shaft=bell((n.x+0.337*n.y+0.491+0.153*key.y)*3.19);
    float lamp=spot((n-vec2(0.813,1.071)+0.237*air)*vec2(2.413,1.93));
    vec3 c=wash*(0.011+0.061*wing*wing)*exp2(1.117*haze);
    c+=right*lamp*0.279+left*shaft*0.037*(1.0+n.y);
    c+=mix(wash,mix(gold,white,0.37),0.317+0.23*min(rig,1.0))*rig*(0.531+0.341*wing);
    float bloom=spot((n-vec2(-0.87,0.913)+0.31*key)*vec2(3.93,3.37));
    c+=mix(left,white,0.31)*bloom*(0.239+0.29*haze)*(1.0-0.39*rig);
    float floorBounce=bell((n.y+1.379-0.191*air.x+0.331*haze)*2.331);
    c+=gold*wing*floorBounce*(0.017+0.093*shaft);
    float size=0.817+1.079*u_p.y;
    float flutter=0.13+0.917*u_p.x;
    float tumble=0.39+1.71*u_p.w;
    vec3 light=vec3(0),spark=vec3(0);
    for(int i=0;i<6;i++){
      float j=float(i);
      float z=j*0.2;
      float pitch=15.17*exp(-1.979*z);
      float rows=floor(pitch*(0.741+0.951*z)+0.5);
      float twist=0.319*j+u_seed.w;
      float wave=swingAt(twist,phase,travel);
      float wind=swingAt(2.671*twist,returnPhase(phase),travel);
      vec2 field=p*pitch+u_seed.xw+vec2(j,1.71*j)*4.731;
      field+=vec2(flutter*(0.931*wave+0.173*wind),rows*phase/TAU+0.161*wave);
      vec2 id,h;
      vec2 v=parcel(field,rows,j,id,h);
      vec2 m=hash22(id.yx+u_seed.wz+j*13.37);
      // Move each slip as a rigid piece. The wind acts on the lane
      // first, then on the centre of this slip after assigning its id.
      float spin=swingAt(TAU*m.y,phase*(1.0+mod(j,2.0)),travel);
      float sway=0.043*flutter*spin;
      vec2 d=v-0.239*(m-0.5)-vec2(sway,0.027*spin);
      vec2 centre=fn-0.5-d*vec2(u_resolution.y/u_resolution.x,1.0)/pitch;
      float sideLight=smoothstep(0.113,0.531,length(centre*vec2(0.817,1.257)));
      float count=smoothstep(0.93,1.163,h.x+0.003+0.511*u_complexity+0.281*sideLight);
      if(count<=0.0)continue;
      float roll=TAU*h.y+tumble*(0.617*spin+0.327*wind);
      vec2 q=turn(roll)*d;
      float angle=5.311*m.x+tumble*(0.573*wave+1.127*spin);
      float incline=cos(angle);
      float lengthY=size*(0.063+0.039*h.y);
      float y=clamp(q.y/lengthY,-1.0,1.0);
      float twistY=y*0.473*(h.x-0.39);
      float halfX=lengthY*(0.157+0.261*m.y)*(0.053+0.947*abs(cos(angle+twistY)));
      float bend=sin(angle)*(0.119+0.337*h.y);
      q.x+=bend*lengthY*y*y;
      float blur=0.0031+0.119*pow(abs(z-0.604)*1.671,2.0);
      float spread=length(vec2(blur,0.839*px*pitch));
      float x=clamp(q.x/halfX,-1.0,1.0);
      float dy=q.y+q.x*(h.y-0.5)*0.271;
      float shape=paperCoverage(q.x,halfX,spread)*paperCoverage(dy,lengthY,spread);
      float taper=1.0-smoothstep(0.449,0.499,max(abs(v.x),abs(v.y)));
      float centreAngle=angle-0.57*key.y-0.197*air.x;
      float turnLight=centreAngle+twistY+2.73*bend*y+0.43*y;
      float focus=spread/lengthY;
      float hinge=y+0.47-0.671*m.x+0.151*x;
      float crease=bell(hinge/(0.061+0.77*focus));
      turnLight+=0.391*tanh(hinge/(0.059+focus))+0.263*x;
      float front=0.5+0.5*cos(turnLight);
      float foil=smoothstep(0.311,0.617,h.x);
      float edge=bell((abs(q.x)-halfX)/(0.0041+spread));
      vec2 box=mirrorStrip(h,turnLight,x,y,focus);
      float glint=(0.173+2.73*u_p.z)*(0.17+0.83*foil);
      float shine=glint*(0.491+0.531*m.x+0.67*crease)*(0.83*box.x+2.97*box.y);
      float goldLine=bell((hinge+0.081+0.117*sin(turnLight))/(0.067+focus));
      vec3 face=mix(left,right,smoothstep(0.191,0.79,m.y));
      face=mix(face,gold,smoothstep(0.67,0.73,h.y));
      vec3 paper=mix(mix(wash,face,0.753),face,front);
      float reflection=0.071+0.71*front+0.27*key.x*incline+0.317*crease;
      reflection*=0.451+0.671*smoothstep(-0.519,0.217,hinge)+0.397*x+0.493*y*y;
      float strength=count*taper*(0.071+1.237*sideLight)*(0.583+0.71*z);
      vec3 specular=mix(face,white,0.381+0.39*box.x);
      vec3 surface=paper*max(0.071,reflection)*(1.0+1.437*rig)+specular*(shine+(0.481*goldLine+0.337*edge)*foil);
      float radius=0.77*lengthY+0.73*blur+0.039;
      float glow=spot(d/radius);
      // Integrate the bounce at the centre of the paper. Continuing
      // a facet reflection beyond its edge would leave a hard streak.
      float gleam=glint*bell(sin(centreAngle)*3.71);
      float soft=bell((z-0.99)*7.3)+0.71*bell(z*6.97);
      float dist=length(d)/(0.837*lengthY+blur);
      float pupil=0.79*(1.0-smoothstep(0.41,1.117,dist))+0.21*bell((dist-0.831)*4.73);
      vec3 aura=mix(face,white,0.537)*gleam*(0.067*glow+0.131*pupil*soft);
      // Self-shadow the less polished back and let the nearest slip
      // interrupt the light from the others in the same sightline.
      float transmittance=1.0-shape*taper*count*(0.83-0.317*soft);
      c*=transmittance;
      light=light*transmittance+strength*(shape*surface+aura);
      float sun=bell((turnLight-0.73*incline)*0.47);
      float pin=shape*glint*(0.29+sun)*box.x*inversesqrt(1.0+focus*focus);
      spark=spark*transmittance+strength*white*pin*(0.183+0.631*edge+0.839*crease);
    }
    vec3 print=negativeLight(c,light,fn);
    vec3 headroom=max(vec3(0),1.0-print);
    float accent=0.063+0.69*wing*wing;
    return print+headroom*spark*accent*inversesqrt(1.0+spark*spark);
  }
`;
