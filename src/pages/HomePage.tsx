import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Cpu,
  Eye,
  Layers,
  Power,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { IndustrialMotorScene, type CameraPreset, type ComponentId } from '../components/three/IndustrialMotorScene';
import { MOTOR_COMPONENTS } from '../data/hardwareSpecs';
import type { AppPage, OperatingMode, SystemStateSnapshot } from '../types/motorguard';

interface HomePageProps {
  mode: OperatingMode;
  state: SystemStateSnapshot;
  relayOn: boolean;
  onToggleRelay: () => void;
  onNavigate: (page: AppPage) => void;
}

const OVERVIEW_PILLARS = [
  {
    icon: Activity,
    title: 'Multi-Sensor Monitoring',
    desc: 'Synchronized telemetry across three ESP32 nodes capturing 3-axis vibration, ambient climate, gas/smoke ADC shifts, flame, and motion.',
  },
  {
    icon: Eye,
    title: 'Gemini Vision AI',
    desc: 'Correlates OV2640 inspection imagery with structured telemetry to flag fin dust, vent occlusion, and mounting-foot anomalies.',
  },
  {
    icon: Cpu,
    title: 'Real-Time Diagnostics',
    desc: 'Distinguishes verified measurements from unconfirmed visual hypotheses with transparent sensor health and fault-recovery tracking.',
  },
  {
    icon: ShieldAlert,
    title: 'Intelligent Alerts',
    desc: 'Threshold monitoring on vibration RMS, MQ-2 baseline drift, and IR flame presence with opto-isolated low-voltage relay actuation.',
  },
  {
    icon: TrendingUp,
    title: 'Historical Analytics',
    desc: 'Period-over-period trends, alert cadence tracking, and auditable inspection logs with one-click CSV and print reporting.',
  },
];

export function HomePage({ mode, state, relayOn, onToggleRelay, onNavigate }: HomePageProps) {
  const [selectedComponent, setSelectedComponent] = useState<ComponentId | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [exploded, setExploded] = useState(false);

  const selectedSpec = MOTOR_COMPONENTS.find((c) => c.id === selectedComponent) ?? null;

  const triggerView = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  };

  return (
    <div className="space-y-12 pb-16">
      {/* FULL-SCREEN INDUSTRIAL HERO ENVIRONMENT */}
      <section className="relative min-h-[760px] w-full overflow-hidden border-b border-slate-800/80 bg-[#0b0e14]">
        {/* Interactive 3D Factory Viewport */}
        <div className="absolute inset-0">
          <IndustrialMotorScene
            motorRunning={relayOn}
            vibrationLevel={state.mpu6050.vibRms ?? 0.7}
            selectedComponent={selectedComponent}
            onSelectComponent={setSelectedComponent}
            explodedAmount={exploded ? 1 : 0}
            showSensorMarkers={false}
            cameraPreset={cameraPreset}
            presetTrigger={presetTrigger}
          />
        </div>

        {/* Directional readability scrim on left edge only (does not block motor center) */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-full max-w-2xl bg-gradient-to-r from-[#0b0e14]/92 via-[#0b0e14]/65 to-transparent" />

        {/* Hero Typography & Actions (Left Column) */}
        <div className="pointer-events-none relative z-10 mx-auto flex h-full min-h-[760px] max-w-[1440px] flex-col justify-between px-6 py-10 lg:px-10">
          <div className="pointer-events-auto max-w-xl pt-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-cyan-400">
              <span>MOTORGUARD 360</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">Three-Node ESP32 Industrial Prototype</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">
                {mode === 'demo' ? 'Simulation Active' : 'Hardware Link'}
              </span>
            </div>

            <h1 className="mt-4 text-balance text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Intelligent Motor Monitoring. Smarter Industrial Decisions.
            </h1>

            <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-300">
              An AI-powered industrial monitoring platform combining multi-sensor intelligence,
              computer vision, and predictive diagnostic insights.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('monitoring')}
                className="inline-flex items-center gap-2 rounded-md bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0"
              >
                <span>Explore Monitoring</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('architecture')}
                className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#111622]/95 px-5 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
              >
                <span>Explore Technology</span>
              </button>
            </div>

            {/* Compact Live Telemetry Strip anchored cleanly below CTAs */}
            <div className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-slate-800/90 pt-5">
              <div>
                <div className="text-xs text-slate-400">Vibration RMS</div>
                <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                  {state.mpu6050.vibRms !== null ? `${state.mpu6050.vibRms.toFixed(2)} m/s²` : 'N/A'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Ambient Air</div>
                <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                  {state.dht11.ambientTempC !== null ? `${state.dht11.ambientTempC.toFixed(1)} °C` : 'N/A'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Relay Command</div>
                <div className="mt-1 font-mono text-lg font-semibold text-cyan-400 tabular-nums">
                  {relayOn ? 'ON (Sim)' : 'OFF'}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Interactive 3D Viewport Control Dock */}
          <div className="pointer-events-auto flex flex-wrap items-end justify-between gap-4 pt-6">
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-700/80 bg-[#111622]/95 p-1.5">
              <button
                type="button"
                onClick={onToggleRelay}
                className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  relayOn
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>{relayOn ? 'Command Motor OFF' : 'Command Motor ON'}</span>
              </button>

              <div className="h-5 w-px bg-slate-800" />

              <button
                type="button"
                onClick={() => setExploded((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  exploded
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{exploded ? 'Assemble' : 'Exploded View'}</span>
              </button>

              <div className="h-5 w-px bg-slate-800" />

              {(['isometric', 'front', 'side'] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => triggerView(view)}
                  className={`rounded-md px-3 py-2 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    cameraPreset === view
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                  }`}
                >
                  {view}
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setSelectedComponent(null);
                  setExploded(false);
                  triggerView('reset');
                }}
                title="Reset Camera"
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-2 text-xs text-slate-400 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <div className="rounded-md border border-slate-800 bg-[#111622]/95 px-3.5 py-2 text-xs text-slate-400">
              {relayOn
                ? 'Simulation: Relay commanded ON (no physical encoder feedback attached)'
                : 'Drag to orbit · Scroll to zoom · Click any motor assembly to inspect'}
            </div>
          </div>
        </div>

        {/* Selected Component Engineering Drawer (Appears only when user clicks a 3D motor part) */}
        {selectedSpec && (
          <div className="absolute top-6 right-6 z-20 w-80 rounded-lg border border-cyan-500/40 bg-[#111622]/95 p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-cyan-400">{selectedSpec.category} Assembly</div>
                <h3 className="mt-1 text-base font-semibold text-white">{selectedSpec.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComponent(null)}
                className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Close
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-300">{selectedSpec.functionDesc}</p>
            <div className="mt-3 border-t border-slate-800 pt-3">
              <div className="text-xs font-medium text-slate-400">Monitoring Relevance</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {selectedSpec.monitoringRelevance}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => onNavigate('motor-lab')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                Open Full 3D Motor Lab →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* CONCISE SYSTEM OVERVIEW */}
      <section className="mx-auto max-w-[1440px] px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-800/80 pb-6 md:flex-row md:items-end">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Integrated Five-Pillar Diagnostic Architecture
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
              Built around three distributed ESP32 microcontrollers, an OV2640 inspection camera,
              and server-side Gemini Vision reasoning.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('specs')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap shrink-0"
          >
            <span>View Technical Specifications</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {OVERVIEW_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="panel-surface flex flex-col justify-between rounded-lg p-5 transition-colors hover:border-cyan-500/35"
              >
                <div>
                  <Icon className="h-5 w-5 text-cyan-400" />
                  <h3 className="mt-4 text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
