import { CheckCircle2, Clock, Cpu, ShieldAlert } from 'lucide-react';

interface SpecRow {
  area: string;
  specification: string;
  status: 'Implemented' | 'Prototype Scope' | 'Planned / Hardware Dependent';
}

const SPEC_ROWS: SpecRow[] = [
  {
    area: 'Hardware Architecture',
    specification: '3-Board Distributed ESP32 Mesh: Board 1 (ESP32-S3 telemetry/relay), Board 2 (ESP32-S3-CAM hub/OV2640/ST7789), Board 3 (ESP32 DevKit V1 safety sensors).',
    status: 'Implemented',
  },
  {
    area: 'Vibration Sensing',
    specification: 'MPU6050 6-axis IMU over 400 kHz I2C; reports X/Y/Z acceleration (m/s²) and scalar time-domain vibration RMS.',
    status: 'Implemented',
  },
  {
    area: 'Environmental Sensing',
    specification: 'BMP280 barometric pressure (hPa) & PCB temp (°C) + DHT11 ambient air temperature (°C) & relative humidity (%RH).',
    status: 'Implemented',
  },
  {
    area: 'Gas, Flame & Motion',
    specification: 'MQ-2 uncalibrated 12-bit raw ADC (0–4095) with 120s heater warm-up tracking; IR Flame digital interrupt; HC-SR501 PIR proximity.',
    status: 'Implemented',
  },
  {
    area: 'Communication Protocol',
    specification: 'Local HTTP REST JSON & CSV endpoints (/api/state, /api/hist, /api/trend, /api/cfg, /api/motor, /api/capture, /api/time, /api/clear, /api/reboot, /cam?id=N).',
    status: 'Implemented',
  },
  {
    area: 'AI Diagnostic Workflow',
    specification: 'Server-side Gemini Vision multimodal inspection fusing OV2640 JPEG frames and sensor JSON into an 11-section structured engineering schema.',
    status: 'Implemented',
  },
  {
    area: 'Network Architecture',
    specification: 'Local SoftAP (MOTORGUARD_AP @ 192.168.4.1) for offline-capable telemetry; optional STA/workstation internet bridge for cloud AI.',
    status: 'Prototype Scope',
  },
  {
    area: 'Fault-Tolerance Design',
    specification: 'Per-sensor state machine (Operational, Initializing, Warming Up, Attention Required, Data Unavailable, Recovering) with zero silent mock substitution.',
    status: 'Implemented',
  },
  {
    area: 'Direct Motor Surface Thermal',
    specification: 'Direct stator winding/housing contact temperature (PT100 / K-type thermocouple / MLX90614 IR).',
    status: 'Planned / Hardware Dependent',
  },
  {
    area: '3-Phase Current & FFT Spectrum',
    specification: 'CT clamp phase current, shaft optical tachometer RPM, and high-frequency FFT bearing-fault envelope analysis.',
    status: 'Planned / Hardware Dependent',
  },
];

