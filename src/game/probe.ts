/** Name of the graphics chip, or null when WebGL 2 with the needed formats is missing. */
export function createProbe(): string | null {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const d = gl.getExtension('WEBGL_debug_renderer_info'),
    name = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}
