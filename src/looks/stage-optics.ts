// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A virtual room seen through the plate, and again at the reflected
// angle. Decompose its blue and amber light so both lobes take their
// colour from the palette, including a custom or monochrome grade.
export const CAUSTIC_ROOM = SPECTRAL_LIGHT + glsl`
  vec3 lightField(vec2 at,float blur,vec3 blue,vec3 amber,vec3 white){
    vec2 res=vec2(textureSize(u_material,0));
    vec2 uv=vec2(0.5)+at*vec2(res.y/res.x,-1.0);
    vec2 outside=max(abs(uv-0.5)-0.5,vec2(0.0));
    float over=length(outside);
    float level=log2(max(1.0,(0.917*opticalPixel()+blur+0.073*over)*res.y));
    vec3 sensor=textureLod(u_material,uv,level).rgb;
    float warm=max(0.0,sensor.r-0.431*sensor.b);
    float cold=max(0.0,sensor.b-0.371*sensor.g);
    float clear=min(sensor.r,sensor.g);
    return (blue*cold+amber*warm+white*clear)*exp(-9.1*over);
  }
`;

export const GLASS_FINS = CAUSTIC_ROOM + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.117,1.039);
    vec2 m=lampOrbit(0.11+u_seed.x,t,travel);
    vec2 n=lampOrbit(0.793+u_seed.z,-t,travel);
    float rake=u_p.y+0.037*m.x;
    float pitch=u_p.x;
    float sweep=u_p.w;
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    vec2 k=gelPoint(fn);
    vec2 q=turn(rake)*p;
    q.x+=pitch*(0.417*m.y+0.119*n.x);
    float cell=floor(q.x/pitch+0.5);
    float s=q.x-cell*pitch;
    vec2 seed=hash22(vec2(cell+0.719,u_seed.y));
    float swing=0.779*cell+0.91*seed.x+u_seed.z;
    float wave=sin(swing)*m.y+cos(swing)*m.x;
    float angle=0.531+0.371*seed.y+(0.139+0.57*sweep)*wave;
    float ray=sin(angle),head=max(0.031,cos(angle));
    float depth=pitch*(0.193+0.079*seed.x);
    float halfWidth=pitch*0.371;
    float offset=s-0.5*ray*depth;
    float face=halfWidth*head-abs(offset);
    float outer=halfWidth*head+0.5*abs(ray)*depth-abs(s);
    float mask=smoothstep(-px,px,outer);
    float front=smoothstep(-px,px,face);
    vec3 cold=gel(u_pal[1]),amber=gel(u_pal[2]),white=lampColour();
    vec3 sky=dispersed(cold,-0.81);
    vec3 plum=dispersed(cold,0.93);
    float dyeSplit=0.5+0.5*sin(5.37*angle+1.37*q.y+0.531*n.y);
    vec3 tint=dye(sky,plum,dyeSplit);
    vec2 origin=vec2(0.317*m.x-0.19*n.y,0.237*m.y)*sweep;
    vec2 room=0.769*k+origin;
    vec2 normal=turn(-rake)*vec2(1,0);
    float split=u_p.z*(0.417+0.713*u_complexity);
    float bend=ray*(0.51-0.21*head)+0.617*offset;
    vec2 path=room+normal*bend;
    vec2 mirror=vec2(-0.657*k.x+1.119*(angle-0.839),0.61*k.y-0.213*n.x);
    vec3 screen=lightField(room,0.037,cold,amber,white);
    vec3 through=lightField(path,0.0031,tint,amber,white);
    vec3 ghost=lightField(path-split*normal,0.0071,plum,white,white);
    vec3 reflected=lightField(mirror,0.0017,sky,amber,white);
    vec3 returnRay=lightField(mirror+split*normal*0.41,0.0041,plum,tint,amber);
    float tilt=0.21+0.79*ray*ray;
    float fresnel=0.043+0.957*pow(max(0.0,1.0-head),5.0);
    float polish=min(1.0,pitch/0.23);
    float edge=bell((face-0.013*polish)/(0.011*polish+px));
    float high=bell((q.y+0.317*cell-0.761*n.y)/0.31);
    float grazingRay=bell((angle-1.113+0.53*k.y+0.23*m.x)/0.171);
    float haze=bell((k.y+0.391*k.x+0.217*n.y)/0.31);
    vec3 backdrop=cold*(0.027+0.139*haze)+screen*(0.171+0.531*haze);
    vec3 passing=mix(through,ghost,0.23+0.47*edge);
    vec3 coating=tint*(0.021+0.239*grazingRay+0.071*high);
    vec3 panels=passing*(0.813-0.49*tilt)+coating+reflected*(0.271+0.719*tilt);
    panels+=returnRay*(0.317+0.391*fresnel);
    panels*=1.0-0.71*bell((face-0.017*polish)/(0.0071*polish+px));
    vec3 endGrain=tint*(0.019+0.27*high)+reflected*(0.171+fresnel);
    endGrain+=white*peak3(through)*(0.113+0.377*high);
    vec3 image=mix(backdrop,mix(endGrain,panels,front),mask);
    float key=0.073+0.719*high+0.417*peak3(reflected)+0.297*grazingRay;
    vec3 lip=white*penumbra(outer,0.00191);
    lip+=mix(tint,white,0.319)*penumbra(face,0.0027);
    lip+=tint*penumbra(face-split*0.23,0.0031)*0.79;
    float shade=0.237+0.831*smoothstep(0.147,0.739,length((fn-0.5)*vec2(1.037,2.13)));
    return negativeLight(image*shade,lip*key*shade*shade,fn);
  }
