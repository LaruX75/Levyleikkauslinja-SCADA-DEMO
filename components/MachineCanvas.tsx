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