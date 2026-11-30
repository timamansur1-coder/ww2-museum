import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  /** Статичный кадр сцены (тот же, что при reduced motion) */
  fallback: ReactNode;
  children: ReactNode;
}

/**
 * Граница ошибок вокруг сцены (план, 4.10): если сцена упала при рендере или при сборке
 * таймлайна в useScene, вместо неё показывается статичный кадр, остальная страница работает.
 * Ошибки в колбэках ScrollTrigger во время скролла сюда не попадают — это ограничение React.
 */
export class SceneBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error('Сцена упала, показан статичный кадр', error, info);
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
