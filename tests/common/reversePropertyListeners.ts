import type { ReadOnlyProperty } from "scenerystack/axon";

/** Exercise the reversed delivery order without changing Axon's process-wide settings. */
export function reversePropertyListeners<T>(property: ReadOnlyProperty<T>): void {
  const listeners: Parameters<typeof property.lazyLink>[0][] = [];
  // The callbacks came from this same property, so they can be registered again.
  property.forEachListener((listener) => listeners.push(listener as Parameters<typeof property.lazyLink>[0]));
  for (const listener of listeners) {
    property.unlink(listener);
  }
  for (const listener of listeners.reverse()) {
    property.lazyLink(listener);
  }
}
