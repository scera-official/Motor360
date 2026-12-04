import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Flame,
  Gauge,
  Power,
  RefreshCw,
  Sparkles,
  Thermometer,
  UserCheck,
  Wind,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DemoScenario } from '../data/mockTelemetry';
import type {
  AppPage,
  OperatingMode,
  SystemStateSnapshot,
  TelemetryPoint,
} from '../types/motorguard';

interface LiveMonitoringPageProps {
  mode: OperatingMode;
  state: SystemStateSnapshot;
  series: TelemetryPoint[];
  demoScenario: DemoScenario;
  onChangeDemoScenario: (s: DemoScenario) => void;
  relayOn: boolean;
  onToggleRelay: () => void;
  onCaptureImage: () => Promise<void>;
  onRefresh: () => Promise<void>;
  liveError: string | null;
  isBusy: boolean;
  onNavigate: (page: AppPage) => void;
  onOpenSettings: () => void;
}

type TimeRange = '15m' | '1h' | '24h' | '7d';

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function statusTone(health: string): string {
  if (health === 'Operational' || health === 'Nominal' || health === 'Normal') {
    return 'text-emerald-400';
  }
  if (health === 'Warming Up' || health === 'Initializing' || health === 'Recovering' || health === 'Advisory') {
    return 'text-amber-400';
  }
  return 'text-rose-400';
}

