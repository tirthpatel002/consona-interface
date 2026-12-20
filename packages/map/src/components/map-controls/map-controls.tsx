import React, { useEffect, useRef, useState } from 'react'
import * as maplibre from 'maplibre-gl'
import {
  ArrowPathIcon,
  ArrowsPointingOutIcon,
  MinusIcon,
  PlusIcon,
  ViewfinderCircleIcon,
} from '@heroicons/react/24/outline'
import { createInterfaceComponent } from '@consona/interface-core'
import { renderSlot } from '@consona/interface-core'
import { cn } from '@consona/interface-core'
import type { SlotComponents, SlotPropsMap } from '@consona/interface-core'
import { Loader } from '@consona/interface-core'
import { useMap } from '../../context'
import {Button} from '@consona/interface-core'
export const CONTROL_POSITION = {
  'top-left': 'start-3 top-3',
  'top-right': 'end-3 top-3',
  'bottom-left': 'start-3 bottom-3',
  'bottom-right': 'end-3 bottom-3',
} as const

export const controlButton =
  'bg-overlay text-overlay-fg shadow-xs [--btn-bg:var(--overlay)] [--btn-fg:var(--overlay-fg)] [--btn-icon:var(--muted-fg)] [--btn-overlay:color-mix(in_oklab,var(--fg)_8%,var(--overlay)_92%)]'

export interface MapControlsSlots {
  /** Custom zoom-in button icon */
  zoomInIcon?: React.ComponentType<React.SVGProps<SVGSVGElement>>
  /** Custom zoom-out button icon */
  zoomOutIcon?: React.ComponentType<React.SVGProps<SVGSVGElement>>
  /** Custom compass button icon / indicator */
  compassIcon?: React.ComponentType<React.HTMLAttributes<HTMLSpanElement>>
  /** Custom location finder button icon */
  locateIcon?: React.ComponentType<React.SVGProps<SVGSVGElement>>
  /** Custom fullscreen toggle button icon */
  fullscreenIcon?: React.ComponentType<React.SVGProps<SVGSVGElement>>
  /** Custom auto-rotate toggle button icon */
  autoRotateIcon?: React.ComponentType<{ autoRotate?: boolean; className?: string }>
  /** Loading indicator used during geolocation */
  loader?: React.ComponentType<React.HTMLAttributes<HTMLDivElement>>
}

export interface MapControlsProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Placement corner for the control button stack */
  position?: keyof typeof CONTROL_POSITION
  /** Whether to show the zoom-in and zoom-out buttons (default: true) */
  showZoom?: boolean
  /** Whether to show the reset north compass button (default: false) */
  showCompass?: boolean
  /** Whether to show the user geolocation button (default: false) */
  showLocate?: boolean
  /** Whether to show the fullscreen toggle button (default: false) */
  showFullscreen?: boolean
  /** Whether to show the auto-rotate toggle button (default: auto-detected for globes) */
  showAutoRotate?: boolean
  /** Whether to attach a metric/imperial distance scale bar (default: false) */
  showScale?: boolean
  /** Unit for the scale bar when showScale is enabled (default: 'metric') */
  scaleUnit?: 'metric' | 'imperial' | 'nautical'
  /** Callback fired with coordinates when location is retrieved */
  onLocate?: (coords: { longitude: number; latitude: number }) => void
  /** Callback fired when auto-rotate is toggled */
  onAutoRotateToggle?: (autoRotate: boolean) => void
  /** Slot overrides for internal icons and loaders */
  slots?: SlotComponents<MapControlsSlots>
  /** Slot props overrides */
  slotProps?: SlotPropsMap<MapControlsSlots>
  className?: string
}

