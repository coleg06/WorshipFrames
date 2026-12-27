// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LANTERN_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// Consecutive cut sections of streaky glass assembled in brass
// channels. Keep the inclusions in the stock as the sun travels.
export const PRAIRIE = LANTERN_LIGHT + RETURN_LIGHT + glsl`
  vec3 opal(vec2 p,float aa){
    vec2 size=vec2(textureSize(u_material,0));
    vec2 st=0.5+p*vec2(size.y/size.x,-1.0);
    return textureLod(u_material,st,log2(max(1.0,size.y*aa))).rgb;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.079,1.031);
    vec2 m=lampOrbit(0.583+0.173*sin(u_seed.y),t,travel);
    vec2 n=lampOrbit(1.177+u_seed.z,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    float aa=opticalPixel(),slope=u_p.y;
    float pitch=(1.531-0.403*u_complexity)*u_p.x;
    float height=pitch*1.091;
    float lead=pitch*u_p.z*0.157;
    vec2 q=turn(-0.143+0.031*m.y)*p;
    q+=vec2(0.057*m.x+0.093*sin(u_seed.z),0.039*m.y);
    float col=floor(q.x/pitch+0.5);
    float x=q.x-pitch*col;
    float coord=q.y+abs(x)*slope;
    float row=floor(coord/height);
    float y=coord-row*height;
    float halfPane=0.5*pitch-abs(x);
    // Mitre both bevels at the apex. Measure thickness normal to
    // the sloping cut, including the secondary strip of flashed glass.
    float rake=sqrt(1.0+slope*slope);
    float lower=y/rake,upper=(height-y)/rake;
    float base=min(lower,upper);
    float border=(0.067*height+2.41*lead)*rake;
    float ribbon=abs(y-border)/rake;
    float outline=min(base,ribbon+0.17*lead);
    float joint=min(halfPane,outline);
    float inset=step(y,border);
    vec2 seed=hash22(vec2(col,row)+u_seed.wy);
    // Fit the rotated bounding box inside the blank, leaving a
    // small margin for the two probes of the glass surface. A fold
    // in texture space would mirror the veins midway through a pane.
    float bottom=(1.0-inset)*border-0.5*pitch*slope;
    float top=mix(height,border,inset);
    vec2 local=vec2(x,q.y-row*height-0.5*(bottom+top));
    mat2 grain=turn(1.57*seed.x-0.791+0.379*inset);
    vec2 reach=abs(grain[0])*(0.5*pitch)+abs(grain[1])*(0.5*(top-bottom));
    vec2 stock=vec2(0.851,0.473);
    float cutScale=min(0.913,min(stock.x/reach.x,stock.y/reach.y));
    vec2 bias=(2.0*seed-1.0)*(stock-reach*cutScale);
    vec2 sampleAt=grain*local*cutScale+(1.0-2.0*inset)*bias;
    vec3 stone=opal(sampleAt,aa*cutScale);
    vec2 drop=vec2(0.0047,0.0);
    float blur=max(0.00411,1.21*aa);
    vec2 ripple=vec2(opal(sampleAt+drop,blur).r-opal(sampleAt-drop,blur).r,
                     opal(sampleAt+drop.yx,blur).r-opal(sampleAt-drop.yx,blur).r);
    float slopeLight=dot(ripple,vec2(0.87+0.37*n.y,-1.173+0.37*m.x));
    float depth=0.43*stone.b+0.739*stone.r+0.291*stone.g;
    float mark=grainField(q,207.0)+0.617*grainField(q,79.1);
    float textureBias=0.013+0.987*u_complexity;
    float lines=grainField(q,441.0)*textureBias;
    float cut=joint-lead*(1.0+0.079*mark+0.047*lines);
    float area=smoothstep(-aa,aa,cut);
    float edge=penumbra(cut-0.0047,0.0017);
    vec3 cold=gel(u_pal[1]),warm=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 sun=lampColour();
    float field=0.5+0.47*sin(0.851*col+1.351*row+1.43*u_seed.x);
    float choice=0.391*field+0.609*seed.y;
    float glaze=smoothstep(0.239,0.79,choice+0.391*(stone.r-stone.b));
    vec3 glass=mix(cold,warm,glaze);
    vec3 middle=dispersed(cold,0.949);
    glass=mix(glass,middle,0.771*bell((choice-0.5)*6.71));
    glass=mix(glass,amber,smoothstep(0.669,0.921,choice)*0.83);
    glass=mix(glass,mix(amber,sun,0.379),inset*0.887);
    float source=dot(p,vec2(1.0,-0.417))+0.49*n.x+0.19*m.y;
    float wash=bell(3.81*source)+0.519*bell(4.7*(source-0.731));
    float fire=0.41+0.73*bell(2.49*(q.y+0.43*n.y));
    float direct=0.047+wash*fire*u_p.w;
    float trace=0.573*source+1.31*slopeLight+0.043*mark;
    float pen=length(vec2(0.191,0.79*fwidth(trace)));
    float caustic=0.191*bell(trace/pen)/pen;
    float glisten=caustic*(0.47+0.53*bell(2.77*(q.y+0.319*n.y)));
    float transmit=(0.051+1.107*depth+0.019*mark+0.027*lines)*(1.0-0.191*inset);
    float rim=0.29+0.71*smoothstep(-0.001,0.029*pitch,cut);
    vec3 body=glass*transmit*(0.173+direct)*rim;
    body*=0.79+0.53*caustic+0.31*clamp(slopeLight,-0.71,0.71);
    body+=glass*inset*(0.011+0.039*direct+0.057*glaze*caustic);
    vec3 glare=(0.71*sun+0.29*glass)*edge*(0.031+direct*(0.091+0.69*depth));
    // Oxidised came, bright solder at the outer lip.
    float seam=smoothstep(-0.001,0.001,outline-halfPane);
    float lean=x/max(abs(x),aa+lead);
    float graze=mix(lean*clamp((upper-lower)/(2.0*lead),-1.0,1.0),-lean,seam);
    float band=0.17+0.83*bell((q.y-0.369*n.y+0.291*q.x)*3.917);
    float fleck=0.049+0.49*band*(0.71+0.49*graze+0.43*mark);
    float polish=penumbra(cut+0.39*lead,0.137*lead);
    vec3 channel=mix(cold,sun,0.631)*(0.0079+0.013*band+0.0067*lines);
    channel+=sun*max(0.0,fleck)*polish;
    vec3 flare=glare*area+glass*stone.g*(0.149+0.91*direct)*area;
    vec3 pale=mix(sun,glass,0.487);
    float bevel=penumbra(cut-0.019*pitch,0.0081*pitch);
    float skirt=penumbra(cut-0.047*pitch,0.0037*pitch);
    flare+=pale*(0.051+0.157*direct)*(bevel+0.77*skirt)*(0.71+0.53*graze)*area*(1.0-0.61*inset);
    float fade=0.191/pen;
    flare+=pale*abs(slopeLight)*glisten*area*(0.217+1.171*direct)*fade;
    flare+=sun*penumbra((y-border*0.53)/rake,pitch*0.00491)*area*(0.019+0.239*band);
    vec3 c=mix(channel,body,area);
    return lanternExposure(c,flare,fn,1.109);
  }
`;