export function LiveMonitoringPage({
  mode,
  state,
  series,
  demoScenario,
  onChangeDemoScenario,
  relayOn,
  onToggleRelay,
  onCaptureImage,
  onRefresh,
  liveError,
  isBusy,
  onNavigate,
  onOpenSettings,
}: LiveMonitoringPageProps) {
  const [timeRange, setTimeRange] = useState<TimeRange>('1h');
  const [showBaseline, setShowBaseline] = useState(true);
  const [showEmptyDemo, setShowEmptyDemo] = useState(false);

  const filteredSeries = useMemo(() => {
    if (showEmptyDemo) return [];
    const sliceCount =
      timeRange === '15m' ? 8 : timeRange === '1h' ? 14 : timeRange === '24h' ? 20 : series.length;
    const base = series.slice(-sliceCount);
    return base.map((pt) => ({
      ...pt,
      vibBaseline: 0.72,
      tempBaseline: 26.0,
      mq2Baseline: 430,
    }));
  }, [series, timeRange, showEmptyDemo]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-6 py-8 lg:px-10">
      {/* Header & Mode Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Live Motor Monitoring Console
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{mode === 'demo' ? 'Demonstration Telemetry Stream' : 'Live ESP32 Board 2 Telemetry'}</span>
            <span aria-hidden="true">·</span>
            <span>Inspection ID: <span className="font-mono text-slate-200">{state.inspectionId}</span></span>
            <span aria-hidden="true">·</span>
            <span>Last Update: <span className="font-mono text-slate-200">{new Date(state.timestamp).toLocaleTimeString()}</span></span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'demo' && (
            <select
              aria-label="Demo Telemetry Scenario"
              value={demoScenario}
              onChange={(e) => onChangeDemoScenario(e.target.value as DemoScenario)}
              className="rounded-md border border-slate-700 bg-[#151c2c] px-3 py-2 text-xs font-medium text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="nominal">Scenario: Nominal Baseline</option>
              <option value="elevated_vibration">Scenario: Elevated Vibration</option>
              <option value="mq2_warming">Scenario: MQ-2 Warming Up</option>
              <option value="sensor_degraded">Scenario: Sensor Unavailable</option>
            </select>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#151c2c] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
            <span>Sync State</span>
          </button>

          <button
            type="button"
            onClick={onToggleRelay}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              relayOn
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            <span>Relay: {relayOn ? 'Commanded ON' : 'Commanded OFF'}</span>
          </button>
        </div>
      </div>

      {/* Live Hardware Offline Banner (never silently substitutes demo data) */}
      {mode === 'live' && liveError && (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-rose-500/40 bg-rose-950/30 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <div className="text-sm font-semibold text-rose-200">
                Live Hardware Disconnected — No Readings Substituted
              </div>
              <p className="mt-0.5 text-xs text-rose-300/90">{liveError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-md border border-rose-400/40 bg-rose-500/20 px-3.5 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/30 whitespace-nowrap shrink-0"
          >
            Configure Board 2 URL
          </button>
        </div>
      )}

      {/* MOTOR OVERVIEW STRIP */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">Motor Condition</div>
          <div className={`mt-1.5 text-base font-semibold ${statusTone(state.motorCondition)}`}>
            {state.motorCondition}
          </div>
        </div>
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">System Status</div>
          <div className={`mt-1.5 text-base font-semibold ${statusTone(state.systemStatus)}`}>
            {state.systemStatus}
          </div>
        </div>
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">Relay Command State</div>
          <div className="mt-1.5 font-mono text-base font-semibold text-white">
            {state.relayCommandState}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Command state only</div>
        </div>
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">Monitoring Uptime</div>
          <div className="mt-1.5 font-mono text-base font-semibold text-white tabular-nums">
            {formatUptime(state.uptimeSeconds)}
          </div>
        </div>
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">ESP32 Link Mesh</div>
          <div className="mt-1.5 font-mono text-xs text-slate-200">
            B1: {state.board1Online ? 'OK' : 'OFF'} · B2: {state.board2Online ? 'OK' : 'OFF'} · B3: {state.board3Online ? 'OK' : 'OFF'}
          </div>
        </div>
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">Current Inspection</div>
          <div className="mt-1.5 font-mono text-sm font-semibold text-cyan-400">
            {state.inspectionId}
          </div>
        </div>
      </div>

      {/* SENSOR CARDS GRID (All 8 Subsystems) */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* 1. MPU6050 */}
        <div className="panel-surface rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Activity className="h-4 w-4 text-cyan-400" />
              <span>MPU6050 Vibration</span>
            </div>
            <span className={`text-xs font-medium ${statusTone(state.mpu6050.health)}`}>
              {state.mpu6050.health}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-semibold text-white tabular-nums">
              {state.mpu6050.vibRms !== null ? state.mpu6050.vibRms.toFixed(2) : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">m/s² RMS</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3 font-mono text-xs text-slate-300 tabular-nums">
            <div>X: {state.mpu6050.accX !== null ? state.mpu6050.accX.toFixed(2) : '—'}</div>
            <div>Y: {state.mpu6050.accY !== null ? state.mpu6050.accY.toFixed(2) : '—'}</div>
            <div>Z: {state.mpu6050.accZ !== null ? state.mpu6050.accZ.toFixed(2) : '—'}</div>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {state.mpu6050.statusLabel} (scalar time-domain RMS only)
          </p>
        </div>

        {/* 2. BMP280 */}
        <div className="panel-surface rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Gauge className="h-4 w-4 text-cyan-400" />
              <span>BMP280 Barometer</span>
            </div>
            <span className={`text-xs font-medium ${statusTone(state.bmp280.health)}`}>
              {state.bmp280.health}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-semibold text-white tabular-nums">
              {state.bmp280.pressureHpa !== null ? state.bmp280.pressureHpa.toFixed(1) : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">hPa</span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
            <span className="text-slate-400">BMP280 Sensor Temp (PCB)</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {state.bmp280.sensorTempC !== null ? `${state.bmp280.sensorTempC.toFixed(1)} °C` : 'Unavailable'}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Measures local board air temperature, not motor stator surface.
          </p>
        </div>

        {/* 3. DHT11 */}
        <div className="panel-surface rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Thermometer className="h-4 w-4 text-emerald-400" />
              <span>DHT11 Ambient</span>
            </div>
            <span className={`text-xs font-medium ${statusTone(state.dht11.health)}`}>
              {state.dht11.health}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-4">
            <div>
              <span className="font-mono text-3xl font-semibold text-white tabular-nums">
                {state.dht11.ambientTempC !== null ? state.dht11.ambientTempC.toFixed(1) : '—'}
              </span>
              <span className="ml-1 font-mono text-xs text-slate-400">°C</span>
            </div>
            <div>
              <span className="font-mono text-2xl font-semibold text-slate-200 tabular-nums">
                {state.dht11.humidityPct !== null ? state.dht11.humidityPct.toFixed(1) : '—'}
              </span>
              <span className="ml-1 font-mono text-xs text-slate-400">%RH</span>
            </div>
          </div>
          <div className="mt-3 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
            Ambient Room Temperature & Relative Humidity
          </div>
        </div>

        {/* 4. MQ-2 */}
        <div className="panel-surface rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Wind className="h-4 w-4 text-amber-400" />
              <span>MQ-2 Gas / Smoke</span>
            </div>
            <span className={`text-xs font-medium ${statusTone(state.mq2.health)}`}>
              {state.mq2.health}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-semibold text-white tabular-nums">
              {state.mq2.rawAdc !== null ? state.mq2.rawAdc : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">raw ADC</span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
            <span className="text-slate-400">
              {state.mq2.warmUpComplete
                ? 'Heater Warm-Up Complete'
                : `Warming Up (${state.mq2.warmUpRemainingSec}s)`}
            </span>
            <span className="font-medium text-slate-200">{state.mq2.warningStatus}</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Uncalibrated 12-bit ADC response (not calibrated ppm).
          </p>
        </div>

        {/* 5. Flame Sensor */}
        <div className="panel-surface rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Flame className="h-4 w-4 text-rose-400" />
              <span>IR Flame Sensor</span>
            </div>
            <span className={`text-xs font-medium ${statusTone(state.flame.health)}`}>
              {state.flame.health}
            </span>
          </div>
          <div className="mt-4 font-mono text-xl font-semibold text-white">
            {state.flame.detected === null
              ? 'Unavailable'
              : state.flame.detected
                ? 'FLAME DETECTED'
                : 'Clear — No IR Flame'}
          </div>
          <div className="mt-3 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
            Board 3 GPIO 27 · 760–1100 nm Optical Band
          </div>
        </div>

        {/* 6. PIR Sensor */}
        <div className="panel-surface rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <UserCheck className="h-4 w-4 text-cyan-400" />
              <span>PIR Motion Sensor</span>
            </div>
            <span className={`text-xs font-medium ${statusTone(state.pir.health)}`}>
              {state.pir.health}
            </span>
          </div>
          <div className="mt-4 font-mono text-xl font-semibold text-white">
            {state.pir.motionDetected === null
              ? 'Unavailable'
              : state.pir.motionDetected
                ? 'Motion Active'
                : 'Area Clear'}
          </div>
          <div className="mt-3 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
            Last event:{' '}
            <span className="font-mono text-slate-300">
              {state.pir.lastMotionIso ? new Date(state.pir.lastMotionIso).toLocaleTimeString() : '—'}
            </span>
          </div>
        </div>

        {/* 7. Camera */}
        <div className="panel-surface rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Camera className="h-4 w-4 text-cyan-400" />
              <span>OV2640 Camera</span>
            </div>
            <span className={`text-xs font-medium ${statusTone(state.camera.health)}`}>
              {state.camera.available ? 'Available' : 'Unavailable'}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-3">
            {state.camera.latestImageUrl ? (
              <img
                src={state.camera.latestImageUrl}
                alt="Latest OV2640 motor frame"
                referrerPolicy="no-referrer"
                className="h-16 w-24 rounded border border-slate-700 object-cover"
              />
            ) : (
              <div className="flex h-16 w-24 items-center justify-center rounded border border-slate-800 bg-slate-900 text-[11px] text-slate-500">
                No Frame
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate font-mono text-xs text-slate-300">
                {state.camera.resolution}
              </div>
              <button
                type="button"
                onClick={onCaptureImage}
                className="mt-2 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
              >
                Capture Frame
              </button>
            </div>
          </div>
        </div>

        {/* 8. Gemini AI */}
        <div className="panel-surface rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              <span>Gemini AI Engine</span>
            </div>
            <span className={`text-xs font-medium ${state.gemini.apiConfigured ? 'text-emerald-400' : 'text-amber-400'}`}>
              {state.gemini.apiConfigured ? 'API Ready' : 'Demo Only'}
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-300">
            Status: <span className="font-medium text-white">{state.gemini.latestInspectionStatus}</span>
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Last run:{' '}
            <span className="font-mono">
              {state.gemini.lastInspectionAt
                ? new Date(state.gemini.lastInspectionAt).toLocaleTimeString()
                : 'None'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('diagnostics')}
            className="mt-3 w-full rounded border border-slate-700 bg-slate-800/80 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50 hover:bg-slate-800"
          >
            Open AI Diagnostic Centre →
          </button>
        </div>
      </div>

      {/* INTERACTIVE CHARTS SECTION */}
      <div className="panel-surface rounded-lg p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-white">Multi-Channel Telemetry Trends</h2>
            <p className="text-xs text-slate-400">
              Time-series traces across vibration, ambient climate, atmospheric pressure, and MQ-2 response.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-md border border-slate-800 bg-[#0b0e14] p-0.5">
              {(['15m', '1h', '24h', '7d'] as TimeRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTimeRange(r)}
                  className={`rounded px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                    timeRange === r ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowBaseline((b) => !b)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                showBaseline
                  ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                  : 'border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {showBaseline ? 'Baseline Overlay: ON' : 'Baseline Overlay: OFF'}
            </button>
            <button
              type="button"
              onClick={() => setShowEmptyDemo((v) => !v)}
              className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-400 hover:text-white"
            >
              {showEmptyDemo ? 'Restore Data' : 'Test Empty State'}
            </button>
          </div>
        </div>

        {filteredSeries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Activity className="h-8 w-8 text-slate-600" />
            <div className="mt-3 text-sm font-medium text-slate-300">
              No Telemetry Samples in Selected Window
            </div>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              {mode === 'live'
                ? 'Waiting for Board 2 (/api/trend) telemetry packets.'
                : 'Empty-state view active. Restore demonstration series to resume plotting.'}
            </p>
            {showEmptyDemo && (
              <button
                type="button"
                onClick={() => setShowEmptyDemo(false)}
                className="mt-4 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950"
              >
                Restore Telemetry Data
              </button>
            )}
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Chart 1: Vibration RMS */}
            <div className="rounded-md border border-slate-800/80 bg-[#0b0e14]/70 p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">MPU6050 Vibration RMS (m/s²)</span>
                <span className="font-mono text-slate-400">Board 1 · I2C</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={filteredSeries}>
                    <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                    <XAxis dataKey="timeLabel" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} domain={[0, 'auto']} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111622', borderColor: '#334155', fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="vibRms" name="Measured RMS (m/s²)" stroke="#06b6d4" strokeWidth={2} dot={false} />
                    {showBaseline && (
                      <Line type="monotone" dataKey="vibBaseline" name="Historical Baseline" stroke="#64748b" strokeDasharray="4 4" dot={false} />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Ambient Temperature & BMP280 Sensor Temp */}
            <div className="rounded-md border border-slate-800/80 bg-[#0b0e14]/70 p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Ambient & Sensor Temperature (°C)</span>
                <span className="font-mono text-slate-400">DHT11 Ambient / BMP280 PCB</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={filteredSeries}>
                    <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                    <XAxis dataKey="timeLabel" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} domain={['auto', 'auto']} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111622', borderColor: '#334155', fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="ambientTempC" name="DHT11 Ambient (°C)" stroke="#10b981" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="bmpTempC" name="BMP280 PCB Temp (°C)" stroke="#38bdf8" strokeWidth={1.5} dot={false} connectNulls={false} />
                    {showBaseline && (
                      <Line type="monotone" dataKey="tempBaseline" name="Ambient Baseline" stroke="#64748b" strokeDasharray="4 4" dot={false} />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 3: Relative Humidity & Atmospheric Pressure */}
            <div className="rounded-md border border-slate-800/80 bg-[#0b0e14]/70 p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Humidity (%RH) & Pressure (hPa)</span>
                <span className="font-mono text-slate-400">DHT11 / BMP280</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={filteredSeries}>
                    <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                    <XAxis dataKey="timeLabel" stroke="#64748b" fontSize={11} />
                    <YAxis yAxisId="left" stroke="#64748b" fontSize={11} />
                    <YAxis yAxisId="right" orientation="right" stroke="#64748b" fontSize={11} domain={['auto', 'auto']} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111622', borderColor: '#334155', fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line yAxisId="left" type="monotone" dataKey="humidityPct" name="Humidity (%RH)" stroke="#818cf8" strokeWidth={2} dot={false} />
                    <Line yAxisId="right" type="monotone" dataKey="pressureHpa" name="Pressure (hPa)" stroke="#22d3ee" strokeWidth={2} dot={false} connectNulls={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 4: MQ-2 Raw ADC Response */}
            <div className="rounded-md border border-slate-800/80 bg-[#0b0e14]/70 p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">MQ-2 Raw ADC Response (0–4095)</span>
                <span className="font-mono text-slate-400">Uncalibrated · Board 3</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={filteredSeries}>
                    <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                    <XAxis dataKey="timeLabel" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} domain={[0, 'auto']} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111622', borderColor: '#334155', fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="mq2RawAdc" name="MQ-2 Raw ADC" stroke="#f59e0b" strokeWidth={2} dot={false} />
                    {showBaseline && (
                      <Line type="monotone" dataKey="mq2Baseline" name="Baseline Reference" stroke="#64748b" strokeDasharray="4 4" dot={false} />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
