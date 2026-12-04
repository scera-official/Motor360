import { useState } from 'react';
import {
  Eye,
  EyeOff,
  Info,
  Layers,
  Power,
  Radio,
  RotateCcw,
} from 'lucide-react';
import {
  IndustrialMotorScene,
  type CameraPreset,
  type ComponentId,
  type SensorMarkerId,
} from '../components/three/IndustrialMotorScene';
import { MOTOR_COMPONENTS } from '../data/hardwareSpecs';

interface MotorLabPageProps {
  relayOn: boolean;
  onToggleRelay: () => void;
  vibrationLevel: number;
}

const SENSOR_MARKER_INFO: Record<
  SensorMarkerId,
  { title: string; board: string; placement: string; note: string }
> = {
  mpu6050: {
    title: 'MPU6050 6-Axis Accelerometer',
    board: 'Board 1 (ESP32-S3 · I2C 0x68)',
    placement: 'Rigidly mounted directly to the upper stator housing rib.',
    note: 'Captures structural X/Y/Z acceleration and scalar RMS vibration.',
  },
  dht11: {
    title: 'DHT11 Ambient Temp & Humidity',
    board: 'Board 1 (ESP32-S3 · GPIO 4)',
    placement: 'Positioned on an isolated ambient mast adjacent to the motor bench.',
    note: 'Measures surrounding air temperature and humidity—NOT motor casing surface temperature.',
  },
  ov2640: {
    title: 'OV2640 Inspection Camera',
    board: 'Board 2 (ESP32-S3-CAM · DVP)',
    placement: 'Fixed bench tripod angled 45° toward cooling fins, terminal box, and rear fan shroud.',
    note: 'Streams on-demand JPEG inspection frames for Gemini Vision assessment.',
  },
  'mq2-node': {
    title: 'MQ-2 / IR Flame / PIR Hazard Pod',
    board: 'Board 3 (ESP32 DevKit V1)',
    placement: 'Positioned beside the motor bedplate monitoring ambient air & test-cell perimeter.',
    note: 'Detects uncalibrated smoke/gas ADC shifts, 760–1100 nm flame IR, and personnel proximity.',
  },
};

