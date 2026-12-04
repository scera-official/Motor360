import { useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Cpu,
  RotateCcw,
  ShieldCheck,
  Square,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';
import { BOARD_SPECS, SETUP_CHECKLIST } from '../data/hardwareSpecs';
import { DEMO_IMAGES } from '../data/mockTelemetry';

type SetupTab =
  | 'board1'
  | 'board2'
  | 'board3'
  | 'wiring'
  | 'power'
  | 'wifi'
  | 'firmware'
  | 'startup'
  | 'troubleshooting';

const SETUP_TABS: Array<{ id: SetupTab; label: string }> = [
  { id: 'board1', label: 'Board 1 Setup' },
  { id: 'board2', label: 'Board 2 Setup' },
  { id: 'board3', label: 'Board 3 Setup' },
  { id: 'wiring', label: 'Sensor Wiring' },
  { id: 'power', label: 'Power Requirements' },
  { id: 'wifi', label: 'Wi-Fi Configuration' },
  { id: 'firmware', label: 'Firmware Installation' },
  { id: 'startup', label: 'First Startup' },
  { id: 'troubleshooting', label: 'Testing & Troubleshooting' },
];

export function HardwareSetupPage() {
  const [activeTab, setActiveTab] = useState<SetupTab>('board1');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('mg360_setup_checklist');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem('mg360_setup_checklist', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetChecklist = () => {
    setCheckedIds({});
    try {
      localStorage.removeItem('mg360_setup_checklist');
    } catch {
      // ignore
    }
  };

  const completedCount = SETUP_CHECKLIST.filter((c) => checkedIds[c.id]).length;
  const activeBoardSpec = BOARD_SPECS.find((b) => b.id === activeTab);

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-6 py-8 lg:px-10">
      {/* Header */}
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Hardware Setup & Bench Installation Guide
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Verified pin-to-pin wiring tables, power rail rules, SoftAP networking, and low-voltage demonstration motor safety procedures.
        </p>
      </div>

      {/* Low-Voltage Safety Banner (Explicitly prohibits mains wiring) */}
      <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-950/25 p-4 text-xs text-amber-200">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div>
          <div className="font-semibold text-amber-100">
            Low-Voltage Demonstration Motor Safety Boundary
          </div>
          <p className="mt-1 leading-relaxed text-amber-200/90">
            This prototype is engineered exclusively for low-voltage bench demonstration motors (e.g., 12V–24V DC test motors switched through an opto-isolated relay module). Do NOT connect this student prototype directly to 120V/240V/415V AC mains conductors. Mains industrial deployments require certified industrial contactors, thermal overload relays, and licensed electrical commissioning.
          </p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-800 bg-[#111622] p-1.5">
        {SETUP_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Main Content (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {activeBoardSpec && (
            <div className="panel-surface rounded-lg p-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
                <Cpu className="h-4 w-4" />
                <span>{activeBoardSpec.mcu}</span>
              </div>
              <h2 className="mt-1 text-xl font-semibold text-white">{activeBoardSpec.name}</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{activeBoardSpec.role}</p>

              <div className="mt-4 grid gap-4 border-y border-slate-800 py-4 text-xs sm:grid-cols-2">
                <div>
                  <div className="text-slate-400">Power Requirement</div>
                  <div className="mt-1 text-slate-200">{activeBoardSpec.powerSupply}</div>
                </div>
                <div>
                  <div className="text-slate-400">Wi-Fi Role</div>
                  <div className="mt-1 text-slate-200">{activeBoardSpec.wifiRole}</div>
                </div>
              </div>

              <h3 className="mt-5 text-sm font-semibold text-white">Verified Pin-to-Pin Connection Table</h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[580px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3 font-medium">Signal</th>
                      <th className="py-2 pr-3 font-medium">Sensor / Module Pin</th>
                      <th className="py-2 pr-3 font-medium">ESP32 Pin</th>
                      <th className="py-2 pr-3 font-medium">Bus / Protocol</th>
                      <th className="py-2 font-medium">Engineering Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {activeBoardSpec.pinMappings.map((row) => (
                      <tr key={row.signal}>
                        <td className="py-2.5 pr-3 font-medium text-slate-200">{row.signal}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-300">{row.sensorPin}</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-cyan-300">{row.boardPin}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{row.protocol}</td>
                        <td className="py-2.5 text-slate-400">{row.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 className="mt-5 text-sm font-semibold text-white">Assembly Notes</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {activeBoardSpec.setupNotes.map((n, i) => (
                  <li key={i}>• {n}</li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === 'wiring' && (
            <div className="panel-surface space-y-5 rounded-lg p-6">
              <h2 className="text-lg font-semibold text-white">Complete Multi-Board Sensor Wiring Matrix</h2>
              <div className="overflow-hidden rounded-md border border-slate-800">
                <img
                  src={DEMO_IMAGES.esp32Bench}
                  alt="ESP32 prototype workbench wiring"
                  referrerPolicy="no-referrer"
                  className="h-56 w-full object-cover"
                />
              </div>
              <div className="space-y-4 text-xs text-slate-300">
                {BOARD_SPECS.map((b) => (
                  <div key={b.id} className="rounded border border-slate-800 bg-[#0b0e14] p-4">
                    <div className="font-semibold text-cyan-300">{b.name}</div>
                    <div className="mt-2 grid gap-1.5 font-mono text-[11px]">
                      {b.pinMappings.map((p) => (
                        <div key={p.signal} className="flex flex-wrap justify-between gap-2 border-b border-slate-800/60 py-1">
                          <span className="text-slate-200">{p.signal}</span>
                          <span className="text-slate-400">{p.sensorPin} → <strong className="text-cyan-300">{p.boardPin}</strong></span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'power' && (
            <div className="panel-surface space-y-4 rounded-lg p-6 text-xs leading-relaxed text-slate-300">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Zap className="h-4 w-4 text-amber-400" />
                <span>Power Budget & Rail Isolation</span>
              </div>
              <ul className="space-y-2">
                <li>• <strong>Board 1 (ESP32-S3):</strong> 5V DC (&ge;1.0 A). Keep relay coil supply decoupled with a 100 µF electrolytic capacitor to prevent brownout resets during switching.</li>
                <li>• <strong>Board 2 (ESP32-S3-CAM):</strong> 5V DC (&ge;2.0 A). OV2640 JPEG capture plus Wi-Fi SoftAP transmit bursts cause transient current spikes up to 650 mA; avoid thin USB cables.</li>
                <li>• <strong>Board 3 (ESP32 DevKit V1):</strong> 5V DC (&ge;1.0 A). The MQ-2 internal SnO2 heater coil draws ~160 mA continuously on the 5V rail.</li>
                <li>• <strong>3.3V Logic Protection:</strong> ESP32 GPIOs are NOT 5V-tolerant. Always step down MQ-2 AOUT (0–5V) through a 10kΩ / 20kΩ resistive divider before GPIO 34.</li>
                <li>• <strong>Demonstration Motor Load:</strong> Power the 12V/24V DC test motor from a separate bench DC supply switched cleanly through the opto-isolated relay COM/NO contacts.</li>
              </ul>
            </div>
          )}

          {activeTab === 'wifi' && (
            <div className="panel-surface space-y-4 rounded-lg p-6 text-xs leading-relaxed text-slate-300">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Wifi className="h-4 w-4 text-cyan-400" />
                <span>Wi-Fi SoftAP & Local Endpoint Topology</span>
              </div>
              <p>
                Board 2 creates an isolated local access point so field monitoring continues even in environments with zero internet availability:
              </p>
              <div className="grid gap-3 rounded border border-slate-800 bg-[#0b0e14] p-4 font-mono text-[11px] sm:grid-cols-2">
                <div>SoftAP SSID: <span className="text-cyan-300">MOTORGUARD_AP</span></div>
                <div>Board 2 Gateway IP: <span className="text-cyan-300">http://192.168.4.1</span></div>
                <div>Subnet Mask: <span className="text-slate-200">255.255.255.0</span></div>
                <div>Station Nodes: <span className="text-slate-200">Board 1 &amp; Board 3 (DHCP)</span></div>
              </div>
              <p className="text-slate-400">
                Because the SoftAP does not route internet traffic by default, Gemini AI cloud calls require either configuring STA router credentials in firmware or bridging from a workstation with dual network interfaces.
              </p>
            </div>
          )}

          {activeTab === 'firmware' && (
            <div className="panel-surface space-y-4 rounded-lg p-6 text-xs leading-relaxed text-slate-300">
              <h2 className="text-base font-semibold text-white">Firmware Build & Flashing Procedure</h2>
              <ol className="space-y-2.5">
                <li><strong>1. Board 1 (ESP32-S3):</strong> Select <span className="font-mono text-cyan-300">ESP32S3 Dev Module</span> in Arduino IDE / PlatformIO. Include Adafruit_MPU6050, Adafruit_BMP280, and DHT sensor libraries.</li>
                <li><strong>2. Board 2 (ESP32-S3-CAM):</strong> Enable <span className="font-mono text-cyan-300">OPI PSRAM</span> and <span className="font-mono text-cyan-300">Huge APP</span> partition scheme so OV2640 frame buffers and LittleFS report logs fit reliably.</li>
                <li><strong>3. Board 3 (ESP32 DevKit V1):</strong> Select <span className="font-mono text-cyan-300">ESP32 Dev Module</span>. Configure Wi-Fi STA credentials to match Board 2 SoftAP.</li>
                <li><strong>4. Serial Verification:</strong> Open 115200 baud monitor on Board 2 after reset and confirm <span className="font-mono text-emerald-400">SoftAP started @ 192.168.4.1</span> and <span className="font-mono text-emerald-400">OV2640 init OK</span>.</li>
              </ol>
            </div>
          )}

          {activeTab === 'startup' && (
            <div className="panel-surface space-y-4 rounded-lg p-6 text-xs leading-relaxed text-slate-300">
              <h2 className="text-base font-semibold text-white">First Startup Sequence</h2>
              <ol className="space-y-2">
                <li>1. Power Board 2 first and wait 3 seconds for the <span className="font-mono">192.168.4.1</span> SoftAP to broadcast.</li>
                <li>2. Power Board 1 and Board 3; verify both boards associate on the ST7789 status display.</li>
                <li>3. Allow the MQ-2 heater on Board 3 to run for 120 seconds until status transitions from <em>Warming Up</em> to <em>Operational</em>.</li>
                <li>4. Connect your laptop to <span className="font-mono">MOTORGUARD_AP</span>, open Hardware Connection Settings in this web app, switch to <strong>Live Hardware Mode</strong>, and click <strong>Sync RTC Time</strong> (<span className="font-mono">POST /api/time</span>).</li>
                <li>5. Verify live telemetry in Live Monitoring before commanding the low-voltage test motor ON.</li>
              </ol>
            </div>
          )}

          {activeTab === 'troubleshooting' && (
            <div className="panel-surface space-y-4 rounded-lg p-6 text-xs leading-relaxed text-slate-300">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Wrench className="h-4 w-4 text-cyan-400" />
                <span>Testing & Troubleshooting Matrix</span>
              </div>
              <div className="space-y-3">
                <div className="rounded border border-slate-800 bg-[#0b0e14] p-3">
                  <div className="font-semibold text-amber-300">BMP280 or MPU6050 reports &quot;Data Unavailable&quot;</div>
                  <p className="mt-1 text-slate-400">Check I2C SDA (GPIO 8) and SCL (GPIO 9) continuity, confirm 3.3V supply, and run an I2C scanner sketch to verify addresses 0x68 and 0x76.</p>
                </div>
                <div className="rounded border border-slate-800 bg-[#0b0e14] p-3">
                  <div className="font-semibold text-amber-300">OV2640 Camera fails to initialize on Board 2</div>
                  <p className="mt-1 text-slate-400">Confirm OPI PSRAM is enabled in compiler flags, inspect the 24-pin FPC ribbon latch, and verify a 5V &ge;2A power supply.</p>
                </div>
                <div className="rounded border border-slate-800 bg-[#0b0e14] p-3">
                  <div className="font-semibold text-amber-300">MQ-2 ADC saturates at 4095 counts</div>
                  <p className="mt-1 text-slate-400">Immediately disconnect GPIO 34 and verify the 5V-to-3.3V resistive voltage divider is wired properly.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Interactive Setup Checklist (4 cols) */}
        <div className="lg:col-span-4">
          <div className="panel-surface rounded-lg p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Commissioning Checklist</h3>
                <div className="mt-0.5 font-mono text-xs text-cyan-400 tabular-nums">
                  {completedCount} / {SETUP_CHECKLIST.length} Verified
                </div>
              </div>
              <button
                type="button"
                onClick={resetChecklist}
                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {SETUP_CHECKLIST.map((item) => {
                const checked = Boolean(checkedIds[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCheck(item.id)}
                    className={`flex w-full items-start gap-2.5 rounded-md border p-3 text-left transition-colors ${
                      checked
                        ? 'border-emerald-500/35 bg-emerald-950/20'
                        : 'border-slate-800 bg-[#0b0e14] hover:border-slate-700'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                    )}
                    <div>
                      <div className="text-[11px] font-medium text-cyan-400">{item.phase}</div>
                      <div className={`text-xs font-medium ${checked ? 'text-slate-400 line-through' : 'text-slate-200'}`}>
                        {item.label}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">{item.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center gap-2 rounded border border-slate-800 bg-[#0b0e14] p-3 text-[11px] text-slate-400">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Checklist progress saves automatically in this browser.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
