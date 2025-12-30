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