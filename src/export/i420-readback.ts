// SPDX-License-Identifier: Apache-2.0
import type { RationalFps, VideoTransfer } from '../types.js';
import { BT709_CHROMA_DIVISORS, BT709_LUMA, rgbaToI420, transferTable, videoColorSpace } from './color.js';

export class I420FrameUnsupported extends Error {}

export function timing(index: number, fps: Pick<RationalFps,'num'|'den'>) {
  if (![fps.num,fps.den].every(n => Number.isSafeInteger(n) && n > 0) || !Number.isSafeInteger(index) || index < 0)
    throw new RangeError('Invalid rational timestamp');
  const at = (k: number) => Math.round(k * 1_000_000 * fps.den / fps.num);
  const timestamp = at(index);
  return { timestamp, duration: at(index+1) - timestamp };
}

type FrameSource = { canvas: HTMLCanvasElement | OffscreenCanvas; gl?: WebGL2RenderingContext };
type FrameSize = { width: number; height: number; videoTransfer?: VideoTransfer };

/** Shared fallback for file, worker and caller-owned exports, including 2D test cards. */
export function captureCpuFrame(source: FrameSource, out: FrameSize, stamp: ReturnType<typeof timing>,
    rgbaBuf?: Uint8Array, i420Buf?: Uint8Array): VideoFrame {
  const {width, height, videoTransfer} = out;
  const pixels = width * height;
  let rgba: Uint8Array | Uint8ClampedArray;
  const ctx = source.gl ? null : source.canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (ctx) {
    rgba = ctx.getImageData(0, 0, width, height).data;
  } else {
    const gl = source.gl ?? source.canvas.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) throw new Error('Cannot read the export canvas');
    if (gl.isContextLost()) throw new Error('Graphics context was reset during export. Please retry.');
    if (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height)
      throw new Error(`GPU clamped drawing buffer to ${gl.drawingBufferWidth} × ${gl.drawingBufferHeight} (requested ${width} × ${height}).`);
    rgba = rgbaBuf?.length === pixels * 4 ? rgbaBuf : new Uint8Array(pixels * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    if (gl.isContextLost()) throw new Error('Graphics context was lost during frame capture. Please retry.');
  }
  const data = rgbaToI420(rgba, width, height, videoTransfer, !ctx, i420Buf);
  try {
    return new VideoFrame(data, {format:'I420', codedWidth:width, codedHeight:height, ...stamp,
      layout:[{offset:0,stride:width},{offset:pixels,stride:width/2},{offset:pixels+pixels/4,stride:width/2}],
      colorSpace:videoColorSpace(videoTransfer)});
  } catch (cause) {
    throw new I420FrameUnsupported('Browser rejected buffer-backed I420 video frames', {cause});
  }
}

