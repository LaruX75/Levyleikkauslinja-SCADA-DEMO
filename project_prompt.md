# Role: Senior Industrial Systems Engineer & React Expert

Create a comprehensive, single-page React application functioning as a Retro-HMI Digital Twin for a steel processing line (ASEA Strömberg Slitting Line 2).

## Requirements
1. **Visual Style:** 1990s Industrial Automation look (Windows 3.1/NT style bevels, grey backgrounds, monospace fonts, high contrast "LED" displays).
2. **Tech Stack:** React 19, TailwindCSS, SVG for machine visualization.
3. **Features:**
    - Real-time physics simulation of a steel coil line (uncoiling, leveling, shearing, stacking).
    - "Flying Shear" logic where the cutter moves with the strip.
    - Logistics simulation: Bundles moving from stackers to buffers, scales, strapping machines, and out.
    - Sound effects (simulated E-Stop siren).
    - System Log with auto-scroll.
    - Production Queue data table.

## File Structure & Content

Recreate the application using the exact file contents provided below:

### 1. index.html
```html
<!DOCTYPE html>
<html lang="fi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Slitting Line 2 HMI</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Roboto+Mono:wght@400;700&display=swap" rel="stylesheet">
    <style>
      body {
        font-family: 'Roboto', 'Segoe UI', Tahoma, sans-serif; /* 2010s Industrial Standard */
        background-color: #A0A0A0; /* Slightly lighter, neutral grey */
        overflow: hidden;
        user-select: none;
      }
      
      /* Clear focus styles for accessibility */
      *:focus-visible {
        outline: 3px solid #005fcc;
        outline-offset: 2px;
      }

      /* Scrollbar - cleaner, Windows Classic/7 style */
      ::-webkit-scrollbar {
        width: 12px;
      }
      ::-webkit-scrollbar-track {
        background: #E0E0E0; 
      }
      ::-webkit-scrollbar-thumb {
        background: #808080;
        border: 1px solid #C0C0C0;
      }
      ::-webkit-scrollbar-thumb:hover {
        background: #606060;
      }

      /* Subtle texture instead of heavy CRT lines for better readability */
      .lcd-overlay {
        background: radial-gradient(circle, rgba(255,255,255,0.1) 0%, rgba(0,0,0,0.1) 100%);
        pointer-events: none;
      }
    </style>
  <script type="importmap">
{
  "imports": {
    "react": "https://esm.sh/react@^19.2.3",
    "react-dom/": "https://esm.sh/react-dom@^19.2.3/",
    "react/": "https://esm.sh/react@^19.2.3/"
  }
}
</script>
</head>
  <body>
    <div id="root"></div>
  </body>
</html>
```

### 2. metadata.json
```json
{
  "name": "ASEA Strömberg Slitting Line 2",
  "description": "A 1990s Retro-HMI Digital Twin for a steel processing line with physics simulation.",
  "requestFramePermissions": []
}
```

### 3. types.ts
```typescript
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
```

### 4. constants.ts
```typescript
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
```

### 5. hooks/useAudio.ts
```typescript
import { useRef } from 'react';

export const useAudio = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const initContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  };

  const startAlarm = () => {
    initContext();
    const ctx = audioContextRef.current;
    if (!ctx) return;

    if (oscRef.current) return; // Already playing

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    
    // Siren effect (LFO modulation manually)
    osc.frequency.linearRampToValueAtTime(880, ctx.currentTime + 0.5);
    
    // Create an LFO for the siren wail
    const lfo = ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 2; // 2Hz siren
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 200; // Modulation depth
    
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start();

    osc.connect(gain);
    gain.connect(ctx.destination);
    
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    
    osc.start();
    oscRef.current = osc;
    gainRef.current = gain;

    // Attach lfo to ref just to stop it later (hacky but works for simple case)
    (oscRef.current as any)._lfo = lfo;
  };

  const stopAlarm = () => {
    if (oscRef.current) {
      try {
        oscRef.current.stop();
        if ((oscRef.current as any)._lfo) {
          (oscRef.current as any)._lfo.stop();
        }
        oscRef.current.disconnect();
      } catch (e) {
        console.error("Audio stop error", e);
      }
      oscRef.current = null;
    }
  };

  return { startAlarm, stopAlarm };
};
```

### 6. components/RetroUI.tsx
```typescript
import React from 'react';
import { COLORS } from '../constants';

// Semantic container with 2010s "Panel" look (clean borders, header bar)
export const BevelPanel: React.FC<{
  children: React.ReactNode;
  className?: string;
  title?: string;
  id?: string;
  headerColor?: string; // Allow custom header color
}> = ({ children, className = '', title, id, headerColor }) => (
  <section
    aria-labelledby={title ? `${id}-heading` : undefined}
    className={`bg-[#C0C0C0] border-t-2 border-l-2 border-white border-b-2 border-r-2 border-gray-600 flex flex-col ${className}`}
    id={id}
  >
    {title && (
      <div className={`border-b border-gray-500 p-0.5 ${headerColor ? '' : ''}`}>
        <h2 
          id={id ? `${id}-heading` : undefined}
          className={`${headerColor || 'bg-[#C0C0C0] text-black'} px-2 py-0.5 text-xs font-bold uppercase tracking-wider select-none border border-gray-400`}
        >
          {title}
        </h2>
      </div>
    )}
    <div className="p-1 flex-1 flex flex-col relative">
      {children}
    </div>
  </section>
);

