// SPDX-License-Identifier: Apache-2.0
/** Explicit color conversion avoids browser-dependent canvas RGB→YUV defaults.
 * Input: opaque sRGB RGBA8. Output: planar BT.709 I420, limited range (Y 16..235,
 * Cb/Cr 16..240). Chroma is a 2×2 box average; all frames have even dimensions.
 * The sRGB EOTF followed by the BT.709 OETF preserves the intended linear colors
 * rather than merely relabelling an sRGB-transfer bitstream as BT.709.
 */
export const BT709: Readonly<VideoColorSpaceInit> = Object.freeze({
  primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false,
});
export const BT709_LUMA = [0.2126, 0.7152, 0.0722] as const;
export const BT709_CHROMA_DIVISORS = [1.8556, 1.5748] as const;

export const SRGB8_TO_709 = Float64Array.from({length:256}, (_,i) => {
  const c=i/255,linear=c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;
  return linear<0.018?4.5*linear:1.099*linear**0.45-0.099;
});
export function rgbaToBt709I420(rgba:Uint8Array|Uint8ClampedArray,width:number,height:number,flipY=false,outBuf?:Uint8Array):Uint8Array {
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<2||height<2||(width&1)||(height&1)||rgba.length!==width*height*4)throw new RangeError('I420 requires an exact even-sized RGBA raster');
  const pixels=width*height,chroma=pixels/4,needed=pixels+2*chroma;
  const [kr, kg, kb] = BT709_LUMA;
  const [cbDivisor, crDivisor] = BT709_CHROMA_DIVISORS;
  const out=outBuf&&outBuf.length===needed?outBuf:new Uint8Array(needed);
  for(let y=0;y<height;y+=2)for(let x=0;x<width;x+=2){
    let cb=0,cr=0;
    for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
      const yy=y+dy,xx=x+dx,source=((flipY?height-1-yy:yy)*width+xx)*4;
      const r=SRGB8_TO_709[rgba[source]!]!,g=SRGB8_TO_709[rgba[source+1]!]!,b=SRGB8_TO_709[rgba[source+2]!]!;
      const luma=kr*r+kg*g+kb*b;
      out[yy*width+xx]=Math.round(16+219*luma);
      cb+=(b-luma)/cbDivisor;cr+=(r-luma)/crDivisor;
    }
    const index=(y/2)*(width/2)+x/2;
    out[pixels+index]=Math.round(128+224*cb/4);out[pixels+chroma+index]=Math.round(128+224*cr/4);
  }
  return out;
}
