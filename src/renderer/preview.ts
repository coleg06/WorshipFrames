// SPDX-License-Identifier: Apache-2.0
import { quantToFloat } from '../types.js';
import type { ContrastReading, FinishManifest, LookManifest, LyricZone, SceneConfig } from '../types.js';
import type { ManifestLookup } from '../code/index.js';
import { assertOutputLimits, computeLoopMetrics, seedToVec4 } from '../loop/index.js';
import { assertOverlay } from '../overlays.js';
import { overlaySource } from '../glsl/overlays.js';
import { gradeFragment, FULLSCREEN_VERTEX, lookFragment, finishFragment, BLOOM_THRESHOLD_FRAGMENT, BLOOM_HORIZONTAL_FRAGMENT, BLOOM_ROWS_FRAGMENT, BLOOM_DOWNSAMPLE_FRAGMENT, BLOOM_UPSAMPLE_FRAGMENT, GRADE_FRAGMENT, COPY_FRAGMENT, SEAM_DIFFERENCE_FRAGMENT, CONTRAST_FRAGMENT } from '../glsl/stdlib.js';
import { NONE_SOURCE } from '../finishes/none.js';

export interface RendererOptions {
  preserveDrawingBuffer?: boolean;
  lookup?: ManifestLookup;
  /** Required only by small embeds that include material-backed Looks. */
  readMaterial?: (name: string) => { width: number; height: number; data: Uint8Array };
  onContextLost?: () => void;
  onContextRestored?: () => void;
}
// A long browsing session can visit hundreds of large procedural shaders.
// Keep a working set for repeated auditions and evict both passes together.
const MAX_CACHED_LOOKS = 16;
// The current frame and one alternate for rapid A/B previews. Each mip
// chain costs ~8 MiB at the catalog's native resolution.
const MAX_MATERIALS = 2;
interface MaterialTexture { name: string; texture: WebGLTexture }

