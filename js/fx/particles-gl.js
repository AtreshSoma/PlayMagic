// ---------------------------------------------------------------------------
// WebGL particle renderer with bloom.
// Draws the pooled particles (fx/particles.js) as instanced, additively blended
// sprites from a texture atlas: one draw call instead of thousands of 2D
// drawImage calls. On High quality a soft bloom pass (half-resolution
// separable blur) makes bright clusters glow.
// The result lands on an offscreen canvas that Particles.draw() composites into
// the 2D effects canvas at the same point in the draw order as before. Any
// failure (no WebGL, no instancing, a lost context) falls back to the 2D path.
// ---------------------------------------------------------------------------
const CELL = 64, COLS = 16; // atlas: 16 × 16 cells of 64 px (256 sprite colours)

const VS = `
attribute vec2 a_corner; attribute vec2 a_pos; attribute float a_size; attribute float a_alpha; attribute float a_spr;
uniform vec2 u_res; varying vec2 v_uv; varying float v_a;
void main() {
  vec2 p = a_pos + (a_corner * 2.0 - 1.0) * a_size;
  gl_Position = vec4(p / u_res * 2.0 - 1.0, 0.0, 1.0) * vec4(1.0, -1.0, 1.0, 1.0);
  float cx = mod(a_spr, ${COLS}.0), cy = floor(a_spr / ${COLS}.0);
  v_uv = (vec2(cx, cy) + a_corner) / ${COLS}.0; v_a = a_alpha;
}`;
const FS = `precision mediump float; uniform sampler2D u_tex; varying vec2 v_uv; varying float v_a;
void main() { gl_FragColor = texture2D(u_tex, v_uv) * v_a; }`;
const QUAD_VS = `attribute vec2 a_corner; varying vec2 v_uv; void main() { v_uv = a_corner; gl_Position = vec4(a_corner * 2.0 - 1.0, 0.0, 1.0); }`;
const BLUR_FS = `precision mediump float; uniform sampler2D u_tex; uniform vec2 u_dir; varying vec2 v_uv;
void main() {
  vec4 c = texture2D(u_tex, v_uv) * 0.227;
  c += (texture2D(u_tex, v_uv + u_dir * 1.385) + texture2D(u_tex, v_uv - u_dir * 1.385)) * 0.316;
  c += (texture2D(u_tex, v_uv + u_dir * 3.231) + texture2D(u_tex, v_uv - u_dir * 3.231)) * 0.070;
  gl_FragColor = c;
}`;
const COMP_FS = `precision mediump float; uniform sampler2D u_base; uniform sampler2D u_bloom; uniform float u_k; varying vec2 v_uv;
void main() { gl_FragColor = texture2D(u_base, v_uv) + texture2D(u_bloom, v_uv) * u_k; }`;

export class ParticleGL {
  constructor() {
    this.ok = false;
    if (typeof document === 'undefined') return;
    try { this._init(); } catch (e) { console.warn('[PlayMagic] WebGL particles unavailable, using 2D', e); this.ok = false; }
  }

