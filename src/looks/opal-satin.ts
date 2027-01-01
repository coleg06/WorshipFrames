// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { EDGE_FILTER, SILK_LIGHT } from './spectral-light.js';
import { WOVEN_LIGHT } from './woven-light.js';

// Viewed through a moving surface, one light traces two different
// paths. The rim stays in focus, the second image travels through
// the milky layer below and spreads into coloured fringes.
export const LIQUID_POOL = SILK_LIGHT + EDGE_FILTER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.419,1.033);
    vec2 m=lampOrbit(u_seed.x+0.349,t,travel);
    vec2 n=lampOrbit(u_seed.w+1.791,t*2.0,travel);
    float depth=u_p.x,curl=u_p.y,ripples=u_p.z;
    float aspect=u_resolution.x/u_resolution.y;
    float span=mix(1.131,aspect,smoothstep(0.561,1.71,aspect));
    span-=max(0.0,span-1.91)*0.571;
    vec2 p=(fn-0.5)*vec2(span,1.0);
    p=turn(-0.131+0.117*m.y)*p;
    vec2 pivot=vec2(0.531+0.107*m.x,-0.151+0.079*n.y);
    vec2 r=p-pivot;
    float eddy=spot(r*vec2(1.91,2.19));
    float pull=0.53+0.219*n.x;
    vec2 q=pivot+turn(pull*eddy*curl)*r;
    vec2 back=q+vec2(0.617,-0.091)+0.13*m;
    float counter=spot(back*vec2(2.13,3.71));
    q+=turn(-0.59*counter*curl)*back-back;
    // Project ripples running across the current in two directions.
    // Use the slope rather than the wave height for the refraction.
    vec2 vane=vec2(0.719,0.695);
    vec2 slope=vec2(0.0);
    float crest=0.0;
    float k=6.19;
    float weight=0.43;
    // Integrate the shortest waves over the projected surface.
    // The eddies stretch the same wavelength by different amounts.
    float stepSize=max(length(dFdx(q)),length(dFdy(q)))*u_resolution.y*opticalPixel();
    for(int i=0;i<6;i++){
      float z=float(i);
      float a=dot(q,vane)*k+dot(vec2(1.311,0.719),m);
      a+=z*1.73+u_seed.y+dot(vane,n)*(0.39+0.29*z);
      float bend=cos(a);
      float visible=weight*(1.0-smoothstep(0.57,2.13,k*stepSize));
      slope+=vane*bend*visible;
      crest+=sin(a)*visible;
      vane=turn(1.731+0.17*z)*vane;
      k*=1.519;
      weight*=0.631;
    }
    float floe=brush(q*1.391+u_seed.xz+0.213*m);
    vec2 projected=q+0.173*depth*floe+ripples*slope*0.237;
    float ground=projected.y+depth*1.337-0.61*projected.x*projected.x;
    float bank=ground+0.047*cos(4.91*projected.x+0.631*m.x)+0.091*floe;
    float shoal=0.5+0.47*sin(projected.x*4.17+0.71*n.y+1.71*crest);
    float seam=bank-depth*0.341+0.019*crest;
    float bed=bank+depth*(0.531+0.419*crest);
    float sandy=projectedBrush(7.3*projected+u_seed.xw+0.367*slope);
    float edge=bell(6.73*seam);
    float grain=grainField(framePoint(fn),231.0);
    vec3 blue=gel(u_pal[1]),iris=gel(u_pal[2]),opal=gel(u_pal[3]);
    vec3 cyan=dispersed(blue,-0.91);
    float blend=projected.x+0.59*projected.y+0.131*m.y+0.147*crest;
    float mixAt=smoothstep(-0.213,0.339,blend);
    // Opposing pigments overlap in transmission. Let them absorb
    // light where they meet so green and magenta stay distinct.
    float opposition=smoothstep(0.43,1.29,length(blue-iris));
    float overlap=opposition*mixAt*(1.0-mixAt);
    float absorption=1.0-2.429*overlap;
    vec3 tint=mix(dye(blue,iris,mixAt),opal,overlap*0.731);
    vec3 surf=mix(dye(cyan,iris,mixAt),opal,0.117*mixAt+overlap*0.913);
    float spark=bell(4.11*(projected.x-0.63+0.19*m.x));
    float lamp=bell(4.73*(projected.x+0.619-0.17*n.y));
    float shine=0.197+1.147*lamp+1.119*spark;
    float lift=exp2(0.97*floe+0.997*sandy+0.631*crest);
    vec3 body=tint*(0.017+0.013*floe);
    float shelf=edgeBloom(-bank,0.113,depth*0.917);
    float drop=edgeBloom(bed,depth*0.419,0.073);
    body+=tint*(0.137*shelf+0.137*drop)*lift;
    body+=surf*drop*lift*(0.037+0.131*shoal)*shine;
    body+=cyan*edgeBloom(bank,0.037,0.137)*0.097*lift*(1.0-mixAt);
    vec3 hot=vec3(0.0);
    // Diffraction through a thin film. Break the colour up with
    // the same flow that lifts the far bank of the pool.
    float offset=bank+0.017*sandy-0.041*crest;
    float wave=offset-depth*(0.33+0.337*slope.x);
    float shift=1.37*shoal-0.691+0.51*sandy;
    vec3 oil=dispersed(surf,shift);
    body+=oil*edgeBloom(wave,0.011,0.053)*lift*shine*0.237;
    hot+=oil*edgeCore(wave+0.013,0.0043)*shine*0.471;
    float line=edgeBloom(seam,0.0037,0.019);
    float caustic=edgeCore(seam-0.009,0.00191);
    hot+=mix(tint,opal,0.491)*line*shine*lift*0.473;
    hot+=mix(surf,vec3(1.0),0.57)*caustic*shine*lift*0.813;
    // The soft source is reflected in the surface above the pool.
    vec2 light=slope+vec2(0.21*n.x,0.073*m.y);
    float lobe=spot(light*vec2(5.37,3.719));
    float hull=bell((bank-0.019)*4.13);
    float glint=edgeCore(light.y-0.093,0.013);
    float core=bell((light.x+0.071)*3.91);
    hot+=mix(iris,opal,0.53)*lobe*(0.079*hull+0.117*drop)*shine*lift;
    hot+=mix(surf,lampColour(),0.631)*glint*core*(0.319*hull+0.73*edge)*shine;
    // Pale iridescence between the two paths. Pearly flakes
    // follow the local current, fading in and out with the depth.
    vec2 st=projected+0.11*ripples*vec2(crest,sandy);
    vec2 face=st*vec2(7.13,11.17)+u_seed.xz;
    float trace=brush(face)*groundDetail(face,1.0);
    vec2 dust=21.91*st+u_seed.yw+0.37*trace;
    float fleck=brush(dust)*groundDetail(dust,1.0);
    float field=trace+0.431*fleck+0.317*slope.x;
    float veins=edgeBloom(field,0.137,0.083);
    float shard=edgeCore(trace+0.169*sandy,0.083);
    float lightWater=(0.377*drop+0.217*shelf+0.173*hull)*smoothstep(0.07,0.69,shine);
    float scale=0.27+0.93*u_complexity;
    body+=mix(surf,oil,0.77)*veins*lightWater*0.21;
    body*=exp2((0.731*trace+0.397*fleck)*scale);
    hot+=mix(opal,vec3(1.0),0.319)*shard*lift*shine*lightWater*0.137;
    hot+=mix(oil,opal,0.37)*veins*lightWater*lift*shine*0.131*scale;
    float glimmer=edgeCore(bank+0.019*crest,0.0023);
    hot+=mix(tint,lampColour(),0.47)*glimmer*shine*shine*0.931;
    // Small patches of opalescence flash at the grazing angle.
    float frost=projectedGrain(q,113.0);
    float cut=smoothstep(0.097,0.47,trace+0.313*fleck-0.137*crest);
    float flash=cut*cut*edgeCore(light.y+0.173*trace,1.0/5.31);
    float flakes=exp2(1.27*fleck+0.793*frost);
    hot+=mix(surf,lampColour(),0.41)*flash*flakes*lightWater*0.61*scale;
    body*=(1.0+0.173*grain*u_complexity)*absorption;
    hot*=0.331+0.669*absorption;
    hot+=opal*glimmer*overlap*0.719;
    return negativeLight(body*(0.317+0.731*u_p.w),hot*1.31*u_p.w,fn);
  }
