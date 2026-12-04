import { Award, Cpu, Eye, ShieldCheck } from 'lucide-react';
import { DEMO_IMAGES } from '../data/mockTelemetry';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-6 py-8 lg:px-10">
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          About MOTORGUARD 360
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Student industrial engineering prototype uniting distributed ESP32 edge sensing, interactive 3D inspection, and accountable Gemini Vision diagnostics.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="panel-surface space-y-4 rounded-lg p-6 lg:col-span-7">
          <h2 className="text-lg font-semibold text-white">Engineering Mission & Design Philosophy</h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Industrial induction motors drive pumps, fans, compressors, and conveyors across manufacturing facilities, yet small and mid-scale test benches rarely have affordable multi-modal condition monitoring. MOTORGUARD 360 bridges physical embedded instrumentation and modern AI reasoning without sacrificing engineering honesty.
          </p>
          <p className="text-sm leading-relaxed text-slate-300">
            Rather than relying on a single microcontroller, the prototype divides mechanical telemetry, visual inspection + SoftAP hosting, and environmental hazard detection across three purpose-assigned ESP32 boards. Measurements flow locally to Board 2 so safety thresholds and CSV logging work even offline, while Gemini Vision correlates imagery and telemetry whenever cloud uplink is available.
          </p>

          <div className="grid gap-4 border-t border-slate-800 pt-5 sm:grid-cols-2">
            <div className="rounded border border-slate-800 bg-[#0b0e14] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
                <ShieldCheck className="h-4 w-4" />
                <span>Empirical Rigor</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Every chart, sensor card, and AI prompt enforces strict distinction between measured values, visual observations, and unconfirmed hypotheses.
              </p>
            </div>
            <div className="rounded border border-slate-800 bg-[#0b0e14] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <Eye className="h-4 w-4" />
                <span>Transparent Mode Separation</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Demo Mode is always clearly labeled for software evaluation, and Live Hardware Mode never silently fabricates data when Board 2 is offline.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#111622]">
            <img
              src={DEMO_IMAGES.esp32Bench}
              alt="MOTORGUARD 360 three-board ESP32 hardware bench"
              referrerPolicy="no-referrer"
              className="h-56 w-full object-cover"
            />
            <div className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
                <Cpu className="h-4 w-4" />
                <span>Three-Node Prototype Hardware</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                ESP32-S3 (MPU6050, BMP280, DHT11, Relay) · ESP32-S3-CAM (OV2640, ST7789, SoftAP Hub) · ESP32 DevKit V1 (MQ-2, IR Flame, PIR).
              </p>
            </div>
          </div>

          <div className="panel-surface rounded-lg p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Award className="h-4 w-4" />
              <span>Competition-Grade Platform Standards</span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
              <li>• Real-time interactive Three.js industrial motor with Exploded View</li>
              <li>• Server-side Gemini Vision 11-section diagnostic reporting</li>
              <li>• Complete 13-endpoint ESP32 Board 2 HTTP client layer</li>
              <li>• Verified pinout tables and low-voltage safety documentation</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
