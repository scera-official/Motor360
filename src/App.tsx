import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Box,
  BookOpen,
  Cpu,
  FileText,
  Home,
  Info,
  Menu,
  Network,
  Radio,
  Settings,
  Sparkles,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import { HardwareSettingsModal } from './components/HardwareSettingsModal';
import {
  buildDemoState,
  buildDemoTelemetrySeries,
  INITIAL_DEMO_REPORTS,
  type DemoScenario,
} from './data/mockTelemetry';
import { AboutPage } from './pages/AboutPage';
import { AiDiagnosticsPage } from './pages/AiDiagnosticsPage';
import { AnalyticsTrendsPage } from './pages/AnalyticsTrendsPage';
import { HardwareSetupPage } from './pages/HardwareSetupPage';
import { HomePage } from './pages/HomePage';
import { InspectionReportsPage } from './pages/InspectionReportsPage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { MotorLabPage } from './pages/MotorLabPage';
import { SensorIntelligencePage } from './pages/SensorIntelligencePage';
import { SystemArchitecturePage } from './pages/SystemArchitecturePage';
import { TechnicalSpecsPage } from './pages/TechnicalSpecsPage';
import { DEFAULT_HARDWARE_CONFIG, Esp32HardwareClient } from './services/hardwareApi';
import type {
  AppPage,
  HardwareConfig,
  InspectionReportRecord,
  OperatingMode,
  SystemStateSnapshot,
  TelemetryPoint,
} from './types/motorguard';

const NAV_ITEMS: Array<{ id: AppPage; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Overview', icon: Home },
  { id: 'monitoring', label: 'Live Monitoring', icon: Activity },
  { id: 'motor-lab', label: 'Interactive 3D Motor', icon: Box },
  { id: 'diagnostics', label: 'AI Diagnostics', icon: Sparkles },
  { id: 'sensors', label: 'Sensor Intelligence', icon: Radio },
  { id: 'analytics', label: 'Analytics & Trends', icon: TrendingUp },
  { id: 'reports', label: 'Inspection Reports', icon: FileText },
  { id: 'architecture', label: 'System Architecture', icon: Network },
  { id: 'hardware-setup', label: 'Hardware Setup', icon: Wrench },
  { id: 'specs', label: 'Technical Specs', icon: BookOpen },
  { id: 'about', label: 'About MOTORGUARD 360', icon: Info },
];