// New Component: Scada Display (Black BG, LED text)
export const ScadaDisplay: React.FC<{
  label: string;
  value: string | number;
  unit?: string;
  color?: 'green' | 'yellow' | 'red';
  width?: string;
}> = ({ label, value, unit, color = 'green', width = 'w-32' }) => {
  const textColors = {
    green: 'text-[#00FF00]',
    yellow: 'text-[#FFFF00]',
    red: 'text-[#FF0000]',
  };

  return (
    <div className="flex flex-col">
      <span className="text-[10px] uppercase font-bold text-gray-800 mb-0.5 ml-0.5">{label}</span>
      <div className={`bg-black border-t-2 border-l-2 border-gray-600 border-b border-r border-white p-1 flex items-center justify-between ${width} h-8 shadow-inner`}>
        <span className={`font-mono text-lg leading-none font-bold ${textColors[color]}`}>
          {value}
        </span>
        {unit && <span className="text-[10px] text-gray-400 font-mono ml-1">{unit}</span>}
      </div>
    </div>
  );
};

export const InsetPanel: React.FC<{
  children: React.ReactNode;
  className?: string;
  bg?: string;
}> = ({ children, className = '', bg = '#FFFFFF' }) => (
  <div
    className={`border-t-2 border-l-2 border-gray-600 border-b border-white border-r border-white ${className}`}
    style={{
      backgroundColor: bg,
    }}
  >
    {children}
  </div>
);

export const RetroButton: React.FC<{
  label: string;
  onClick: () => void;
  color?: 'gray' | 'red' | 'green' | 'blue';
  active?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}> = ({ label, onClick, color = 'gray', active = false, disabled = false, className = '', ariaLabel }) => {
  
  // Custom industrial colors
  const getStyles = () => {
    if (disabled) return 'bg-gray-300 text-gray-500 border-gray-400 cursor-not-allowed';
    
    // 3D Bevel logic: Light Top/Left, Dark Bottom/Right
    const baseBevel = "border-t-2 border-l-2 border-white border-b-2 border-r-2 border-gray-800 active:border-t-gray-800 active:border-l-gray-800 active:border-b-white active:border-r-white active:bg-gray-400";
    
    // Active state simulates pressed button (sunken)
    if (active) {
       return 'bg-gray-400 border-t-2 border-l-2 border-gray-800 border-b-2 border-r-2 border-white shadow-inner translate-y-0.5';
    }

    switch (color) {
      case 'red': return `bg-[#D32F2F] text-white ${baseBevel} hover:bg-[#E53935]`;
      case 'green': return `bg-[#388E3C] text-white ${baseBevel} hover:bg-[#43A047]`;
      case 'blue': return `bg-[#1976D2] text-white ${baseBevel} hover:bg-[#1E88E5]`;
      default: return `bg-[#C0C0C0] text-black ${baseBevel} hover:bg-[#D0D0D0]`;
    }
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={ariaLabel || label}
      className={`
        px-4 py-2 text-sm font-bold uppercase transition-none
        focus:outline-none focus:ring-1 focus:ring-black
        ${getStyles()} ${className}
      `}
    >
      {label}
    </button>
  );
};

export const LED: React.FC<{ on: boolean; color: 'red' | 'green' | 'yellow'; label?: string }> = ({ on, color, label }) => {
  const colors = {
    red: on ? 'bg-red-600 border-red-800' : 'bg-[#4a0000] border-gray-800',
    green: on ? 'bg-green-500 border-green-700' : 'bg-[#003300] border-gray-800',
    yellow: on ? 'bg-yellow-400 border-yellow-600' : 'bg-[#423800] border-gray-800',
  };

  return (
    <div className="flex flex-col items-center justify-center border border-gray-500 bg-gray-700 p-1 w-full h-full">
      <div className={`w-6 h-6 ${colors[color]} border-2 shadow-sm rounded-sm mb-1`} />
      {label && <span className="text-[9px] font-bold text-gray-300 uppercase leading-none text-center">{label}</span>}
    </div>
  );
};
```

### 7. components/MachineCanvas.tsx
```typescript
import React from 'react';
import { Sheet, MovingBundle } from '../types';

interface MachineCanvasProps {
  isRunning: boolean;
  uncoilerDiameter: number; 
  shearPos: number; 
  isCutting: boolean;
  sheets: Sheet[];
  bundles: MovingBundle[];
  np01Height: number;
  np02Height: number;
  globalTime: number;
  scale1Active: boolean;
  scale2Active: boolean;
}

