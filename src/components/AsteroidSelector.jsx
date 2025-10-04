import React, { useEffect, useState } from "react";

const AsteroidSelector = ({ onSelect }) => {
  const [asteroids, setAsteroids] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAsteroids() {
      try {
        const res = await fetch(
          `https://api.nasa.gov/neo/rest/v1/neo/browse?api_key=${
            import.meta.env.VITE_NASA_API_KEY || "DEMO_KEY"
          }`
        );
        const data = await res.json();
        console.log("NASA API response:", data); // 👈 Debugging
        if (data.near_earth_objects) {
          setAsteroids(data.near_earth_objects.slice(0, 10));
        }
      } catch (err) {
        console.error("Failed to fetch asteroids", err);
      } finally {
        setLoading(false);
      }
    }
    fetchAsteroids();
  }, []);

  if (loading) return <p>Loading asteroids...</p>;

  return (
    <div className="p-4 bg-gray-100 rounded-lg mb-4">
      <h3 className="font-bold mb-2">Select an Asteroid</h3>
      <select
        className="border rounded p-2 w-full"
        onChange={(e) => {
          const asteroid = asteroids.find((a) => a.id === e.target.value);
          if (asteroid) {
            const diameter =
              (asteroid.estimated_diameter.meters.estimated_diameter_max +
                asteroid.estimated_diameter.meters.estimated_diameter_min) /
              2;
            const velocity =
              asteroid.close_approach_data[0]?.relative_velocity
                ?.kilometers_per_second || 20; // default 20 km/s
            onSelect({ diameter, velocity });
          }
        }}
      >
        <option value="">-- Select --</option>
        {asteroids.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} (H={a.absolute_magnitude_h})
          </option>
        ))}
      </select>
    </div>
  );
};

export default AsteroidSelector;
