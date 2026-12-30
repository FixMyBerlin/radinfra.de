import { bbox, circle as createCircle } from '@turf/turf'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef } from 'react'
import { Layer, Map, Marker, Source, type MapRef } from 'react-map-gl/maplibre'

type Props = {
  circle: { lng: number; lat: number; radius: number }
  onMove: (center: { lng: number; lat: number }) => void
}

const circleOf = ({ lng, lat, radius }: Props['circle'], scale = 1) =>
  createCircle([lng, lat], radius * scale, { units: 'meters' })

/** Leaves some space around the circle. */
const boundsOf = (circle: Props['circle']) =>
  bbox(circleOf(circle, 1.4)) as [number, number, number, number]

const CircleMap = ({ circle, onMove }: Props) => {
  const map = useRef<MapRef>(null)
  const { lng, lat, radius } = circle

  useEffect(() => {
    map.current?.fitBounds(boundsOf({ lng, lat, radius }), { duration: 300 })
  }, [lng, lat, radius])

  return (
    <div>
      <div className="h-72 overflow-clip rounded-lg">
        <Map
          ref={map}
          initialViewState={{ bounds: boundsOf(circle) }}
          mapStyle="https://tiles.openfreemap.org/styles/positron"
          cursor="crosshair"
          onClick={({ lngLat }) => onMove({ lng: lngLat.lng, lat: lngLat.lat })}
          attributionControl={{ compact: true }}
          dragRotate={false}
        >
          <Source type="geojson" data={circleOf(circle)}>
            <Layer type="fill" paint={{ 'fill-color': '#0f766e', 'fill-opacity': 0.18 }} />
            <Layer type="line" paint={{ 'line-color': '#0f766e', 'line-width': 2 }} />
          </Source>
          <Marker
            longitude={lng}
            latitude={lat}
            color="#0f766e"
            draggable
            onDragEnd={({ lngLat }) => onMove({ lng: lngLat.lng, lat: lngLat.lat })}
          />
        </Map>
      </div>
      <p className="mt-1 text-sm text-teal-200">Klick in die Karte versetzt die Mitte.</p>
    </div>
  )
}
export default CircleMap
