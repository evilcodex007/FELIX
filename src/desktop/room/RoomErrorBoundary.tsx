import { Component, type ReactNode } from "react";

interface Props {
  fallback: ReactNode;
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/**
 * The 3D room must never be allowed to crash the whole desktop — if
 * three.js/WebGL throws at runtime (a driver quirk, a context loss, a
 * bug in a future room addition), this catches it and the caller's
 * fallback (the classic flat wallpaper) takes over silently.
 */
export class RoomErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("Cozy room failed to render, falling back to classic wallpaper", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