export function TechnicalSpecsPage() {
  const statusTone = (s: SpecRow['status']) => {
    if (s === 'Implemented') return 'text-emerald-400';
    if (s === 'Prototype Scope') return 'text-cyan-400';
    return 'text-amber-400';
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-6 py-8 lg:px-10">
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Technical Specifications & Engineering Boundaries
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Verified capabilities, communication contracts, data units, and explicit distinction between implemented prototype features and future hardware expansions.
        </p>
      </div>

      {/* Capability & Implementation Matrix */}
      <div className="panel-surface overflow-hidden rounded-lg">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#151c2c] text-slate-400">
                <th className="px-5 py-3.5 font-medium">Subsystem / Domain</th>
                <th className="px-5 py-3.5 font-medium">Verified Technical Specification</th>
                <th className="px-5 py-3.5 font-medium">Implementation Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {SPEC_ROWS.map((row) => (
                <tr key={row.area} className="hover:bg-slate-800/25">
                  <td className="px-5 py-3.5 font-semibold text-white whitespace-nowrap">{row.area}</td>
                  <td className="px-5 py-3.5 leading-relaxed text-slate-300">{row.specification}</td>
                  <td className={`px-5 py-3.5 font-semibold whitespace-nowrap ${statusTone(row.status)}`}>
                    {row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deep-Dive Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="panel-surface rounded-lg p-6 text-xs leading-relaxed">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <span>Software Stack & Data Units</span>
          </div>
          <ul className="mt-3 space-y-2 text-slate-300">
            <li>• <strong>Frontend:</strong> React 19, TypeScript, Tailwind CSS v4, Three.js WebGL PBR, Recharts.</li>
            <li>• <strong>Backend Proxy:</strong> Node.js + Express server holding <span className="font-mono">GEMINI_API_KEY</span> securely server-side with <span className="font-mono">@google/genai</span> SDK.</li>
            <li>• <strong>Firmware Contract:</strong> 13 REST endpoints hosted by Board 2 at <span className="font-mono">http://192.168.4.1</span>.</li>
            <li>• <strong>Standardized Units:</strong> Vibration in <span className="font-mono">m/s²</span>, Ambient/Sensor Temp in <span className="font-mono">°C</span>, Humidity in <span className="font-mono">%RH</span>, Pressure in <span className="font-mono">hPa</span>, MQ-2 in <span className="font-mono">raw ADC (0–4095)</span>.</li>
          </ul>
        </div>

        <div className="panel-surface rounded-lg p-6 text-xs leading-relaxed">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <span>Explicit Monitoring Limitations</span>
          </div>
          <ul className="mt-3 space-y-2 text-slate-300">
            <li>• <strong>No Surface Temperature Probe:</strong> BMP280 and DHT11 measure local board/ambient air only, never motor winding or frame temperature.</li>
            <li>• <strong>Uncalibrated Gas Sensing:</strong> MQ-2 outputs relative raw ADC shifts only; it cannot report gas concentration in ppm.</li>
            <li>• <strong>Scalar Vibration Only:</strong> Time-domain MPU6050 RMS indicates vibration magnitude, not isolated bearing raceway fault frequencies.</li>
            <li>• <strong>Command vs Physical Feedback:</strong> Relay command state confirms switching command only unless external encoder/current telemetry is added.</li>
          </ul>
        </div>
      </div>

      {/* Board 2 REST API Contract Reference */}
      <div className="panel-surface rounded-lg p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>Board 2 Firmware HTTP Endpoint Contract (192.168.4.1)</span>
        </div>
        <div className="mt-4 grid gap-2 font-mono text-xs sm:grid-cols-2 lg:grid-cols-3">
          {[
            'GET /api/state — Live sensor & relay snapshot',
            'GET /api/hist — Stored inspection history',
            'GET /api/trend — Time-series telemetry buffer',
            'GET /api/export.csv — Download inspection CSV',
            'GET /api/export_trend.csv — Download trend CSV',
            'GET /cam?id=N — Fetch OV2640 JPEG capture',
            'GET /api/cfg — Read Board 2 configuration',
            'POST /api/cfg — Update thresholds & intervals',
            'POST /api/motor — Command motor relay ON/OFF',
            'POST /api/capture — Trigger OV2640 snapshot',
            'POST /api/time — Sync RTC epoch timestamp',
            'POST /api/clear — Clear Board 2 stored logs',
            'POST /api/reboot — Soft reboot Board 2 MCU',
          ].map((ep) => (
            <div key={ep} className="rounded border border-slate-800 bg-[#0b0e14] px-3 py-2 text-slate-300">
              {ep}
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
          <Clock className="h-3.5 w-3.5" />
          <span>Configure the Board 2 target address and test live endpoints anytime via Hardware Connection Settings.</span>
        </div>
      </div>
    </div>
  );
}
