// SPDX-License-Identifier: Apache-2.0
import { checkAvcColor } from './avc-color.js';
import type { VideoTransfer } from '../types.js';

/** Explicit color conversion avoids browser-dependent canvas RGB→YUV defaults.
 * Input: opaque sRGB RGBA8. Output: planar BT.709 I420, limited range (Y 16..235,
 * Cb/Cr 16..240). Chroma is a 2×2 box average; all frames have even dimensions.
 * The default decodes sRGB then applies the BT.709 camera transfer function.
 * Screen exports keep sRGB values and signal that curve in both AVC and MP4.
 */
export const BT709: Readonly<VideoColorSpaceInit> = Object.freeze({
  primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false,
});
const SCREEN: Readonly<VideoColorSpaceInit> = Object.freeze({ ...BT709, transfer: 'iec61966-2-1' });

export function videoColorSpace(transfer: VideoTransfer = 'bt709'): Readonly<VideoColorSpaceInit> {
  if (transfer === 'bt709') return BT709;
  if (transfer === 'srgb') return SCREEN;
  throw new RangeError('Unsupported video transfer');
}

/** Reject a changed encoder profile before muxing. In particular, do not
 * relabel an unconfirmed hardware encoder output as sRGB. */
export function checkedVideoConfig(config: VideoDecoderConfig, transfer: VideoTransfer = 'bt709',
    previous?: VideoDecoderConfig): VideoDecoderConfig {
  if (typeof config.codec !== 'string' || !config.codec.trim()) throw new TypeError('Missing H.264 decoder codec');
  // Some encoders send a dimensions-only update. Carry forward a previously
  // verified header only for that codec. A replacement SPS needs a fresh check.
  if (previous && previous.codec === config.codec && !config.description?.byteLength) {
    config = { ...previous, ...config, description: previous.description,
      colorSpace: config.colorSpace ?? previous.colorSpace };
  }
  const expected = videoColorSpace(transfer);
  for (const key of ['primaries','transfer','matrix','fullRange'] as const) {
    const actual = config.colorSpace?.[key];
    if ((actual != null || transfer === 'srgb') && actual !== expected[key]) {
      if (transfer === 'bt709' && key === 'fullRange') {
        throw new Error('H.264 encoder changed the BT.709 limited range');
      }
      throw new Error(transfer === 'srgb'
        ? `Encoder did not confirm sRGB video (${key} reported ${actual ?? 'unknown'}). Try BT.709 instead.`
        : `Encoder changed BT.709 ${key} to ${actual}.`);
    }
  }
  if (config.description?.byteLength) checkAvcColor(config.description, transfer);
  return { ...config, colorSpace: expected };
}

export const BT709_LUMA = [0.2126, 0.7152, 0.0722] as const;
export const BT709_CHROMA_DIVISORS = [1.8556, 1.5748] as const;

export const SRGB8_TO_709 = Float64Array.from({length:256}, (_,i) => {
  const c=i/255,linear=c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;
  return linear<0.018?4.5*linear:1.099*linear**0.45-0.099;
});
const SRGB8 = Float64Array.from({length:256}, (_,i) => i/255);

export function transferTable(transfer: VideoTransfer = 'bt709'): Float64Array {
  return videoColorSpace(transfer) === SCREEN ? SRGB8 : SRGB8_TO_709;
}

export function rgbaToBt709I420(rgba:Uint8Array|Uint8ClampedArray,width:number,height:number,flipY=false,outBuf?:Uint8Array):Uint8Array {
  return rgbaToI420(rgba,width,height,'bt709',flipY,outBuf);
}

export function rgbaToI420(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number,
  transfer: VideoTransfer = 'bt709', flipY = false, outBuf?: Uint8Array): Uint8Array {
  const convert = transferTable(transfer);
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<2||height<2||(width&1)||(height&1)||rgba.length!==width*height*4)throw new RangeError('I420 requires an exact even-sized RGBA raster');
  const pixels=width*height,chroma=pixels/4,needed=pixels+2*chroma;
  const [kr, kg, kb] = BT709_LUMA;
  const [cbDivisor, crDivisor] = BT709_CHROMA_DIVISORS;
  const out=outBuf&&outBuf.length===needed?outBuf:new Uint8Array(needed);
  for(let y=0;y<height;y+=2)for(let x=0;x<width;x+=2){
    let cb=0,cr=0;
    for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
      const yy=y+dy,xx=x+dx,source=((flipY?height-1-yy:yy)*width+xx)*4;
      const r=convert[rgba[source]!]!,g=convert[rgba[source+1]!]!,b=convert[rgba[source+2]!]!;
      const luma=kr*r+kg*g+kb*b;
      out[yy*width+xx]=Math.round(16+219*luma);
      cb+=(b-luma)/cbDivisor;cr+=(r-luma)/crDivisor;
    }
    const index=(y/2)*(width/2)+x/2;
    out[pixels+index]=Math.round(128+224*cb/4);out[pixels+chroma+index]=Math.round(128+224*cr/4);
  }
  return out;
}