export const MachineCanvas: React.FC<MachineCanvasProps> = ({
  isRunning,
  uncoilerDiameter,
  shearPos,
  isCutting,
  sheets,
  bundles,
  np01Height,
  np02Height,
  globalTime,
  scale1Active,
  scale2Active
}) => {
  
  const rotation = isRunning ? (globalTime * 0.5) % 360 : 0;
  const stripDashOffset = isRunning ? -(globalTime * 0.2) % 20 : 0;

  // --- COORDINATE SYSTEM ADJUSTMENTS ---
  // Shifted Flying Shear to be between Ungerer (580+80=660) and Stackers (770)
  // Shear logic moves 0-100. We map this to pixels 660 - 700.
  const shearBaseX = 650;
  const shearTravelRange = 40;
  const currentShearX = shearBaseX + (shearPos * (shearTravelRange / 100)); // 650 -> 690

  // Strip ends exactly where the shear carriage is
  const stripEndX = currentShearX;

  // Visual scaling factors
  const np01Fill = Math.min(np01Height, 60);
  const np02Fill = Math.min(np02Height, 60);

  const Label: React.FC<{ x: number, y: number, text: string }> = ({x, y, text}) => (
    <g transform={`translate(${x}, ${y})`}>
        <rect x="-2" y="-12" width={text.length * 7 + 4} height="14" fill="#FFC107" stroke="black" strokeWidth="1"/>
        <text x="0" y="0" fontSize="10" fill="black" fontFamily="monospace" fontWeight="bold">{text}</text>
    </g>
  );

  return (
    <svg 
      width="100%" 
      height="100%" 
      viewBox="0 0 1000 400" 
      preserveAspectRatio="xMidYMid meet"
      className="bg-[#606060] border-2 border-gray-700 shadow-inner"
      role="img"
      aria-labelledby="canvasTitle"
    >
      <title id="canvasTitle">Prosessikaavio: Kelaus, Leikkaus, Niputus ja Pakkaus</title>

      {/* --- PATTERNS --- */}
      <defs>
        <linearGradient id="metalGradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#909090" />
          <stop offset="50%" stopColor="#E0E0E0" />
          <stop offset="100%" stopColor="#707070" />
        </linearGradient>
        <pattern id="sheetLayer" x="0" y="0" width="10" height="5" patternUnits="userSpaceOnUse">
          <rect x="0" y="0" width="10" height="4" fill="#A0A0A0" />
          <rect x="0" y="4" width="10" height="1" fill="#404040" />
        </pattern>
        <pattern id="strappedBundle" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
            <rect x="0" y="0" width="20" height="20" fill="#A0A0A0" />
            <rect x="5" y="0" width="2" height="20" fill="#0000FF" />
            <rect x="13" y="0" width="2" height="20" fill="#0000FF" />
        </pattern>
      </defs>

      {/* --- CONTENT GROUP (SHIFTED UP) --- */}
      <g transform="translate(0, -80)">

      {/* --- STATIC MACHINERY & LABELS --- */}
      
      {/* 1. Uncoiler Area */}
      <Label x={50} y={150} text="AK-01" />
      <g transform="translate(80, 220)">
        {/* Stand */}
        <path d="M -30 60 L 30 60 L 20 0 L -20 0 Z" fill="#505050" stroke="black" />
        {/* Coil */}
        <circle cx="0" cy="0" r={60 * uncoilerDiameter} fill="url(#metalGradient)" stroke="#333" strokeWidth="2" />
        <text x="-25" y="85" fontSize="10" fill="#CCC" fontFamily="monospace">ID: 548733</text>
      </g>

      {/* 2. FIMI PRE (Leveler 1) */}
      <Label x={180} y={160} text="FIMI PRE" />
      <g transform="translate(180, 180)">
          <rect x="0" y="0" width="100" height="60" fill="#808080" stroke="white" strokeWidth="1"/>
          <circle cx="20" cy="30" r="12" fill="#505050" stroke="black" />
            <line x1="8" y1="30" x2="32" y2="30" stroke="white" strokeWidth="2" transform={`rotate(${rotation}, 20, 30)`} />
          <circle cx="50" cy="30" r="12" fill="#505050" stroke="black" />
            <line x1="38" y1="30" x2="62" y2="30" stroke="white" strokeWidth="2" transform={`rotate(${rotation}, 50, 30)`} />
          <circle cx="80" cy="30" r="12" fill="#505050" stroke="black" />
            <line x1="68" y1="30" x2="92" y2="30" stroke="white" strokeWidth="2" transform={`rotate(${rotation}, 80, 30)`} />
      </g>

      {/* 3. BRUSH */}
      <Label x={300} y={170} text="BRUSH" />
      <g transform="translate(300, 190)">
         <rect x="0" y="0" width="40" height="40" fill="#505050" stroke="white"/>
         <line x1="20" y1="0" x2="20" y2="40" stroke="black" strokeWidth="2" strokeDasharray="2,2"/>
      </g>

      {/* 4. BWG (Loop/Pit) */}
      <Label x={370} y={140} text="BWG" />
      <g transform="translate(370, 160)">
          <rect x="0" y="0" width="30" height="80" fill="#404040" stroke="white"/>
          {/* Visual Loop of Strip goes down here */}
          <path d="M -20 50 Q 15 120 50 50" fill="none" stroke="#CCC" strokeWidth="4" />
      </g>

      {/* 5. FIMI SHEAR */}
      <Label x={450} y={150} text="FIMI SHEAR" />
      <g transform="translate(450, 170)">
         <rect x="0" y="0" width="80" height="70" fill="#708090" stroke="white" strokeWidth="2"/>
         <rect x="30" y="10" width="20" height="40" fill="#A0A0A0" stroke="black"/>
      </g>

      {/* 6. UNGERER (Leveler 2) */}
      <Label x={580} y={150} text="UNGERER" />
      <g transform="translate(580, 170)">
         <rect x="0" y="0" width="80" height="60" fill="#606060" stroke="white"/>
         <line x1="0" y1="30" x2="80" y2="30" stroke="black" strokeWidth="1"/>
      </g>

      {/* 7. FLYING SHEAR (The actual cutter logic visual) */}
      {/* Positioned AFTER Ungerer (approx 660) and BEFORE Stackers */}
      <g transform={`translate(${currentShearX}, 160)`}>
        {/* Carriage */}
        <rect x="-10" y="0" width="40" height="60" fill="#B0B0B0" stroke="black" />
        {/* Blade */}
        <path d="M 10 10 L 10 50" stroke={isCutting ? "#D32F2F" : "#505050"} strokeWidth="4" />
        {isCutting && <circle cx="10" cy="50" r="10" fill="#EF4444" fillOpacity="1" className="animate-ping" />}
        <text x="-10" y="-10" fontSize="10" fill="white" fontFamily="monospace">SHEAR</text>
      </g>


      {/* --- THE STRIP LINE --- */}
      {/* Strip ends exactly at the Shear Carriage position */}
      <path d={`M 80 220 L 180 210 L 280 210 L 350 210 Q 370 280 400 210 L ${stripEndX + 10} 210`} 
            fill="none" stroke="#CCCCCC" strokeWidth="6" />
      
      {/* Moving Dotted Line for speed viz */}
      <path d={`M 80 220 L 180 210 L 280 210 L 350 210 Q 370 280 400 210 L ${stripEndX + 10} 210`} 
            fill="none" stroke="black" strokeWidth="1" strokeDasharray="10,20" strokeDashoffset={stripDashOffset} strokeOpacity="0.5" />


      {/* --- STACKERS (NP-01 / NP-02) --- */}
      
      {/* Conveyor to Stackers - Starts from Shear Zone (680) */}
      <rect x="680" y="215" width="280" height="10" fill="#333" />
      <g transform="translate(680, 215)">
         {[0,20,40,60,80,100,120,140,160,180,200,220,240,260].map(x => (
             <circle key={x} cx={x+10} cy={5} r={3} fill="#888" />
         ))}
      </g>

      {/* NP-01 */}
      <Label x={770} y={290} text="NP-01 (8)" />
      <Label x={770} y={305} text="P-01" />
      <g transform="translate(770, 310)">
         <rect x="0" y="0" width="80" height="50" fill="#505050" stroke="white" strokeWidth="1" />
         {/* Pile */}
         <rect x="5" y={50 - np01Fill} width="70" height={np01Fill} fill="url(#sheetLayer)" stroke="black"/>
      </g>

      {/* NP-02 */}
      <Label x={870} y={290} text="NP-02 (7)" />
      <Label x={870} y={305} text="P-02" />
      <g transform="translate(870, 310)">
         <rect x="0" y="0" width="80" height="50" fill="#505050" stroke="white" strokeWidth="1" />
         {/* Pile */}
         <rect x="5" y={50 - np02Fill} width="70" height={np02Fill} fill="url(#sheetLayer)" stroke="black"/>
      </g>

      {/* SCALES below stackers */}
      <Label x={770} y={385} text="VA-01" />
      <g transform="translate(770, 390)">
        <rect x="0" y="0" width="80" height="30" fill="#404040" stroke="white" />
        {scale1Active && <rect x="10" y="-10" width="60" height="20" fill="#2196F3" className="animate-pulse" />}
      </g>

      <Label x={870} y={385} text="VA-02" />
      <g transform="translate(870, 390)">
        <rect x="0" y="0" width="80" height="30" fill="#404040" stroke="white" />
        {scale2Active && <rect x="10" y="-10" width="60" height="20" fill="#2196F3" className="animate-pulse" />}
      </g>

      {/* Titan Strapping (Visual only) */}
      <Label x={960} y={360} text="TITAN ST-05" />
      <rect x={960} y={370} width={30} height={50} fill="none" stroke="yellow" />
      <rect x={965} y={380} width={20} height={30} fill="none" stroke="yellow" />


      {/* --- MOVING SHEETS --- */}
      {sheets.map((sheet) => {
        // Map Logic 0-100 to Pixel Space
        // Visual Start = 680 (approx where shear cut ends/conveyor starts)
        // Visual Scale: 0-100 logic maps to 680 -> 930
        const SHEET_VISUAL_START = 680;
        const SHEET_VISUAL_SCALE = 2.5; 

        let pixelX = SHEET_VISUAL_START + (sheet.x * SHEET_VISUAL_SCALE); 
        
        // Sheet Y: Conveyor is at Y=215
        let pixelY = 215 + sheet.y;
        
        return (
          <rect 
            key={sheet.id}
            x={pixelX} 
            y={pixelY} 
            width={20} 
            height="4" 
            fill="#CCCCCC" 
            stroke="black" 
            strokeWidth="1"
          />
        );
      })}

      {/* --- MOVING BUNDLES (LOGISTICS) --- */}
      {bundles.map((bundle) => {
        // Logic: Bundle is a rectangle. 
        // If state is 'strapping' or later, it has blue bands.
        const isStrapped = bundle.state === 'strapping' || bundle.state === 'exiting';
        const fill = isStrapped ? "url(#strappedBundle)" : "#CCCCCC";
        
        return (
            <g key={bundle.id} transform={`translate(${bundle.x - (bundle.width/2)}, ${bundle.y})`}>
                <rect 
                    x={0}
                    y={0}
                    width={bundle.width} 
                    height={bundle.height} 
                    fill={fill} 
                    stroke="black" 
                    strokeWidth="1"
                />
                {/* Visual Label for weight */}
                <text x="5" y={bundle.height/2 + 4} fontSize="10" fill="black" fontWeight="bold">{bundle.weight}kg</text>
            </g>
        )
      })}

      </g> {/* End of translation group */}
    </svg>
  );
};
```

### 8. App.tsx
```typescript
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BevelPanel, ScadaDisplay, RetroButton, InsetPanel } from './components/RetroUI';
import { MachineCanvas } from './components/MachineCanvas';
import { useAudio } from './hooks/useAudio';
import { MachineStatus, Sheet, MovingBundle, LogEntry, StackerState, ScaleState } from './types';
import { MACHINE_CONSTANTS } from './constants';