const EMPTY_OFFLINE_STATE: SystemStateSnapshot = {
  timestamp: new Date().toISOString(),
  uptimeSeconds: 0,
  inspectionId: 'OFFLINE',
  motorCondition: 'Unknown',
  systemStatus: 'Offline',
  relayCommandState: 'OFF',
  relayFeedbackNote: 'Board 2 disconnected',
  board1Online: false,
  board2Online: false,
  board3Online: false,
  mpu6050: { health: 'Data Unavailable', vibRms: null, accX: null, accY: null, accZ: null, statusLabel: 'Data Unavailable' },
  bmp280: { health: 'Data Unavailable', pressureHpa: null, sensorTempC: null },
  dht11: { health: 'Data Unavailable', ambientTempC: null, humidityPct: null },
  mq2: { health: 'Data Unavailable', rawAdc: null, warmUpComplete: false, warmUpRemainingSec: 0, warningStatus: 'Unavailable' },
  flame: { health: 'Data Unavailable', detected: null, rawDigital: null },
  pir: { health: 'Data Unavailable', motionDetected: null, lastMotionIso: null },
  camera: { health: 'Data Unavailable', available: false, latestImageUrl: null, latestCaptureId: null, resolution: 'Unavailable' },
  gemini: { apiConfigured: false, latestInspectionStatus: 'Error', lastInspectionAt: null },
  diagnostics: [],
};

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [mode, setMode] = useState<OperatingMode>('demo');
  const [demoScenario, setDemoScenario] = useState<DemoScenario>('nominal');
  const [demoRelayOn, setDemoRelayOn] = useState<boolean>(false);
  const [demoTick, setDemoTick] = useState<number>(0);

  const [hwConfig, setHwConfig] = useState<HardwareConfig>(DEFAULT_HARDWARE_CONFIG);
  const hwClientRef = useRef(new Esp32HardwareClient(DEFAULT_HARDWARE_CONFIG.board2Url));

  const [liveState, setLiveState] = useState<SystemStateSnapshot>(EMPTY_OFFLINE_STATE);
  const [liveSeries, setLiveSeries] = useState<TelemetryPoint[]>([]);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const [aiConfigured, setAiConfigured] = useState<boolean>(false);
  const [reports, setReports] = useState<InspectionReportRecord[]>(() => {
    try {
      const saved = localStorage.getItem('mg360_reports');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_DEMO_REPORTS;
  });

  // Check server-side Gemini configuration status
  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => setAiConfigured(Boolean(d.configured)))
      .catch(() => setAiConfigured(false));
  }, []);

  // Poll Demo tick or Live Hardware Board 2
  const syncLiveHardware = useCallback(async () => {
    setIsBusy(true);
    const client = hwClientRef.current;
    const [stateRes, trendRes] = await Promise.all([client.getState(), client.getTrend()]);
    if (stateRes.ok && stateRes.data) {
      setLiveState({
        ...stateRes.data,
        gemini: {
          ...stateRes.data.gemini,
          apiConfigured: aiConfigured,
        },
      });
      setLiveError(null);
    } else {
      setLiveState({ ...EMPTY_OFFLINE_STATE, timestamp: new Date().toISOString() });
      setLiveError(stateRes.error ?? 'Board 2 unreachable');
    }
    if (trendRes.ok && trendRes.data) {
      setLiveSeries(trendRes.data);
    }
    setIsBusy(false);
  }, [aiConfigured]);

  useEffect(() => {
    if (mode === 'demo') {
      const timer = window.setInterval(() => setDemoTick((t) => t + 1), 2500);
      return () => window.clearInterval(timer);
    }
    void syncLiveHardware();
    const timer = window.setInterval(() => void syncLiveHardware(), hwConfig.pollIntervalMs);
    return () => window.clearInterval(timer);
  }, [mode, hwConfig.pollIntervalMs, syncLiveHardware]);

  const currentState = useMemo(() => {
    if (mode === 'live') return liveState;
    return buildDemoState(demoScenario, demoRelayOn, aiConfigured, demoTick);
  }, [mode, liveState, demoScenario, demoRelayOn, aiConfigured, demoTick]);

  const currentSeries = useMemo(() => {
    if (mode === 'live') return liveSeries;
    return buildDemoTelemetrySeries('1h', demoScenario);
  }, [mode, liveSeries, demoScenario]);

  const relayOn = mode === 'live' ? liveState.relayCommandState === 'ON' : demoRelayOn;

  const handleToggleRelay = async () => {
    if (mode === 'demo') {
      setDemoRelayOn((prev) => !prev);
      return;
    }
    const nextCmd = relayOn ? 'OFF' : 'ON';
    const res = await hwClientRef.current.commandMotor(nextCmd);
    if (!res.ok) {
      setLiveError(res.error ?? 'Failed to command Board 2 relay');
    } else {
      await syncLiveHardware();
    }
  };

  const handleCaptureImage = async () => {
    if (mode === 'demo') {
      setDemoTick((t) => t + 1);
      return;
    }
    const res = await hwClientRef.current.triggerCapture();
    if (!res.ok) {
      setLiveError(res.error ?? 'OV2640 capture command failed');
    } else {
      await syncLiveHardware();
    }
  };

  const handleSaveReport = (rep: InspectionReportRecord) => {
    setReports((prev) => {
      const next = [rep, ...prev];
      try {
        localStorage.setItem('mg360_reports', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSaveConfig = async (cfg: HardwareConfig) => {
    setHwConfig(cfg);
    hwClientRef.current.setBaseUrl(cfg.board2Url);
    if (mode === 'live') {
      await hwClientRef.current.updateConfig(cfg);
      await syncLiveHardware();
    }
  };

  const navigate = (page: AppPage) => {
    setActivePage(page);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeNavTitle = NAV_ITEMS.find((n) => n.id === activePage)?.label ?? 'Overview';

  return (
    <div className="flex min-h-screen bg-[#0b0e14] text-slate-100">
      {/* Desktop Industrial Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-800/90 bg-[#0e131d] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800/90 px-5">
          <Cpu className="h-5 w-5 text-cyan-400" />
          <span className="font-display text-base font-bold tracking-tight text-white">
            MOTORGUARD 360
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 border border-transparent hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/90 p-4">
          <div className="rounded-md border border-slate-800 bg-[#0b0e14] p-3 text-xs">
            <div className="text-[11px] text-slate-500">Operating Mode</div>
            <div className={`mt-0.5 font-semibold ${mode === 'demo' ? 'text-amber-400' : 'text-emerald-400'}`}>
              {mode === 'demo' ? 'DEMO MODE' : 'LIVE HARDWARE'}
            </div>
            <div className="mt-2 truncate font-mono text-[11px] text-slate-400">
              {hwConfig.board2Url}
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded border border-slate-700 bg-[#151c2c] py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-500/50"
            >
              <Settings className="h-3 w-3" />
              <span>Connection Settings</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col border-r border-slate-800 bg-[#0e131d]">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              <span className="font-display text-base font-bold text-white">MOTORGUARD 360</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-xs font-medium ${
                      active ? 'bg-cyan-500/15 text-cyan-300' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Global Top Header with System Status & Connectivity Indicator */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#0b0e14]/95 px-5 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open Navigation"
              className="rounded p-1.5 text-slate-300 hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="font-medium text-slate-200 lg:hidden">MOTORGUARD 360</span>
              <span className="hidden font-medium text-slate-200 lg:inline">Platform</span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-semibold text-cyan-400">{activeNavTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs shrink-0">
            <div className="hidden items-center gap-3 text-slate-300 sm:flex">
              <span>
                System:{' '}
                <strong
                  className={
                    currentState.systemStatus === 'Nominal'
                      ? 'text-emerald-400'
                      : currentState.systemStatus === 'Offline'
                        ? 'text-rose-400'
                        : 'text-amber-400'
                  }
                >
                  {currentState.systemStatus}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-700">|</span>
              <span>
                Link:{' '}
                <strong className={mode === 'live' && liveError ? 'text-rose-400' : 'text-cyan-300'}>
                  {mode === 'demo'
                    ? 'Demo Simulation'
                    : liveError
                      ? 'Board 2 Offline'
                      : 'Board 2 Connected'}
                </strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#151c2c] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{mode === 'demo' ? 'Demo Mode' : 'Live Mode'}</span>
            </button>
          </div>
        </header>

        {/* Active Page Viewport */}
        <main className="industrial-grid-bg flex-1">
          {activePage === 'home' && (
            <HomePage
              mode={mode}
              state={currentState}
              relayOn={relayOn}
              onToggleRelay={() => void handleToggleRelay()}
              onNavigate={navigate}
            />
          )}
          {activePage === 'monitoring' && (
            <LiveMonitoringPage
              mode={mode}
              state={currentState}
              series={currentSeries}
              demoScenario={demoScenario}
              onChangeDemoScenario={setDemoScenario}
              relayOn={relayOn}
              onToggleRelay={() => void handleToggleRelay()}
              onCaptureImage={handleCaptureImage}
              onRefresh={mode === 'live' ? syncLiveHardware : async () => setDemoTick((t) => t + 1)}
              liveError={liveError}
              isBusy={isBusy}
              onNavigate={navigate}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
          {activePage === 'motor-lab' && (
            <MotorLabPage
              relayOn={relayOn}
              onToggleRelay={() => void handleToggleRelay()}
              vibrationLevel={currentState.mpu6050.vibRms ?? 0.7}
            />
          )}
          {activePage === 'diagnostics' && (
            <AiDiagnosticsPage
              mode={mode}
              state={currentState}
              aiConfigured={aiConfigured}
              reports={reports}
              onSaveReport={handleSaveReport}
            />
          )}
          {activePage === 'sensors' && <SensorIntelligencePage state={currentState} />}
          {activePage === 'analytics' && (
            <AnalyticsTrendsPage
              mode={mode}
              demoScenario={demoScenario}
              liveSeries={liveSeries}
              board2ExportUrl={hwClientRef.current.getExportTrendCsvUrl()}
            />
          )}
          {activePage === 'reports' && <InspectionReportsPage reports={reports} />}
          {activePage === 'architecture' && <SystemArchitecturePage />}
          {activePage === 'hardware-setup' && <HardwareSetupPage />}
          {activePage === 'specs' && <TechnicalSpecsPage />}
          {activePage === 'about' && <AboutPage />}
        </main>
      </div>

      {/* Hardware Connection & Mode Modal */}
      <HardwareSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        mode={mode}
        onChangeMode={(m) => {
          setMode(m);
          setLiveError(null);
        }}
        config={hwConfig}
        onSaveConfig={handleSaveConfig}
        onSyncTime={async () => {
          if (mode === 'demo') return 'Demo Mode: Time sync applies when Live Hardware Mode is active.';
          const r = await hwClientRef.current.syncTime();
          return r.ok ? 'Board 2 RTC synchronized via POST /api/time.' : `Error: ${r.error}`;
        }}
        onClearLogs={async () => {
          if (mode === 'demo') return 'Demo Mode: Log clear applies to Board 2 flash storage.';
          const r = await hwClientRef.current.clearLogs();
          return r.ok ? 'Board 2 logs cleared via POST /api/clear.' : `Error: ${r.error}`;
        }}
        onRebootBoard2={async () => {
          if (mode === 'demo') return 'Demo Mode: Reboot command targets physical Board 2 MCU.';
          const r = await hwClientRef.current.rebootBoard2();
          return r.ok ? 'Reboot command sent to Board 2 (POST /api/reboot).' : `Error: ${r.error}`;
        }}
      />
    </div>
  );
}
