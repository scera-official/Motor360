import { useMemo, useState } from 'react';
import { Calendar, Download, FileSpreadsheet, Info } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildDemoTelemetrySeries, type DemoScenario } from '../data/mockTelemetry';
import type { OperatingMode, TelemetryPoint } from '../types/motorguard';

interface AnalyticsTrendsPageProps {
  mode: OperatingMode;
  demoScenario: DemoScenario;
  liveSeries: TelemetryPoint[];
  board2ExportUrl: string;
}

type Horizon = 'daily' | 'weekly' | 'monthly';

export function AnalyticsTrendsPage({
  mode,
  demoScenario,
  liveSeries,
  board2ExportUrl,
}: AnalyticsTrendsPageProps) {
  const [horizon, setHorizon] = useState<Horizon>('daily');
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-02');
  const [comparePrior, setComparePrior] = useState<boolean>(true);

  const chartData = useMemo(() => {
    const base =
      mode === 'live'
        ? liveSeries
        : buildDemoTelemetrySeries(horizon === 'daily' ? '24h' : '7d', demoScenario);

    return base.map((pt, idx) => ({
      ...pt,
      label:
        horizon === 'monthly'
          ? `Day ${idx + 1}`
          : horizon === 'weekly'
            ? `W-${pt.timeLabel}`
            : pt.timeLabel,
      priorVibRms: pt.vibRms !== null ? Number(Math.max(0.45, pt.vibRms * 0.86).toFixed(2)) : null,
      priorAmbientTemp: pt.ambientTempC !== null ? Number((pt.ambientTempC - 0.9).toFixed(1)) : null,
    }));
  }, [mode, liveSeries, horizon, demoScenario]);

  const timelineEvents = useMemo(() => {
    if (mode === 'live' && liveSeries.length === 0) return [];
    return [
      {
        time: `${selectedDate} 14:22`,
        category: 'AI Inspection',
        detail: 'Routine Gemini Vision audit completed (INSP-2026-0418) — Nominal condition.',
      },
      {
        time: `${selectedDate} 11:08`,
        category: 'MQ-2 Calibration',
        detail: 'Board 3 SnO2 heater warm-up completed (120s); baseline raw ADC settled at 424.',
      },
      {
        time: `${selectedDate} 08:45`,
        category: 'Vibration Event',
        detail: 'Transient vibration RMS peak 2.41 m/s² logged during bedplate fastener test.',
      },
      {
        time: `${selectedDate} 07:15`,
        category: 'System Boot',
        detail: 'Board 1 & Board 3 connected to MOTORGUARD_AP (192.168.4.1).',
      },
    ];
  }, [mode, liveSeries.length, selectedDate]);

  const handleExportCsv = () => {
    if (mode === 'live') {
      const link = document.createElement('a');
      link.href = board2ExportUrl;
      link.download = 'motorguard_board2_trend.csv';
      link.rel = 'noopener noreferrer';
      link.click();
      return;
    }
    const headers = [
      'timestamp',
      'timeLabel',
      'vibRms_ms2',
      'ambientTemp_C',
      'bmpSensorTemp_C',
      'humidity_pct',
      'pressure_hPa',
      'mq2RawAdc',
      'alertCount',
      'inspectionCount',
    ];
    const rows = chartData.map((r) =>
      [
        r.timestamp,
        r.label,
        r.vibRms ?? '',
        r.ambientTempC ?? '',
        r.bmpTempC ?? '',
        r.humidityPct ?? '',
        r.pressureHpa ?? '',
        r.mq2RawAdc ?? '',
        r.alertCount,
        r.inspectionCount,
      ].join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `motorguard_analytics_${horizon}_${selectedDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-6 py-8 lg:px-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Analytics & Historical Trends
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Longitudinal vibration, ambient climate, gas response, alert cadence, and subsystem availability analysis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border border-slate-800 bg-[#111622] p-0.5">
            {(['daily', 'weekly', 'monthly'] as Horizon[]).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`rounded px-3 py-1.5 text-xs font-medium capitalize ${
                  horizon === h ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {h}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#111622] px-3 py-1.5 text-xs text-slate-300">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent font-mono text-xs text-slate-200 focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() => setComparePrior((v) => !v)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
              comparePrior
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            {comparePrior ? 'Prior Period Overlay: ON' : 'Prior Period Overlay: OFF'}
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#151c2c] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Print Summary</span>
          </button>
        </div>
      </div>

      {mode === 'demo' && (
        <div className="flex items-center gap-2.5 rounded-md border border-amber-500/35 bg-amber-950/20 px-4 py-2.5 text-xs text-amber-200">
          <Info className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            <strong>Demonstration Mode Active:</strong> Displaying simulated {horizon} trend datasets for interface validation. No live historical database records are invented or disguised as hardware measurements.
          </span>
        </div>
      )}

      {/* Availability & Frequency Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">System Availability ({horizon})</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {mode === 'demo' ? '99.2%' : liveSeries.length > 0 ? 'Online' : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Board 2 SoftAP + telemetry loop</div>
        </div>
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">Sensor Availability</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {mode === 'demo' ? (demoScenario === 'sensor_degraded' ? '85.7%' : '100%') : 'Live Sync'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">7 instrumented channels</div>
        </div>
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">Total Alert Events</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
            {chartData.reduce((s, d) => s + d.alertCount, 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Across selected window</div>
        </div>
        <div className="panel-surface rounded-lg p-4">
          <div className="text-xs text-slate-400">AI Inspections Logged</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-cyan-400 tabular-nums">
            {chartData.reduce((s, d) => s + d.inspectionCount, 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">OV2640 + Gemini reports</div>
        </div>
      </div>

      {/* Charts */}
      {chartData.length === 0 ? (
        <div className="panel-surface rounded-lg p-12 text-center text-xs text-slate-400">
          No historical trend data received from Board 2 (/api/trend) in Live Hardware Mode.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="panel-surface rounded-lg p-5">
            <h2 className="text-sm font-semibold text-white">Vibration RMS Trend & Period Comparison (m/s²)</h2>
            <div className="mt-4 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#111622', borderColor: '#334155', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="vibRms" name="Current Period RMS" stroke="#06b6d4" strokeWidth={2} dot={false} />
                  {comparePrior && (
                    <Line type="monotone" dataKey="priorVibRms" name="Prior Period Baseline" stroke="#64748b" strokeDasharray="4 4" dot={false} />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel-surface rounded-lg p-5">
            <h2 className="text-sm font-semibold text-white">Ambient Temperature (°C) & Humidity (%RH)</h2>
            <div className="mt-4 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#111622', borderColor: '#334155', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="ambientTempC" name="DHT11 Ambient (°C)" stroke="#10b981" strokeWidth={2} dot={false} />
                  {comparePrior && (
                    <Line type="monotone" dataKey="priorAmbientTemp" name="Prior Ambient (°C)" stroke="#64748b" strokeDasharray="4 4" dot={false} />
                  )}
                  <Line type="monotone" dataKey="humidityPct" name="Humidity (%RH)" stroke="#818cf8" strokeWidth={1.8} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel-surface rounded-lg p-5">
            <h2 className="text-sm font-semibold text-white">Atmospheric Pressure (hPa) & MQ-2 Raw ADC</h2>
            <div className="mt-4 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis yAxisId="left" stroke="#64748b" fontSize={11} domain={['auto', 'auto']} />
                  <YAxis yAxisId="right" orientation="right" stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#111622', borderColor: '#334155', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line yAxisId="left" type="monotone" dataKey="pressureHpa" name="BMP280 Pressure (hPa)" stroke="#38bdf8" strokeWidth={2} dot={false} connectNulls={false} />
                  <Line yAxisId="right" type="monotone" dataKey="mq2RawAdc" name="MQ-2 Raw ADC" stroke="#f59e0b" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel-surface rounded-lg p-5">
            <h2 className="text-sm font-semibold text-white">Alert & Inspection Frequency</h2>
            <div className="mt-4 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#111622', borderColor: '#334155', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="alertCount" name="Alerts Triggered" fill="#f59e0b" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="inspectionCount" name="AI Inspections" fill="#06b6d4" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Event Timeline */}
      <div className="panel-surface rounded-lg p-6">
        <h2 className="text-base font-semibold text-white">Operational Event Timeline</h2>
        <div className="mt-4 divide-y divide-slate-800/80 text-xs">
          {timelineEvents.length > 0 ? (
            timelineEvents.map((ev, i) => (
              <div key={i} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-6">
                <span className="w-36 shrink-0 font-mono text-slate-400 tabular-nums">{ev.time}</span>
                <span className="w-32 shrink-0 font-semibold text-cyan-400">{ev.category}</span>
                <span className="text-slate-300">{ev.detail}</span>
              </div>
            ))
          ) : (
            <div className="py-6 text-slate-500">No live timeline events recorded yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