// --- PRODUCTION QUEUE MOCK DATA ---
const PRODUCTION_QUEUE = [
  { tila: 'AJOSSA', nro: '538110', levyt: 8, paino: 1647, asiakas: 'SSAB' },
  { tila: 'AJOSSA', nro: '465502', levyt: 7, paino: 1432, asiakas: 'Metso' },
  { tila: 'JONO', nro: '277406', levyt: 5, paino: 1044, asiakas: 'Konecranes' },
  { tila: 'JONO', nro: '304501', levyt: 9, paino: 1846, asiakas: 'Wärtsilä' },
  { tila: 'JONO', nro: '735678', levyt: 8, paino: 1641, asiakas: 'Wärtsilä' },
  { tila: 'JONO', nro: '174412', levyt: 4, paino: 833, asiakas: 'Konecranes' },
  { tila: 'JONO', nro: '693611', levyt: 9, paino: 1825, asiakas: 'Metso' },
];

const App: React.FC = () => {
  // --- STATE ---
  const [status, setStatus] = useState<MachineStatus>(MachineStatus.STOPPED);
  const [lineSpeed, setLineSpeed] = useState(0); 
  const [targetSpeed, setTargetSpeed] = useState(150);
  const [thickness] = useState(4.50);
  const [coilLength, setCoilLength] = useState(MACHINE_CONSTANTS.MAX_COIL_LENGTH);
  const [coilDiameterPct, setCoilDiameterPct] = useState(1.0);
  
  // Visual state to force re-render for animations
  const [visualTime, setVisualTime] = useState(0);

  const lastTimeRef = useRef<number>(0);
  const reqRef = useRef<number>(0);
  const shearPosRef = useRef(0);
  const shearDirectionRef = useRef(1);
  const isCuttingRef = useRef(false);
  
  // Simulation Refs
  const sheetsRef = useRef<Sheet[]>([]);
  const bundlesRef = useRef<MovingBundle[]>([]);
  const frameCountRef = useRef(0);
  const visualPosRef = useRef(0);

  const [np01, setNp01] = useState<StackerState>({ weight: 0, isActive: true, bundles: 0 });
  const [np02, setNp02] = useState<StackerState>({ weight: 0, isActive: false, bundles: 0 });
  
  const [scale1, setScale1] = useState<ScaleState>({ weight: 0, isStrapping: false });
  const [scale2, setScale2] = useState<ScaleState>({ weight: 0, isStrapping: false });

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  
  // Current time for the header
  const [currentTime, setCurrentTime] = useState(new Date());

  const { startAlarm, stopAlarm } = useAudio();

  // --- CLOCK ---
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // --- LOGGING HELPER ---
  const addLog = useCallback((msg: string) => {
    const now = new Date();
    const timeStr = `[${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}]`;
    setLogs(prev => [...prev.slice(-49), { id: Date.now(), timestamp: timeStr, message: msg }]);
  }, []);

  // Audio & Alarm Logic
  useEffect(() => {
    if (status === MachineStatus.ESTOP) {
      startAlarm();
    } else {
      stopAlarm();
    }
    return () => stopAlarm();
  }, [status, startAlarm, stopAlarm]);

  useEffect(() => {
    if (logEndRef.current) {
        logEndRef.current.scrollIntoView({ behavior: 'auto' });
    }
  }, [logs]);

  // --- SIMULATION LOOP ---
  const animate = useCallback((time: number) => {
    if (lastTimeRef.current === 0) lastTimeRef.current = time;
    const delta = (time - lastTimeRef.current) / 1000;
    lastTimeRef.current = time;
    frameCountRef.current++;

    // Speed ramping
    if (status === MachineStatus.RUNNING) {
      if (lineSpeed < targetSpeed) setLineSpeed(prev => Math.min(prev + 2, targetSpeed));
      else if (lineSpeed > targetSpeed) setLineSpeed(prev => Math.max(prev - 2, targetSpeed));
    } else if (status === MachineStatus.STOPPED || status === MachineStatus.ESTOP || status === MachineStatus.REFILLING) {
      if (lineSpeed > 0) setLineSpeed(prev => Math.max(prev - 5, 0));
    }

    // --- PHYSICS UPDATES ---
    
    // 1. Logistics (Bundles)
    const nextBundles: MovingBundle[] = [];
    const CONVEYOR_Y_LEVEL = 390;
    const TITAN_X_POS = 960;

    bundlesRef.current.forEach(bundle => {
        let keep = true;

        switch (bundle.state) {
            case 'dropping_to_buffer':
                // Drop from Stacker Pile to Buffer Level (approx midway)
                bundle.y += 50 * delta; 
                if (bundle.y >= 350) {
                    bundle.y = 350;
                    bundle.state = 'buffering';
                    bundle.timer = 1.0; // 1s wait at buffer
                    addLog(`VARASTO: Nippu ${bundle.targetScale === 'VA-01' ? 'P-01' : 'P-02'} saapui`);
                }
                break;
            
            case 'buffering':
                bundle.timer -= delta;
                if (bundle.timer <= 0) {
                    bundle.state = 'dropping_to_scale';
                }
                break;

            case 'dropping_to_scale':
                bundle.y += 50 * delta;
                if (bundle.y >= CONVEYOR_Y_LEVEL) {
                    bundle.y = CONVEYOR_Y_LEVEL;
                    bundle.state = 'weighing';
                    bundle.timer = 2.0; // Weighing time
                    
                    if (bundle.targetScale === 'VA-01') {
                        setScale1({ weight: bundle.weight, isStrapping: true }); // Activate scale LED
                        addLog(`PUNNITUS: VA-01 Bruttopaino ${bundle.weight}kg`);
                    } else {
                        setScale2({ weight: bundle.weight, isStrapping: true });
                        addLog(`PUNNITUS: VA-02 Bruttopaino ${bundle.weight}kg`);
                    }
                }
                break;

            case 'weighing':
                bundle.timer -= delta;
                if (bundle.timer <= 0) {
                    // Reset Scale
                    if (bundle.targetScale === 'VA-01') setScale1(p => ({...p, isStrapping: false}));
                    else setScale2(p => ({...p, isStrapping: false}));
                    
                    bundle.state = 'moving_to_strap';
                }
                break;

            case 'moving_to_strap':
                bundle.x += MACHINE_CONSTANTS.BUNDLE_TRANSFER_SPEED * delta;
                if (bundle.x >= TITAN_X_POS) {
                    bundle.x = TITAN_X_POS;
                    bundle.state = 'strapping';
                    bundle.timer = 2.5; // Strapping time
                    addLog("SIDONTA: Titan ST-05 aloittaa...");
                }
                break;

            case 'strapping':
                bundle.timer -= delta;
                if (bundle.timer <= 0) {
                    bundle.state = 'exiting';
                    addLog("SIDONTA: Valmis. Siirto varastoon.");
                }
                break;

            case 'exiting':
                bundle.x += MACHINE_CONSTANTS.BUNDLE_TRANSFER_SPEED * delta;
                if (bundle.x > 1100) {
                    keep = false; // Remove from world
                }
                break;
        }

        if (keep) nextBundles.push(bundle);
    });
    bundlesRef.current = nextBundles;

    // 2. Line Physics
    if (lineSpeed > 0 && status !== MachineStatus.ESTOP) {
      visualPosRef.current += (lineSpeed * delta * MACHINE_CONSTANTS.VISUAL_SPEED_MULTIPLIER);
      setVisualTime(visualPosRef.current);

      const consumption = (lineSpeed / 60) * delta; 
      let newLength = coilLength - consumption;
      
      if (newLength <= 0) {
        newLength = 0;
        setStatus(MachineStatus.REFILLING);
        addLog("KELAN VAIHTO: Materiaali loppu");
        setTimeout(() => {
          setCoilLength(MACHINE_CONSTANTS.MAX_COIL_LENGTH);
          setStatus(MachineStatus.STOPPED);
          addLog("KELAN VAIHTO: Valmis");
        }, MACHINE_CONSTANTS.REFILL_TIME_MS);
      }
      setCoilLength(newLength);
      setCoilDiameterPct(0.2 + (0.8 * (newLength / MACHINE_CONSTANTS.MAX_COIL_LENGTH)));

      // Shear
      let newShearPos = shearPosRef.current + (shearDirectionRef.current * lineSpeed * MACHINE_CONSTANTS.SHEAR_CYCLE_SPEED * delta);
      
      if (newShearPos >= 100) {
        shearDirectionRef.current = -1;
        newShearPos = 100;
        isCuttingRef.current = true;
        addLog(`LEIKKAUS: ${(Math.random() * 2000 + 1000).toFixed(0)}mm`);
        
        const target = np01.isActive && np01.weight < MACHINE_CONSTANTS.BUNDLE_MAX_WEIGHT ? 'NP-01' : 'NP-02';
        sheetsRef.current.push({
          id: Math.random().toString(36).substr(2, 9),
          x: 0, 
          y: 0,
          state: 'moving',
          target: target as 'NP-01' | 'NP-02',
          width: 2 
        });
        
        if (target === 'NP-02' && np01.isActive) {
           addLog("NIPUTTAJA TÄYNNÄ: NP-01 -> NP-02");
           setNp01(prev => ({ ...prev, isActive: false }));
           setNp02(prev => ({ ...prev, isActive: true }));
        }
      } else if (newShearPos <= 0) {
        shearDirectionRef.current = 1;
        newShearPos = 0;
        isCuttingRef.current = false;
      }
      shearPosRef.current = newShearPos;

      // Sheets
      const sheetSpeed = (lineSpeed * MACHINE_CONSTANTS.CONVEYOR_SPEED_SCALE * delta);
      const nextSheets: Sheet[] = [];
      
      sheetsRef.current.forEach(sheet => {
        let kept = true;
        if (sheet.state === 'moving') {
            sheet.x += sheetSpeed;
            if (sheet.target === 'NP-01' && sheet.x >= MACHINE_CONSTANTS.NP01_POSITION) {
                sheet.state = 'dropping';
                sheet.x = MACHINE_CONSTANTS.NP01_POSITION; 
            } else if (sheet.target === 'NP-02' && sheet.x >= MACHINE_CONSTANTS.NP02_POSITION) {
                sheet.state = 'dropping';
                sheet.x = MACHINE_CONSTANTS.NP02_POSITION; 
            } else if (sheet.x > 100) kept = false;
        } 
        
        if (sheet.state === 'dropping') {
            sheet.y += MACHINE_CONSTANTS.SHEET_DROP_SPEED * delta;
            // Visual tweak: Floor is much lower in new canvas (approx 100px relative)
            const currentWeight = sheet.target === 'NP-01' ? np01.weight : np02.weight;
            const pileHeight = (currentWeight / MACHINE_CONSTANTS.BUNDLE_MAX_WEIGHT) * 60;
            const floorY = 100 - pileHeight;

            if (sheet.y >= floorY) {
                if (sheet.target === 'NP-01') setNp01(prev => ({ ...prev, weight: prev.weight + 50 }));
                else setNp02(prev => ({ ...prev, weight: prev.weight + 50 }));
                kept = false; 
            }
        }
        if (kept) nextSheets.push(sheet);
      });
      sheetsRef.current = nextSheets;
    }

    reqRef.current = requestAnimationFrame(animate);
  }, [lineSpeed, targetSpeed, status, coilLength, np01, np02, addLog]);

  useEffect(() => {
    reqRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(reqRef.current);
  }, [animate]);

  const handleStart = () => {
    if (status === MachineStatus.REFILLING) return;
    setStatus(MachineStatus.RUNNING);
    addLog("SYSTEM: Start Sequence Initiated");
  };

  const handleStop = () => {
    setStatus(MachineStatus.STOPPED);
    addLog("SYSTEM: Stop Sequence Initiated");
  };

  const handleEStop = () => {
    setStatus(MachineStatus.ESTOP);
    setLineSpeed(0);
    addLog("ALARM: EMERGENCY STOP ACTIVATED");
  };

  const handleRefill = () => {
    if(status === MachineStatus.STOPPED) {
        setStatus(MachineStatus.REFILLING);
        addLog("SYSTEM: Manual Coil Refill Requested");
        setTimeout(() => {
            setCoilLength(MACHINE_CONSTANTS.MAX_COIL_LENGTH);
            setStatus(MachineStatus.STOPPED);
            addLog("SYSTEM: Refill Complete");
        }, 3000);
    }
  }

  const manualCut = () => {
    addLog("OPERATOR: Manual Cut Triggered");
    isCuttingRef.current = true;
    setTimeout(() => isCuttingRef.current = false, 200);
  }

  const transferBundle = (stackerId: 1 | 2) => {
    const setterStacker = stackerId === 1 ? setNp01 : setNp02;
    const stackerState = stackerId === 1 ? np01 : np02;
    
    // Calculate start Y based on pile height (visual top of pile)
    const pileHeight = (stackerState.weight / MACHINE_CONSTANTS.BUNDLE_MAX_WEIGHT) * 60;
    // NP rect starts at Y=310, height 50. Bottom is 360.
    // Pile grows up from 360.
    const startY = 360 - pileHeight;

    if (stackerState.weight > 0) {
      addLog(`OPERATOR: Nippu vapautettu NP-0${stackerId}`);
      bundlesRef.current.push({
          id: Date.now().toString(),
          x: stackerId === 1 ? 770 : 870, // Align with stacker center
          y: startY, 
          width: 70, 
          height: pileHeight,
          weight: stackerState.weight,
          targetScale: stackerId === 1 ? 'VA-01' : 'VA-02',
          state: 'dropping_to_buffer',
          timer: 0
      });
      setterStacker(prev => ({ ...prev, weight: 0, bundles: prev.bundles + 1, isActive: false })); 
    }
  };

  return (
    <div className="w-full h-screen flex flex-col bg-[#C0C0C0] text-black font-sans overflow-hidden border-[6px] border-[#A0A0A0]">
      <div className="fixed inset-0 lcd-overlay z-50 pointer-events-none"></div>

      {/* 1. HEADER BAR */}
      <header className="flex-none h-8 bg-[#000080] text-white flex justify-between items-center px-2 select-none">
        <div className="font-mono font-bold tracking-widest text-sm">
            ASEA STRÖMBERG :: LINE 2 CONTROL :: TERMINAL 04
        </div>
        <div className="flex items-center gap-4">
            <span className="font-mono text-sm">{currentTime.toLocaleTimeString('fi-FI')}</span>
            <div className="flex gap-1">
                <div className="w-5 h-5 bg-[#C0C0C0] text-black text-xs flex items-center justify-center border border-white shadow-sm font-bold cursor-pointer">_</div>
                <div className="w-5 h-5 bg-[#C0C0C0] text-black text-xs flex items-center justify-center border border-white shadow-sm font-bold cursor-pointer">X</div>
            </div>
        </div>
      </header>

      {/* 2. STATUS & ALARM BAR */}
      <div className="flex-none h-18 bg-[#C0C0C0] border-b-2 border-gray-500 p-2 flex items-center gap-6 shadow-sm z-10">
        {/* Scada Inputs */}
        <ScadaDisplay label="MODE" value={status === MachineStatus.RUNNING ? 'RUN' : 'STOP'} color="green" />
        <ScadaDisplay label="LINE SPEED (m/min)" value={lineSpeed.toFixed(0)} color="green" />
        <ScadaDisplay label="THICKNESS (mm)" value={thickness.toFixed(2)} color="yellow" />
        <ScadaDisplay label="ACTIVE ALARMS" value={status === MachineStatus.ESTOP ? 'E-STOP' : 'NONE'} color={status === MachineStatus.ESTOP ? 'red' : 'green'} width="w-48" />

        <div className="flex-1" />

        {/* E-STOP BUTTON */}
        <button 
            onClick={handleEStop}
            className={`
                h-12 px-6 border-4 font-bold text-white text-center leading-tight shadow-xl active:translate-y-1 active:shadow-none
                ${status === MachineStatus.ESTOP ? 'bg-red-800 border-red-900 animate-pulse' : 'bg-[#D32F2F] border-[#B71C1C]'}
            `}
        >
            EMERG<br/>STOP
        </button>
      </div>

      {/* 3. MAIN PROCESS AREA */}
      <div className="flex-1 bg-[#606060] relative overflow-hidden flex items-center justify-center p-4">
         
         {/* Labels */}
         <div className="absolute top-2 left-2 flex gap-4">
            <span className="bg-black text-[#FFFF00] px-1 font-mono text-xs">INFEED ZONE</span>
            <span className="bg-black text-[#FFFF00] px-1 font-mono text-xs translate-x-96">PROCESS ZONE</span>
            <span className="bg-black text-[#FFFF00] px-1 font-mono text-xs right-2 absolute">LOGISTICS ZONE</span>
         </div>

         <MachineCanvas 
            isRunning={lineSpeed > 0 && status !== MachineStatus.ESTOP}
            uncoilerDiameter={coilDiameterPct}
            shearPos={shearPosRef.current}
            isCutting={isCuttingRef.current}
            sheets={sheetsRef.current}
            bundles={bundlesRef.current}
            np01Height={(np01.weight / MACHINE_CONSTANTS.BUNDLE_MAX_WEIGHT) * 60}
            np02Height={(np02.weight / MACHINE_CONSTANTS.BUNDLE_MAX_WEIGHT) * 60}
            globalTime={visualTime}
            scale1Active={scale1.isStrapping}
            scale2Active={scale2.isStrapping}
          />

          {/* OVERLAY: PRODUCTION QUEUE TABLE */}
          <div className="absolute left-4 bottom-4 w-96 shadow-2xl border-2 border-white">
              <div className="bg-[#000080] text-white font-bold text-xs px-2 py-1 flex justify-between">
                  <span>TUOTANTOJONO (JÄRJESTELMÄ)</span>
                  <span>[DB-50]</span>
              </div>
              <table className="w-full text-[10px] font-mono bg-white border-collapse">
                  <thead>
                      <tr className="bg-[#E0E0E0] border-b border-gray-400">
                          <th className="text-left px-1 py-0.5 border-r border-gray-300">Tila</th>
                          <th className="text-left px-1 py-0.5 border-r border-gray-300">Nro</th>
                          <th className="text-center px-1 py-0.5 border-r border-gray-300">Levyt</th>
                          <th className="text-right px-1 py-0.5 border-r border-gray-300">Paino</th>
                          <th className="text-left px-1 py-0.5">Asiakas</th>
                      </tr>
                  </thead>
                  <tbody>
                      {PRODUCTION_QUEUE.map((row, i) => (
                          <tr key={i} className={`${i % 2 === 0 ? 'bg-white' : 'bg-[#F5F5F5]'} border-b border-gray-200`}>
                              <td className="px-1 py-0.5 border-r border-gray-200 font-bold">{row.tila}</td>
                              <td className="px-1 py-0.5 border-r border-gray-200">{row.nro}</td>
                              <td className="px-1 py-0.5 border-r border-gray-200 text-center">{row.levyt}</td>
                              <td className="px-1 py-0.5 border-r border-gray-200 text-right">{row.paino}</td>
                              <td className="px-1 py-0.5">{row.asiakas}</td>
                          </tr>
                      ))}
                  </tbody>
              </table>
          </div>
          
          {/* Stacker Overlay Controls (Invisible but clickable or overlaid near stackers) */}
          <div className="absolute right-32 bottom-20 flex gap-4">
             <div className="flex flex-col gap-1">
                <button onClick={() => transferBundle(1)} disabled={np01.weight === 0} className="bg-gray-700 text-white text-xs border border-white px-2 hover:bg-gray-600">MANUAL RELEASE NP-01</button>
                <div className="bg-black text-green-500 font-mono text-xs px-1 text-center">{np01.weight} kg</div>
             </div>
             <div className="flex flex-col gap-1">
                <button onClick={() => transferBundle(2)} disabled={np02.weight === 0} className="bg-gray-700 text-white text-xs border border-white px-2 hover:bg-gray-600">MANUAL RELEASE NP-02</button>
                <div className="bg-black text-green-500 font-mono text-xs px-1 text-center">{np02.weight} kg</div>
             </div>
          </div>
      </div>

      {/* 4. BOTTOM CONTROL PANEL */}
      <div className="flex-none h-48 bg-[#C0C0C0] border-t-4 border-white flex p-1 gap-1">
          
          {/* LEFT: COMMANDS */}
          <BevelPanel title="OPERATOR COMMANDS" className="w-1/2" headerColor="bg-[#C0C0C0]">
              <div className="grid grid-cols-2 gap-2 p-2 h-full">
                 <RetroButton label="START FEED" onClick={handleStart} color="green" active={status === MachineStatus.RUNNING} className="h-12 text-sm border-2" />
                 <RetroButton label="STOP FEED" onClick={handleStop} color="gray" active={status === MachineStatus.STOPPED} className="h-12 text-sm border-2" />
                 
                 <RetroButton label="REQ COIL REFILL" onClick={handleRefill} className="h-10 text-xs border-2" />
                 <RetroButton label="MANUAL CUT" onClick={manualCut} className="h-10 text-xs border-2" />
                 
                 <div className="col-span-2 bg-[#B0B0B0] border border-gray-500 flex items-center justify-center inset-shadow h-6">
                    <span className="font-mono text-gray-700 text-xs animate-pulse">{status === MachineStatus.RUNNING ? 'FEEDING STRIP...' : 'ODOTTAA NIPPUA...'}</span>
                 </div>
                 
                 <div className="col-span-2 mt-auto">
                    <div className="flex justify-between text-xs font-bold mb-0.5">
                        <span>SPEED SETPOINT</span>
                        <span>{targetSpeed} m/min</span>
                    </div>
                    <input 
                        type="range" min="0" max="400" value={targetSpeed} onChange={(e) => setTargetSpeed(Number(e.target.value))}
                        className="w-full h-3 bg-gray-700 appearance-none border-b border-r border-white border-t border-l border-black"
                    />
                 </div>
              </div>
          </BevelPanel>

          {/* RIGHT: LOGS */}
          <BevelPanel title="SYSTEM LOG (FIN/SFI)" className="w-1/2 h-full" headerColor="bg-[#C0C0C0]">
              <div className="flex-1 min-h-0 bg-white border-2 border-gray-500 p-2 overflow-y-auto font-mono text-xs leading-tight inset-shadow">
                  {/* Log Header info */}
                  <div className="border-b border-black mb-1 pb-1 text-right text-[10px] text-gray-500">COM1: 9600,8,N,1</div>
                  
                  {logs.map((log) => (
                      <div key={log.id} className="mb-0.5">
                          <span className="text-gray-600 mr-2">{log.timestamp}</span>
                          <span className={`${log.message.includes("ALARM") ? 'text-red-600 font-bold' : log.message.includes("SYSTEM") ? 'text-gray-800' : 'text-blue-800 font-bold'}`}>
                              {log.message}
                          </span>
                      </div>
                  ))}
                  <div ref={logEndRef} />
              </div>
          </BevelPanel>
      </div>

      {/* 5. FOOTER STATUS */}
      <div className="flex-none h-6 bg-[#A0A0A0] border-t border-gray-500 flex items-center px-2 text-[10px] font-mono justify-between text-gray-800">
          <div className="flex gap-4">
              <span>DRIVE A: [OK]</span>
              <span>DRIVE B: [OK]</span>
          </div>
          <div className="flex gap-4">
              <span>HYDRAULICS: [140 BAR]</span>
              <span>PLC CYCLE: 12ms</span>
          </div>
      </div>

    </div>
  );
};

export default App;
```

### 9. index.tsx
```typescript
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```