function MapControlsPrimitive({
  className,
  position = 'top-right',
  showZoom = true,
  showCompass = false,
  showLocate = false,
  showFullscreen = false,
  showAutoRotate,
  showScale = false,
  scaleUnit = 'metric',
  onLocate,
  onAutoRotateToggle,
  slots = {},
  slotProps = {},
  ...props
}: MapControlsProps) {
  const { map, autoRotate, setAutoRotate, isGlobe } = useMap()
  const [locating, setLocating] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [bearing, setBearing] = useState(0)
  const [pitch, setPitch] = useState(0)
  const userMarkerRef = useRef<maplibre.Marker | null>(null)

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  useEffect(() => {
    if (!map) return
    const syncOrientation = () => {
      setBearing(map.getBearing())
      setPitch(map.getPitch())
    }
    syncOrientation()
    map.on('rotate', syncOrientation)
    map.on('pitch', syncOrientation)
    return () => {
      map.off('rotate', syncOrientation)
      map.off('pitch', syncOrientation)
    }
  }, [map])

  useEffect(() => {
    if (!map || !showScale) return
    const scaleCtrl = new maplibre.ScaleControl({ maxWidth: 100, unit: scaleUnit })
    try {
      map.addControl(scaleCtrl, 'bottom-left')
    } catch {
      /* map tearing down */
    }
    return () => {
      try {
        map.removeControl(scaleCtrl)
      } catch {
        /* ignore */
      }
    }
  }, [map, showScale, scaleUnit])

  useEffect(() => {
    return () => {
      userMarkerRef.current?.remove()
      userMarkerRef.current = null
    }
  }, [map])

  const shouldShowAutoRotate = showAutoRotate !== undefined ? showAutoRotate : isGlobe

  const zoomInIcon = renderSlot(slots.zoomInIcon, { strokeWidth: 1.5, ...slotProps.zoomInIcon }) ?? (
    <PlusIcon strokeWidth={1.5} />
  )
  const zoomOutIcon = renderSlot(slots.zoomOutIcon, { strokeWidth: 1.5, ...slotProps.zoomOutIcon }) ?? (
    <MinusIcon strokeWidth={1.5} />
  )
  const isRotated = Math.abs(bearing) > 1 || pitch > 1
  const compassIcon = renderSlot(slots.compassIcon, slotProps.compassIcon) ?? (
    <span
      className="inline-flex items-center justify-center transition-transform duration-100"
      style={{ transform: `rotate(${-bearing}deg)` }}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
        <polygon points="8,1.5 11,8 8,6.8 5,8" fill={isRotated ? '#ef4444' : 'currentColor'} />
        <polygon points="8,14.5 11,8 8,9.2 5,8" fill="currentColor" opacity="0.35" />
      </svg>
    </span>
  )
  const locateIcon = renderSlot(slots.locateIcon, { strokeWidth: 1.5, ...slotProps.locateIcon }) ?? (
    <ViewfinderCircleIcon strokeWidth={1.5} />
  )
  const fullscreenIcon = renderSlot(slots.fullscreenIcon, { strokeWidth: 1.5, ...slotProps.fullscreenIcon }) ?? (
    <ArrowsPointingOutIcon strokeWidth={1.5} />
  )
  const autoRotateIcon = renderSlot(slots.autoRotateIcon, {
    autoRotate,
    className: 'size-4',
    ...slotProps.autoRotateIcon,
  }) ?? (
    <ArrowPathIcon
      className={cn(
        'size-4 transition-all duration-300',
        autoRotate ? 'animate-spin [animation-duration:3.5s] text-primary-fg' : 'text-muted-fg'
      )}
    />
  )
  const loader = renderSlot(slots.loader, slotProps.loader) ?? <Loader size="xs" />

  return (
    <div
      className={cn('absolute z-10 flex flex-col gap-1', CONTROL_POSITION[position], className)}
      data-slot="map-controls"
      {...props}
    >
      {showZoom ? (
        <>
          <Button
            aria-label="Zoom in"
            className={controlButton}
            intent="outline"
            size="sq-sm"
            onPress={() => map?.zoomTo((map.getZoom() ?? 0) + 1, { duration: 200 })}
          >
            {zoomInIcon}
          </Button>
          <Button
            aria-label="Zoom out"
            className={controlButton}
            intent="outline"
            size="sq-sm"
            onPress={() => map?.zoomTo((map.getZoom() ?? 0) - 1, { duration: 200 })}
          >
            {zoomOutIcon}
          </Button>
        </>
      ) : null}
      {showCompass ? (
        <Button
          aria-label="Reset north"
          className={controlButton}
          intent="outline"
          size="sq-sm"
          onPress={() => map?.resetNorthPitch({ duration: 280 })}
        >
          {compassIcon}
        </Button>
      ) : null}
      {shouldShowAutoRotate ? (
        <Button
          aria-label={autoRotate ? 'Pause auto-rotation' : 'Start auto-rotation'}
          aria-pressed={autoRotate}
          className={cn(
            controlButton,
            'transition-all duration-200',
            autoRotate
              ? '!bg-primary !text-primary-fg !border-primary hover:!bg-primary/90 shadow-sm ring-2 ring-primary/30'
              : 'hover:text-fg'
          )}
          intent="outline"
          size="sq-sm"
          onPress={() => {
            const next = !autoRotate
            setAutoRotate(next)
            onAutoRotateToggle?.(next)
          }}
        >
          {autoRotateIcon}
        </Button>
      ) : null}
      {showLocate ? (
        <Button
          aria-label="Find my location"
          className={cn(
            controlButton,
            'transition-all duration-200',
            locating && '!bg-primary/10 !text-primary !border-primary/40 ring-1 ring-primary/20'
          )}
          intent="outline"
          isDisabled={locating}
          size="sq-sm"
          onPress={() => {
            if (!('geolocation' in navigator)) return
            setLocating(true)
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                const coords = {
                  longitude: pos.coords.longitude,
                  latitude: pos.coords.latitude,
                }
                if (map) {
                  userMarkerRef.current?.remove()
                  const el = document.createElement('div')
                  el.setAttribute('aria-label', 'Your current location')
                  el.style.cssText =
                    'width:14px;height:14px;border-radius:9999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 0 0 6px rgba(37,99,235,0.24),0 2px 6px rgba(0,0,0,0.28);pointer-events:none;'
                  userMarkerRef.current = new maplibre.Marker({ element: el })
                    .setLngLat([coords.longitude, coords.latitude])
                    .addTo(map)
                  map.flyTo({ center: [coords.longitude, coords.latitude], zoom: 14, duration: 1100 })
                }
                onLocate?.(coords)
                setLocating(false)
              },
              () => setLocating(false),
              { timeout: 10_000, enableHighAccuracy: true }
            )
          }}
        >
          {locating ? loader : locateIcon}
        </Button>
      ) : null}
      {showFullscreen ? (
        <Button
          aria-label="Toggle fullscreen"
          aria-pressed={isFullscreen}
          className={cn(
            controlButton,
            'transition-all duration-200',
            isFullscreen
              ? '!bg-primary !text-primary-fg !border-primary hover:!bg-primary/90 shadow-sm ring-2 ring-primary/30'
              : 'hover:text-fg'
          )}
          intent="outline"
          size="sq-sm"
          onPress={() => {
            const node = map?.getContainer().parentElement
            if (!node) return
            if (document.fullscreenElement) void document.exitFullscreen()
            else void node.requestFullscreen()
          }}
        >
          {fullscreenIcon}
        </Button>
      ) : null}
    </div>
  )
}

export const MapControls = createInterfaceComponent<MapControlsProps, MapControlsSlots>(
  {
    name: 'MapControls',
    category: 'navigation',
    description: 'Floating on-map navigation control stack for zooming, compass orientation, auto-rotation, geolocation, and fullscreen.',
    version: '1.1.0',
    props: {
      position: 'top-right',
      showZoom: true,
      showCompass: false,
      showLocate: false,
      showFullscreen: false,
      showAutoRotate: undefined,
    },
    slots: {
      zoomInIcon: undefined,
      zoomOutIcon: undefined,
      compassIcon: undefined,
      locateIcon: undefined,
      fullscreenIcon: undefined,
      autoRotateIcon: undefined,
      loader: undefined,
    },
  },
  MapControlsPrimitive
)

