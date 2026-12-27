// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';

// Five enamelled gold ribbons laid around an oval. Each cross section
// is a regular pentagon rotating about the centreline of the braid.
// Resolve the projected widths and which strand is nearer first, then
// light only the visible sections of the bands.
export const RING_BRAID = FOUNDRY + GLINT_ZONE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.131,1.097);
    vec2 m=lampOrbit(0.119*u_seed.z+0.39,t,travel);
    vec2 n=lampOrbit(0.173*u_seed.x+1.171,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.949,4.971,aspect);
    float tall=1.0-smoothstep(0.631,1.217,aspect);
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    vec2 axes=vec2(u_p.x*(1.0+0.821*wide-0.611*tall),u_p.w);
    axes.y*=0.937+0.037*n.y;
    vec2 center=vec2(0.027,0.017)*m;
    // Two arcs with a common tangent per quadrant. Parametrize by
    // distance along the oval, so a panoramic frame gains length
    // along the rails without squeezing the weave into its ends.
    float minor=min(axes.x,axes.y);
    bool upright=axes.y>axes.x;
    vec2 v=turn(-0.039+0.039*n.x)*(p-center)/minor;
    if(upright)v=vec2(v.y,-v.x);
    float rail=0.821*(max(axes.x,axes.y)/minor-1.0);
    float inset=0.237*rail/(rail+0.493);
    float capRadius=0.821-inset;
    float crownRadius=0.821+rail+0.5*rail*(rail+0.493)/0.237;
    vec2 centres=vec2(rail+inset,crownRadius-0.821);
    float join=atan(centres.y,centres.x+0.000001);
    vec2 end=abs(v)-vec2(centres.x,0.0);
    vec2 railPoint=abs(v)+vec2(0.0,centres.y);
    bool onEnd=dot(end,vec2(sin(join),-cos(join)))>0.0;
    vec2 fromArc=onEnd?end:railPoint;
    float arcRadius=onEnd?capRadius:crownRadius;
    float r=0.821+length(fromArc)-arcRadius;
    vec3 ocean=gel(u_pal[1]),rose=gel(u_pal[2]);
    vec3 cream=mix(lampColour(),vec3(1.0,0.93,0.81),0.691);
    vec3 gold=mix(gel(u_pal[3]),vec3(1.0,0.537,0.147),0.67);
    float flux=bell((p.y+0.179*p.x-0.119*m.y)*3.19);
    vec3 c=u_pal[0]*0.217+mix(ocean,rose,0.239+0.17*n.x)*(0.003+0.011*flux);
    c+=mix(rose,ocean,0.37)*0.023*bell((r-0.83)*3.39);
    float hot=0.0;
    if (r>0.27 && r<1.49) {
      // Off the centreline, a unit of polar angle covers different
      // lengths on either side of the tangent. Blend both maps over
      // the join, including the gradient of the blend itself.
      vec2 tangent=vec2(-sin(join),cos(join));
      float f=clamp(0.5+dot(end,tangent)/0.173,0.0,1.0);
      float w=f*f*f*(10.0+f*(6.0*f-15.0));
      vec2 dw=tangent*(30.0/0.173)*f*f*(1.0-f)*(1.0-f);
      float e=max(0.00001,length(end)),h=max(0.00001,length(railPoint));
      float de=e-capRadius,dh=h-crownRadius;
      float se=capRadius*(atan(end.y,end.x+0.000001)-join);
      float sh=crownRadius*(atan(railPoint.y,railPoint.x+0.000001)-join);
      vec2 alongEnd=vec2(-end.y,end.x)*capRadius/(e*e);
      vec2 alongRail=vec2(-railPoint.y,railPoint.x)*crownRadius/(h*h);
      vec2 across=mix(end/e,railPoint/h,w)+(dh-de)*dw;
      vec2 along=mix(alongEnd,alongRail,w)+(sh-se)*dw;
      vec2 signs=mix(vec2(-1.0),vec2(1.0),step(vec2(0.0),v));
      across*=signs;
      along*=signs.yx;
      if(upright){
        across=vec2(-across.y,across.x);
        along=vec2(-along.y,along.x);
      }
      vec2 radial=normalize(across);
      r=0.821+mix(de,dh,w);
      float quarter=capRadius*join+crownRadius*(0.5*PI-join);
      float rateOfArc=0.5*PI/quarter;
      float theta=(capRadius*join+mix(se,sh,w))*rateOfArc;
      if(v.x<0.0)theta=PI-theta;
      if(v.y<0.0)theta=-theta;
      if(upright)theta+=0.5*PI;
      float turns=3.0+floor(2.91*u_complexity);
      float amplitude=0.047+0.773*u_p.y;
      float roll=turns*(theta+0.147*m.x)+u_seed.w+0.617*n.y;
      float width=u_p.z*1.151*(1.0+0.231*wide-0.271*tall);
      vec4 band[5];
      vec2 normal[5];
      float focus=0.171+0.37*radial.y-0.119*m.y;
      float depth=0.0;
      for(int i=0;i<5;i++) {
        float a=roll+TAU*float(i)*0.2;
        // Open out the inside of each turn. The derivative of
        // this phase map is positive over the full control range.
        float ease=0.057+0.191*amplitude;
        float rate=1.0+2.0*ease*cos(2.0*a);
        a+=ease*sin(2.0*a);
        float z=cos(a);
        float radius=0.821+amplitude*sin(a);
        float jacobian=amplitude*turns*rate*z*rateOfArc;
        vec2 gradient=(across-jacobian*along)/minor;
        normal[i]=normalize(gradient);
        // Project this strip's width along the local normal to
        // the oval. The knee keeps equal-depth strips disjoint.
        float gauge=width*length(gradient);
        float w=gauge*(0.937+0.061*z)*inversesqrt(1.0+pow(gauge/(0.539*amplitude),2.0));
        float sigma=px*length(gradient)*0.77;
        float blur=(0.0017+0.0067*(0.5-0.5*z))*abs(focus);
        float aa=length(vec2(sigma,blur));
        float d=r-radius;
        float cover=1.0-smoothstep(w-aa,w+aa,abs(d));
        band[i]=vec4(d/w,z,aa/w,cover);
        depth+=0.71*bell((d+0.021)*0.53/w);
      }
      float contact=smoothstep(0.277,0.467,r)*(1.0-smoothstep(1.221,1.471,r));
      vec3 under=c*exp(-contact*depth);
      c=vec3(0.0);
      float alpha=0.0;
      vec2 key=normalize(vec2(-0.719+0.391*n.x,0.813+0.317*m.y));
      for(int i=0;i<5;i++) {
        vec4 data=band[i];
        if(data.w<=0.0) continue;
        float k=float(i);
        float x=data.x,z=data.y,aa=data.z;
        float visible=data.w;
        float shadow=0.0;
        for(int j=0;j<5;j++) {
          if(i==j) continue;
          float front=smoothstep(-0.21,0.21,band[j].y-z);
          visible*=1.0-front*band[j].w;
          float space=band[j].x-0.431*dot(key,normal[j]);
          shadow+=front*bell(space*0.571);
        }
        if(visible<=0.0) continue;
        vec2 g=normal[i];
        // The pattern is cut from one piece per ribbon. Use the
        // direction on the circle to keep the print continuous.
        float spin=2.0*theta+0.294*m.x+1.21*k;
        vec2 anchor=vec2(cos(spin),sin(spin));
        vec2 at=0.5+anchor*(0.364+0.031*x+0.043*z);
        float footprint=0.031*aa+0.59*px*rateOfArc/minor;
        float lod=log2(max(1.0,1281.0*footprint));
        vec3 glass=textureLod(u_material,at,lod).rgb;
        vec3 tint=mix(ocean,rose,0.5+0.49*cos(2.513274*k+0.119*u_seed.y));
        float light=dot(g,key);
        float edge=dot(vec2(-g.y,g.x),key);
        float keyAt=dot(radial,key);
        float high=bell((keyAt-0.63-0.17*n.y)*4.17)+0.79*bell((keyAt+0.69)*5.19);
        float rim=softTrace(abs(x)-0.801,0.127,aa);
        float seam=softTrace(abs(x)-0.641,0.041,aa);
        float glint=softTrace(abs(x)-0.803-0.117*light*sign(x),0.031,aa);
        float dome=softTrace(x-0.519*light,0.117,aa);
        float echo=softTrace(x+0.331*light,0.057,aa);
        float gloss=bell((edge+0.217*m.y)*3.71);
        float weight=(0.659+0.319*z)*exp(-1.137*shadow);
        vec3 jewel=workshopDye(glass,tint,gold,cream);
        float bed=0.371+0.611*bell(x*2.33);
        vec3 enamel=tint*(0.013+0.073*high)+jewel*(0.223+0.713*high+0.417*gloss)*bed;
        enamel+=cream*(0.417*dome+0.087*echo)*(0.079+0.37*high+gloss);
        vec3 wire=gold*(0.091+0.917*high+0.57*gloss);
        vec3 plate=mix(enamel,wire,rim);
        plate+=gold*seam*0.317+cream*glint*(0.09+high+1.17*gloss);
        plate*=1.0-0.67*smoothstep(0.871,1.019,abs(x));
        c+=visible*plate*weight;
        alpha+=visible;
        hot+=visible*weight*(high+gloss)*(rim+0.61*dome+0.51*luma709(jewel));
      }
      c+=under*max(0.0,1.0-alpha);
    }
    float opening=0.073+0.83*smoothstep(0.217,0.431,abs(fn.y-0.5));
    float limit=0.101+opening*glintZone(fn)*smoothstep(0.113,0.719,hot);
    float density=luma709(c)/limit;
    return c*inversesqrt(1.0+density*density);
  }
`;