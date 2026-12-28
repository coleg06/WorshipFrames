// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// Raised square prisms seen corner-on. A cut face caps each
// fader and its near edge shows through the polished glass.
// Project the edges, then integrate them over the camera footprint.
export const RISERS = RADIANCE + BOUNDED_LIGHT + glsl`
  float facet(float d,float width,float blur){
    float r=length(vec2(width,blur));
    return width/r*bell(d/r);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase();
    float travel=boundedTravel(1.061,1.389);
    float swing=swingAt(u_seed.w+0.731,phase,travel);
    float kick=swingAt(u_seed.y+1.318,phase*2.0,travel);
    float aspect=u_outputRes.x/u_outputRes.y;
    float lens=clamp(pow(aspect/1.777,0.313),0.637,1.819);
    vec2 p=(fn-0.5)*vec2(aspect/lens,1);
    vec3 ink=gel(u_pal[1]),lamp=gel(u_pal[2]),spark=gel(u_pal[3]);
    float px=opticalPixel();
    float pitch=mix(0.197,0.059,u_complexity);
    float light=0.131+1.431*u_p.y;
    float travelY=0.051+0.183*u_p.x;
    vec3 fog=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(fog,vec3(2.17,1.371,0.871)));
    float sky=bell(3.91*(p.y+0.191+0.093*swing));
    vec3 c=ink*(0.003+0.059*sky*air);
    c+=lamp*0.039*air*spot((p-vec2(0.49*kick,-0.191))*vec2(1.27,3.17));
    vec2 size=vec2(textureSize(u_material,0));
    float flare=0.0;
    float surround=smoothstep(0.091,0.61,length((fn-0.5)*vec2(1.17,1.73)));
    for(int i=0;i<3;i++){
      float z=float(i);
      bool front=i==2;
      float spacing=pitch*(0.449+0.297*z);
      float focus=2.0-z;
      float blur=0.00039+0.00377*focus*focus;
      float xaa=length(vec2(0.93*px/lens,blur));
      float yaa=length(vec2(px,blur));
      float lane=(p.x+0.031*(1.37-z)*swing)/spacing+u_seed.z+0.37*z;
      float idx=floor(lane);
      float x=(fract(lane)-0.5)*spacing;
      // Compress the far face towards the wing of the frame. Move
      // the arris and the high point of the cap together. The vertex
      // stays inside the base, including on panoramic output.
      float limit=spacing*(0.381+0.029*z);
      float parallax=0.417*tanh(1.173*(p.x-x));
      float peak=limit*parallax;
      float col=(x-peak)/max(0.57*limit,limit-sign(x-peak)*peak);
      vec2 cell=hash22(vec2(idx+u_seed.y,z+1.97*u_seed.x));
      float delay=0.353*idx+1.79*z+u_seed.y;
      float rise=swingAt(delay,phase,travel);
      float fall=swingAt(0.713*idx+2.971*cell.x+z,2.0*phase,travel);
      float accent=swingAt(0.29*idx+2.371*z+u_seed.z,phase,travel);
      float motion=0.941*rise+0.419*fall+0.317*accent;
      float h=0.109-0.123*z+travelY*motion+(cell.y-0.5)*0.107;
      // The front rank drops below the focal line at mid stage.
      h-=(0.031+0.061*(1.0-smoothstep(0.11,0.49,abs(fn.x-0.5))))*(front?1.0:0.37);
      float d=h-p.y;
      float side=abs(x)-limit;
      float edge=1.0-smoothstep(0.437-0.143*focus,0.499,abs(x)/spacing);
      float height=limit*(0.193+0.179*z)*(0.861-0.37*h);
      float bevel=height*max(0.0,1.0-abs(col));
      float back=(x+peak)/max(0.57*limit,limit+sign(x+peak)*peak);
      float upper=d+height*max(0.0,1.0-abs(back));
      float lower=d-bevel;
      float pane=1.0-smoothstep(-xaa,xaa,side);
      float surface=pane*smoothstep(-yaa,yaa,upper);
      float body=pane*smoothstep(-yaa,yaa,lower);
      float lid=surface-body;
      float line=facet(lower,0.0017,yaa)+0.41*facet(upper,0.0017,yaa);
      float drive=smoothstep(-1.037,0.97,accent+0.31*fall);
      float face=smoothstep(-xaa,xaa,x-peak);
      float angle=0.391+0.337*cos(0.81*idx+u_seed.w)+0.237*rise+0.24*face;
      vec3 hue=mix(ink,lamp,smoothstep(0.217,0.891,angle));
      float vein=facet(x-peak,0.0013,xaa);
      float rim=facet(side,0.00197,xaa);
      // The diffused internal strip dies away down the prism. A second
      // image of the bevel is visible through the opposite facet.
      float depth=max(d,0.0);
      float slope=0.271+0.591*face;
      float tube=facet(col-0.31-0.163*cell.y,0.139,xaa/(limit-peak));
      float caustic=facet(d-2.31*height-bevel,0.00197,yaa);
      float wash=exp(-depth*(3.713+2.71*cell.y));
      float intensity=(0.19+1.07*drive+0.079*fall)*(front?1.0:0.129+0.193*z);
      // Two faces of one prism see different strips of the same
      // light box. Integrate the reflection over the width of a pixel
      // on each face, then resolve the central arris in screen space.
      float longitude=0.47+0.209*p.x+0.037*swing+0.073*cell.y;
      float latitude=0.5+0.269*d+0.097*fall-0.131*rise;
      float across=0.119*abs(col);
      float cone=0.009*focus+0.31*blur;
      float footprint=max(size.y*(0.269*yaa+cone),size.x*(0.119*xaa/(limit-abs(peak))+cone));
      float lod=log2(max(1.0,footprint));
      vec2 lr=vec2(0.117*cell.x-0.189,0.083*cell.y+0.071);
      vec3 left=textureLod(u_material,vec2(longitude+lr.x+across,latitude+0.139),lod).rgb;
      vec3 right=textureLod(u_material,vec2(longitude+lr.y-across,latitude-0.137),lod).rgb;
      vec3 glass=mix(left,right,face);
      float beam=luma709(glass);
      vec3 gold=mix(spark,vec3(1.0,0.671,0.291),0.571);
      vec3 facetColor=mix(mix(hue,lamp,0.471),gold,smoothstep(0.0,0.371,glass.r-glass.b));
      float grain=brush(vec2(idx+37.0*x,0.71*idx+3.31*d)+u_seed.yz);
      float base=0.009+0.004*body;
      // The rail beneath the glass is divided into small packages.
      // Preserve their duty cycle when two cells fit inside a pixel.
      float stepY=spacing*0.137;
      float f=(d-bevel)/stepY;
      float band=abs(fract(f)-0.5);
      float aa=yaa/stepY;
      float row=1.0-smoothstep(0.323-aa,0.323+aa,band);
      row=mix(0.646,mix(row,0.646,smoothstep(0.109,0.37,aa)),0.417);
      float v=facet(col-0.41,0.311,xaa/limit);
      float diode=facet(col+0.541,0.219,xaa/limit);
      float lift=0.043+0.151*(1.0-drive);
      float focusY=bell((d-lift)*17.39);
      float packageGlow=v*(0.57+0.43*row)*focusY;
      float sparkY=0.119+0.097*fall+0.047*accent;
      float spotLight=facet(d-sparkY-bevel,0.051,yaa);
      float lead=facet(d-0.003-bevel,0.00161,yaa);
      float foot=facet(d-0.29*cell.x-0.089,0.079,yaa);
      float lightPipe=(v+diode*0.51)*(0.67+0.33*row);
      float inset=spacing*0.271+height*(1.71+0.31*rise);
      float inner=facet(lower-inset,0.0031,yaa);
      float relight=bell((col-0.63-0.107*fall-0.197*rise)/0.137);
      float shadow=bell((col+0.171+0.079*accent)/0.137);
      vec3 stone=hue*(base+0.19*wash*slope);
      stone*=exp2(0.237*grain+0.237*col);
      stone+=facetColor*beam*(0.573+0.979*wash+0.371*face);
      stone+=mix(spark,hue,0.37)*relight*wash*(0.057+1.73*beam);
      stone*=1.0-0.73*shadow;
      stone+=mix(hue,spark,0.391)*beam*(0.147+0.241*focusY)*(0.37+0.91*drive);
      stone+=hue*(caustic*0.197+0.131*tube+0.319*vein+0.187*rim)*wash;
      stone+=spark*(0.237*vein+0.091*rim)*wash;
      stone+=mix(hue,spark,drive*0.319)*wash*lightPipe*(0.157+0.671*focusY);
      stone+=mix(lamp,spark,0.59)*inner*0.119*(0.47+0.53*face);
      stone+=spark*packageGlow*wash*0.379;
      stone+=spark*(0.271*spotLight*diode*wash+0.191*vein*foot+0.41*lead);
      float rimlight=facet(col+0.891,0.043,xaa/limit);
      stone+=facetColor*wash*(0.057+2.17*beam)*rimlight;
      vec3 cap=mix(hue,spark,0.261+0.529*drive);
      cap+=mix(facetColor,spark,0.57)*(0.139+0.791*luma709(left+right));
      float facetKey=bell((col+0.131-0.551*rise)*2.41);
      float facetTurn=smoothstep(-xaa,xaa,x+0.39*d-peak*0.31);
      float bevelLight=facet(upper-0.57*height,0.137*height,yaa);
      cap*=0.41+0.73*facetTurn+0.71*bevelLight;
      vec3 energy=stone*body+cap*(0.137+0.671*facetKey)*lid;
      energy+=cap*line*0.47*pane;
      float hit=(0.719*lead+0.317*diode*spotLight*wash)*body;
      energy+=spark*(0.931*vein+0.71*rim)*lead;
      float scatter=facet(x,0.37*spacing,xaa)*bell(d*7.71);
      float mist=(0.073+0.109*air)*scatter;
      float washback=bell(d*10.91)*facet(x,0.219*spacing,xaa);
      mist+=washback*drive*0.19;
      float alpha=(1.0-0.31*exp(-depth*9.719))*edge;
      c*=1.0-0.917*surface*alpha;
      c+=light*edge*intensity*(energy+hue*mist);
      flare*=1.0-surface*edge;
      flare=max(flare,(0.281*facetKey*lid+0.37*line*pane+hit+(0.139*vein+0.31*packageGlow+0.137*inner)*body)*intensity*edge);
    }
    c*=0.391+0.771*surround;
    float stop=0.131+(0.217+0.479*surround)*smoothstep(0.181,0.777,flare);
    float level=max(0.311*peak3(c),luma709(c))/stop;
    return u_pal[0]*0.271+c*inversesqrt(1.0+level*level);
  }
`;