`;

// The table, two flanks and corner of each stone meet in a polished
// arris. Project the same room onto all four. The inclusions under the
// crown change apparent position with each face's refracted direction.
export const CUT_CRYSTAL = SPECTRAL_LIGHT + glsl`
  struct Crystal {
    vec3 garnet;
    vec3 peach;
    vec3 straw;
    vec3 light;
    vec2 key;
    vec2 fill;
    vec2 origin;
    mat2 orientation;
    mat2 footprint;
    float level;
    float softness;
  };
  vec3 traceQuartz(vec2 normal,vec2 v,vec2 p,Crystal env){
    float facing=dot(normal,vec2(0.73,0.679));
    vec2 angle=v+normal*(0.419+0.217*env.fill.y+0.171*u_complexity);
    float lamp=angle.x+0.497*angle.y+0.737*p.y-0.61*env.key.x;
    float strip=angle.y-0.671*angle.x+0.571*p.x-0.519*env.fill.y;
    float high=grazing(0.171-lamp,env.softness,0.137);
    float sharp=grazing(strip+0.191,0.47*env.softness,0.093);
    float shadow=1.0-0.93*bell((lamp+0.179)/0.131);
    float bounce=bell((strip-0.119)/0.431);
    float flood=bell(lamp/0.39);
    float side=0.517+0.437*facing;
    vec3 soft=env.garnet*(0.041+flood*0.417)+env.peach*(0.023+0.37*bounce);
    soft*=shadow*(0.137+0.791*side)*(0.79+0.317*length(normal));
    vec3 line=mix(env.straw,env.light,0.39)*(high*0.317+sharp*0.193);
    // Keep the microscopic detail inside the original material, even
    // at a rotated corner. Displace each ray, never the mineral itself.
    vec2 at=env.origin+vec2(0.517,0.893)*(env.orientation*(v*0.47+normal*0.067));
    // The needles inside the quartz are narrower than one pixel.
    // Integrate four smaller footprints over the rotated pixel area
    // so their brightness survives a slow turn without a zipper edge.
    vec2 slopeA=env.footprint[0];
    vec2 slopeB=env.footprint[1];
    vec3 r=0.25*(textureLod(u_material,at+slopeA,env.level).rgb
                +textureLod(u_material,at-slopeA,env.level).rgb
                +textureLod(u_material,at+slopeB,env.level).rgb
                +textureLod(u_material,at-slopeB,env.level).rgb);
    float needles=0.71*r.r+0.29*r.g;
    float film=(0.17+0.617*side+0.319*high)*(0.631+0.917*u_complexity);
    vec3 stone=env.peach*needles*inversesqrt(0.041+needles)*0.391;
    stone+=mix(env.straw,env.light,0.619)*needles*1.191;
    return soft+line+stone*film;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.33,1.091);
    vec2 m=lampOrbit(1.397+u_seed.w,t,travel);
    vec2 n=lampOrbit(0.217+u_seed.y,-t,travel);
    float facet=u_p.x;
    float angle=0.73+u_p.z+0.069*m.y;
    vec2 p=framePoint(fn);
    vec2 q=turn(angle)*(p+vec2(0.137*m.x,0.131*n.y));
    vec2 grid=q*vec2(0.893,1.13)/facet;
    vec2 id=floor(grid);
    vec2 v=fract(grid)-0.5;
    vec2 seed=hash22(id+u_seed.xz);
    float px=opticalPixel()/facet;
    float aa=2.37*px;
    float split=seed.x*TAU+0.631*m.x-0.317*n.y;
    float tilt=0.39*sin(split);
    vec2 center=0.137*(seed-0.5);
    vec2 u=(v-center)/(0.5-sign(v-center)*center);
    vec2 a=abs(u);
    vec3 distances=vec3(a.x,a.y,0.639*(a.x+a.y));
    float top=max(max(distances.x,distances.y),distances.z);
    vec3 weights=1.0-smoothstep(vec3(0),vec3(aa),top-distances);
    weights/=dot(weights,vec3(1));
    float cut=0.137+0.793*u_p.y+0.097*(seed.y-0.5);
    float edge=top-cut;
    float bevel=smoothstep(-aa,aa,edge);
    float gap=0.5-max(abs(v.x),abs(v.y));
    float mask=smoothstep(-px,px,gap-0.0091);
    vec2 room=gelPoint(fn);
    float arc=room.x-0.571*room.y+0.39*m.x;
    float glow=bell((arc+0.19*n.y)/0.39);
    float wash=bell((room.y+0.37*room.x-0.471*n.y)/0.267);
    vec3 ruby=gel(u_pal[1]),orange=gel(u_pal[2]);
    vec3 deep=dispersed(u_pal[1],-0.617);
    vec3 gold=gel(u_pal[3]),white=lampColour();
    vec3 ink=dye(ruby,deep,seed.y);
    vec3 peach=dye(ruby,orange,0.37+0.417*seed.x);
    mat2 plane=turn(seed.y*TAU);
    mat2 pixel=mat2(0.517,0.0,0.0,0.893)*plane*mat2(0.893,0.0,0.0,1.13)*turn(angle);
    mat2 footprint=pixel*mat2(0.375,0.125,-0.125,0.375)*(0.47*px);
    float level=log2(max(1.0,0.261*px*float(textureSize(u_material,0).y)));
    vec2 at=vec2(0.247,0.371)+vec2(0.506,0.258)*hash22(id+u_seed.yw);
    Crystal env=Crystal(ink,peach,gold,white,m,n,at,plane,footprint,level,0.013+1.137*u_p.w);
    vec2 offset=0.417*(seed-0.5)+0.117*vec2(tilt,glow);
    vec3 table=traceQuartz(vec2(0.0),v,room+offset,env);
    vec3 facets=vec3(0);
    for(int i=0;i<3;i++){
      if(weights[i]<=0.0 || bevel<=0.0)continue;
      vec2 dir=i==0?vec2(sign(u.x),0.0):i==1?vec2(0.0,sign(u.y)):0.7071068*sign(u);
      vec2 normal=turn(-angle+0.17*tilt)*dir;
      facets+=weights[i]*traceQuartz(normal,v,room+offset,env);
    }
    float occlusion=1.0-0.91*bell(gap/0.043);
    float power=0.297+0.237*seed.x+0.719*glow+0.53*wash;
    vec3 c=mix(table,facets,bevel)*occlusion;
    c+=ink*(0.029+0.173*glow)*bell((top-0.937)/0.071);
    c*=0.517+0.57*smoothstep(0.027,0.31,peak3(c));
    c=mix(ink*0.013,c,mask);
    float slant=dot(v,vec2(0.79,0.57))+tilt+0.137*n.x;
    float value=bell(slant/0.17);
    float ridge=penumbra(edge*facet*0.47,min(0.00163,0.137*u_p.w*facet));
    float rail=penumbra((gap-0.017)*facet,min(0.00239,0.21*u_p.w*facet));
    // Only edges turned toward the strip light take a hard burnish.
    vec2 direction=turn(angle+0.517*n.y+0.61*m.x)*vec2(0.871,0.491);
    vec2 cutNormal=sign(u)*(weights.xy+0.7071068*weights.z);
    vec2 wall=abs(v.x)>abs(v.y)?vec2(sign(v.x),0.0):vec2(0.0,sign(v.y));
    float edgeLobe=bell((dot(cutNormal,direction)-0.873)/0.319);
    float railLobe=bell((dot(wall,direction)-0.731)/0.391);
    float lustre=0.061+0.619*value+0.23*wash;
    float caught=ridge*(0.131+1.071*edgeLobe)+rail*(0.173+1.037*railLobe);
    vec3 glint=mix(orange,white,0.49)*caught*lustre*mask*power;
    float zone=length((fn-0.5)*vec2(1.33,1.971));
    float veil=0.293+0.971*smoothstep(0.17,0.879,zone);
    return negativeLight(c*power*veil,glint*veil,fn);
  }
