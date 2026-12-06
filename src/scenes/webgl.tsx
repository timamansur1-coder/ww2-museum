import { useEffect } from 'react';

/**
 * Аппаратный WebGL2. Проверка typeof WebGL2RenderingContext не годится: в headless-браузере
 * тип есть, а контекст программный (SwiftShader, llvmpipe) — 3D там рисует процессор
 * и тормозит прокрутку, поэтому такие среды, включая e2e, получают 2D-кадр.
 */
let webgl: boolean | undefined;
export function hasWebGL() {
  if (webgl === undefined) {
    try {
      const gl = document
        .createElement('canvas')
        .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      const renderer = info ? String(gl?.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      webgl = !!gl && !/swiftshader|llvmpipe|software/i.test(renderer);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

/** Запасной кадр границы 3D-слоя: сообщает о сбое (сцена вернёт SVG), сам ничего не рисует */
export function ThreeFailed({ onFail }: { onFail: (() => void) | undefined }) {
  useEffect(() => onFail?.(), [onFail]);
  return null;
}
