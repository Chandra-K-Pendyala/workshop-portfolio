import type * as THREE from 'three';

/** How other parts of the scene ask the room's network to send a pulse or flash a device. */
interface Listener {
  send: (route: string) => void;
  flash: (at: THREE.Vector3) => void;
}

let listener: Listener | null = null;

export const pulseBus = {
  attach(l: Listener) {
    listener = l;
    return () => {
      if (listener === l) listener = null;
    };
  },
  send(route: string) {
    listener?.send(route);
  },
  flash(at: THREE.Vector3) {
    listener?.flash(at);
  },
};
