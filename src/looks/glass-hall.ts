// SPDX-License-Identifier: Apache-2.0
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';
import { DOLLY } from './dolly.js';

// A brushed octagonal sleeve with polished glass ribs. Intersect
// the wall once, then composite the visible rims from back to front.
// Each pane has an illuminated front, a bevel and a recessed return.
export const GLASS_HALL = SPECTRAL_LIGHT + DOLLY + GLINT_ZONE + glsl`
  vec2 octagon(vec2 q){
    vec2 a=abs(q);
    float straight=max(a.x,a.y);
    float diagonal=0.70710678*(a.x+a.y);
    return vec2(max(straight,diagonal),abs(straight-diagonal));
  }
  float wallDepth(vec2 ray,vec2 eye) {
    const mat2 diagonal=mat2(0.70710678,0.70710678,-0.70710678,0.70710678);
    vec4 normal=vec4(ray,diagonal*ray);
    vec4 origin=vec4(eye,diagonal*eye);
    vec4 slope=abs(normal)/(1.07-sign(normal)*origin);
    vec2 m=max(slope.xy,slope.zw);
    return 1.0/max(0.037,max(m.x,m.y));
  }
  vec2 panelNormal(vec2 contact) {
    vec2 q=abs(contact);
    vec2 side=q.x>q.y?vec2(1,0):vec2(0,1);
    return sign(contact)*(max(q.x,q.y)>0.70710678*(q.x+q.y)?side:vec2(0.70710678));
  }
  float satinPanel(vec2 at,float footprint){
    float lod=log2(max(1.0,941.0*footprint));
    vec3 base=textureLod(u_material,at,lod).rgb;
    return clamp(3.291*luma709(base),0.21,2.19);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase();
    float travel=boundedTravel(1.091,1.137);
    float roll=swingAt(u_seed.w,phase,travel);
    float nod=swingAt(u_seed.y+0.791,phase,travel);
    float tilt=swingAt(u_seed.z,2.0*phase,travel);
    float aspect=u_outputRes.x/u_outputRes.y;
    float lens=clamp(pow(aspect/1.777,0.451),0.547,2.183);
    vec2 look=vec2(0.157*roll+0.103,0.063*nod);
    vec2 eye=vec2(0.217*nod,0.137*tilt);
    vec2 p=(fn-0.5)*vec2(aspect,1)/lens-look;
    vec2 ray=turn(0.239+0.139*tilt)*p;
    float px=opticalPixel()/lens;
    float shift=dolly(0.719,0.0991);
    float pitch=0.661+1.193*(u_p.x-1.2);
    float wire=0.729*u_p.y;
    float rails=u_p.z;
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 silver=lampColour();
    vec3 ruby=dispersed(u_pal[1],-1.137),jade=dispersed(u_pal[2],0.791);
    vec3 haze=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(haze,vec3(3.17,1.97,1.571)));
    // On the interior wall, scatter the light along the grain of
    // the brushed reflector. The seams run through all eight corners.
    float wall=wallDepth(ray,eye);
    vec2 where=eye+wall*ray;
    float corner=octagon(where).y;
    float xaa=px*wall;
    float wash=0.51+0.49*sin(2.137*wall+u_seed.x+1.107*nod+1.73*where.y);
    vec3 gelWall=mix(left,right,smoothstep(-0.79,0.79,where.x+0.27*where.y));
    float rim=strip(corner,0.0037,xaa);
    float seam=strip(corner-0.043,0.00173,xaa);
    vec2 plane=panelNormal(where);
    float axis=dot(plane,ray);
    float across=dot(vec2(-plane.y,plane.x),where);
    float along=wall/pitch+shift;
    float slope=xaa*wall/pitch;
    float bay=fract(along);
    float bracket=strip(corner-0.119,0.013,xaa);
    float gasket=strip(corner-0.147,0.007,xaa);
    float rail=rails*(0.319*rim+0.119*seam+0.091*bracket)*(0.29+wash);
    float grain=satinPanel(vec2(0.073+0.841*bay,0.5+across),max(slope,xaa));
    grain=mix(1.0,grain,smoothstep(0.0,0.037,min(bay,1.0-bay)));
    float louver=strip(sin(PI*bay*13.0),0.191,slope*41.0);
    float depth=exp(-0.319*wall);
    float shaft=0.5+0.49*sin(7.91*across+4.73*plane.x+2.33*plane.y+0.731*tilt);
    float bounce=bell((across-0.219*nod+0.11*plane.x)*6.3);
    // Reflect the inner light strip in the brushed side of the next
    // bay. The virtual strip is as far behind the panel as the real
    // strip stands in front. Rough metal spreads it along the grain.
    float path=0.223/max(0.037,axis);
    float echoZ=wall+path;
    float gap=fract(echoZ/pitch+shift+0.5)-0.5;
    float spread=0.033+0.039*shaft;
    float ghost=strip(gap,spread,1.39*slope);
    float tail=strip(fract(gap+0.419)-0.5,0.139,1.39*slope);
    float wallFill=0.0063+0.019*shaft+0.13*bounce*wash;
    float wallFade=0.139+0.891*smoothstep(0.0,0.171,min(bay,1.0-bay));
    vec3 returnLight=gelWall*(wallFill+0.197*tail*wash)+lamp*0.113*ghost;
    vec3 c=returnLight*wallFade*grain*depth*(1.0-0.819*gasket);
    c+=silver*depth*rail*(1.0-0.91*louver*bracket);
    float hot=depth*rail;
    float thickness=0.091+0.139*u_complexity;
    for(int i=16;i>0;i--){
      float z=(float(i)-shift)*pitch;
      float alpha=smoothstep(0.077,0.257,z)*(1.0-smoothstep(8.0,15.91,z/pitch));
      if(z>wall||alpha==0.0)continue;
      vec2 front=eye+ray*z;
      vec2 crossSection=octagon(front);
      float d=crossSection.x-0.847;
      // Blend the frame into its socket before reaching the wall.
      // Both the light and its slope vanish at the visibility cut.
      alpha*=1.0-smoothstep(0.137,0.213,d);
      float back=octagon(front+thickness*ray).x-0.847;
      float aa=px*z;
      float reveal=smoothstep(-aa,aa,back)*(1.0-smoothstep(-aa,aa,d));
      float face=smoothstep(-aa,aa,d);
      vec2 normal=panelNormal(front);
      float station=dot(vec2(-normal.y,normal.x),front);
      float band=satinPanel(vec2(0.5+station,0.117+3.71*d),3.71*aa);
      float slot=strip(d-0.141,0.013,aa);
      float rabbet=strip(d-0.152,0.0023,aa);
      float edge=strip(d+0.37*wire,wire,aa);
      float fillet=strip(back,0.431*wire,aa);
      float bevel=strip(d-0.031,0.271*wire,aa);
      float miter=strip(crossSection.y,0.00237,aa);
      float glint=strip(crossSection.y,0.059,aa);
      float angle=1.971*z+0.731*roll+u_seed.z;
      float arc=2.391*front.y+1.47*front.x;
      float pick=sin(arc-1.193*z+nod);
      float pulse=0.437+u_p.w*(0.273*cos(angle+arc)-0.141+0.97*bell(4.17*pick));
      float glow=bell((d+0.013)*11.57);
      float reflection=strip(d-0.079+0.091*pick,0.019,aa);
      float polish=strip(d-0.091,0.013,aa);
      float dial=0.81*front.x+0.37*front.y+0.771*sin(angle);
      float gleam=strip(d-0.047,0.0021,aa);
      float fire=bell(10.171*pick);
      float stripe=strip(d-0.063,0.021,aa);
      float segment=dot(normal,vec2(1.431,3.719));
      float lampAt=sin(angle*0.79+segment+station*2.19+0.71*tilt);
      float softbox=strip(lampAt-1.39*d,0.317,aa*2.37);
      float tick=strip(crossSection.y-0.031,0.011,aa);
      float screw=strip(d-0.096,0.011,aa)*tick;
      float recess=strip(d-0.096,0.017,aa)*strip(crossSection.y-0.031,0.016,aa);
      float point=strip(crossSection.y,0.0091,aa);
      float cut=strip(d-0.017,0.0051,aa);
      float rimLight=clamp(glint+fire,0.0,1.0);
      float caustic=strip(d-0.111+0.114*crossSection.y,0.0021,aa);
      vec3 tint=mix(left,right,smoothstep(-0.73,0.71,dial));
      vec3 source=mix(tint,lamp,0.139+0.541*rimLight);
      vec3 facing=tint*(0.004+0.039*polish+0.021*reflection);
      facing+=source*(0.091*miter+0.071*reflection+0.819*bevel*rails);
      facing+=mix(right,left,smoothstep(-0.81,0.57,dial))*(0.319*cut+0.279*caustic*(glint+0.13))*(0.37+rimLight);
      facing+=lamp*(0.093*gleam+0.031*cut)*(0.29+rimLight);
      facing+=source*point*polish*(0.171+fire);
      vec3 spec=mix(ruby,jade,smoothstep(-0.91,0.73,lampAt));
      vec3 metal=tint*(0.009+0.17*softbox+0.023*rimLight);
      metal+=silver*(0.023+0.139*band)*strip(lampAt-1.39*d,0.079,aa*2.37);
      float polishFace=0.231+0.779*smoothstep(0.043,0.079,d);
      facing+=polishFace*metal*band;
      facing*=1.0-0.931*max(max(slot,miter),recess);
      facing+=mix(spec,silver,0.319)*screw*(0.139+1.91*softbox);
      facing+=spec*(0.471*stripe+0.73*rabbet)*(0.137+softbox);
      float side=clamp(-d/max(0.001,back-d),0.0,1.0);
      vec3 lip=mix(tint,lamp,0.19*side)*(0.019+0.117*bell(6.73*(side-0.37)));
      float nearEdge=strip(d-0.013,0.0039,aa);
      float sliceWidth=aa/max(0.003,back-d);
      float line=strip(side-0.719,0.039,sliceWidth);
      float prism=strip(side-0.223+0.117*lampAt,0.119,sliceWidth);
      lip+=spec*(0.173*line*rails+0.139*prism*(0.131+softbox));
      lip+=silver*strip(side-0.091,0.029,sliceWidth)*(0.051+0.391*softbox);
      facing+=spec*nearEdge*(0.139+0.831*softbox);
      float veil=alpha*exp(-0.279*z);
      float intensity=0.091+1.571*pulse;
      float transmission=1.0-alpha*(0.961*face+0.779*reveal);
      c*=transmission;
      c+=veil*(facing*face+lip*reveal)*(0.41+pulse);
      c+=veil*intensity*(source*(2.471*edge+0.931*fillet*rails)
                       +tint*glow*air*(0.039+0.171*rimLight));
      float key=0.49+0.49*cos(4.31*front.y-2.33*front.x+angle);
      float glisten=(point*strip(d,0.019,aa)+glint*edge)*(0.13+key);
      c+=lamp*(0.71+0.791*fire)*glisten*veil;
      hot*=transmission;
      hot=max(hot,veil*intensity*(edge+0.87*glisten+0.467*bevel*rails+0.31*fillet*rails));
    }
    c+=left*0.006*air+right*spot(p*vec2(4.7,6.3))*air*0.017;
    float ceiling=0.111+1.371*glintZone(fn)*smoothstep(0.079,0.779,hot);
    float level=max(luma709(c),0.293*peak3(c))/ceiling;
    return u_pal[0]*0.231+c*inversesqrt(1.0+level*level);
  }
`;
