// src/components/ResultPanel.jsx
import React from "react";

export default function ResultPanel({ results, impactType }) {
  if (!results) return null;

  return (
    <div className="p-4 bg-white shadow rounded mt-4">
      <h3 className="text-lg font-semibold mb-2">Impact Results</h3>
      {impactType && <p className="mb-2"><strong>Impact Type:</strong> {impactType}</p>}
      <p><strong>Mass:</strong> {results.mass_kg.toExponential(3)} kg</p>
      <p><strong>Energy:</strong> {results.energy_j.toExponential(3)} J</p>
      <p><strong>TNT Equivalent:</strong> {results.tnt_kilotons.toFixed(2)} kilotons</p>
      <p><strong>Crater Diameter:</strong> {(results.crater_diameter_m / 1000).toFixed(3)} km</p>
    </div>
  );
}
