import React, { useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { ThemeProvider, ThemeContext, type ThemeConfig } from '../theme/theme-provider'
import {
  InterfaceContext,
  type InterfaceConfig,
  type InterfaceContextValue,
} from './context'
import {
  collectEventListeners,
  dispatchEventListeners,
  readActiveEngineBridge,
  registerEngineEventBridge,
  setActiveEngineBridge,
  type EngineEventBridge,
} from './event-bus'
import type { InterfacePlugin } from './plugin'

function RestoreEngineBridge({ previous }: { previous: EngineEventBridge | null }) {
  setActiveEngineBridge(previous)
  return null
}

function EngineBridgeScope({
  bridge,
  children,
}: {
  bridge: EngineEventBridge
  children: ReactNode
}) {
  const previous = readActiveEngineBridge()
  setActiveEngineBridge(bridge)
  return (
    <>
      {children}
      <RestoreEngineBridge previous={previous} />
    </>
  )
}

export function InterfaceProvider({
  config = {},
  theme,
  plugins = [],
  children,
}: {
  config?: InterfaceConfig
  theme?: ThemeConfig
  plugins?: InterfacePlugin[]
  children: ReactNode
}) {
  const allPlugins = useMemo(
    () => [...(config.plugins ?? []), ...plugins],
    [config.plugins, plugins]
  )

  const contextValue = useMemo<InterfaceContextValue>(() => {
    const components = new Map<string, React.ComponentType<any>>(
      Object.entries(config.components ?? {})
    )

    for (const plugin of allPlugins) {
      if (plugin.components) {
        Object.entries(plugin.components).forEach(([k, comp]) => components.set(k, comp))
      }
    }

    return {
      getComponent: (name, fallback) => (components.get(name) as any) ?? fallback,
      emit: async (event: string, payload?: any) => {
        const listeners = [
          ...collectEventListeners(config.events, event),
          ...allPlugins.flatMap((plugin) => collectEventListeners(plugin.events, event)),
        ]
        return dispatchEventListeners(listeners, payload)
      },
    }
  }, [allPlugins, config.components, config.events])

  const emitRef = useRef(contextValue.emit)
  emitRef.current = contextValue.emit
  const bridgeRef = useRef<EngineEventBridge>((event, payload) => emitRef.current(event, payload))

  useEffect(() => {
    return registerEngineEventBridge(bridgeRef.current)
  }, [])

  const wrappedContent = useMemo(() => {
    return allPlugins.reduceRight((acc, plugin) => {
      if (!plugin.Provider) return acc
      const Provider = plugin.Provider
      return (
        <Provider options={plugin.options} {...(plugin.options || {})}>
          {acc}
        </Provider>
      )
    }, children)
  }, [allPlugins, children])

  const existingTheme = useContext(ThemeContext)
  const resolvedThemeConfig = theme ?? config.theme

  const themed = existingTheme && !resolvedThemeConfig ? (
    wrappedContent
  ) : (
    <ThemeProvider {...resolvedThemeConfig}>{wrappedContent}</ThemeProvider>
  )

  return (
    <InterfaceContext.Provider value={contextValue}>
      <EngineBridgeScope bridge={bridgeRef.current}>{themed}</EngineBridgeScope>
    </InterfaceContext.Provider>
  )
}
