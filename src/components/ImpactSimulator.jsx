// src/components/ImpactSimulator.jsx
import React, { useState, useRef, useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  useMapEvents,
  useMap
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { simulateImpact } from "../utils/physics";
import ResultPanel from "./ResultPanel";
import AsteroidSelector from "./AsteroidSelector"; // optional if present

// Fix default marker icons for Vite build
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// Location picker hook for map clicks
function LocationPicker({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

// helper to interpolate between two lat/lngs (linear)
function lerp(a, b, t) {
  return a + (b - a) * t;
}

// helper to compute an intermediate latlng between top-of-map and target
function computeStartLatLng(center, zoom, map) {
  // we want start latlng to be near the top edge of the current map view
  const bounds = map.getBounds();
  const north = bounds.getNorth();
  const lng = center[1];
  // start 90% of north toward south to be slightly above top
  return [north + (north - bounds.getNorth()) * 0.05, lng];
}

// Custom falling marker element (simple SVG circle with trail)
function FallingMarker({ position }) {
  // use a DivIcon with inline SVG for a small meteor look
  const svg = encodeURIComponent(`
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M2 2 L10 10" stroke="orange" stroke-width="2" stroke-linecap="round" />
      <circle cx="16" cy="8" r="4" fill="orange" stroke="#ffb84d" stroke-width="1"/>
    </svg>
  `);
  const icon = new L.DivIcon({
    html: `<img src="data:image/svg+xml;utf8,${svg}" style="transform: translate(-50%,-50%)" />`,
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });

  return <Marker position={position} icon={icon} interactive={false} />;
}

export default function ImpactSimulator() {
  // user-controlled states
  const [diameter, setDiameter] = useState(100); // meters
  const [velocity, setVelocity] = useState(20000); // m/s by default
  const [latLng, setLatLng] = useState([20, 78]); // default center
  const [results, setResults] = useState(null);
  const [impactType, setImpactType] = useState(null);

  // animation states
  const [animating, setAnimating] = useState(false);
  const [fallPos, setFallPos] = useState(null); // current meteor marker position
  const [animatedRadius, setAnimatedRadius] = useState(0); // meters

  // imaginary meteor toggle (when true, user can manually set size/velocity)
  const [imaginary, setImaginary] = useState(true);

  // map ref (via leaflet hook)
  const mapRef = useRef(null);
  function SaveMapInstance(map) {
    mapRef.current = map;
    return null;
  }

  // Recenter the map when the location changes reasonably
  function Recenter({ center }) {
    const map = useMap();
    useEffect(() => {
      if (center && map) {
        const targetZoom = Math.max(map.getZoom(), 5);
        map.flyTo(center, targetZoom, { duration: 0.8 });
      }
    }, [center, map]);
    return null;
  }

  // Animation function: falling meteor then blast expand
  const runAnimation = async (targetLatLng, craterDiameter) => {
    if (!mapRef.current) {
      setResults(simulateImpact(diameter, velocity));
      return;
    }

    setAnimating(true);
    setAnimatedRadius(0);

    const map = mapRef.current;
    // compute starting position near top edge (use a fixed start: lat + 30 deg)
    const bounds = map.getBounds();
    const startLat = bounds.getNorth() + (bounds.getNorth() - bounds.getSouth()) * 0.02;
    const startLng = targetLatLng[1];
    const start = [startLat, startLng];
    const end = targetLatLng;

    // animate fall over 1200ms
    const fallDuration = 1200;
    const blastDuration = 1600;
    const startTime = performance.now();

    // animate falling marker
    await new Promise((resolve) => {
      function frame(now) {
        const t = Math.min(1, (now - startTime) / fallDuration);
        const lat = lerp(start[0], end[0], t);
        const lng = lerp(start[1], end[1], t);
        setFallPos([lat, lng]);
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          // clear falling marker after small delay, then start blast
          setTimeout(resolve, 100);
        }
      }
      requestAnimationFrame(frame);
    });

    // start blast (expanding circle) from 0 -> craterRadius over blastDuration
    const craterRadius = craterDiameter / 2; // meters
    const blastStart = performance.now();
    await new Promise((resolve) => {
      function frame(now) {
        const t = Math.min(1, (now - blastStart) / blastDuration);
        setAnimatedRadius(craterRadius * t);
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          // keep final radius for a bit then finish
          setTimeout(resolve, 400);
        }
      }
      requestAnimationFrame(frame);
    });

    // end animation
    setFallPos(null);
    setAnimatedRadius(craterRadius); // ensure final
    setAnimating(false);
  };

  // main simulate called by button
  const handleSimulate = async () => {
    if (!latLng) {
      alert("Please choose impact location by clicking on the map.");
      return;
    }

    // do physics (ensure velocity in m/s)
    // If user provided velocity in km/s in the asteroid selector, that code should convert before setting velocity
    const sim = simulateImpact(Number(diameter), Number(velocity));
    // set immediate results (will update after animations)
    setResults(sim);

    // check elevation (ocean/land) using Open-Elevation API
    try {
      const res = await fetch(
        `https://api.open-elevation.com/api/v1/lookup?locations=${latLng[0]},${latLng[1]}`
      );
      const data = await res.json();
      const elevation = data?.results?.[0]?.elevation ?? null;
      const type =
        elevation !== null && elevation <= 0
          ? "🌊 Ocean Impact (Tsunami Risk)"
          : "🌍 Land Impact (Crater/Seismic)";
      setImpactType(type);
    } catch (err) {
      console.error("Open-elevation error:", err);
      setImpactType("Unknown (elevation fetch failed)");
    }

    // run animations: falling meteor then expanding blast
    await runAnimation(latLng, sim.crater_diameter_m);

    // ensure results are visible after animation (already set)
    setResults(sim);
  };

  // helper for asteroid selector onSelect (if you use that component)
  const onAsteroidSelect = ({ diameter: d, velocity: v }) => {
    // NASA returns velocity in km/s often — ensure it is in m/s for our calc
    // Some earlier selector converted to m/s, but handle both:
    const vel = Number(v);
    // if velocity looks small (<1000), maybe it is km/s, convert to m/s
    const finalVel = vel < 1000 ? vel * 1000 : vel;
    setDiameter(Number(d));
    setVelocity(finalVel);
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 p-4">
      <div className="w-full md:w-1/3 bg-white p-4 rounded shadow">
        <h2 className="text-2xl font-bold mb-3">Asteroid / Imaginary Meteor Simulator</h2>

        {/* Toggle: use NASA list or imaginary manual */}
        <div className="flex items-center gap-3 mb-3">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={imaginary}
              onChange={() => setImaginary(!imaginary)}
            />
            <span className="text-sm">Imaginary Meteor (manual input)</span>
          </label>
        </div>

        {/* If not imaginary, show AsteroidSelector to autofill (optional) */}
        {!imaginary && (
          <div className="mb-3">
            <p className="text-sm mb-2">Select real NASA NEO:</p>
            <AsteroidSelector onSelect={onAsteroidSelect} />
            <p className="text-xs text-gray-500 mt-2">
              Note: NASA velocities are converted to m/s automatically.
            </p>
          </div>
        )}

        {/* Manual inputs (always show as editable) */}
        <label className="block mb-1">Diameter (meters)</label>
        <input
          type="number"
          value={diameter}
          onChange={(e) => setDiameter(Number(e.target.value))}
          className="w-full p-2 border rounded mb-3"
        />

        <label className="block mb-1">Velocity (m/s)</label>
        <input
          type="number"
          value={velocity}
          onChange={(e) => setVelocity(Number(e.target.value))}
          className="w-full p-2 border rounded mb-3"
        />
        <p className="text-xs text-gray-500 mb-3">
          (For reference: 20,000 m/s = 20 km/s typical asteroid approach speed)
        </p>

        <button
          onClick={handleSimulate}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-60"
          disabled={animating}
        >
          {animating ? "Animating..." : "Simulate Impact"}
        </button>

        <ResultPanel results={results} impactType={impactType} />
      </div>

      <div className="w-full md:w-2/3">
        <div className="map-wrapper rounded shadow overflow-hidden">
          <MapContainer
            center={latLng}
            zoom={3}
            scrollWheelZoom={true}
            style={{ height: "100%", width: "100%" }}
          >
            <SaveMap mapRef={mapRef} />
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='© OpenStreetMap contributors'
            />

            <LocationPicker onSelect={(pos) => setLatLng(pos)} />

            {/* recenter when latLng changes */}
            <Recenter center={latLng} />

            {/* permanent marker at chosen impact point */}
            {latLng && <Marker position={latLng} />}

            {/* crater: if not animating show static crater circle; if animating use animatedRadius */}
            {results && !animating && (
              <>
                <Circle
                  center={latLng}
                  radius={results.crater_diameter_m / 2}
                  pathOptions={{ color: "red", fillOpacity: 0.35 }}
                />
                <Circle
                  center={latLng}
                  radius={(results.crater_diameter_m / 2) * 8}
                  pathOptions={{ color: "orange", dashArray: "6", fillOpacity: 0.05 }}
                />
              </>
            )}

            {results && animating && animatedRadius > 0 && (
              <>
                <Circle
                  center={latLng}
                  radius={animatedRadius}
                  pathOptions={{ color: "red", fillOpacity: 0.35 }}
                />
                <Circle
                  center={latLng}
                  radius={animatedRadius * 8}
                  pathOptions={{ color: "orange", dashArray: "6", fillOpacity: 0.05 }}
                />
              </>
            )}

            {/* falling meteor marker during animation */}
            {fallPos && <FallingMarker position={fallPos} />}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}

// small component to expose map instance to parent via ref
function SaveMap({ mapRef }) {
  const map = useMap();
  useEffect(() => {
    if (map) mapRef.current = map;
  }, [map, mapRef]);
  return null;
}