interface Target {
  texture: WebGLTexture; fbo: WebGLFramebuffer; width: number; height: number;
  staticLightRevision?: number;
}
interface Program { staticLight?: boolean; sceneRevision?: number; gl: WebGLProgram; uniforms: Map<string, WebGLUniformLocation | null> }
/** Normalized output coordinates, with (0,0) at the lower-left like GLSL. */
export interface LoupeState { enabled: boolean; normX: number; normY: number }
/** The full render pipeline with a caller-supplied catalog for small embeds. */
export class PreviewRenderer {
  readonly gl: WebGL2RenderingContext;
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  supportsFloatFbo = false;
  gpuRenderer = 'unknown';
  maxTextureSize = 0;
  maxRenderbufferSize = 0;
  isSoftwareGpu = false;
  private options: RendererOptions;
  private lookup: ManifestLookup;
  private scene: SceneConfig | null = null;
  private sceneRevision = 0;
  private metrics: ReturnType<typeof computeLoopMetrics> | null = null;
  private look: LookManifest | null = null;
  private finish: FinishManifest | null = null;
  private gradeKey = 'grade';
  private programs = new Map<string, Program>();
  private recentLooks = new Set<number>();
  private targets = new Map<string, Target>();
  private textures = new Map<string, MaterialTexture>();
  private material: MaterialTexture | null = null;
  private usedTargets = new Set<string>();
  private vao: WebGLVertexArrayObject | null = null;
  private lost = false;
  private disposed = false;
  private loupe: LoupeState = { enabled: false, normX: 0.5, normY: 0.5 };
  private seam = false;
  private frameIndex = 0;
  private lostListener = (event: Event): void => { event.preventDefault(); this.lost = true; this.options.onContextLost?.(); };
  private restoredListener = (): void => {
    if (this.disposed) return;
    this.programs.clear(); this.recentLooks.clear(); this.targets.clear(); this.textures.clear(); this.material = null; this.lost = false;
    this.initialize();
    if (this.scene) { this.setScene(this.scene); this.render(this.frameIndex); }
    this.options.onContextRestored?.();
  };
  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, options: RendererOptions & { lookup: ManifestLookup }) {
    this.canvas = canvas; this.options = options; this.lookup = options.lookup;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: options.preserveDrawingBuffer ?? false, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 is unavailable'); this.gl = gl;
    canvas.addEventListener('webglcontextlost', this.lostListener);
    canvas.addEventListener('webglcontextrestored', this.restoredListener);
    this.initialize();
  }
  private initialize(): void {
    const gl = this.gl;
    this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    this.maxRenderbufferSize = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number;
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpuRenderer = String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    this.isSoftwareGpu = /swiftshader|llvmpipe|softpipe|basic render driver|software rasterizer/i.test(this.gpuRenderer);
    // We only allocate RGBA16F. Some devices expose just the narrower
    // extension. The renderability probe below is the final authority.
    this.supportsFloatFbo = Boolean(gl.getExtension('EXT_color_buffer_float')
      || gl.getExtension('EXT_color_buffer_half_float'));
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.DITHER);
    if (this.supportsFloatFbo) {
      const probe = this.allocateTarget(1, 1, true);
      if (probe) this.deleteTarget(probe); else this.supportsFloatFbo = false;
    }
    this.program('grade', GRADE_FRAGMENT);
    this.program('copy', COPY_FRAGMENT);
  }
  setScene(scene: SceneConfig): void {
    if (this.disposed) throw new Error('Renderer is disposed');
    assertOutputLimits({ width: scene.outputWidth, height: scene.outputHeight, fps: scene.fps, loopSeconds: scene.loopSeconds });
    if (scene.design.complexity !== undefined && (!Number.isInteger(scene.design.complexity) || scene.design.complexity < 0 || scene.design.complexity > 255)) throw new Error('Invalid complexity: expected integer 0..255');
    if (scene.design.grade.overlay !== undefined) assertOverlay(scene.design.grade.overlay);
    const look = this.lookup.looks.find(l => l.id === scene.design.lookId);
    const finish = this.lookup.finishes.find(f => f.id === scene.design.finishId);
    if (!look || !finish) throw new Error('Unknown Look or Finish');
    // Validate the new material before publishing any state. A missing
    // download must leave the last good scene drawable and recoverable.
    const copy = structuredClone(scene);
    const metrics = computeLoopMetrics(look, scene.design.speed, scene.loopSeconds, scene.fps);
    const surface = copy.design.grade.overlay;
    const gradeKey = surface?.amount ? 'grade:' + surface.id : 'grade';
    if (!this.lost) {
      this.compileScene(copy, look, finish, gradeKey);
      this.material = this.materialFor(look.material);
      this.retainLook(look.id);
    } else if (look.material) {
      this.readPixels(look.material);
    }
    this.scene = copy;
    this.look = look;
    this.finish = finish;
    this.metrics = metrics;
    this.gradeKey = gradeKey;
    this.sceneRevision++;
  }
  private retainLook(id: number): void {
    this.recentLooks.delete(id);
    this.recentLooks.add(id);
    if (this.recentLooks.size <= MAX_CACHED_LOOKS) return;
    const oldest = this.recentLooks.values().next().value!;
    this.recentLooks.delete(oldest);
    for (const key of [`look:${oldest}`, `light:${oldest}`]) {
      const program = this.programs.get(key);
      if (!program) continue;
      this.gl.deleteProgram(program.gl);
      this.programs.delete(key);
    }
  }
  /** A preview can reuse its own upload even if another renderer evicted
   * the CPU copy while making a still or preparing a second screen. */
  hasMaterial(lookId: number): boolean {
    const name = this.lookup.looks.find(l => l.id === lookId)?.material;
    return !!name && !this.contextLost && this.textures.has(name);
  }
  private readPixels(name: string) {
    if (!this.options.readMaterial) throw new Error(`Missing material reader for ${name}`);
    const { width, height, data } = this.options.readMaterial(name);
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || Math.max(width, height) > this.maxTextureSize || data.length !== width * height * 4) {
      throw new Error(`Invalid material dimensions: ${width} × ${height}`);
    }
    return { width, height, data };
  }
  private materialFor(name?: string): MaterialTexture | null {
    if (!name) return null;
    if (this.material?.name === name) return this.material;
    const previous = this.textures.get(name);
    if (previous) {
      this.textures.delete(name);
      this.textures.set(name, previous);
      return previous;
    }
    const { width, height, data } = this.readPixels(name);
    const gl = this.gl;
    // The context is public for capture. A previous reader may have left
    // an error flag or unpack parameters set. Isolate validation to this
    // upload. WebGL exposes one pending flag per distinct error type.
    if (gl.isContextLost()) throw new Error('Graphics context was reset');
    for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++) { /* clear prior flags */ }
    const texture = gl.createTexture();
    if (!texture) throw new Error(`Cannot allocate material: ${name}`);
    try {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      // Decode before filtering, especially for needles in a small preview.
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (gl.getError() !== gl.NO_ERROR) throw new Error(`Cannot upload material: ${name}`);
    } catch (error) {
      gl.deleteTexture(texture);
      throw error;
    }
    const result = { name, texture };
    this.textures.set(name, result);
    if (this.textures.size > MAX_MATERIALS) {
      const oldest = this.textures.values().next().value!;
      this.textures.delete(oldest.name);
      gl.deleteTexture(oldest.texture);
    }
    return result;
  }
  private compileScene(scene: SceneConfig, look: LookManifest, finish: FinishManifest, gradeKey: string): void {
    const surface = scene.design.grade.overlay;
    if (surface && !this.programs.has(gradeKey)) {
      this.program(gradeKey, gradeFragment(overlaySource(surface.id)));
    }
    const lookKey = `look:${look.id}`;
    if (look.lightSource && !this.programs.has(`light:${look.id}`)) {
      const light = this.program(`light:${look.id}`, lookFragment(look.lightSource, true));
      // Terrain and cut-paper profiles are independent of the frame.
      // Inspect the linked program, so animated designs, custom lights
      // and the RGBA8 dither retain their per-frame passes. A strip
      // profile can also depend on the aspect of a separate target.
      light.staticLight = !look.lightProfileRows
        && !this.loc(light, 'u_phase') && !this.loc(light, 'u_theta') && !this.loc(light, 'u_frameIndex');
    }
    const finishKey = `finish:${finish.id}`;
    if (!this.programs.has(lookKey)) this.program(lookKey, lookFragment(look.fragmentSource));
    if (finish.fragmentSource !== NONE_SOURCE && !this.programs.has(finishKey)) {
      this.program(finishKey, finishFragment(finish.fragmentSource));
    }
    if ((finish.usesBloom && finish.bloomShape !== 'horizontal') || scene.design.grade.lyricRoom) {
      this.program('down', BLOOM_DOWNSAMPLE_FRAGMENT);
    }
    if (finish.usesBloom) {
      this.program('threshold', BLOOM_THRESHOLD_FRAGMENT);
      if (finish.bloomShape === 'horizontal') this.program('spread', BLOOM_HORIZONTAL_FRAGMENT);
      else this.program('up', BLOOM_UPSAMPLE_FRAGMENT);
    }
  }
  setLoupe(state: LoupeState): void { this.loupe = { enabled: state.enabled, normX: Math.max(0, Math.min(1, state.normX)), normY: Math.max(0, Math.min(1, state.normY)) }; }
  setSeamDifference(enabled: boolean): void { this.seam = enabled; }
  resize(width: number, height: number): void { this.canvas.width = Math.max(1, Math.round(width)); this.canvas.height = Math.max(1, Math.round(height)); }
  get contextLost(): boolean { return this.lost || this.gl.isContextLost(); }
  private program(key: string, source: string): Program {
    const cached = this.programs.get(key); if (cached) return cached;
    const gl = this.gl;
    const compile = (type: number, text: string): WebGLShader => {
      const s = gl.createShader(type); if (!s) throw new Error('Cannot create shader');
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(`${key}: ${log}`); }
      return s;
    };
    if (!this.supportsFloatFbo) source = source.replace('#version 300 es', '#version 300 es\n#define WF_RGBA8 1');
    const vertex = compile(gl.VERTEX_SHADER, FULLSCREEN_VERTEX);
    let fragment: WebGLShader;
    try { fragment = compile(gl.FRAGMENT_SHADER, source); } catch(e) { gl.deleteShader(vertex); throw e; }
    const p = gl.createProgram(); if (!p) { gl.deleteShader(vertex); gl.deleteShader(fragment); throw new Error('Cannot create program'); }
    gl.attachShader(p, vertex); gl.attachShader(p, fragment); gl.linkProgram(p); gl.deleteShader(vertex); gl.deleteShader(fragment);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const log = gl.getProgramInfoLog(p); gl.deleteProgram(p); throw new Error(`${key}: ${log}`); }
    const result = { gl: p, uniforms: new Map<string, WebGLUniformLocation | null>() }; this.programs.set(key, result); return result;
  }
  private loc(p: Program, name: string): WebGLUniformLocation | null {
    if (!p.uniforms.has(name)) p.uniforms.set(name, this.gl.getUniformLocation(p.gl, name));
    return p.uniforms.get(name)!;
  }
  private allocateTarget(width: number, height: number, floating: boolean): Target | null {
    const gl = this.gl, texture = gl.createTexture(), fbo = gl.createFramebuffer();
    if (!texture || !fbo) { if(texture)gl.deleteTexture(texture);if(fbo)gl.deleteFramebuffer(fbo); return null; }
    gl.bindTexture(gl.TEXTURE_2D, texture); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, floating ? gl.RGBA16F : gl.RGBA8, width, height, 0, gl.RGBA, floating ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteTexture(texture); gl.deleteFramebuffer(fbo); return null; }
    return { texture, fbo, width, height };
  }
  private deleteTarget(t: Target): void { this.gl.deleteTexture(t.texture); this.gl.deleteFramebuffer(t.fbo); }
  private target(key: string, width: number, height: number, floating = this.supportsFloatFbo): Target {
    this.usedTargets.add(key);
    const old = this.targets.get(key); if (old && old.width === width && old.height === height) return old;
    if (old) { this.deleteTarget(old); this.targets.delete(key); }
    const t = this.allocateTarget(width, height, floating); if (!t) throw new Error(`Cannot allocate ${width} × ${height} render target`);
    this.targets.set(key, t); return t;
  }
  private pruneUnusedTargets(): void {
    for (const [key, t] of this.targets) {
      if (key === 'probe' || this.usedTargets.has(key)) continue;
      this.deleteTarget(t);
      this.targets.delete(key);
    }
  }
  private bindTexture(p: Program, name: string, t: { texture: WebGLTexture }, unit: number): void {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.texture); gl.uniform1i(this.loc(p, name), unit);
  }
  private draw(key: string, dest: Target | null, source?: Target, extra?: (p: Program) => void): void {
    const gl = this.gl, p = this.programs.get(key); if (!p) throw new Error(`Missing program ${key}`);
    const width = dest?.width ?? this.canvas.width, height = dest?.height ?? this.canvas.height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dest?.fbo ?? null); gl.viewport(0, 0, width, height); gl.useProgram(p.gl); gl.bindVertexArray(this.vao);
    gl.uniform2f(this.loc(p, 'u_resolution'), width, height);
    if (this.scene && this.look && this.finish && this.metrics) {
      const s = this.scene, d = s.design, m = this.metrics;
      const k = d.speed === 0 ? 0 : ((this.frameIndex % m.totalFrames) + m.totalFrames) % m.totalFrames;
      const f = (name: string, v: number): void => gl.uniform1f(this.loc(p, name), v);
      f('u_pxScale', s.outputHeight / height);
      if (this.look.lightProfileRows) {
        // The loupe renders the full output behind a smaller, potentially
        // differently proportioned canvas.
        const frame = this.targets.get('look')!;
        f('u_frameAspect', frame.width / frame.height);
      }
      f('u_phase', k / m.totalFrames);
      f('u_theta', 2 * Math.PI * k / m.totalFrames);
      f('u_frameIndex', k);
      // WebGL retains uniforms per linked program. Resizing and seeking only
      // affect the values above. Context recovery creates new programs.
      if (p.sceneRevision !== this.sceneRevision) {
        gl.uniform2f(this.loc(p, 'u_outputRes'), s.outputWidth, s.outputHeight);
        const complexity = d.complexity ?? 128;
        f('u_complexity', complexity <= 128 ? complexity / 256 : 0.5 + (complexity - 128) / 254);
        f('u_loopSec', m.exactDurationSec); f('u_speed', m.speedMul); f('u_R', m.torusRadius); f('u_wind', m.winding); f('u_osc', m.oscHarmonic);
        f('u_cameraSafe', Number(d.grade.cameraSafe)); f('u_composition', ['field', 'horizon', 'columns'].indexOf(this.look.composition));
        gl.uniform4fv(this.loc(p, 'u_seed'), seedToVec4(d.seed));
        const palette = d.paletteId === null ? d.customStops : this.lookup.palettes.find(x => x.id === d.paletteId)?.stops;
        if (!palette) throw new Error('Unknown palette');
        let paletteChroma = 0;
        const stops = palette.flatMap(hex => {
          const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
          paletteChroma = Math.max(paletteChroma, Math.max(...rgb) - Math.min(...rgb));
          return rgb.map(byte => {
            const c = byte / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
        });
        gl.uniform3fv(this.loc(p, 'u_pal[0]'), stops);
        const mapped = (specs: LookManifest['params'], values: number[], finishParams = false): number[] => Array.from({ length: 4 }, (_, i) => {
          const spec = specs[i]; if (!spec) return 0;
          let value = quantToFloat(values[i] ?? spec.defaultQuant, spec.min, spec.max, spec.integer);
          // Fractional short-side params are guarded inside their shaders. Only
          // actual pixel-unit pitch controls can be clamped as pixels here.
          if (/px/.test(spec.unit ?? '') && /pitch|flute|weave/i.test(spec.key)) value = Math.max(value, finishParams && this.finish!.minPitchPx ? this.finish!.minPitchPx : 8, d.grade.cameraSafe ? 12 : 8);
          return value;
        });
        gl.uniform4fv(this.loc(p, 'u_p'), mapped(this.look.params, d.lookParams)); gl.uniform4fv(this.loc(p, 'u_fp'), mapped(this.finish.params, d.finishParams, true));
        // Optical dispersion and red halation must fade to grey when the
        // palette does. Feather the last eight sRGB steps to avoid a jump
        // while picking a colour. Explicit warmth and background fill follow.
        const saturation = d.grade.saturation / 128 * Math.min(1, paletteChroma / 8);
        gl.uniform4f(this.loc(p, 'u_grade'), (d.grade.exposure - 128) / 128 * 1.5, 2 ** ((d.grade.contrast - 128) / 128), saturation, (d.grade.warmth - 128) / 128);
        gl.uniform4f(this.loc(p, 'u_gradeFx'), d.grade.lyricRoom / 255, d.grade.grain / 255, d.grade.vignette / 255, ['center', 'lower-third', 'whole'].indexOf(d.grade.lyricZone));
        const surface = d.grade.overlay;
        if (surface && key === this.gradeKey) {
          gl.uniform4f(this.loc(p, 'u_surface'), surface.amount / 255, 2 ** ((surface.scale - 128) / 96),
            surface.edges / 255, surface.motion / 255);
        }
        const bgMix = Math.max(0, Math.min(255, d.grade.backgroundMix ?? 0)) / 255;
        const bgHex = d.grade.backgroundColor && /^#[0-9a-f]{6}$/i.test(d.grade.backgroundColor) ? d.grade.backgroundColor : '#000000';
        const bgLin = [1, 3, 5].map(i => { const c = parseInt(bgHex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
        gl.uniform4f(this.loc(p, 'u_bgFill'), bgLin[0]!, bgLin[1]!, bgLin[2]!, bgMix);
        f('u_fallbackDither', this.supportsFloatFbo ? 0 : 1);
        p.sceneRevision = this.sceneRevision;
      }
    }
    if (source) this.bindTexture(p, 'u_tex', source, 0);
    if (this.material && this.loc(p, 'u_material')) this.bindTexture(p, 'u_material', this.material, 2);
    extra?.(p); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  private halfTarget(key: string, source: Target): Target {
    return this.target(key, Math.ceil(source.width / 2), Math.ceil(source.height / 2));
  }
  private horizontalBloom(highlights: Target): Target {
    // Widen the horizontal kernel in stages.
    // Each level integrates the gaps between the next level's taps.
    const extent = Math.min(highlights.width, highlights.height);
    const levels = Math.max(2, Math.ceil(Math.log(Math.max(1, extent * 0.15)) / Math.log(3)));
    let glow = highlights;
    for (let i = 0; i < levels; i++) {
      const width = i === 0 ? highlights.width : Math.ceil(glow.width / 2);
      const next = this.target(`spread:${i}`, width, highlights.height);
      const step = 0.57 / 3 ** (levels - 1 - i);
      this.draw('spread', next, glow, p => this.gl.uniform2f(this.loc(p, 'u_spread'), step, 0));
      glow = next;
    }
    // The cylindrical lens has a small vertical spread too. Without
    // it a lamp edge projects a hard horizontal ledge across the frame.
    // Apply that profile to the narrowest target, retaining a sharp
    // source underneath. Bound tap spacing to avoid doubled streaks.
    const spread = Math.max(0.71, 0.0057 * extent);
    // At UHD, reduce the vertical sample count before the blur to
    // retain the same apparent softness without a long chain of passes.
    const reductions = Math.max(0, Math.ceil(Math.log2(spread / 4.27)));
    for (let i = 0; i < reductions; i++) {
      this.program('rows', BLOOM_ROWS_FRAGMENT);
      const next = this.target(`rows:${i}`, glow.width, Math.ceil(glow.height / 2));
      this.draw('rows', next, glow);
      glow = next;
    }
    const profile = this.target('streak', glow.width, glow.height);
    const footprint = spread * glow.height / highlights.height;
    const passes = Math.ceil((footprint / 1.43) ** 2);
    const radius = footprint / Math.sqrt(passes);
    let source = glow;
    for (let i = 0; i < passes; i++) {
      const dest = source === glow ? profile : glow;
      this.draw('spread', dest, source, p => this.gl.uniform2f(this.loc(p, 'u_spread'), 0, radius));
      source = dest;
    }
    return source;
  }
  private bloom(source: Target): Target {
    // Extract the four source highlights before averaging. Keep the entire
    // pyramid below full resolution, including the final bilinear sample.
    const levels = Math.max(2, Math.min(7, Math.round(Math.log2(Math.min(source.width, source.height) * 0.057))));
    const pyramid = [this.halfTarget('bloom:0', source)];
    this.draw('threshold', pyramid[0]!, source);
    if (this.finish!.bloomShape === 'horizontal') return this.horizontalBloom(pyramid[0]!);
    for (let i = 1; i < levels; i++) {
      const finer = pyramid[i - 1]!;
      const next = this.halfTarget(`bloom:${i}`, finer);
      this.draw('down', next, finer);
      pyramid.push(next);
    }
    let glow = pyramid[levels - 1]!;
    for (let i = levels - 2; i >= 0; i--) {
      const finer = pyramid[i]!;
      const next = this.target(`bloom-up:${i}`, finer.width, finer.height);
      this.draw('up', next, glow, p => this.bindTexture(p, 'u_finer', finer, 1));
      glow = next;
    }
    return glow;
  }
  private renderOutput(k: number, dest: Target, width: number, height: number): void {
    this.frameIndex = k;
    const look = this.target('look', width, height);
    const manifest = this.look!;
    const key = `look:${manifest.id}`;
    if (manifest.lightSource) {
      const light = manifest.lightProfileRows
        ? this.target('light', width, manifest.lightProfileRows)
        : this.halfTarget('light', look);
      if (light.staticLightRevision !== this.sceneRevision) {
        const lightKey = `light:${manifest.id}`;
        this.draw(lightKey, light);
        // Reallocating the target on resize or context recovery drops
        // its revision. Any edit, including a new seed, advances ours.
        light.staticLightRevision = this.programs.get(lightKey)?.staticLight ? this.sceneRevision : undefined;
      }
      this.draw(key, look, undefined, p => this.bindTexture(p, 'u_lightField', light, 0));
    } else {
      this.draw(key, look);
    }
    // Only the built-in None finish is an identity. Custom lookups can
    // legitimately provide a different shader at ID zero.
    let source = look;
    if (this.finish!.fragmentSource !== NONE_SOURCE) {
      source = this.target('finish', width, height);
      const bloom = this.finish!.usesBloom ? this.bloom(look) : look;
      this.draw(`finish:${this.finish!.id}`, source, look, p => this.bindTexture(p, 'u_bloomTex', bloom, 1));
    }
    // Defocus radius follows the frame, including preview, loupe and export.
    let soft = source;
    if (this.scene!.design.grade.lyricRoom > 0) {
      const levels = Math.max(1, Math.min(6, Math.round(Math.log2(Math.min(width, height) * 0.012))));
      for (let i = 0; i < levels; i++) {
        const next = this.halfTarget(`lyric:${i}`, soft);
        this.draw('down', next, soft);
        soft = next;
      }
    }
    this.draw(this.gradeKey, dest, source, p => this.bindTexture(p, 'u_softTex', soft, 1));
  }
  render(frameIndex = 0): void {
    if (this.disposed) throw new Error('Renderer is disposed');
    if (this.contextLost) throw new Error('Graphics context lost');
    if (!this.scene || !this.look || !this.finish) throw new Error('Set a scene before rendering');
    const width = this.loupe.enabled ? this.scene.outputWidth : this.canvas.width, height = this.loupe.enabled ? this.scene.outputHeight : this.canvas.height;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || Math.max(width, height) > Math.min(this.maxTextureSize, this.maxRenderbufferSize)) throw new Error('Canvas exceeds GPU dimensions');
    this.usedTargets.clear();
    const out = this.target('out', width, height, false);
    this.renderOutput(frameIndex, out, width, height);
    let displayed = out;
    if (this.seam) {
      this.program('difference', SEAM_DIFFERENCE_FRAGMENT);
      const m = this.metrics!;
      const previous = this.target('previous', width, height, false);
      this.renderOutput((frameIndex - 1 + m.totalFrames) % m.totalFrames, previous, width, height); this.frameIndex = frameIndex;
      const diff = this.target('difference', width, height, false);
      this.draw('difference', diff, out, p => this.bindTexture(p, 'u_previous', previous, 1)); displayed = diff;
    }
    this.draw('copy', null, displayed, p => {
      const sx = this.loupe.enabled ? Math.min(1, this.canvas.width / width) : 1, sy = this.loupe.enabled ? Math.min(1, this.canvas.height / height) : 1;
      const x = Math.max(0, Math.min(1 - sx, this.loupe.normX - sx / 2)), y = Math.max(0, Math.min(1 - sy, this.loupe.normY - sy / 2));
      this.gl.uniform2f(this.loc(p, 'u_cropOffset'), this.loupe.enabled ? Math.round(x * width) / width : 0, this.loupe.enabled ? Math.round(y * height) / height : 0); this.gl.uniform2f(this.loc(p, 'u_cropScale'), sx, sy);
    });
    this.pruneUnusedTargets();
  }
  measureContrast(zone: LyricZone): ContrastReading {
    const out = this.targets.get('out'); if (!out || this.contextLost) throw new Error('Render a frame before measuring contrast');
    this.program('contrast', CONTRAST_FRAGMENT);
    // Keep the bright tail of thin lights instead of averaging it into black.
    const width = 128, height = 72;
    const probe = this.target('probe', width, height, false); this.draw('contrast', probe, out);
    const bytes = new Uint8Array(width * height * 4);
    this.gl.readPixels(0, 0, width, height, this.gl.RGBA, this.gl.UNSIGNED_BYTE, bytes);
    const bins = new Uint16Array(256);
    let sum = 0, count = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const luma = bytes[(y * width + x) * 4]!; sum += luma;
      const normY = (y + 0.5) / height;
      if (zone === 'whole' || (zone === 'center' ? Math.abs(normY - 0.5) <= 0.29 : Math.abs(normY - 0.19) <= 0.17)) {
        bins[luma] = bins[luma]! + 1;
        count++;
      }
    }
    let rank = Math.ceil(count * 0.95), bin = 0;
    while (rank > bins[bin]!) rank -= bins[bin++]!;
    const p95Luma = bin / 255;
    const contrastRatio = 1.05 / (p95Luma + 0.05); this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    return { p95Luma, meanLuma: sum / (255 * width * height), contrastRatio, rating: contrastRatio >= 4.5 ? 'comfortable' : contrastRatio >= 3 ? 'marginal' : 'hard' };
  }
  dispose(loseContext = false): void {
    if (this.disposed) return; this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.lostListener); this.canvas.removeEventListener('webglcontextrestored', this.restoredListener);
    for (const p of this.programs.values()) this.gl.deleteProgram(p.gl);
    for (const t of this.targets.values()) this.deleteTarget(t);
    for (const material of this.textures.values()) this.gl.deleteTexture(material.texture);
    this.textures.clear();
    this.material = null;
    this.gl.deleteVertexArray(this.vao); this.programs.clear(); this.recentLooks.clear(); this.targets.clear();
    if (loseContext) this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