export function MotorLabPage({ relayOn, onToggleRelay, vibrationLevel }: MotorLabPageProps) {
  const [selectedComponent, setSelectedComponent] = useState<ComponentId | null>('housing');
  const [selectedSensor, setSelectedSensor] = useState<SensorMarkerId | null>(null);
  const [explodedAmount, setExplodedAmount] = useState<number>(0);
  const [hiddenComponents, setHiddenComponents] = useState<Partial<Record<ComponentId, boolean>>>({});
  const [showSensorMarkers, setShowSensorMarkers] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric');
  const [presetTrigger, setPresetTrigger] = useState<number>(0);

  const isExploded = explodedAmount > 0.05;

  const toggleExplodedView = () => {
    setExplodedAmount((prev) => (prev > 0.5 ? 0 : 1));
  };

  const toggleVisibility = (id: ComponentId) => {
    setHiddenComponents((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelectComponent = (id: ComponentId | null) => {
    setSelectedComponent(id);
    if (id) setSelectedSensor(null);
  };

  const handleSelectSensor = (id: SensorMarkerId | null) => {
    setSelectedSensor(id);
    if (id) setSelectedComponent(null);
  };

  const triggerPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  };

  const activeSpec = MOTOR_COMPONENTS.find((c) => c.id === selectedComponent) ?? null;
  const activeSensor = selectedSensor ? SENSOR_MARKER_INFO[selectedSensor] : null;

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-6 lg:px-10">
      {/* Lab Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Interactive 3D Motor Lab
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Inspect internal stator windings, squirrel-cage rotor, rolling bearings, and verified ESP32 sensor placements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleExplodedView}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isExploded
                ? 'bg-cyan-500 text-slate-950'
                : 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>{isExploded ? 'Assemble Motor' : 'Exploded View'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleRelay}
            className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              relayOn
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-[#151c2c] text-slate-200 hover:border-slate-600'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            <span>{relayOn ? 'Stop Motor Sim' : 'Spin Motor Sim'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSensorMarkers((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showSensorMarkers
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-700 bg-[#151c2c] text-slate-400'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Sensor Nodes</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Unobstructed 3D Viewport + Structured Engineering Inspector */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* 3D Canvas Stage (8 columns) */}
        <div className="lg:col-span-8">
          <div className="relative h-[560px] w-full overflow-hidden rounded-lg border border-slate-800 bg-[#0b0e14]">
            <IndustrialMotorScene
              motorRunning={relayOn}
              vibrationLevel={vibrationLevel}
              selectedComponent={selectedComponent}
              onSelectComponent={handleSelectComponent}
              selectedSensorMarker={selectedSensor}
              onSelectSensorMarker={handleSelectSensor}
              explodedAmount={explodedAmount}
              hiddenComponents={hiddenComponents}
              showSensorMarkers={showSensorMarkers}
              cameraPreset={cameraPreset}
              presetTrigger={presetTrigger}
            />

            {/* Compact Bottom Viewport Dock */}
            <div className="absolute bottom-4 left-1/2 flex w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700/80 bg-[#111622]/95 px-4 py-2.5">
              <div className="flex items-center gap-3">
                <label htmlFor="explode-range" className="text-xs font-medium text-slate-300 whitespace-nowrap">
                  Explode Axis
                </label>
                <input
                  id="explode-range"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(explodedAmount * 100)}
                  onChange={(e) => setExplodedAmount(Number(e.target.value) / 100)}
                  className="h-1.5 w-28 accent-cyan-400 sm:w-36"
                />
                <span className="w-9 font-mono text-xs text-cyan-300 tabular-nums">
                  {Math.round(explodedAmount * 100)}%
                </span>
              </div>

              <div className="flex items-center gap-1">
                {(['isometric', 'front', 'side'] as const).map((view) => (
                  <button
                    key={view}
                    type="button"
                    onClick={() => triggerPreset(view)}
                    className={`rounded px-2.5 py-1 text-xs font-medium capitalize ${
                      cameraPreset === view
                        ? 'bg-slate-800 text-cyan-300'
                        : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
                    }`}
                  >
                    {view}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setHiddenComponents({});
                    setExplodedAmount(0);
                    triggerPreset('reset');
                  }}
                  className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>

          {/* Component Visibility & Hotspot Bar below viewport */}
          <div className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
            {MOTOR_COMPONENTS.map((comp) => {
              const isSel = selectedComponent === comp.id;
              const isHidden = Boolean(hiddenComponents[comp.id]);
              return (
                <div
                  key={comp.id}
                  className={`flex items-center justify-between rounded-md border px-2.5 py-2 transition-colors ${
                    isSel
                      ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                      : 'border-slate-800 bg-[#111622] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectComponent(comp.id)}
                    className="truncate text-left text-xs font-medium"
                  >
                    {comp.name.split(' ')[0]} {comp.id === 'cooling-fins' ? 'Fins' : comp.id === 'fan-cover' ? 'Cover' : comp.id === 'terminal-box' ? 'Box' : comp.id === 'mounting-base' ? 'Base' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleVisibility(comp.id)}
                    title={isHidden ? 'Show component' : 'Hide component'}
                    className="ml-1.5 text-slate-400 hover:text-white"
                  >
                    {isHidden ? <EyeOff className="h-3.5 w-3.5 text-slate-500" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Engineering Inspector Panel (4 columns) */}
        <div className="lg:col-span-4 space-y-4">
          {activeSpec ? (
            <div className="panel-surface rounded-lg p-5">
              <div className="text-xs font-medium text-cyan-400">{activeSpec.category} Component</div>
              <h2 className="mt-1 text-lg font-semibold text-white">{activeSpec.name}</h2>

              <div className="mt-4 space-y-4 text-xs leading-relaxed">
                <div>
                  <div className="font-semibold text-slate-200">Engineering Function</div>
                  <p className="mt-1 text-slate-400">{activeSpec.functionDesc}</p>
                </div>

                <div className="border-t border-slate-800 pt-3">
                  <div className="font-semibold text-slate-200">Monitoring Relevance</div>
                  <p className="mt-1 text-slate-400">{activeSpec.monitoringRelevance}</p>
                </div>

                <div className="border-t border-slate-800 pt-3">
                  <div className="font-semibold text-slate-200">Inspection Considerations</div>
                  <ul className="mt-1.5 space-y-1.5 text-slate-400">
                    {activeSpec.inspectionConsiderations.map((c) => (
                      <li key={c} className="flex items-start gap-2">
                        <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-cyan-400" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-slate-800 pt-3">
                  <div className="font-semibold text-slate-200">Associated Prototype Sensors</div>
                  <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-cyan-300">
                    {activeSpec.associatedSensors.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>

                {activeSpec.sensorDisclaimer && (
                  <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <Info className="h-3.5 w-3.5 shrink-0" />
                      <span>Instrumentation Boundary</span>
                    </div>
                    <p className="mt-1 text-amber-200/90">{activeSpec.sensorDisclaimer}</p>
                  </div>
                )}
              </div>
            </div>
          ) : activeSensor ? (
            <div className="panel-surface rounded-lg p-5">
              <div className="text-xs font-medium text-cyan-400">Prototype Sensor Node</div>
              <h2 className="mt-1 text-lg font-semibold text-white">{activeSensor.title}</h2>
              <div className="mt-1 font-mono text-xs text-slate-400">{activeSensor.board}</div>

              <div className="mt-4 space-y-3 text-xs leading-relaxed">
                <div>
                  <div className="font-semibold text-slate-200">Physical Placement</div>
                  <p className="mt-1 text-slate-400">{activeSensor.placement}</p>
                </div>
                <div className="border-t border-slate-800 pt-3">
                  <div className="font-semibold text-slate-200">Measurement Scope</div>
                  <p className="mt-1 text-slate-400">{activeSensor.note}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="panel-surface rounded-lg p-5 text-xs text-slate-400">
              Click any motor assembly or sensor node in the 3D scene to inspect its engineering specifications.
            </div>
          )}

          {/* Sensor Hotspots Quick Select */}
          <div className="panel-surface rounded-lg p-4">
            <div className="text-xs font-semibold text-slate-200">Sensor Placement Markers</div>
            <p className="mt-1 text-[11px] text-slate-400">
              No direct motor surface temperature sensor is installed on this prototype.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(Object.keys(SENSOR_MARKER_INFO) as SensorMarkerId[]).map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => handleSelectSensor(sid)}
                  className={`rounded border px-2.5 py-2 text-left text-xs transition-colors ${
                    selectedSensor === sid
                      ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                      : 'border-slate-800 bg-[#0b0e14] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {SENSOR_MARKER_INFO[sid].title.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
