export const COLORS = {
  bg: '#808080',
  panel: '#C0C0C0',
  text: '#000000',
  highlight: '#FFFFFF',
  shadow: '#404040',
  alert: '#FF0000',
  dataBg: '#000000',
  dataText: '#00FF00',
  steel: '#71797E',
};

export const MACHINE_CONSTANTS = {
  MAX_COIL_LENGTH: 2000, // meters
  SHEAR_CYCLE_SPEED: 0.5, // Logic units per (m/min) per second
  CONVEYOR_SPEED_SCALE: 0.8,
  NP01_POSITION: 45, // Logic position (0-100)
  NP02_POSITION: 75, // Logic position (0-100)
  BUNDLE_MAX_WEIGHT: 8000, 
  REFILL_TIME_MS: 8000, 
  STRAPPING_TIME_MS: 3000,
  VISUAL_SPEED_MULTIPLIER: 5,
  SHEET_DROP_SPEED: 80, // Pixels per second
  BUNDLE_TRANSFER_SPEED: 150, // Pixels per second
};