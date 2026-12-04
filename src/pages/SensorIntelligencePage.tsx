import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import type { SensorHealthState, SystemStateSnapshot } from '../types/motorguard';

interface SensorIntelligencePageProps {
  state: SystemStateSnapshot;
}

interface SensorProfile {
  id: string;
  name: string;
  board: string;
  comm: string;
  measurement: string;
  unit: string;
  purpose: string;
  role: string;
}

const SENSOR_PROFILES: SensorProfile[] = [
  {
    id: 'mpu6050',
    name: 'MPU6050 6-Axis IMU',
    board: 'Board 1 (ESP32-S3)',
    comm: 'I2C (400 kHz, 0x68)',
    measurement: '3-Axis Acceleration & Vibration RMS',
    unit: 'm/s² (RMS & X/Y/Z)',
    purpose: 'Captures mechanical vibration oscillations transmitted from the motor stator housing.',
    role: 'Primary vibration anomaly detector; provides scalar RMS and axis breakdown without claiming FFT bearing fault ID.',
  },
  {
    id: 'bmp280',
    name: 'BMP280 Barometric Sensor',
    board: 'Board 1 (ESP32-S3)',
    comm: 'I2C (400 kHz, 0x76)',
    measurement: 'Atmospheric Pressure & Sensor Temp',
    unit: 'hPa / °C (PCB air)',
    purpose: 'Tracks local barometric pressure and onboard silicon temperature reference.',
    role: 'Environmental baseline context; explicitly not a motor stator surface temperature measurement.',
  },
  {
    id: 'dht11',
    name: 'DHT11 Ambient Temp & Humidity',
    board: 'Board 1 (ESP32-S3)',
    comm: 'Single-Wire Digital (GPIO 4)',
    measurement: 'Ambient Air Temperature & Relative Humidity',
    unit: '°C / %RH',
    purpose: 'Monitors surrounding ambient air temperature and moisture levels in the motor room.',
    role: 'Cooling-air baseline context and condensation risk awareness around electrical enclosures.',
  },
  {
    id: 'mq2',
    name: 'MQ-2 Gas & Smoke Sensor',
    board: 'Board 3 (ESP32 DevKit V1)',
    comm: '12-bit ADC1_CH6 (GPIO 34)',
    measurement: 'Uncalibrated Raw ADC Voltage Response',
    unit: 'ADC counts (0–4095)',
    purpose: 'Detects shifts in airborne smoke, hydrocarbon vapor, or thermal insulation off-gassing.',
    role: 'Early uncalibrated hazard shift alert after 120s SnO2 heater warm-up; not calibrated gas ppm.',
  },
  {
    id: 'flame',
    name: 'IR Flame Sensor Module',
    board: 'Board 3 (ESP32 DevKit V1)',
    comm: 'Digital Input (GPIO 27)',
    measurement: 'Infrared Flame Spectral Presence',
    unit: 'Boolean (Clear / Detected)',
    purpose: 'Detects 760–1100 nm infrared signatures indicative of open flame or severe arcing near the rig.',
    role: 'Fast optical safety interlock trigger for emergency test-bench shutdown alerts.',
  },
  {
    id: 'pir',
    name: 'HC-SR501 PIR Motion Sensor',
    board: 'Board 3 (ESP32 DevKit V1)',
    comm: 'Digital Input (GPIO 26)',
    measurement: 'Passive Infrared Motion Detection',
    unit: 'Boolean Motion Event',
    purpose: 'Detects human approach or movement within the motor test-bench perimeter.',
    role: 'Test-cell safety awareness and operator presence logging during motor runs.',
  },
  {
    id: 'camera',
    name: 'OV2640 Inspection Camera',
    board: 'Board 2 (ESP32-S3-CAM)',
    comm: '8-bit Parallel DVP + PSRAM',
    measurement: 'Visual Motor Inspection Frames',
    unit: 'JPEG Image Frame',
    purpose: 'Captures high-resolution frames of cooling fins, fan shroud, shaft coupling, and terminal box.',
    role: 'Supplies visual context for Gemini Vision AI diagnostics and audit report archiving.',
  },
];

