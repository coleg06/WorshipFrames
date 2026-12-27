// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';

// Two independently moving rings of dichroic flutes. The sloping
// front, shallow channel, and back chamfer reflect different portions
// of a photographic light field. A focus pull favours the near rim.
export const PRISM_SPOKES = FOUNDRY + GLINT_ZONE + glsl`
  vec3 lightAt(vec2 st,float blur) {
    vec2 uv=0.017+0.963*(1.0-abs(mod(st,2.0)-1.0));
    float lod=log2(max(1.0,blur*1271.0));
    return textureLod(u_material,uv,lod).rgb;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.119,1.071);
    vec2 m=lampOrbit(0.327*u_seed.z,t,travel);
    vec2 n=lampOrbit(0.179*u_seed.y+1.731,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.937,4.317,aspect);
    float tall=1.0-smoothstep(0.691,1.173,aspect);
    float size=u_p.y*(1.917+1.091*wide-0.771*tall);
    vec2 center=vec2((-0.446+0.144*tall)*aspect,-0.31-0.079*wide+0.713*tall);
    center+=size*(0.049*m+0.037*n);
    vec2 p=framePoint(fn);
    float view=0.319+0.221*n.y;
    vec2 q=turn(-0.171+0.073*m.y)*(p-center)/size;
    vec2 ray=vec2(sin(view),0.131*m.x);
    q.x/=cos(view);
    q/=max(0.671,1.0-0.131*dot(q,ray));
    float px=opticalPixel()/size;
    float count=floor(u_p.x+0.5);
    float sector=TAU/count;
    float curve=0.129*u_p.w*sqrt(wfDensity());
    float trail=u_p.z;
    vec3 azure=gel(u_pal[1]),plum=gel(u_pal[2]);
    vec3 fire=dispersed(u_pal[2],-0.917);
    vec3 aqua=dispersed(u_pal[1],1.319);
    vec3 silver=mix(lampColour(),vec3(1.0),0.47);
    vec3 amber=mix(gel(u_pal[3]),vec3(1.0,0.317,0.117),0.517);
    vec2 pane=0.371+vec2(0.31,-0.517)*(p+0.117*n);
    vec3 haze=lightAt(pane,0.071);
    float r=length(q);
    vec3 c=azure*(0.011+0.127*luma709(haze))+plum*0.053*bell((r-0.71)*4.13);
    c+=fire*0.021*bell((p.x+0.317*p.y-0.57+0.119*m.y)*3.17);
    float hot=0.0;
    for(int layer=1;layer>=0;layer--){
      float k=float(layer);
      vec2 local=q-k*0.137*ray;
      float rho=length(local);
      if(rho<0.131 || rho>1.193) continue;
      float phase=0.173*u_seed.z+0.419*m.x+0.13*n.y+k*(trail+0.31*n.x-0.319*m.x);
      float orbit=atan(local.y,local.x+0.000001);
      float theta=orbit-phase+curve*rho*rho*(1.0-1.47*k);
      float azimuth=floor(theta/sector+0.5)*sector;
      float slice=theta-azimuth;
      float scallops=1.0+floor(4.0*u_complexity+0.5);
      float profile=cos(scallops*azimuth+u_seed.z+0.171*n.x);
      float lengthAt=0.919+0.073*profile-0.083*k;
      float rate=2.0*curve*rho*rho*(1.0-1.47*k);
      float scale=inversesqrt(1.0+rate*rate);
      float x=rho*slice*scale;
      float span=sector*rho*scale;
      float halfWidth=span*(0.219+0.093*bell((rho-0.53)*2.71));
      float v=x/halfWidth;
      float edge=halfWidth-abs(x);
      float top=lengthAt-rho+0.043*v-0.071*abs(v);
      float bottom=rho-0.297+0.031*k-0.013*abs(v);
      float d=min(edge,min(top,bottom));
      float focus=local.x*0.39-local.y*0.47-0.063*m.y;
      float blur=0.00089+0.036*focus*focus+0.013*k;
      float aa=length(vec2(px,blur));
      float foot=aa/max(0.031,halfWidth);
      float gate=1.0-smoothstep(0.39,0.499,abs(slice)/sector);
      float mask=smoothstep(-aa,aa,d)*gate;
      float chroma=0.5+0.47*sin(2.0*azimuth+0.53*u_seed.x);
      vec3 tint=mix(azure,plum,chroma);
      vec3 split=mix(aqua,fire,chroma);
      float facet=0.139+0.157*profile;
      float cut=smoothstep(facet-foot,facet+foot,v);
      float roll=orbit+0.47*rate;
      float facing=cos(roll-0.417*n.y);
      float slope=-0.571+0.17*v;
      vec2 detail=vec2(sin(azimuth),cos(azimuth));
      vec2 field=vec2(0.571*rho+0.371*sin(roll),0.397*v+0.391*cos(roll));
      field+=vec2(0.211*slope+0.131*n.x,0.23*slope+0.239*m.x);
      field+=0.157*detail;
      // Interpolate radiance across the arris. Interpolating the two
      // normals here would sweep the entire room across one pixel.
      vec2 other=field+1.384*vec2(0.211,0.23);
      vec2 offset=vec2(0.137-trail,0.391*trail);
      float direct=0.197*foot+aa;
      float bounce=0.283*foot+aa;
      vec3 film=mix(lightAt(field,direct),lightAt(other,direct),cut);
      vec3 bounced=mix(lightAt(field+offset,bounce),lightAt(other+offset,bounce),cut);
      vec3 glow=workshopDye(film,aqua,amber,silver);
      vec3 light=workshopDye(bounced,tint,fire,azure);
      float caustic=softTrace(v-facet,0.012,foot);
      float bevel=softTrace(abs(v)-0.891,0.071,foot);
      float etching=softTrace(abs(v)-0.713,0.0081,foot)
                   +softTrace(abs(v)-0.761,0.0091,foot);
      float sun=softTrace(0.473+0.119*v+0.173*m.y+0.137*sin(roll)-rho,0.018,aa+0.13*foot);
      float accent=softTrace(v-facet+trail*1.13,0.031,foot);
      float rim=softTrace(d-0.0039,0.0037,aa);
      float wire=softTrace(edge-0.019,0.0017,aa);
      float sheen=softTrace(v+0.47*profile+0.517*m.y,0.191,foot);
      float spill=softTrace(top,0.043,aa)*bell(v*1.319)*gate;
      float flare=softTrace(rho+0.19*v-0.591+0.239*n.y,0.057,aa+0.13*foot);
      float seek=bell((facing+0.31*m.x-0.571)*6.31);
      float scatter=0.089+1.31*seek+0.813*sheen;
      float lamp=0.117+0.83*flare;
      float prism=0.179+0.819*cut;
      vec3 plate=tint*(0.017+0.091*sheen+0.317*lamp*prism);
      plate+=split*(accent*scatter+0.517*sun);
      plate+=amber*bevel*(0.017+0.17*seek)+silver*etching*(0.11+0.63*sun+0.319*seek);
      plate+=glow*(0.229+2.217*prism)+light*(0.317+0.931*scatter);
      plate+=silver*caustic*scatter+amber*wire*(0.171+flare);
      plate+=mix(silver,split,0.31)*rim*(0.17+0.71*scatter+0.419*lamp);
      float fall=1.0-0.631*k;
      c=mix(c,c*0.29+plate*fall,mask)+tint*spill*0.091*scatter;
      float intensity=0.691*rim*scatter+0.711*caustic*scatter+0.119*luma709(glow);
      hot=max(hot*(1.0-0.71*mask),mask*intensity*fall);
      // Thin circular race, in front of the roots of all the fins.
      float groove=rho-0.291+0.031*k;
      float base=1.0-smoothstep(0.047-aa,0.047+aa,abs(groove));
      float lip=softTrace(abs(groove)-0.041,0.0031,aa);
      float stepAt=softTrace(groove-0.019,0.011,aa);
      float gild=bell((local.x+0.519*local.y+0.137*n.x)*11.73);
      vec3 alloy=mix(azure,plum,0.5+0.5*sin(2.0*orbit-0.79));
      vec3 mount=alloy*(0.013+0.057*stepAt);
      float ribs=softTrace(groove+0.027,0.0019,aa)+softTrace(groove+0.013,0.0017,aa);
      mount+=amber*ribs*(0.037+gild*0.319);
      mount+=workshopDye(lightAt(0.731*local+groove*3.71+0.313*n,0.023),alloy,amber,silver)*0.397;
      mount+=amber*lip*(0.037+0.391*gild)+silver*stepAt*0.079*gild;
      c=mix(c,fall*mount,base);
      hot=hot*(1.0-base)+base*lip*gild;
    }
    float key=0.079+0.58*smoothstep(0.239,0.419,abs(fn.y-0.5));
    float cap=0.117+glintZone(fn)*(key*smoothstep(0.071,0.53,hot)
           +0.631*smoothstep(0.291,0.83,hot));
    c+=u_pal[0]*0.217;
    float meter=luma709(c)/cap;
    return c*inversesqrt(1.0+meter*meter);
  }
`;