`;

// A continuous length of shot satin. Long threads sweep around a
// shoulder in the cloth. Follow the warp to keep the weave attached
// as the folds draw together and the softbox passes over them.
export const SATIN_WAVE = WOVEN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.511,1.049);
    vec2 m=lampOrbit(u_seed.z+0.517,t,travel);
    vec2 n=lampOrbit(u_seed.y+1.967,-t,travel);
    vec2 p=turn(0.839*u_p.x-0.173*m.y)*gelPoint(fn);
    float px=opticalPixel();
    float x=p.x+0.27*m.x;
    float angle=3.913*x+0.37*m.y;
    float echo=1.731*angle+0.51*n.x;
    float wave=u_p.y*(sin(angle)+0.23*sin(echo));
    // Approximate the arc length of the main wave by integrating the
    // squared slope. Anchor it to the cloth as the wave travels through.
    float slope=0.693*3.913*u_p.y;
    float lengthwise=p.x+0.25*slope*slope*(p.x+sin(2.0*angle)/(2.0*3.913));
    float baseSlope=slope*(cos(angle)+0.23*1.731*cos(echo));
    float y=p.y-0.693*wave-0.11*n.x;
    float gather=(x+0.369*m.y-0.231)*1.913;
    float draw=bell(gather);
    float widthSlope=0.47*u_p.z*2.0*1.913*gather*draw;
    float w=u_p.z*(1.071-0.47*draw);
    float d=y/w;
    float falloff=1.0/(1.0+0.131*d*d);
    vec3 wine=dispersed(u_pal[1],-0.713);
    vec3 rose=gel(u_pal[1]),copper=gel(u_pal[2]);
    vec3 gold=gel(u_pal[3]);
    float air=0.613+0.347*billow(2.31*p+u_seed.xz+0.137*n);
    vec3 c=wine*(0.019+0.079*spot((p-0.319*n)*1.791))*air;
    vec3 hot=vec3(0);
    float shoulder=bell((x-0.491-0.319*n.x)*1.917);
    float lean=0.37*sin(3.139*x-0.297*n.y);
    float edge=smoothstep(0.129,0.513,length((fn-0.5)*vec2(0.817,1.31)));
    for(int i=0;i<4;i++){
      float l=float(i)-1.5;
      float spin=3.131*l+2.31*x-0.69*n.y;
      float ripple=x*6.49+3.913*l+0.173*m.y;
      float lift=0.437*cos(spin)+0.171*sin(ripple);
      float centre=1.691*l+0.217*m.x+lift+lean*l;
      float reach=0.73+0.097*sin(spin-1.731)+0.047*l;
      float s=(d-centre)/reach;
      float bias=s-0.391*cos(spin);
      float nearEdge=1.317-s;
      float stretch=0.673+0.137*abs(s);
      float defocus=0.00027+0.00153*bell(2.71*(x+0.47*l));
      float pixel=length(vec2(px*stretch,defocus));
      float blur=pixel/(w*reach);
      float face=smoothstep(-1.31*blur,1.31*blur,nearEdge);
      float broad=bell(0.87*bias);
      float crest=grazing(bias,0.931,0.267);
      float signLight=0.5+0.5*cos(spin+0.731*s);
      float weight=0.41+0.73*signLight;
      float spec=bell((bias+0.093)/(0.159+0.571*blur));
      float lip=bell((nearEdge-0.031)/(0.103+blur));
      // Hold the transverse yarn at a fixed point within each fold.
      // Its tangent follows y = base + w * (centre + s * reach).
      float rise=-0.437*2.31*sin(spin)+0.171*6.49*cos(ripple)
                +l*0.37*3.139*cos(3.139*x-0.297*n.y);
      float reachSlope=0.097*2.31*cos(spin-1.731);
      float tangent=baseSlope+widthSlope*d+w*(rise+s*reachSlope);
      vec2 clothUV=vec2(0.837*lengthwise,0.119*s+0.231*l);
      float grazingView=abs(tangent);
      float lightness=luma709(textile(clothUV,1.17+defocus*317.0+0.21*grazingView));
      float silk=clamp(3.619*(lightness-0.311),-0.63,0.731);
      float ridge=bell((bias+0.217+0.071*sin(3.171*spin))/(0.083+blur));
      float tint=smoothstep(-1.391,2.13,l+0.53*s+0.719*n.x);
      vec3 cloth=mix(rose,copper,tint);
      vec3 dyeTip=mix(cloth,gold,0.169+0.471*shoulder);
      float fill=0.079+0.521*draw;
      vec3 dyeLight=mix(wine,cloth,0.691+0.271*signLight);
      vec3 body=dyeLight*(0.031+0.317*broad+0.153*crest)*weight;
      float rim=0.237*lip+0.437*spec+0.271*ridge;
      vec3 normal=normalize(vec3(0.291*sin(spin),0.831*bias,1.0));
      vec3 warp=yarnTangent(normal,normalize(vec2(1.0,tangent)));
      vec3 lamp=normalize(vec3(0.211*m.y,-0.217+0.179*n.x,1.0));
      float gloss=silkLobe(normal,warp,lamp,vec2(0.39,0.081));
      vec3 glimmer=dyeTip*(0.313*crest+rim)*fill;
      glimmer+=mix(cloth,gold,0.63)*(0.21+0.61*u_complexity)*gloss;
      float fibres=1.0+silk*(0.763+0.929*u_complexity);
      body*=max(0.17,0.41+0.59*fibres);
      glimmer*=max(0.27,0.539+0.461*fibres);
      float occlude=face*smoothstep(-2.613,-0.991,s);
      float trough=bell((s+1.131)*2.91);
      c*=1.0-0.853*trough;
      hot*=1.0-0.77*trough;
      c=mix(c,body,occlude);
      hot=mix(hot,glimmer,occlude);
    }
    float centre=bell((fn.y-0.5)*3.437)*bell((fn.x-0.5)*1.791);
    float key=(0.347+1.13*edge)*(1.0-0.411*centre);
    vec3 body=c*(0.271+0.671*u_p.w)*(0.247+0.753*falloff);
    float top=smoothstep(0.181,0.479,abs(fn.y-0.5));
    vec3 sheen=hot*u_p.w*(0.683+1.231*top);
    return negativeLight(body*key,sheen*key,fn);
  }
`;
