/**
 * Framework-agnostic event bus shared by BaseEngine and <InterfaceProvider />.
 * Supports exact names plus wildcards: `*`, `domain:*`, `*:error`.
 */

export type InterfaceEventListener = (
  payload?: any
) => void | boolean | Promise<void | boolean>

export function matchEvent(pattern: string, event: string): boolean {
  if (pattern === event || pattern === '*') return true
  if (pattern.endsWith(':*')) {
    return event.startsWith(pattern.slice(0, -1))
  }
  if (pattern.startsWith('*:')) {
    const suffix = pattern.slice(2)
    const segment = event.includes(':') ? event.slice(event.lastIndexOf(':') + 1) : event
    return segment === suffix || event.endsWith(`:${suffix}`)
  }
  return false
}

export function collectEventListeners(
  bag: Record<string, InterfaceEventListener> | undefined,
  event: string
): InterfaceEventListener[] {
  if (!bag) return []
  return Object.entries(bag)
    .filter(([pattern]) => matchEvent(pattern, event))
    .map(([, listener]) => listener)
}

export async function dispatchEventListeners(
  listeners: InterfaceEventListener[],
  payload?: any
): Promise<boolean> {
  for (const listener of listeners) {
    try {
      const result = await listener(payload)
      if (result === false) return false
    } catch (err) {
      console.error('[Consona EventBus Error] Event listener failed:', err)
    }
  }
  return true
}

export type EngineEventBridge = (
  event: string,
  payload?: any
) => void | boolean | Promise<void | boolean>

const engineEventBridges = new Set<EngineEventBridge>()
let activeEngineBridge: EngineEventBridge | null = null

export function readActiveEngineBridge(): EngineEventBridge | null {
  return activeEngineBridge
}

/** Sets the bridge captured by engines constructed during this render. Returns the previous bridge. */
export function setActiveEngineBridge(bridge: EngineEventBridge | null): EngineEventBridge | null {
  const previous = activeEngineBridge
  activeEngineBridge = bridge
  return previous
}

export function registerEngineEventBridge(bridge: EngineEventBridge | null): () => void {
  if (!bridge) return () => {}
  engineEventBridges.add(bridge)
  return () => {
    engineEventBridges.delete(bridge)
  }
}

export function forwardEngineEvent(event: string, payload?: any): void {
  for (const bridge of engineEventBridges) {
    try {
      const result = bridge(event, payload)
      if (result === false) break
    } catch (err) {
      console.error(`[Consona EventBus Error] Bridge forwarding failed for "${event}":`, err)
    }
  }
}

