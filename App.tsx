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