`;

// Two groups of crystal prisms, each with a clipped end and a deep cut
// tapering to a finer arris. The second reflection travels inside the
// crystal, behind the foreground face. The softbox stays in world space.
export const SPECTRAL_FOLD = CAUSTIC_ROOM + glsl`
  float polish(float d,float width,float blur) {
    float gain=inversesqrt(width*width+blur*blur);
    return width*gain*bell(d*gain);
  }
  // The defocused source is a cone of light. A single coarse mip
  // level can leave a visible grid in an otherwise smooth highlight.
  vec3 softRoom(vec2 p,vec3 a,vec3 b,vec3 w){
    vec2 extent=vec2(0.0179,0.0137);
    vec3 c=0.37*lightField(p,0.011,a,b,w);
    c+=0.1575*lightField(p+extent,0.011,a,b,w);
    c+=0.1575*lightField(p-extent,0.011,a,b,w);
    vec2 q=vec2(extent.y,-extent.x);
    c+=0.1575*lightField(p+q,0.011,a,b,w);
    c+=0.1575*lightField(p-q,0.011,a,b,w);
    return c;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.121,1.073);
    vec2 m=lampOrbit(0.391*u_seed.x,t,travel);
    vec2 b=lampOrbit(0.197*u_seed.y+1.917,-t,travel);
    float px=opticalPixel();
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.611,1.63,aspect);
    vec2 p=framePoint(fn);
    float scale=1.0-0.239*tall;
    vec2 frame=p/scale;
    vec2 q=gelPoint(fn)/scale;
    vec2 room=0.683*sqrt(wfDensity())*q+vec2(0.173*m.x+0.09*b.y,0.121*m.y);
    vec3 lake=dispersed(u_pal[1],-0.23),claret=dispersed(u_pal[2],0.17);
    vec3 violet=dispersed(lake,0.71),coral=dispersed(claret,-0.517);
    vec3 white=lampColour();
    vec3 c=softRoom(room,lake,claret,white)*0.311;
    float wing=smoothstep(0.047,0.483,length((fn-0.5)*vec2(0.971,1.371)));
    float roomFill=0.031+0.953*wing*wing;
    float driftAngle=0.179*b.y;
    vec3 shine=vec3(0.0);
    for(int i=0;i<5;i++) {
      float k=float(i),side=i%2==0?1.0:-1.0;
      vec2 rand=hash22(vec2(u_seed.z,k+0.31));
      float swing=swingAt(1.713*k+0.17*u_seed.z,t,travel);
      float theta=u_p.x-0.197+side*(0.37+0.213*k)+0.219*(rand.x-0.5)+0.127*swing;
      vec2 axis=side*vec2(cos(theta),sin(theta));
      vec2 across=vec2(-axis.y,axis.x);
      vec2 loc=frame-vec2(0.357*side*max(0.0,aspect-1.917),0.031*m.y+0.139*tall*side);
      float base=dot(loc,axis);
      float v=dot(loc,across);
      float shift=0.173+0.087*k+0.157*(rand.y-0.5)+0.061*swing;
      float x=base-shift;
      float y=0.327+0.071*k-side*v+0.19*base;
      // The mitre turns on a radius larger than the cut. A parabolic
      // join has a linear gradient, so the normal rotates continuously
      // even where the viewer sees both reflecting edges head on.
      float width=(0.0079+0.91*u_p.y)*scale*(0.931+0.317*rand.x+0.117*k);
      float radius=0.037+1.51*width/scale;
      float blend=clamp(0.5+0.5*(y-x)/radius,0.0,1.0);
      float d=(mix(y,x,blend)-radius*blend*(1.0-blend))*scale;
      vec2 grade=mix(0.19*axis-side*across,axis,blend);
      vec2 normal=normalize(grade);
      float turning=4.0*blend*(1.0-blend);
      float spreadAngle=0.643*px*turning/(radius*scale*dot(grade,grade));
      float blur=0.00041+0.00171*abs(k-3.071)+0.00071*abs(v-0.413);
      float aa=sqrt(px*px+blur*blur);
      float face=smoothstep(-aa,aa,d);
      float bevel=1.0-smoothstep(width-aa,width+aa,d);
      float fraction=clamp(d/width,0.0,1.0);
      vec3 tint=mix(lake,claret,0.49-0.471*side);
      float index=0.371+0.197*swing+0.17*rand.y;
      vec2 slope=axis*(0.29*sin(theta-driftAngle)+0.039*base)+across*(0.11*b.x-0.091*v);
      vec2 path=room+u_p.z*slope;
      vec2 edge=path-u_p.z*normal*(index+0.119*(fraction-0.5));
      // A wide face has one normal, regardless of which of its two
      // edges happens to be closer. Only the bevel follows the mitre.
      vec2 mirror=room-axis*(0.173*m.y+0.619*dot(room,axis)-0.151*swing);
      float separation=(0.021+0.213*index)*u_p.w;
      vec2 gap=normal*separation;
      float focus=0.0011+blur*0.97;
      float edgeFocus=focus+min(0.017,0.173*spreadAngle*index);
      vec3 through=lightField(path,focus,claret,lake,white);
      vec3 inside=lightField(edge,edgeFocus,lake,claret,white);
      vec3 bounced=lightField(mirror+axis*separation,focus+0.0017,violet,coral,white);
      vec3 returned=lightField(edge+gap,edgeFocus,coral,violet,white);
      vec3 opposite=lightField(edge-gap,edgeFocus,lake,claret,white);
      // Move short and long wavelengths in opposing directions with
      // respect to the local cut. At zero dispersion all land together.
      vec3 spectrum=inside+0.481*u_p.w*(returned+opposite-2.0*inside);
      spectrum=max(vec3(0.0),spectrum+0.417*u_p.w*(lake-claret)*(returned-opposite));
      float key=0.47+0.47*sin(2.11*v+0.271*k+1.71*swing+0.91*b.x);
      float flare=polish(v-0.39*m.x+0.31*swing,0.171,aa);
      float light=0.091+0.931*key+0.79*flare;
      float fillet=0.00061+0.097*width;
      float stroke=polish(d-0.139*width,fillet,aa)+0.89*polish(d-0.907*width,fillet,aa);
      float line=polish(d-0.079*width,0.029*width,aa);
      float second=polish(d-0.473*width,0.039*width,aa);
      float glimmer=polish(v+0.471*side-0.197*b.y+0.091*base,0.13,aa);
      float glass=polish(d+0.371*width,0.213*width,aa);
      float ghost=polish(d-(1.39+0.17*swing)*width,0.071*width,aa);
      float beam=polish(d-width*(0.253+0.271*index),0.119*width,aa);
      float dark=polish(d-0.739*width,0.183*width,aa);
      float flank=polish(d-width*2.31,0.79*width,aa);
      float drag=0.5+0.5*sin(2.37*normal.x-0.91*normal.y+1.71*b.y+2.73*index);
      vec3 rim=mix(tint,mix(violet,coral,drag),0.317+0.591*u_p.w);
      vec3 clear=through*(0.391+0.291*key)+bounced*(0.113+0.39*index)+tint*(0.021+0.049*key);
      vec3 plate=clear*(0.717+0.641*flank);
      float offset=0.117*index+0.17*fraction;
      float arc=0.23*sin(1.31*v+0.79*b.x+side+0.713*k);
      float slit=polish(d-width*offset-arc,0.013+0.091*index,aa);
      float broad=polish(d-width*2.73+arc,0.217,aa);
      float projection=glimmer+0.71*flare+0.317*key;
      float trace=d-(1.073+0.39*index)*width;
      float band=0.0013+0.119*width;
      float spread=u_p.w*(0.317*width+0.0071);
      vec3 pencil=polish(trace-spread,band,aa)*coral+polish(trace+spread,band,aa)*violet;
      float pivot=0.53*side-0.57*m.x+0.317*swing;
      float reflector=polish(v-pivot-0.31*d,0.273,aa);
      vec3 refracted=0.51*pencil+0.49*polish(trace,band,aa)*white;
      plate+=tint*projection*(0.061*broad+0.117*slit);
      plate*=1.0-0.53*polish(d-1.231*width,0.331*width,aa);
      vec3 cut=(spectrum*2.117+bounced*0.871+rim*(0.071+0.319*beam))*(1.0-0.747*dark);
      vec3 echo=light*rim*(0.11*flank+0.291*glass+0.19*ghost);
      c*=1.0-0.49*polish(d+0.31*width,width*0.931,aa);
      c=mix(c,mix(plate,cut,bevel)*roomFill,face*(0.681+0.271*bevel));
      c+=echo*roomFill;
      shine*=1.0-0.57*face;
      float sparkle=0.027+0.31*glimmer+0.319*flare+0.073*key;
      shine+=roomFill*light*(white*stroke*sparkle+rim*(0.297*beam+0.297*ghost));
      shine+=bevel*face*roomFill*(spectrum*0.613+0.39*rim)*flare;
      shine+=roomFill*projection*(0.237+3.171*glimmer)*(second*rim+white*line);
      shine+=roomFill*refracted*(0.057+1.373*reflector);
      shine+=roomFill*mix(tint,white,0.79)*band*polish(v+0.13*m.y,0.113,aa)*14.7*beam;
    }
    vec3 light=negativeLight(c,shine,fn)+glintExposure(shine,fn)*wing*0.31;
    float central=1.0-smoothstep(0.19,0.441,abs(fn.x-0.5));
    float level=luma709(light)/((0.179-0.053*central)+0.641*smoothstep(0.233,0.431,abs(fn.y-0.5)));
    return light*inversesqrt(1.0+level*level);
  }
`;
