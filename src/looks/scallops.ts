// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A stack of fluted leaves, with satin faces and burnished rims. Sample
// the pleating in the leaf's radial coordinates so its ridges fan out
// behind the moving lip. The light travels across the ridges.
export const CASCADE = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.373,1.031);
    vec2 m=lampOrbit(u_seed.y+0.671,t,travel);
    vec2 n=lampOrbit(u_seed.w+2.313,-t,travel);
    vec2 p=gelPoint(fn);
    float tall=1.0-smoothstep(0.571,1.47,u_resolution.x/u_resolution.y);
    p.x*=1.0+0.827*tall;
    vec2 v=turn(0.713+0.081*m.y)*p;
    float spread=(0.031+0.363/u_p.x)*(0.731+0.517*u_complexity);
    float aa=0.831*opticalPixel();
    vec3 violet=gel(u_pal[1]),aqua=gel(u_pal[2]);
    vec3 blue=dispersed(u_pal[2],1.113),steel=lampColour();
    float sky=spot((p-vec2(0.511+0.331*n.y,0.497))*vec2(2.831,4.913));
    float lower=spot((p-vec2(0.739+0.23*m.y,-0.319))*vec2(3.17,4.71));
    vec3 c=violet*(0.017+0.297*sky)+aqua*(0.013+0.197*lower);
    vec3 light=vec3(0);
    float grain=0.041*grainField(p,613.0);
    float frame=smoothstep(0.13,0.531,length((fn-0.5)*vec2(0.83,1.731)));
    vec2 texels=vec2(textureSize(u_material,0));
    float lodBase=texels.y*opticalPixel();
    for(int i=0;i<8;i++){
      float k=float(i),f=k/7.0;
      float hinge=0.717*k+0.719*m.x-0.519*n.y;
      float rise=0.037*m.y+0.067*cos(hinge)+0.061*n.x*cos(0.917*k);
      float lean=-0.573+0.817*f+0.139*m.x-0.097*sin(hinge);
      float radius=1.741-0.973*f;
      vec2 q=v-vec2(lean,(3.371-k)*spread+rise-radius);
      vec2 metric=vec2(0.791+0.13*f,1.0);
      q*=metric;
      float r=length(q);
      vec2 normal=q/max(r,0.0001);
      float d=(r-radius)/max(0.5,length(normal*metric));
      float oblique=smoothstep(0.037,0.93,abs(normal.x-0.17*m.x));
      float width=(0.0097+0.0017*normal.y+0.0031*cos(k*2.937))*u_p.y;
      width*=0.79+0.47*oblique;
      float offAxis=(f-0.53+0.239*normal.x-0.157*n.y);
      float blur=0.0091*offAxis*offAxis;
      float spreadPx=sqrt(aa*aa+blur*blur);
      float size=0.393+0.037*sin(k*3.357);
      vec2 at=vec2(0.5+0.05*cos(3.914*k)+size*normal.x,0.27-0.577*d+0.19*sin(3.819*k));
      float lod=log2(max(2.31,(lodBase+texels.y*blur)*max(0.613,size*texels.x/(texels.y*max(0.13,r)))));
      vec3 sheet=textureLod(u_material,at,lod).rgb;
      float rib=luma709(sheet);
      // Pressed flutes with a satin lining. Use whole folds around
      // the leaf and filter by their projected angular frequency.
      float weave=rib-luma709(textureLod(u_material,at,max(lod,4.13)).rgb);
      float folds=111.0+13.0*k;
      float theta=atan(q.y,q.x+0.000001);
      float pitch=folds*spreadPx*(1.0+0.827*tall)/max(r,0.013);
      float pleat=sin(folds*theta+2.73*k+0.79*sin(7.0*theta));
      float ridge=0.417*weave+0.173*pleat*exp(-0.319*pitch*pitch);
      ridge*=0.417+0.583*frame;
      float rake=dot(normal,vec2(0.891+0.217*n.x,0.253))-0.673*m.x+0.419*sin(hinge);
      float cover=1.0-smoothstep(-spreadPx,spreadPx,d);
      float shadow=1.0-0.571*exp(-max(0.0,d)/((0.269+0.091*sin(hinge))*spread));
      float inner=1.0-0.239*exp(-abs(d-0.001)/0.013);
      float x=normal.x-0.411*m.x+0.091*n.y-0.391+0.059*k;
      float strip=bell(x/0.137),spotlight=bell((x+0.249)/0.291);
      float focus=bell((x-0.023)/0.047)+0.471*bell((x+0.117)/0.0137);
      float upright=bell((x+0.53-0.17*sin(hinge))/0.123);
      float key=0.391+0.239*sin(2.341*normal.x+0.41*k+0.851*m.y)+0.371*spotlight;
      float reverse=bell((normal.x+0.773-0.241*n.y)/0.173);
      float v1=smoothstep(0.131,0.91,f+0.091*n.x);
      vec3 ink=dye(violet,aqua,v1);
      vec3 back=mix(blue,ink,0.453);
      vec3 alloy=mix(ink,steel,0.193+0.343*oblique);
      vec3 warm=mix(ink,gel(u_pal[3]),0.29+0.21*frame);
      vec3 silver=mix(ink,vec3(1.0,0.913,0.811),0.31+0.29*strip);
      float window=bell((rake+0.193*ridge)/0.197)+0.371*bell((rake-0.329)/0.09);
      float grazingLight=bell((rake-0.13)/0.49);
      float shell=bell((d+0.61*spread)/(0.737*spread));
      float scallop=bell((d+1.63*width)/(1.07*width));
      float toe=bell((d+0.191*spread)/(0.573*spread));
      float crest=penumbra(d+0.317*width,width*0.347);
      float skirt=bell((d+0.71*width)/(0.371*width));
      vec3 face=ink*(0.033+0.329*key*toe+0.19*strip*toe);
      face+=ink*shell*(0.031+0.153*grazingLight);
      face+=mix(alloy,ink,0.529)*(0.023+0.159*window)*shell;
      face*=clamp(0.973+ridge*(0.447+0.431*grazingLight)+grain,0.173,1.937);
      face+=mix(ink,silver,0.417)*(0.097*upright+0.117*focus)*shell*(1.0+0.91*ridge);
      face+=back*(0.071+0.147*reverse)*bell(d/(spread*1.37));
      face+=ink*reverse*0.123+alloy*(0.09*strip+0.123*spotlight)*skirt;
      face=mix(face,ink*(0.023+0.177*key)+warm*(0.037+0.391*strip+0.209*reverse)*skirt,1.0-smoothstep(width-spreadPx,width+spreadPx,-d));
      face*=1.0-0.231*bell((d+width)/(width*0.413));
      face*=1.0-0.139*scallop;
      vec3 lamp=alloy*(0.019+0.047*oblique+0.437*strip+0.391*reverse+0.341*upright)*crest;
      lamp+=silver*(0.791*focus+0.419*window*reverse)*crest;
      lamp+=ink*(0.193*strip+0.137*reverse)*bell(d/(0.19*spread));
      lamp+=mix(ink,steel,0.57)*strip*window*0.139*shell*cover;
      lamp*=(0.341+0.709*frame)/(1.0+191.0*blur);
      c=mix(c*shadow*inner,face,cover);
      light=light*(1.0-cover)*shadow+lamp;
    }
    float middle=length((fn-vec2(0.53,0.49))*vec2(1.071,2.31));
    float veil=0.317+0.683*smoothstep(0.19,0.79,middle);
    return negativeLight(c*veil,light*veil,fn);
  }
`;