function SensorIllustration({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 120 72" className="h-16 w-28 shrink-0 rounded border border-slate-800 bg-[#0b0e14]" aria-hidden="true">
      <rect x="14" y="12" width="92" height="48" rx="4" fill="#132238" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="1.5" />
      {id === 'mpu6050' && (
        <>
          <rect x="44" y="24" width="24" height="24" rx="2" fill="#0f172a" stroke="#94a3b8" />
          <path d="M22 36h14M82 36h16M56 16v8M56 48v8" stroke="#22d3ee" strokeWidth="1.5" />
          <circle cx="56" cy="36" r="4" fill="#22d3ee" />
        </>
      )}
      {id === 'bmp280' && (
        <>
          <rect x="46" y="24" width="28" height="24" rx="2" fill="#cbd5e1" />
          <circle cx="60" cy="36" r="3" fill="#0f172a" />
          <circle cx="24" cy="24" r="3" fill="#eab308" />
          <circle cx="24" cy="48" r="3" fill="#eab308" />
        </>
      )}
      {id === 'dht11' && (
        <>
          <rect x="36" y="16" width="48" height="36" rx="3" fill="#0284c7" />
          <path d="M44 22h32M44 28h32M44 34h32M44 40h32" stroke="#0c4a6e" strokeWidth="2.5" />
          <path d="M46 52v10M56 52v10M66 52v10" stroke="#cbd5e1" strokeWidth="2" />
        </>
      )}
      {id === 'mq2' && (
        <>
          <circle cx="60" cy="36" r="18" fill="#475569" stroke="#94a3b8" strokeWidth="2" />
          <circle cx="60" cy="36" r="12" fill="#94a3b8" fillOpacity="0.35" stroke="#f59e0b" strokeDasharray="3 2" />
          <circle cx="60" cy="36" r="4" fill="#f59e0b" />
        </>
      )}
      {id === 'flame' && (
        <>
          <circle cx="34" cy="36" r="10" fill="#0f172a" stroke="#ef4444" strokeWidth="1.5" />
          <circle cx="34" cy="36" r="4" fill="#ef4444" />
          <rect x="54" y="24" width="38" height="24" rx="2" fill="#1e293b" stroke="#64748b" />
        </>
      )}
      {id === 'pir' && (
        <>
          <circle cx="60" cy="36" r="19" fill="#e2e8f0" fillOpacity="0.88" stroke="#64748b" />
          <path d="M45 36c5-9 25-9 30 0M45 36c5 9 25 9 30 0" stroke="#94a3b8" fill="none" />
        </>
      )}
      {id === 'camera' && (
        <>
          <rect x="28" y="28" width="24" height="16" fill="#92400e" />
          <rect x="52" y="18" width="36" height="36" rx="3" fill="#0f172a" stroke="#38bdf8" />
          <circle cx="70" cy="36" r="10" fill="#0284c7" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="70" cy="36" r="4" fill="#38bdf8" />
        </>
      )}
    </svg>
  );
}

function getSensorHealth(id: string, state: SystemStateSnapshot): SensorHealthState {
  switch (id) {
    case 'mpu6050':
      return state.mpu6050.health;
    case 'bmp280':
      return state.bmp280.health;
    case 'dht11':
      return state.dht11.health;
    case 'mq2':
      return state.mq2.health;
    case 'flame':
      return state.flame.health;
    case 'pir':
      return state.pir.health;
    case 'camera':
      return state.camera.health;
    default:
      return 'Initializing';
  }
}

function healthColor(h: SensorHealthState): string {
  switch (h) {
    case 'Operational':
      return 'text-emerald-400';
    case 'Warming Up':
    case 'Initializing':
    case 'Recovering':
      return 'text-amber-400';
    case 'Attention Required':
    case 'Data Unavailable':
      return 'text-rose-400';
  }
}

export function SensorIntelligencePage({ state }: SensorIntelligencePageProps) {
  const [filterHealth, setFilterHealth] = useState<'ALL' | SensorHealthState>('ALL');

  const statesSummary: SensorHealthState[] = [
    'Operational',
    'Initializing',
    'Warming Up',
    'Attention Required',
    'Data Unavailable',
    'Recovering',
  ];

  const counts = statesSummary.reduce<Record<string, number>>((acc, s) => {
    acc[s] = SENSOR_PROFILES.filter((p) => getSensorHealth(p.id, state) === s).length;
    return acc;
  }, {});

  const visibleSensors =
    filterHealth === 'ALL'
      ? SENSOR_PROFILES
      : SENSOR_PROFILES.filter((p) => getSensorHealth(p.id, state) === filterHealth);

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-6 py-8 lg:px-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Sensor Intelligence & Health Matrix
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Hardware instrumentation profiles, verified communication buses, and isolated sensor fault diagnostics.
          </p>
        </div>

        {/* Health Filter */}
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-800 bg-[#111622] p-1">
          <button
            type="button"
            onClick={() => setFilterHealth('ALL')}
            className={`rounded px-2.5 py-1 text-xs font-medium ${
              filterHealth === 'ALL' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            All (7)
          </button>
          {statesSummary.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterHealth(st)}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                filterHealth === st ? 'bg-slate-800 text-cyan-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              {st} ({counts[st]})
            </button>
          ))}
        </div>
      </div>

      {/* Sensor Cards Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {visibleSensors.map((sensor) => {
          const health = getSensorHealth(sensor.id, state);
          return (
            <div key={sensor.id} className="panel-surface rounded-lg p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <SensorIllustration id={sensor.id} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-white">{sensor.name}</h2>
                    <span className={`text-xs font-semibold whitespace-nowrap ${healthColor(health)}`}>
                      {health}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>{sensor.board}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-cyan-300">{sensor.comm}</span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{sensor.purpose}</p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 border-t border-slate-800/80 pt-3 text-xs sm:grid-cols-2">
                <div>
                  <div className="text-slate-500">Measurement & Unit</div>
                  <div className="mt-0.5 font-medium text-slate-200">{sensor.measurement}</div>
                  <div className="font-mono text-[11px] text-slate-400">{sensor.unit}</div>
                </div>
                <div>
                  <div className="text-slate-500">Monitoring Role</div>
                  <div className="mt-0.5 text-slate-300">{sensor.role}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dedicated Sensor Diagnostics Section (separated from main dashboard) */}
      <section className="panel-surface rounded-lg p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-white">Sensor Diagnostics & Recovery Log</h2>
            <p className="text-xs text-slate-400">
              Detailed communication integrity, consecutive fault counters, and corrective actions. Unavailable sensors never display fabricated values.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" /> Operational
            </span>
            <span className="inline-flex items-center gap-1 text-amber-400">
              <Clock className="h-3.5 w-3.5" /> Warming / Recovering
            </span>
            <span className="inline-flex items-center gap-1 text-rose-400">
              <AlertTriangle className="h-3.5 w-3.5" /> Fault / Unavailable
            </span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Sensor</th>
                <th className="py-2.5 pr-4 font-medium">Health State</th>
                <th className="py-2.5 pr-4 font-medium">Last Valid Reading</th>
                <th className="py-2.5 pr-4 font-medium">Last Comm</th>
                <th className="py-2.5 pr-4 font-medium text-right">Failures</th>
                <th className="py-2.5 pr-4 font-medium">Fault Category</th>
                <th className="py-2.5 pr-4 font-medium text-right">Recoveries</th>
                <th className="py-2.5 font-medium">Suggested Corrective Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {state.diagnostics.length > 0 ? (
                state.diagnostics.map((row) => (
                  <tr key={row.sensorId} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-4 font-medium text-slate-200">{row.name}</td>
                    <td className={`py-3 pr-4 font-semibold ${healthColor(row.healthState)}`}>
                      {row.healthState}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-300 tabular-nums">
                      {row.lastValidReading}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-400 tabular-nums">
                      {row.lastCommTime}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-slate-300 tabular-nums">
                      {row.consecutiveFailures}
                    </td>
                    <td className="py-3 pr-4 text-slate-300">{row.faultCategory}</td>
                    <td className="py-3 pr-4 text-right font-mono text-slate-300 tabular-nums">
                      {row.recoveryAttempts}
                    </td>
                    <td className="py-3 text-slate-400">{row.correctiveAction}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    <RefreshCw className="mx-auto mb-2 h-5 w-5" />
                    No live diagnostic table packets received from Board 2 yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
