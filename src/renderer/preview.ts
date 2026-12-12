// SPDX-License-Identifier: Apache-2.0
import { quantToFloat } from '../types.js';
import type { ContrastReading, FinishManifest, LookManifest, LyricZone, SceneConfig } from '../types.js';
import type { ManifestLookup } from '../code/index.js';
import { assertOutputLimits, computeLoopMetrics, seedToVec4 } from '../loop/index.js';
import { assertOverlay } from '../overlays.js';
import { overlaySource } from '../glsl/overlays.js';
import { gradeFragment, FULLSCREEN_VERTEX, lookFragment, finishFragment, BLOOM_THRESHOLD_FRAGMENT, BLOOM_DOWNSAMPLE_FRAGMENT, BLOOM_UPSAMPLE_FRAGMENT, GRADE_FRAGMENT, COPY_FRAGMENT, SEAM_DIFFERENCE_FRAGMENT, CONTRAST_FRAGMENT } from '../glsl/stdlib.js';
import { NONE_SOURCE } from '../finishes/none.js';

export interface RendererOptions {
  preserveDrawingBuffer?: boolean;
  lookup?: ManifestLookup;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}
interface Target { texture: WebGLTexture; fbo: WebGLFramebuffer; width: number; height: number }
interface Program { sceneRevision?: number; gl: WebGLProgram; uniforms: Map<string, WebGLUniformLocation | null> }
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
  private targets = new Map<string, Target>();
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
    this.programs.clear(); this.targets.clear(); this.lost = false;
    this.initialize();
    if (this.scene) { this.compileScene(); this.render(this.frameIndex); }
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
    this.supportsFloatFbo = !!gl.getExtension('EXT_color_buffer_float');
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
    // Copy quantized state: recovery must not depend on subsequent caller mutations.
    this.scene = structuredClone(scene);
    this.look = this.lookup.looks.find(l => l.id === scene.design.lookId) ?? null;
    this.finish = this.lookup.finishes.find(f => f.id === scene.design.finishId) ?? null;
    if (!this.look || !this.finish) throw new Error('Unknown Look or Finish');
    this.metrics = computeLoopMetrics(this.look, scene.design.speed, scene.loopSeconds, scene.fps);
    this.sceneRevision++;
    if (!this.lost) this.compileScene();
  }
  private compileScene(): void {
    if (!this.look || !this.finish) return;
    const surface = this.scene?.design.grade.overlay;
    this.gradeKey = surface?.amount ? 'grade:' + surface.id : 'grade';
    if (surface && !this.programs.has(this.gradeKey)) {
      this.program(this.gradeKey, gradeFragment(overlaySource(surface.id)));
    }
    const lookKey = `look:${this.look.id}`;
    const finishKey = `finish:${this.finish.id}`;
    if (!this.programs.has(lookKey)) this.program(lookKey, lookFragment(this.look.fragmentSource));
    if (this.finish.fragmentSource !== NONE_SOURCE && !this.programs.has(finishKey)) {
      this.program(finishKey, finishFragment(this.finish.fragmentSource));
    }
    if (this.finish.usesBloom) {
      this.program('threshold', BLOOM_THRESHOLD_FRAGMENT);
      this.program('down', BLOOM_DOWNSAMPLE_FRAGMENT);
      this.program('up', BLOOM_UPSAMPLE_FRAGMENT);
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
  private bindTexture(p: Program, name: string, t: Target, unit: number): void {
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
        const stops = palette.flatMap(hex => [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }));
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
        gl.uniform4f(this.loc(p, 'u_grade'), (d.grade.exposure - 128) / 128 * 1.5, 2 ** ((d.grade.contrast - 128) / 128), d.grade.saturation / 128, (d.grade.warmth - 128) / 128);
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
    extra?.(p); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  private renderOutput(k: number, dest: Target, width: number, height: number): void {
    this.frameIndex = k;
    const look = this.target('look', width, height);
    this.draw(`look:${this.look!.id}`, look);
    // Only the built-in None finish is an identity. Custom lookups can
    // legitimately provide a different shader at ID zero.
    if (this.finish!.fragmentSource === NONE_SOURCE) {
      this.draw(this.gradeKey, dest, look);
      return;
    }
    const finish = this.target('finish', width, height);
    let bloom: Target = look;
    if (this.finish!.usesBloom) {
      bloom = this.target('bloom-threshold', width, height); this.draw('threshold', bloom, look);
      const levels = Math.max(2, Math.min(7, Math.round(Math.log2(Math.max(16, height) * 0.015))));
      for (let i = 0; i < levels; i++) { const next = this.target(`bloom-down:${i}`, Math.max(1, Math.floor(width / 2 ** (i + 1))), Math.max(1, Math.floor(height / 2 ** (i + 1)))); this.draw('down', next, bloom); bloom = next; }
      for (let i = levels - 2; i >= -1; i--) { const next = this.target(`bloom-up:${i}`, Math.max(1, Math.floor(width / 2 ** (i + 1))), Math.max(1, Math.floor(height / 2 ** (i + 1)))); this.draw('up', next, bloom); bloom = next; }
    }
    this.draw(`finish:${this.finish!.id}`, finish, look, p => this.bindTexture(p, 'u_bloomTex', bloom, 1));
    this.draw(this.gradeKey, dest, finish);
  }
  render(frameIndex = 0): void {
    if (this.disposed) throw new Error('Renderer is disposed');
    if (this.contextLost) throw new Error('Graphics context lost');
    if (!this.scene || !this.look || !this.finish) throw new Error('Set a scene before rendering');
    const width = this.loupe.enabled ? this.scene.outputWidth : this.canvas.width, height = this.loupe.enabled ? this.scene.outputHeight : this.canvas.height;
    if (width < 1 || height < 1 || Math.max(width, height) > Math.min(this.maxTextureSize, this.maxRenderbufferSize)) throw new Error('Canvas exceeds GPU dimensions');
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
    const probe = this.target('probe', 32, 18, false); this.draw('contrast', probe, out);
    const bytes = new Uint8Array(32 * 18 * 4); this.gl.readPixels(0, 0, 32, 18, this.gl.RGBA, this.gl.UNSIGNED_BYTE, bytes);
    const values: number[] = []; let sum = 0;
    for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++) {
      const luma = bytes[(y * 32 + x) * 4]! / 255; sum += luma;
      const normY = (y + 0.5) / 18;
      if (zone === 'whole' || (zone === 'center' ? Math.abs(normY - 0.5) <= 0.29 : Math.abs(normY - 0.19) <= 0.17)) values.push(luma);
    }
    values.sort((a,b) => a-b); const p95Luma = values[Math.min(values.length - 1, Math.ceil(values.length * 0.95) - 1)] ?? 0;
    const contrastRatio = 1.05 / (p95Luma + 0.05); this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    return { p95Luma, meanLuma: sum / (32 * 18), contrastRatio, rating: contrastRatio >= 4.5 ? 'comfortable' : contrastRatio >= 3 ? 'marginal' : 'hard' };
  }
  dispose(loseContext = false): void {
    if (this.disposed) return; this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.lostListener); this.canvas.removeEventListener('webglcontextrestored', this.restoredListener);
    for (const p of this.programs.values()) this.gl.deleteProgram(p.gl);
    for (const t of this.targets.values()) this.deleteTarget(t);
    this.gl.deleteVertexArray(this.vao); this.programs.clear(); this.targets.clear();
    if (loseContext) this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