const vertexSource = `#version 300 es
void main() {
  vec2 uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0., 1.);
}`;
const fragmentHeader = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D source;
uniform highp sampler2D transferTable;
const vec3 weights = vec3(${BT709_LUMA.join(", ")});
vec3 videoRgb(ivec2 pos) {
  ivec2 size = textureSize(source, 0);
  ivec2 at = ivec2(min(pos.x,size.x-1), size.y-1-pos.y);
  ivec3 code = ivec3(floor(texelFetch(source, at, 0).rgb*255.+.5));
  return vec3(texelFetch(transferTable,ivec2(code.r,0),0).r,
              texelFetch(transferTable,ivec2(code.g,0),0).r,
              texelFetch(transferTable,ivec2(code.b,0),0).r);
}
layout(location=0) out vec4 plane;
`;
const lumaSource = fragmentHeader + `
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) * ivec2(4,1);
  vec4 yCodes;
  for(int i=0;i<4;++i) yCodes[i] = floor(16.5 + 219.*dot(weights,videoRgb(p+ivec2(i,0))))/255.;
  plane = yCodes;
}`;
const chromaSource = fragmentHeader + `
layout(location=1) out vec4 redDifference;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) * ivec2(8,2);
  vec4 uCodes, vCodes;
  for(int i=0;i<4;++i) {
    ivec2 q = p + ivec2(2*i,0);
    vec3 rgb = .25*(videoRgb(q)+videoRgb(q+ivec2(1,0))+videoRgb(q+ivec2(0,1))+videoRgb(q+ivec2(1,1)));
    float y = dot(weights,rgb);
    uCodes[i] = floor(128.5 + (224./${BT709_CHROMA_DIVISORS[0]})*(rgb.b-y))/255.;
    vCodes[i] = floor(128.5 + (224./${BT709_CHROMA_DIVISORS[1]})*(rgb.r-y))/255.;
  }
  plane = uCodes; redDifference = vCodes;
}`;

function required<T>(object: T | null): T {
  if (!object) throw new Error('GPU capture resource allocation failed');
  return object;
}

type Slot = { buffer: WebGLBuffer | null; host: Uint8Array<ArrayBuffer>; fence: WebGLSync | null; busy: boolean; inPbo: boolean };

/** Owns capture state on a dedicated engine export context. Retire slots in submission order. */
export class I420Readback {
  readonly layout: PlaneLayout[];
  readonly byteLength: number;
  private readonly release: (() => void)[] = [];
  private readonly slots: Slot[] = [];
  private readonly source: WebGLTexture;
  private readonly table: WebGLTexture;
  private readonly luma: WebGLProgram;
  private readonly chroma: WebGLProgram;
  private readonly yTarget: WebGLFramebuffer;
  private readonly uvTarget: WebGLFramebuffer;
  private readonly vao: WebGLVertexArrayObject;
  private asyncReads = true;
  private disposed = false;

  constructor(private readonly gl: WebGL2RenderingContext, readonly width: number, readonly height: number,
      readonly videoTransfer: VideoTransfer = 'bt709') {
    if (![width,height].every(n => Number.isSafeInteger(n) && n >= 2 && n % 2 === 0))
      throw new RangeError('I420 requires positive even dimensions');
    const conversion = transferTable(videoTransfer);
    const yStride = 4*Math.ceil(width/4), uvStride = 4*Math.ceil(width/8);
    const uOffset = yStride*height, vOffset = uOffset + uvStride*height/2;
    this.layout = [{ offset: 0, stride: yStride }, { offset: uOffset, stride: uvStride }, { offset: vOffset, stride: uvStride }];
    this.byteLength = vOffset + uvStride*height/2;
    try {
      this.source = this.texture(width, height, gl.RGB8);
      this.table = this.texture(256, 1, gl.R32F);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,1,gl.RED,gl.FLOAT,Float32Array.from(conversion));
      this.vao = required(gl.createVertexArray());
      this.release.push(() => gl.deleteVertexArray(this.vao));
      this.luma = this.program(lumaSource);
      this.chroma = this.program(chromaSource);
      this.yTarget = this.target(yStride/4,height,1);
      this.uvTarget = this.target(uvStride/4,height/2,2);
      this.check();
      for (let i=0;i<2;i++) {
        const buffer = gl.createBuffer();
        if (buffer) {
          this.release.push(() => gl.deleteBuffer(buffer));
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer);
          gl.bufferData(gl.PIXEL_PACK_BUFFER,this.byteLength,gl.STREAM_READ);
          if (gl.getError() !== gl.NO_ERROR) this.asyncReads = false;
        } else this.asyncReads = false;
        this.slots.push({buffer,host:new Uint8Array(this.byteLength),fence:null,busy:false,inPbo:false});
      }
    } catch (error) { this.dispose(); throw error; }
    finally {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
  }

  private check() {
    const error = this.gl.getError();
    if (error !== this.gl.NO_ERROR || this.gl.isContextLost()) throw new Error('WebGL capture failed ('+error+')');
  }

  private texture(w: number,h: number,format: number = this.gl.RGBA8) {
    const gl = this.gl, texture = required(gl.createTexture());
    this.release.push(() => gl.deleteTexture(texture));
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    return texture;
  }

  private target(w: number,h: number,count: number) {
    const gl = this.gl, fbo = required(gl.createFramebuffer());
    this.release.push(() => gl.deleteFramebuffer(fbo));
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    const attachments = Array.from({length:count},(_,i) => {
      const attachment = gl.COLOR_ATTACHMENT0+i;
      gl.framebufferTexture2D(gl.FRAMEBUFFER,attachment,gl.TEXTURE_2D,this.texture(w,h),0);
      return attachment;
    });
    gl.drawBuffers(attachments);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete I420 capture FBO');
    return fbo;
  }

  private program(fragment: string) {
    const gl = this.gl, program = required(gl.createProgram());
    this.release.push(() => gl.deleteProgram(program));
    for (const [stage,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragment]] as const) {
      const shader = required(gl.createShader(stage));
      try {
        gl.shaderSource(shader,src); gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(String(gl.getShaderInfoLog(shader)));
        gl.attachShader(program,shader);
      }
      finally { gl.deleteShader(shader); }
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(String(gl.getProgramInfoLog(program)));
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program,'source'),0);
    gl.uniform1i(gl.getUniformLocation(program,'transferTable'),1);
    return program;
  }

  /** Capture immediately after renderer.render(). An exposed graded RGBA8 texture can skip the GPU copy. */
  submit(gradedTexture?: WebGLTexture): number {
    const gl = this.gl, index = this.slots.findIndex(slot => !slot.busy);
    if (this.disposed || index < 0) throw new Error('No free I420 capture slot');
    if (gl.drawingBufferWidth !== this.width || gl.drawingBufferHeight !== this.height) throw new Error('GPU clamped export dimensions');
    const slot = this.slots[index]!;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,gradedTexture ?? this.source);
    if (!gradedTexture) gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,this.width,this.height);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,this.table);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.vao);
    gl.disable(gl.DITHER);
    gl.disable(gl.BLEND);
    gl.pixelStorei(gl.PACK_ALIGNMENT,1);
    for (const parameter of [gl.PACK_ROW_LENGTH,gl.PACK_SKIP_PIXELS,gl.PACK_SKIP_ROWS]) gl.pixelStorei(parameter,0);
    const read = (plane: number,h: number) => {
      const {offset,stride} = this.layout[plane]!;
      if (slot.inPbo) gl.readPixels(0,0,stride/4,h,gl.RGBA,gl.UNSIGNED_BYTE,offset);
      else gl.readPixels(0,0,stride/4,h,gl.RGBA,gl.UNSIGNED_BYTE,slot.host,offset);
    };
    slot.inPbo = this.asyncReads;
    try {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,slot.inPbo ? slot.buffer : null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.yTarget);
      gl.viewport(0,0,this.layout[0]!.stride/4,this.height);
      gl.useProgram(this.luma);
      gl.drawArrays(gl.TRIANGLES,0,3);
      read(0,this.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.uvTarget);
      gl.viewport(0,0,this.layout[1]!.stride/4,this.height/2);
      gl.useProgram(this.chroma);
      gl.drawArrays(gl.TRIANGLES,0,3);
      for (const plane of [1,2]) {
        gl.readBuffer(gl.COLOR_ATTACHMENT0+plane-1);
        read(plane,this.height/2);
      }
      if (slot.inPbo) {
        slot.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        if (slot.fence) gl.flush();
        else {
          // Retire this slot with a blocking read and use direct host reads thereafter.
          gl.getError();
          this.asyncReads = false;
        }
      }
      slot.busy = true;
      return index;
    } finally {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
  }

  /** The copying VideoFrame constructor permits immediate slot reuse. */
  async frame(index: number, stamp: ReturnType<typeof timing>, signal?: AbortSignal): Promise<VideoFrame> {
    const gl = this.gl, slot = this.slots[index];
    if (!slot?.busy || this.disposed) throw new Error('Invalid capture slot');
    try {
      signal?.throwIfAborted();
      const deadline = performance.now()+250;
      while (slot.fence && this.asyncReads) {
        const state = gl.clientWaitSync(slot.fence,0,0);
        if (state === gl.ALREADY_SIGNALED || state === gl.CONDITION_SATISFIED) break;
        if (state === gl.WAIT_FAILED || performance.now() >= deadline) {
          // A busy GPU may miss a single deadline, particularly on the cold anchor.
          // Block on this PBO and keep both slots available for subsequent frames.
          if (state === gl.WAIT_FAILED) { gl.getError(); this.asyncReads = false; }
          break;
        }
        await new Promise<void>(resolve => setTimeout(resolve,1));
        signal?.throwIfAborted();
      }
      if (slot.inPbo) {
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,slot.buffer);
        try { gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,slot.host); }
        finally { gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); }
      }
      this.check();
      try { return new VideoFrame(slot.host,{format:'I420',codedWidth:this.width,codedHeight:this.height,
        layout:this.layout,colorSpace:videoColorSpace(this.videoTransfer),...stamp}); }
      catch (cause) { throw new I420FrameUnsupported('Browser rejected buffer-backed I420',{cause}); }
    } finally {
      if (slot.fence) gl.deleteSync(slot.fence);
      slot.fence = null;
      slot.busy = false;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const slot of this.slots) if (slot.fence) this.gl.deleteSync(slot.fence);
    for (const free of this.release.reverse()) free();
    this.slots.length = this.release.length = 0;
  }
}