  _init() {
    const c = (this.canvas = document.createElement('canvas'));
    const gl = (this.gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false }));
    if (!gl) return;
    const ext = (this.ext = gl.getExtension('ANGLE_instanced_arrays'));
    if (!ext) return;
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; });
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      return p;
    };
    this.pSprite = prog(VS, FS); this.pBlur = prog(QUAD_VS, BLUR_FS); this.pComp = prog(QUAD_VS, COMP_FS);
    this.corner = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corner);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.inst = gl.createBuffer();
    this.data = new Float32Array(5 * 4500 * 3); // x y size alpha sprite, room for chroma ghosts
    // sprite atlas
    this.atlas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, CELL * COLS, CELL * COLS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.uploaded = 0;
    this.loc = {
      corner: gl.getAttribLocation(this.pSprite, 'a_corner'), pos: gl.getAttribLocation(this.pSprite, 'a_pos'),
      size: gl.getAttribLocation(this.pSprite, 'a_size'), alpha: gl.getAttribLocation(this.pSprite, 'a_alpha'), spr: gl.getAttribLocation(this.pSprite, 'a_spr'),
      res: gl.getUniformLocation(this.pSprite, 'u_res'),
    };
    this.ok = true;
  }

  /** Copy any newly created glow sprites into the atlas. */
  _syncAtlas(sprites) {
    const gl = this.gl, n = Math.min(sprites.length, COLS * COLS);
    if (this.uploaded >= n) return;
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (let i = this.uploaded; i < n; i++) gl.texSubImage2D(gl.TEXTURE_2D, 0, (i % COLS) * CELL, Math.floor(i / COLS) * CELL, gl.RGBA, gl.UNSIGNED_BYTE, sprites[i]);
    this.uploaded = n;
  }

  _target(w, h) {
    const gl = this.gl, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }

  _resize(pw, ph) {
    if (this.canvas.width === pw && this.canvas.height === ph && this.base) return;
    const gl = this.gl;
    this.canvas.width = pw; this.canvas.height = ph;
    for (const t of [this.base, this.b1, this.b2]) if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
    this.base = this._target(pw, ph);
    const hw = Math.max(1, pw >> 1), hh = Math.max(1, ph >> 1);
    this.b1 = this._target(hw, hh); this.b2 = this._target(hw, hh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /**
   * Render the particle pool. `fill(data)` writes instances (x, y, halfSize, alpha, sprite)
   * and returns the count. Returns true when the canvas holds this frame's particles.
   */
  render(W, H, dpr, sprites, fill, bloom) {
    if (!this.ok || this.gl.isContextLost()) return false;
    const gl = this.gl, ext = this.ext, L = this.loc;
    this._resize(Math.max(1, Math.round(W * dpr)), Math.max(1, Math.round(H * dpr)));
    this._syncAtlas(sprites);
    const n = fill(this.data);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); // additive, like canvas 'lighter'

    // 1 · sprites → base target (or straight to the canvas without bloom)
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloom ? this.base.fb : null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (n > 0) {
      gl.useProgram(this.pSprite);
      gl.uniform2f(L.res, W, H);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.corner);
      gl.enableVertexAttribArray(L.corner); gl.vertexAttribPointer(L.corner, 2, gl.FLOAT, false, 0, 0); ext.vertexAttribDivisorANGLE(L.corner, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, n * 5), gl.DYNAMIC_DRAW);
      const st = 20;
      for (const [loc, size, off] of [[L.pos, 2, 0], [L.size, 1, 8], [L.alpha, 1, 12], [L.spr, 1, 16]]) {
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, st, off); ext.vertexAttribDivisorANGLE(loc, 1);
      }
      ext.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 4, n);
      for (const loc of [L.pos, L.size, L.alpha, L.spr]) ext.vertexAttribDivisorANGLE(loc, 0);
    }
    if (!bloom) return true;

    // 2 · bloom: downsample + blur horizontally, then vertically, at half resolution
    gl.disable(gl.BLEND);
    const quad = (p) => {
      const loc = gl.getAttribLocation(p, 'a_corner');
      gl.bindBuffer(gl.ARRAY_BUFFER, this.corner);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); ext.vertexAttribDivisorANGLE(loc, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    gl.useProgram(this.pBlur);
    const uDir = gl.getUniformLocation(this.pBlur, 'u_dir');
    gl.uniform1i(gl.getUniformLocation(this.pBlur, 'u_tex'), 0);
    gl.viewport(0, 0, this.b1.w, this.b1.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.b1.fb); gl.bindTexture(gl.TEXTURE_2D, this.base.tex);
    gl.uniform2f(uDir, 2 / this.b1.w, 0); quad(this.pBlur);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.b2.fb); gl.bindTexture(gl.TEXTURE_2D, this.b1.tex);
    gl.uniform2f(uDir, 0, 2 / this.b1.h); quad(this.pBlur);

    // 3 · composite base + bloom onto the canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.pComp);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.base.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.b2.tex);
    gl.uniform1i(gl.getUniformLocation(this.pComp, 'u_base'), 0);
    gl.uniform1i(gl.getUniformLocation(this.pComp, 'u_bloom'), 1);
    gl.uniform1f(gl.getUniformLocation(this.pComp, 'u_k'), 0.9);
    quad(this.pComp);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }
}
