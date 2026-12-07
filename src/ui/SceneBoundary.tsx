import { Component, type ReactNode } from 'react';
import { useWorkshop } from '@/store/workshop';

/** If the 3D workshop fails to start (old GPU, lost WebGL context, a missing file), show the text version instead. */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('[workshop] the 3D scene failed to start', error);
    useWorkshop.getState().setView('classic', 'The 3D workshop could not start on this device, so here is the text version.');
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
