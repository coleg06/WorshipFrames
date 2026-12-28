// SPDX-License-Identifier: Apache-2.0
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';
import { FILM_PIXEL } from './film-gate.js';
import { RADIANCE } from './radiance.js';
import { glsl } from './shared.js';

// The grain was brushed along each turned band. A long highlight runs
// across the machining marks. A cut face, a rolled lip and the adjacent
// fillet all see the same moving light through their own normals.
export const BRONZE = RADIANCE + LIGHT_MOTION + LIGHT_THROW + FILM_PIXEL + glsl`
  float lobe(vec3 halfWay,vec3 tangent,vec3 across,vec3 n,vec2 roughness){
    float nh=max(0.0,dot(n,halfWay));
    vec2 v=vec2(dot(tangent,halfWay),dot(across,halfWay))/roughness;
    float denom=nh*nh+dot(v,v);
    return nh/(denom*denom);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float scale=clamp(pow(aspect/1.777,0.441),0.651,1.751);
    vec2 p=framePoint(fn)/scale;
    vec2 centre=vec2(-0.395*aspect/scale,-1.051-0.091/scale);
    vec2 v=p-centre;
    float r=length(v);
    float theta=atan(v.x,v.y);
    vec2 radial=v/r;
    vec3 tangent=vec3(radial.y,-radial.x,0.0);
    float pitch=mix(0.781,0.279,u_complexity);
    float blade=r/pitch+0.13*sin(u_seed.y)-0.371;
    float index=floor(blade);
    float face=fract(blade);
    float seam=min(face,1.0-face);
    float px=filmPixel()/scale;
    float aa=px/pitch;
    vec2 h=hash22(vec2(index,u_seed.z));
    float satin=u_p.z;
    // Integrate the fine grooves over the larger footprint. Place the
    // stock in arc length coordinates before cutting the individual
    // strips, at a fixed pitch on a 1080-line reference frame.
    vec2 size=vec2(textureSize(u_material,0));
    float density=(7.713/u_p.x)*1080.0*scale;
    float radius=r+(0.5-face)*pitch;
    vec2 st=vec2(radius*theta,(face-0.5)*pitch)*density/size;
    vec2 pos=1.0-abs(1.0-mod(st+0.63*h+0.31,2.0));
    float area=px*density*max(1.0,radius/r);
    float mip=log2(max(1.0,area))+0.61*u_cameraSafe;
    float coarse=textureLod(u_material,pos,max(4.713,mip)).g;
    float grain=textureLod(u_material,pos,mip).g;
    float scratch=tanh(log2((0.041+grain)/(0.041+coarse)));
    float textureEV=log2((0.041+coarse)/0.317);
    float relief=0.193+0.211*satin;
    float resolved=1.0-smoothstep(0.013,0.061,aa);
    float lip=(1.0-smoothstep(0.003,0.041+aa,seam))*resolved;
    float metal=(face-0.5)*relief+0.283*(h.x-0.5);
    vec3 base=vec3(radial*sin(metal),cos(metal));
    float slope=metal+0.67*lip*sign(face-0.5)+0.023*scratch*satin;
    float lift=cos(slope);
    vec3 n=vec3(radial*sin(slope),lift);
    vec3 across=cross(n,tangent);
    vec3 view=normalize(vec3(-p,2.413));
    float t=lightPhase(),speed=lightThrow(1.117,1.49);
    float range=1.277*speed/(1.0+0.417*speed);
    float swing=swingAt(0.71,t,range);
    float shift=swingAt(2.193,t,range);
    float tilt=swingAt(2.41,2.0*t,range);
    vec3 key=normalize(vec3(-0.091+0.549*swing,0.393+0.117*shift,1.0));
    vec3 strip=normalize(vec3(0.237+0.313*shift,0.219+0.309*tilt,0.797));
    // The brush marks spread the highlight in the radial direction.
    float roughness=0.381+0.269*satin;
    float width=u_p.y;
    float keyHit=lobe(normalize(view+key),tangent,across,n,vec2(0.069*width,roughness));
    float shine=lobe(normalize(view+strip),tangent,across,n,vec2(0.033*width,0.697*roughness));
    // Behind the lamps a black flag divides a broad reflected silk
    // from a narrow warm edge. Its shadow travels in reflection only.
    vec3 ray=reflect(-view,n);
    float y=ray.x-0.591*ray.y+0.13*sin(theta*2.381)+0.331*shift;
    // On the rolled portion the reflected beam sweeps many times
    // faster than the eye. Integrate its footprint using the derivative
    // of the smoothstep on the lip, without sampling across the joint.
    float tLip=clamp((seam-0.003)/(0.038+aa),0.0,1.0);
    float roll=resolved*6.0*tLip*(1.0-tLip)*aa/(0.038+aa);
    float filmWidth=px*1.61+0.983*roll;
    vec3 lamps=vec3(0.379,0.047,0.079)*width;
    vec3 spread=sqrt(lamps*lamps+filmWidth*filmWidth);
    vec3 lens=lamps/spread;
    float wash=bell((y-0.137)/spread.x)*lens.x;
    float rim=bell((y+0.359-0.137*tilt)/spread.y)*lens.y;
    float bladeLight=bell((y-0.217+0.113*tilt)/spread.z)*lens.z;
    vec3 field=reflect(-view,base);
    float shadow=field.x-0.591*field.y+0.13*sin(theta*2.381)+0.331*shift;
    float flag=smoothstep(0.023,0.223,abs(shadow+0.179));
    float faceLight=0.041+0.033*h.y+0.149*wash;
    vec3 steel=gel(u_pal[1]),copper=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 alloy=mix(steel,copper,0.37+0.417*h.y);
    alloy=pow(alloy,vec3(1.971));
    vec3 hot=mix(copper,white,0.857);
    float abrasion=exp2(0.531*textureEV+(0.523+0.391*satin)*scratch);
    float keyLevel=flag*faceLight+0.343*keyHit+0.153*rim;
    vec3 c=alloy*(0.011+keyLevel)*abrasion;
    float light=0.197*keyHit+0.317*rim+0.791*shine+0.291*bladeLight;
    c+=hot*light*exp2((0.391+0.393*satin)*scratch+0.631*textureEV);
    c=mix(c,c*flag,lip)+hot*flag*(0.33*keyLevel+0.539*shine)*lip;
    float edgeWidth=length(vec2(0.003,1.43*aa));
    float tip=bell((seam-0.019)/edgeWidth)*0.003/edgeWidth;
    tip*=flag*resolved;
    c+=white*tip*keyLevel;
    c=balanceGel(c,copper,fn);
    float stop=0.124+0.031*shine*shine+0.241*tip+0.023*rim;
    float shoulder=luma709(c)/stop;
    c*=inversesqrt(1.0+shoulder*shoulder)*(1.0+0.041*shoulder);
    // The joint hides the abrupt change of normal and stock. Apply
    // coverage to all highlights after the shoulder, including the lip.
    float open=smoothstep(0.291*aa,0.0037+1.873*aa,seam);
    return mix(0.0017*steel,c,open)+0.073*u_pal[0];
  }
`;
