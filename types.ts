export enum MachineStatus {
  STOPPED = 'PYSÄHTYNYT',
  RUNNING = 'KÄYNNISSÄ',
  ESTOP = 'HÄTÄ-SEIS',
  REFILLING = 'KELAN VAIHTO'
}

export interface Sheet {
  id: string;
  x: number; // Position along conveyor (logic 0-100)
  y: number; // Vertical position (0 = conveyor level, positive = down)
  target: 'NP-01' | 'NP-02';
  state: 'moving' | 'dropping';
  width: number;
}

export interface MovingBundle {
  id: string;
  x: number; 
  y: number;
  targetScale: 'VA-01' | 'VA-02';
  weight: number;
  width: number;
  height: number;
  state: 'dropping_to_buffer' | 'buffering' | 'dropping_to_scale' | 'weighing' | 'moving_to_strap' | 'strapping' | 'exiting';
  timer: number; // General purpose timer for pauses
}

export interface LogEntry {
  id: number;
  timestamp: string;
  message: string;
}

export interface StackerState {
  weight: number;
  isActive: boolean;
  bundles: number; 
}

export interface ScaleState {
  weight: number;
  isStrapping: boolean;
}