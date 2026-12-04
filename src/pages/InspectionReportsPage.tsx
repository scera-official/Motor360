import { useMemo, useState } from 'react';
import { Download, Eye, Printer, Search, X } from 'lucide-react';
import type { DiagnosticSeverity, InspectionReportRecord } from '../types/motorguard';

interface InspectionReportsPageProps {
  reports: InspectionReportRecord[];
}

export function InspectionReportsPage({ reports }: InspectionReportsPageProps) {
  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | DiagnosticSeverity>('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'vib_desc'>('date_desc');
  const [selectedReport, setSelectedReport] = useState<InspectionReportRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = reports.filter((r) => {
      const matchesSeverity = severityFilter === 'ALL' || r.severity === severityFilter;
      const matchesQuery =
        !q ||
        r.id.toLowerCase().includes(q) ||
        r.inspectionType.toLowerCase().includes(q) ||
        r.report.overallCondition.toLowerCase().includes(q) ||
        r.report.finalSummary.toLowerCase().includes(q);
      return matchesSeverity && matchesQuery;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'vib_desc') {
        return (b.sensorSummary.vibRms ?? -1) - (a.sensorSummary.vibRms ?? -1);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [reports, query, severityFilter, sortBy]);

  const exportCsv = () => {
    const headers = [
      'Inspection_ID',
      'Date_UTC',
      'Inspection_Type',
      'Motor_Status',
      'Severity',
      'Source',
      'Vib_RMS_ms2',
      'Ambient_Temp_C',
      'Humidity_pct',
      'Pressure_hPa',
      'MQ2_Raw_ADC',
      'Overall_Condition',
    ];
    const rows = filtered.map((r) =>
      [
        r.id,
        r.createdAt,
        `"${r.inspectionType}"`,
        r.motorStatus,
        r.severity,
        r.source,
        r.sensorSummary.vibRms ?? '',
        r.sensorSummary.ambientTempC ?? '',
        r.sensorSummary.humidityPct ?? '',
        r.sensorSummary.pressureHpa ?? '',
        r.sensorSummary.mq2RawAdc ?? '',
        `"${r.report.overallCondition.replace(/"/g, '""')}"`,
      ].join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `motorguard_inspection_reports_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const severityTone = (s: DiagnosticSeverity) => {
    if (s === 'Nominal') return 'text-emerald-400';
    if (s === 'Advisory' || s === 'Warning') return 'text-amber-400';
    return 'text-rose-400';
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-6 py-8 lg:px-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Inspection Reports Archive
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Auditable motor inspection records combining OV2640 imagery, telemetry snapshots, and Gemini diagnostic conclusions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#151c2c] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Inspection ID, condition, or summary..."
            className="w-full rounded-md border border-slate-700 bg-[#111622] py-2 pr-3 pl-9 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by Severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | DiagnosticSeverity)}
            className="rounded-md border border-slate-700 bg-[#111622] px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="ALL">All Severities</option>
            <option value="Nominal">Nominal</option>
            <option value="Advisory">Advisory</option>
            <option value="Warning">Warning</option>
            <option value="Critical">Critical</option>
          </select>

          <select
            aria-label="Sort Reports"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date_desc' | 'date_asc' | 'vib_desc')}
            className="rounded-md border border-slate-700 bg-[#111622] px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="date_desc">Newest First</option>
            <option value="date_asc">Oldest First</option>
            <option value="vib_desc">Highest Vibration</option>
          </select>
        </div>
      </div>

      {/* Reports Table */}
      <div className="panel-surface overflow-hidden rounded-lg">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#151c2c] text-slate-400">
                <th className="px-4 py-3 font-medium">Inspection ID</th>
                <th className="px-4 py-3 font-medium">Date & Time</th>
                <th className="px-4 py-3 font-medium">Inspection Type</th>
                <th className="px-4 py-3 font-medium">Motor Status</th>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium text-right">Vib RMS</th>
                <th className="px-4 py-3 font-medium">Sensor Availability</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.length > 0 ? (
                filtered.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-800/35">
                    <td className="px-4 py-3 font-mono font-semibold text-cyan-300">{rep.id}</td>
                    <td className="px-4 py-3 font-mono text-slate-400 tabular-nums">
                      {new Date(rep.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-slate-200">{rep.inspectionType}</td>
                    <td className="px-4 py-3 text-slate-300">{rep.motorStatus}</td>
                    <td className={`px-4 py-3 font-semibold ${severityTone(rep.severity)}`}>
                      {rep.severity}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-200 tabular-nums">
                      {rep.sensorSummary.vibRms !== null ? `${rep.sensorSummary.vibRms.toFixed(2)} m/s²` : 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{rep.sensorAvailabilitySummary}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReport(rep)}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#0b0e14] px-2.5 py-1 text-xs font-medium text-cyan-300 hover:border-cyan-500/50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No inspection reports match the active filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Report Detail Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-slate-700 bg-[#111622] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono font-semibold text-cyan-400">{selectedReport.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(selectedReport.createdAt).toLocaleString()}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedReport.source === 'gemini_live' ? 'Live Gemini AI' : 'Demo Preview'}</span>
                </div>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  {selectedReport.inspectionType} — {selectedReport.severity}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-6 md:grid-cols-3">
              <div className="space-y-3">
                <img
                  src={selectedReport.imageUrl}
                  alt={`Inspection frame ${selectedReport.id}`}
                  referrerPolicy="no-referrer"
                  className="h-48 w-full rounded border border-slate-800 object-cover"
                />
                <div className="rounded border border-slate-800 bg-[#0b0e14] p-3 font-mono text-[11px] text-slate-300 space-y-1">
                  <div>Vib RMS: {selectedReport.sensorSummary.vibRms ?? 'N/A'} m/s²</div>
                  <div>Ambient Temp: {selectedReport.sensorSummary.ambientTempC ?? 'N/A'} °C</div>
                  <div>Humidity: {selectedReport.sensorSummary.humidityPct ?? 'N/A'} %RH</div>
                  <div>Pressure: {selectedReport.sensorSummary.pressureHpa ?? 'N/A'} hPa</div>
                  <div>MQ-2 Raw ADC: {selectedReport.sensorSummary.mq2RawAdc ?? 'N/A'}</div>
                  <div>Relay Cmd: {selectedReport.sensorSummary.relayCommand}</div>
                  <div>Availability: {selectedReport.sensorAvailabilitySummary}</div>
                </div>
              </div>

              <div className="space-y-4 text-xs leading-relaxed md:col-span-2">
                <div>
                  <div className="font-semibold text-white">Overall Condition</div>
                  <p className="mt-1 text-slate-300">{selectedReport.report.overallCondition}</p>
                </div>
                <div>
                  <div className="font-semibold text-cyan-300">Sensor & Camera Observations</div>
                  <ul className="mt-1 space-y-1 text-slate-300">
                    {selectedReport.report.sensorObservations.map((x, i) => (
                      <li key={`s-${i}`}>• {x}</li>
                    ))}
                    {selectedReport.report.cameraObservations.map((x, i) => (
                      <li key={`c-${i}`}>• {x}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-amber-300">Possible Causes (Hypotheses)</div>
                  <ul className="mt-1 space-y-1 text-slate-300">
                    {selectedReport.report.possibleCauses.map((x, i) => (
                      <li key={i}>• {x}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-emerald-300">Recommended Actions & Maintenance</div>
                  <ul className="mt-1 space-y-1 text-slate-300">
                    {selectedReport.report.recommendedActions.map((x, i) => (
                      <li key={`a-${i}`}>• {x}</li>
                    ))}
                    {selectedReport.report.maintenanceRecommendations.map((x, i) => (
                      <li key={`m-${i}`}>• {x}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded border border-slate-800 bg-[#0b0e14] p-3">
                  <div className="font-semibold text-slate-200">Missing Information & Limitations</div>
                  <ul className="mt-1 space-y-1 text-slate-400">
                    {selectedReport.report.missingInformation.map((x, i) => (
                      <li key={i}>• {x}</li>
                    ))}
                  </ul>
                  <p className="mt-2 font-medium text-slate-200">
                    Summary: {selectedReport.report.finalSummary}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
