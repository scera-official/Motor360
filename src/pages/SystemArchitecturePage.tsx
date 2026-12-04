import { useState } from 'react';
import { Cloud, Cpu, Globe, HardDrive, Radio, Wifi } from 'lucide-react';
import { BOARD_SPECS } from '../data/hardwareSpecs';

type ArchNodeId = 'board1' | 'board2' | 'board3' | 'gemini' | 'dashboard';

export function SystemArchitecturePage() {
  const [selectedNode, setSelectedNode] = useState<ArchNodeId>('board2');

  const selectedBoard = BOARD_SPECS.find((b) => b.id === selectedNode) ?? null;

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-6 py-8 lg:px-10">
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Three-Board System Architecture & Data Flow
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Click any hardware node or cloud service in the topology diagram to inspect its subsystem responsibilities and network boundary.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive Topology Diagram */}
        <div className="panel-surface rounded-lg p-6 lg:col-span-8">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold text-slate-200">Interactive Hardware & Telemetry Topology</span>
            <span>Local SoftAP: 192.168.4.1</span>
          </div>

          <div className="mt-5 overflow-x-auto">
            <svg viewBox="0 0 820 430" className="w-full min-w-[680px]">
              <defs>
                <marker id="arrowCyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
                </marker>
                <marker id="arrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
                </marker>
              </defs>

              {/* Local Hotspot Boundary */}
              <rect x="16" y="18" width="560" height="394" rx="10" fill="#0b0e14" stroke="#334155" strokeDasharray="6 4" />
              <text x="32" y="42" fill="#94a3b8" fontSize="11" fontWeight="600">
                LOCAL ESP32 WI-FI HOTSPOT DOMAIN (No Internet Required for Local Monitoring)
              </text>

              {/* Cloud Boundary */}
              <rect x="596" y="18" width="208" height="394" rx="10" fill="#0d1320" stroke="#0891b2" strokeOpacity="0.5" strokeDasharray="4 4" />
              <text x="612" y="42" fill="#22d3ee" fontSize="11" fontWeight="600">
                CLOUD AI / BROWSER CLIENT
              </text>

              {/* Animated Data Flow Paths */}
              {/* Board 1 -> Board 2 */}
              <path d="M 240 115 L 335 190" stroke="#22d3ee" strokeWidth="2" strokeDasharray="6 4" markerEnd="url(#arrowCyan)">
                <animate attributeName="stroke-dashoffset" from="20" to="0" dur="1.4s" repeatCount="indefinite" />
              </path>
              <text x="236" y="146" fill="#67e8f9" fontSize="10">Wi-Fi Telemetry</text>

              {/* Board 2 -> Board 1 Relay Command */}
              <path d="M 335 215 L 240 140" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" markerEnd="url(#arrowAmber)">
                <animate attributeName="stroke-dashoffset" from="0" to="18" dur="1.4s" repeatCount="indefinite" />
              </path>
              <text x="225" y="198" fill="#fcd34d" fontSize="10">Relay Cmd</text>

              {/* Board 3 -> Board 2 */}
              <path d="M 240 325 L 335 245" stroke="#22d3ee" strokeWidth="2" strokeDasharray="6 4" markerEnd="url(#arrowCyan)">
                <animate attributeName="stroke-dashoffset" from="20" to="0" dur="1.4s" repeatCount="indefinite" />
              </path>
              <text x="235" y="298" fill="#67e8f9" fontSize="10">Wi-Fi Hazard Data</text>

              {/* Board 2 -> Gemini AI */}
              <path d="M 555 185 L 622 128" stroke="#22d3ee" strokeWidth="2" strokeDasharray="6 4" markerEnd="url(#arrowCyan)">
                <animate attributeName="stroke-dashoffset" from="20" to="0" dur="1.6s" repeatCount="indefinite" />
              </path>
              <text x="540" y="138" fill="#67e8f9" fontSize="10">Frame + JSON</text>

              {/* Board 2 -> Local Web Dashboard */}
              <path d="M 555 245 L 622 308" stroke="#10b981" strokeWidth="2" strokeDasharray="6 4" markerEnd="url(#arrowCyan)">
                <animate attributeName="stroke-dashoffset" from="20" to="0" dur="1.4s" repeatCount="indefinite" />
              </path>
              <text x="536" y="296" fill="#34d399" fontSize="10">REST /api/*</text>

              {/* NODE: BOARD 1 */}
              <g onClick={() => setSelectedNode('board1')} className="cursor-pointer">
                <rect
                  x="36"
                  y="72"
                  width="204"
                  height="118"
                  rx="8"
                  fill={selectedNode === 'board1' ? '#16283d' : '#111622'}
                  stroke={selectedNode === 'board1' ? '#22d3ee' : '#334155'}
                  strokeWidth="2"
                />
                <text x="52" y="96" fill="#22d3ee" fontSize="11" fontWeight="700">BOARD 1 · ESP32-S3</text>
                <text x="52" y="116" fill="#e2e8f0" fontSize="11">• MPU6050 (Vibration)</text>
                <text x="52" y="134" fill="#e2e8f0" fontSize="11">• BMP280 (Pressure / PCB °C)</text>
                <text x="52" y="152" fill="#e2e8f0" fontSize="11">• DHT11 (Ambient °C / %RH)</text>
                <text x="52" y="170" fill="#fcd34d" fontSize="11">• Motor Relay Actuator</text>
              </g>

              {/* NODE: BOARD 3 */}
              <g onClick={() => setSelectedNode('board3')} className="cursor-pointer">
                <rect
                  x="36"
                  y="268"
                  width="204"
                  height="112"
                  rx="8"
                  fill={selectedNode === 'board3' ? '#16283d' : '#111622'}
                  stroke={selectedNode === 'board3' ? '#22d3ee' : '#334155'}
                  strokeWidth="2"
                />
                <text x="52" y="292" fill="#f59e0b" fontSize="11" fontWeight="700">BOARD 3 · ESP32 DevKit V1</text>
                <text x="52" y="314" fill="#e2e8f0" fontSize="11">• MQ-2 (Raw ADC Gas/Smoke)</text>
                <text x="52" y="332" fill="#e2e8f0" fontSize="11">• IR Flame Sensor (GPIO 27)</text>
                <text x="52" y="350" fill="#e2e8f0" fontSize="11">• PIR Motion Sensor (GPIO 26)</text>
              </g>

              {/* NODE: BOARD 2 */}
              <g onClick={() => setSelectedNode('board2')} className="cursor-pointer">
                <rect
                  x="335"
                  y="148"
                  width="220"
                  height="146"
                  rx="8"
                  fill={selectedNode === 'board2' ? '#16283d' : '#111622'}
                  stroke={selectedNode === 'board2' ? '#22d3ee' : '#334155'}
                  strokeWidth="2"
                />
                <text x="351" y="174" fill="#22d3ee" fontSize="11" fontWeight="700">BOARD 2 · ESP32-S3-CAM</text>
                <text x="351" y="196" fill="#e2e8f0" fontSize="11">• OV2640 Camera Module</text>
                <text x="351" y="214" fill="#e2e8f0" fontSize="11">• ST7789 Local TFT Display</text>
                <text x="351" y="232" fill="#e2e8f0" fontSize="11">• SoftAP Hub (192.168.4.1)</text>
                <text x="351" y="250" fill="#e2e8f0" fontSize="11">• Web API & Report Storage</text>
                <text x="351" y="268" fill="#67e8f9" fontSize="11">• Gemini Vision AI Bridge</text>
              </g>

              {/* NODE: GEMINI AI */}
              <g onClick={() => setSelectedNode('gemini')} className="cursor-pointer">
                <rect
                  x="622"
                  y="78"
                  width="164"
                  height="104"
                  rx="8"
                  fill={selectedNode === 'gemini' ? '#16283d' : '#111622'}
                  stroke={selectedNode === 'gemini' ? '#22d3ee' : '#334155'}
                  strokeWidth="2"
                />
                <text x="636" y="104" fill="#22d3ee" fontSize="11" fontWeight="700">GEMINI VISION AI</text>
                <text x="636" y="124" fill="#cbd5e1" fontSize="10.5">Server-Side Diagnostics</text>
                <text x="636" y="142" fill="#cbd5e1" fontSize="10.5">11-Section JSON Output</text>
                <text x="636" y="160" fill="#94a3b8" fontSize="10">Requires Internet Uplink</text>
              </g>

              {/* NODE: WEB DASHBOARD */}
              <g onClick={() => setSelectedNode('dashboard')} className="cursor-pointer">
                <rect
                  x="622"
                  y="264"
                  width="164"
                  height="108"
                  rx="8"
                  fill={selectedNode === 'dashboard' ? '#16283d' : '#111622'}
                  stroke={selectedNode === 'dashboard' ? '#22d3ee' : '#334155'}
                  strokeWidth="2"
                />
                <text x="636" y="290" fill="#34d399" fontSize="11" fontWeight="700">MOTORGUARD UI</text>
                <text x="636" y="310" fill="#cbd5e1" fontSize="10.5">Live & Demo Modes</text>
                <text x="636" y="328" fill="#cbd5e1" fontSize="10.5">3D Inspection & Trends</text>
                <text x="636" y="346" fill="#94a3b8" fontSize="10">CSV & Report Archive</text>
              </g>
            </svg>
          </div>
        </div>

        {/* Selected Node Hardware Details Panel */}
        <div className="panel-surface rounded-lg p-6 lg:col-span-4">
          {selectedBoard ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
                <Cpu className="h-4 w-4" />
                <span>Selected Hardware Node</span>
              </div>
              <h2 className="text-lg font-semibold text-white">{selectedBoard.name}</h2>
              <div className="font-mono text-xs text-slate-400">{selectedBoard.mcu}</div>
              <p className="text-xs leading-relaxed text-slate-300">{selectedBoard.role}</p>

              <div className="border-t border-slate-800 pt-3 text-xs">
                <div className="font-semibold text-slate-200">Wi-Fi Role</div>
                <p className="mt-1 text-slate-400">{selectedBoard.wifiRole}</p>
              </div>

              <div className="border-t border-slate-800 pt-3 text-xs">
                <div className="font-semibold text-slate-200">Connected Devices</div>
                <ul className="mt-1.5 space-y-1 text-slate-300">
                  {selectedBoard.sensors.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : selectedNode === 'gemini' ? (
            <div className="space-y-4 text-xs leading-relaxed">
              <div className="flex items-center gap-2 font-semibold text-cyan-400">
                <Cloud className="h-4 w-4" />
                <span>Cloud AI Engine</span>
              </div>
              <h2 className="text-lg font-semibold text-white">Gemini Vision Diagnostic Engine</h2>
              <p className="text-slate-300">
                Processes OV2640 motor photographs alongside the multi-board JSON telemetry snapshot via a secure server-side API route.
              </p>
              <div className="border-t border-slate-800 pt-3">
                <div className="font-semibold text-slate-200">Connectivity Constraint</div>
                <p className="mt-1 text-slate-400">
                  The ESP32-S3-CAM SoftAP (192.168.4.1) is an isolated local network without internet access. Cloud AI requires either STA router uplink or forwarding captures from a dual-homed client workstation.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 text-xs leading-relaxed">
              <div className="flex items-center gap-2 font-semibold text-emerald-400">
                <HardDrive className="h-4 w-4" />
                <span>Operator Console</span>
              </div>
              <h2 className="text-lg font-semibold text-white">MOTORGUARD 360 Web Dashboard</h2>
              <p className="text-slate-300">
                Connects directly to Board 2 REST endpoints when in Live Hardware Mode, or operates offline in clearly labeled Demo Mode for engineering review.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Local vs Cloud Comparison */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="panel-surface rounded-lg p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Wifi className="h-4 w-4 text-emerald-400" />
            <span>Local Monitoring Domain (Offline-Capable)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Board 1 and Board 3 stream telemetry directly to Board 2 over the local SoftAP network (192.168.4.1). Real-time vibration thresholds, MQ-2 alerts, flame interrupts, ST7789 TFT readouts, CSV exports, and relay switching operate 100% locally without internet access.
          </p>
        </div>

        <div className="panel-surface rounded-lg p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Globe className="h-4 w-4 text-cyan-400" />
            <span>Cloud AI Connectivity Domain (Optional Uplink)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Gemini Vision inspection and follow-up engineering Q&amp;A require outbound HTTPS connectivity through the secure server-side backend. When offline or unconfigured, local monitoring continues uninterrupted and the UI marks AI diagnostics as Demo Preview only.
          </p>
        </div>
      </div>
    </div>
  );
}
