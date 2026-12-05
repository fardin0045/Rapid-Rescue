import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  MapContainer, TileLayer, CircleMarker, Marker, Popup, Polyline,
  useMap, useMapEvents,
} from 'react-leaflet';
import { Crosshair, Navigation } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

const ambulanceIcon = L.divIcon({
  className: '',
  html: '<div style="display:grid;place-items:center;width:42px;height:42px;border-radius:50%;border:3px solid white;background:#0c6655;color:white;font-size:24px;box-shadow:0 4px 15px #102c315c">🚑</div>',
  iconSize: [42, 42],
  iconAnchor: [21, 21],
});

function MapViewport({ center, driver, destination, route, following, onStopFollowing, onPick }) {
  const map = useMap();
  const first = useRef(true);
  const lastRouteKey = useRef('');
  const previousDriver = useRef(null);
  const previousFollowing = useRef(following);
  useMapEvents({
    dragstart: () => onStopFollowing?.(),
    click: event => onPick?.({ lat: event.latlng.lat, lng: event.latlng.lng }),
  });

  // Fit to the real road geometry, not just the patient's pin. Refit on
  // destination/route changes, not on every fresh GPS sample.
  useEffect(() => {
    if (onPick) {
      const key = `${center.lat.toFixed(4)}:${center.lng.toFixed(4)}:${destination?.lat ?? ''}:${destination?.lng ?? ''}`;
      if (key === lastRouteKey.current) return;
      lastRouteKey.current = key;
      if (destination && Number.isFinite(destination.lat) && Number.isFinite(destination.lng)) {
        map.fitBounds(L.latLngBounds([[center.lat, center.lng], [destination.lat, destination.lng]]),
          { padding: [44, 44], maxZoom: 14, animate: false });
      } else {
        map.setView([center.lat, center.lng], map.getZoom());
      }
      return;
    }
    const key = [center.lat, center.lng, destination?.lat, destination?.lng,
      Boolean(driver), route?.calculatedAt, route?.source, route?.points?.length].join('|');
    if (!first.current && (!following || key === lastRouteKey.current)) return;
    first.current = false;
    lastRouteKey.current = key;
    const points = (route?.points?.length >= 2 ? route.points : [
      [center.lat, center.lng],
      ...(driver ? [[driver.lat, driver.lng]] : []),
      ...(destination ? [[destination.lat, destination.lng]] : []),
    ]).filter(pair => Array.isArray(pair) && pair.every(Number.isFinite));
    if (points.length >= 2) map.fitBounds(L.latLngBounds(points), { padding: [45, 45], maxZoom: 15, animate: false });
    else map.setView([center.lat, center.lng], 14);
  }, [map, onPick, center.lat, center.lng, destination?.lat, destination?.lng,
    route?.calculatedAt, route?.source, route?.points?.length, Boolean(driver), following]);

  // Follow the actual changing GPS marker. Do not animate a fictional position.
  useEffect(() => {
    if (!driver) return;
    const key = `${driver.lat},${driver.lng}`;
    // Let the initial bounds show BOTH driver and destination.
    if (previousDriver.current === null) { previousDriver.current = key; return; }
    if (key !== previousDriver.current && !onPick && following) {
      map.panTo([driver.lat, driver.lng], { animate: true, duration: 0.65 });
    }
    previousDriver.current = key;
  }, [map, driver?.lat, driver?.lng, following, onPick]);

  useEffect(() => {
    if (!previousFollowing.current && following && driver && !onPick) {
      map.panTo([driver.lat, driver.lng], { animate: true, duration: 0.65 });
    }
    previousFollowing.current = following;
  }, [map, following, driver?.lat, driver?.lng, onPick]);
  return null;
}

