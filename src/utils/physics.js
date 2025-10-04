// src/utils/physics.js
export function simulateImpact(diameter_m, velocity_m_s) {
  const density = 3000; // kg/m^3
  const radius_m = diameter_m / 2;
  const volume_m3 = (4 / 3) * Math.PI * Math.pow(radius_m, 3);
  const mass_kg = density * volume_m3;

  const energy_j = 0.5 * mass_kg * Math.pow(velocity_m_s, 2); // Joules
  const tnt_kilotons = energy_j / 4.184e12; // kilotons TNT

  // crude crater diameter approximation (in meters) - demonstration only
  const crater_diameter_m = Math.max(10, Math.pow(energy_j, 1 / 3.4) * 0.1);

  return {
    mass_kg,
    energy_j,
    tnt_kilotons,
    crater_diameter_m,
  };
}
