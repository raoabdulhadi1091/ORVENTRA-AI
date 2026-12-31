let cachedIsSoftware: boolean | null = null;
let cachedHasWebGL: boolean | null = null;

/**
 * Checks once per session whether WebGL is available and whether it runs on a software renderer.
 * Caching prevents opening multiple temporary probe contexts when several 3D scenes mount.
 */
export function probeWebGL(): { supported: boolean; isSoftware: boolean } {
  if (cachedHasWebGL !== null && cachedIsSoftware !== null) {
    return { supported: cachedHasWebGL, isSoftware: cachedIsSoftware };
  }

  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      cachedHasWebGL = false;
      cachedIsSoftware = true;
      return { supported: false, isSoftware: true };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    let isSoft = false;
    if (ext) {
      const info = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(info);
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedHasWebGL = true;
    cachedIsSoftware = isSoft;
    return { supported: true, isSoftware: isSoft };
  } catch {
    cachedHasWebGL = false;
    cachedIsSoftware = true;
    return { supported: false, isSoftware: true };
  }
}

export function isSoftwareWebGL(): boolean {
  return probeWebGL().isSoftware;
}