export default function MapProvider({
  center = { lat: 23.8103, lng: 90.4125 },
  onPick, driver, hospitals = [], incidents = [], route, destination,
  wide = false, navigation = false,
}) {
  const [tileError, setTileError] = useState(false);
  const [following, setFollowing] = useState(true);
  const hasDriver = Number.isFinite(driver?.lat) && Number.isFinite(driver?.lng);
  const hasRoute = Array.isArray(route?.points) && route.points.length >= 2;
  const isRoadRoute = hasRoute && ['live-routing', 'osrm-road'].includes(route.source);
  const line = useMemo(() => hasRoute ? route.points : [], [route]);

  return (
    <div className={`map-shell ${wide ? 'wide' : ''} relative`}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={wide ? 7 : 13}
        scrollWheelZoom={false}
        className={navigation ? '!h-[360px] sm:!h-[490px]' : undefined}
        aria-label="Interactive ambulance and emergency response map"
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{ tileerror: () => setTileError(true) }}
        />
        <MapViewport center={center} driver={hasDriver ? driver : null}
          destination={destination} route={route} following={following}
          onStopFollowing={() => setFollowing(false)} onPick={onPick} />

        {hasRoute && <>
          <Polyline positions={line} pathOptions={{ color: '#ffffff', weight: 10, opacity: 0.9 }} />
          <Polyline positions={line} pathOptions={{ color: isRoadRoute ? '#07806b' : '#d68c33',
            weight: 6, opacity: 0.95, dashArray: isRoadRoute ? undefined : '8 10' }} />
        </>}

        {!wide && <CircleMarker center={[center.lat, center.lng]} radius={9}
          pathOptions={{ color: '#fff', fillColor: '#c6363e', fillOpacity: 1, weight: 3 }}>
          <Popup><b>Patient's location</b><br />{center.lat.toFixed(5)}, {center.lng.toFixed(5)}</Popup>
        </CircleMarker>}

        {hasDriver && <Marker position={[driver.lat, driver.lng]} icon={ambulanceIcon}>
          <Popup><b>Ambulance location</b><br />Last shared position</Popup>
        </Marker>}

        {destination && <CircleMarker center={[destination.lat, destination.lng]} radius={10}
          pathOptions={{ color: '#fff', fillColor: '#ad7b24', fillOpacity: 1, weight: 3 }}>
          <Popup>{destination.name || 'Hospital destination'}</Popup>
        </CircleMarker>}

        {hospitals.filter(h => h.location?.coordinates?.length === 2).map(h => (
          <CircleMarker key={h._id} center={[h.location.coordinates[1], h.location.coordinates[0]]} radius={6}
            pathOptions={{ color: '#0c6655', fillOpacity: 0.8 }}><Popup>{h.name}</Popup></CircleMarker>
        ))}
        {incidents.filter(e => e.incidentLocation?.coordinates?.length === 2).map(e => (
          <CircleMarker key={e._id} center={[e.incidentLocation.coordinates[1], e.incidentLocation.coordinates[0]]} radius={7}
            pathOptions={{ color: '#c6363e', fillOpacity: 0.8 }}>
            <Popup>{e.state} · {e.district || 'Incident'}</Popup>
          </CircleMarker>
        ))}
      </MapContainer>

      {navigation && hasDriver && <button type="button"
        onClick={() => setFollowing(value => !value)}
        className="!absolute bottom-3 right-3 !z-[550] !flex !items-center !gap-2 !rounded-lg !border !border-emerald-200 !bg-white !px-3 !py-2 !text-xs !font-semibold !text-[#0c6655] shadow-lg"
        aria-pressed={following} title="Follow the ambulance on the map">
        <Crosshair size={15} /> {following ? 'Following ambulance' : 'Follow ambulance'}
      </button>}
      <div className="map-caption">
        {hasRoute ? <><Navigation size={13}/>{isRoadRoute ? 'ROAD ROUTE' : 'STRAIGHT-LINE GUIDE'}</>
          : onPick ? 'TAP OR CLICK MAP TO MOVE PIN' : 'LOCATION OVERVIEW'}
      </div>
      {tileError && <p className="map-warning" role="status">
        Map tiles unavailable. GPS coordinates and updates may still be available.
      </p>}
    </div>
  );
}
