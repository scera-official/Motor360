import { useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  CheckCircle2,
  MessageSquare,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import { DEMO_IMAGES, INITIAL_DEMO_REPORTS } from '../data/mockTelemetry';
import type {
  GeminiDiagnosticReport,
  InspectionReportRecord,
  OperatingMode,
  SystemStateSnapshot,
} from '../types/motorguard';

interface AiDiagnosticsPageProps {
  mode: OperatingMode;
  state: SystemStateSnapshot;
  aiConfigured: boolean;
  reports: InspectionReportRecord[];
  onSaveReport: (report: InspectionReportRecord) => void;
}

const SAMPLE_FRAMES = [
  { id: 'nominal', label: 'Nominal Test Rig Frame', url: DEMO_IMAGES.nominal },
  { id: 'warning', label: 'Dust & Base Bolt Oxidation', url: DEMO_IMAGES.warning },
  { id: 'vent', label: 'Rear Fan Cowl Lint Buildup', url: DEMO_IMAGES.ventBuildup },
];

const INSPECTION_TYPES = [
  'Routine Scheduled Inspection',
  'Vibration Anomaly Follow-Up',
  'Cooling & Airflow Audit',
  'Pre-Startup Safety Check',
  'Post-Maintenance Verification',
];

async function imageUrlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  if (url.startsWith('data:')) {
    const [header, data] = url.split(',');
    const mimeMatch = header.match(/data:([^;]+);/);
    return { base64: data, mimeType: mimeMatch?.[1] ?? 'image/jpeg' };
  }
  const res = await fetch(url);
  const blob = await res.blob();
  const mimeType = blob.type || 'image/jpeg';
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result ?? '');
      resolve(result.split(',')[1] ?? '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  return { base64, mimeType };
}

export function AiDiagnosticsPage({
  mode,
  state,
  aiConfigured,
  reports,
  onSaveReport,
}: AiDiagnosticsPageProps) {
  const [selectedImageUrl, setSelectedImageUrl] = useState<string>(
    state.camera.latestImageUrl ?? DEMO_IMAGES.nominal,
  );
  const [inspectionType, setInspectionType] = useState<string>(INSPECTION_TYPES[0]);
  const [operatorNotes, setOperatorNotes] = useState<string>('');
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<GeminiDiagnosticReport | null>(
    reports[0]?.report ?? null,
  );
  const [reportSource, setReportSource] = useState<'gemini_live' | 'demo_preview'>('demo_preview');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Follow-up conversation state
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedImageUrl(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const buildSensorSnapshotPayload = () => ({
    mode,
    timestamp: state.timestamp,
    relayCommandState: state.relayCommandState,
    mpu6050: {
      health: state.mpu6050.health,
      vibrationRms_ms2: state.mpu6050.vibRms,
      accX_ms2: state.mpu6050.accX,
      accY_ms2: state.mpu6050.accY,
      accZ_ms2: state.mpu6050.accZ,
    },
    bmp280: {
      health: state.bmp280.health,
      pressure_hPa: state.bmp280.pressureHpa,
      pcbSensorTemp_C: state.bmp280.sensorTempC,
      note: 'PCB ambient sensor temperature only, NOT motor surface temp',
    },
    dht11: {
      health: state.dht11.health,
      ambientAirTemp_C: state.dht11.ambientTempC,
      relativeHumidity_pct: state.dht11.humidityPct,
    },
    mq2: {
      health: state.mq2.health,
      rawAdc_0_4095: state.mq2.rawAdc,
      warmUpComplete: state.mq2.warmUpComplete,
      note: 'Raw uncalibrated ADC response, NOT calibrated ppm',
    },
    flameSensor: {
      health: state.flame.health,
      flameDetected: state.flame.detected,
    },
    pirMotion: {
      health: state.pir.health,
      motionDetected: state.pir.motionDetected,
    },
  });

  const runLiveInspection = async () => {
    setIsRunning(true);
    setErrorMsg(null);
    setSavedBanner(null);
    try {
      const { base64, mimeType } = await imageUrlToBase64(selectedImageUrl);
      const res = await fetch('/api/ai/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          inspectionType,
          sensorSnapshot: buildSensorSnapshotPayload(),
          notes: operatorNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message ?? 'Gemini inspection failed.');
        return;
      }
      setActiveReport(data.report);
      setReportSource('gemini_live');
      setChatHistory([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error running inspection.');
    } finally {
      setIsRunning(false);
    }
  };

  const runDemoPreviewInspection = () => {
    setErrorMsg(null);
    setSavedBanner(null);
    const matched =
      selectedImageUrl === DEMO_IMAGES.warning
        ? INITIAL_DEMO_REPORTS[1].report
        : selectedImageUrl === DEMO_IMAGES.ventBuildup
          ? INITIAL_DEMO_REPORTS[2].report
          : INITIAL_DEMO_REPORTS[0].report;
    setActiveReport(matched);
    setReportSource('demo_preview');
    setChatHistory([]);
  };

  const handleSaveCurrentReport = () => {
    if (!activeReport) return;
    const newId = `INSP-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const record: InspectionReportRecord = {
      id: newId,
      createdAt: new Date().toISOString(),
      inspectionType,
      motorStatus: activeReport.severity === 'Nominal' ? 'Nominal' : 'Attention Required',
      severity: activeReport.severity,
      source: reportSource,
      imageUrl: selectedImageUrl,
      sensorAvailabilitySummary: `${state.diagnostics.filter((d) => d.healthState === 'Operational').length || 7} / 7 sensors active`,
      sensorSummary: {
        vibRms: state.mpu6050.vibRms,
        ambientTempC: state.dht11.ambientTempC,
        humidityPct: state.dht11.humidityPct,
        pressureHpa: state.bmp280.pressureHpa,
        mq2RawAdc: state.mq2.rawAdc,
        flameDetected: state.flame.detected,
        pirMotion: state.pir.motionDetected,
        relayCommand: state.relayCommandState,
      },
      report: activeReport,
    };
    onSaveReport(record);
    setSavedBanner(`Report ${newId} saved to Inspection Reports.`);
  };

  const handleAskFollowup = async () => {
    if (!questionInput.trim() || !activeReport) return;
    const q = questionInput.trim();
    setQuestionInput('');
    const nextHistory = [...chatHistory, { role: 'user' as const, text: q }];
    setChatHistory(nextHistory);

    if (!aiConfigured) {
      setChatHistory([
        ...nextHistory,
        {
          role: 'assistant',
          text: '[Demo Follow-Up Preview] Live Gemini API is not configured on this server. Based on the current inspection report, verify physical mounting bolts and note that direct motor casing temperature requires an external IR/thermocouple probe not installed on the 3-board prototype.',
        },
      ]);
      return;
    }

    setIsAsking(true);
    try {
      const res = await fetch('/api/ai/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportContext: { report: activeReport, sensors: buildSensorSnapshotPayload() },
          history: chatHistory,
          question: q,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatHistory([
          ...nextHistory,
          { role: 'assistant', text: `Error: ${data.message ?? 'Follow-up request failed.'}` },
        ]);
      } else {
        setChatHistory([...nextHistory, { role: 'assistant', text: data.answer }]);
      }
    } catch (err) {
      setChatHistory([
        ...nextHistory,
        {
          role: 'assistant',
          text: `Network error: ${err instanceof Error ? err.message : 'Unable to reach server'}`,
        },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-6 py-8 lg:px-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Gemini AI Diagnostic Centre
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Multimodal motor inspection fusing OV2640 camera frames with ESP32 telemetry under strict engineering boundaries.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-400">Server AI Engine:</span>
          <span className={`font-semibold ${aiConfigured ? 'text-emerald-400' : 'text-amber-400'}`}>
            {aiConfigured ? 'Gemini API Connected (Server-Side)' : 'Demo Preview Mode (API Unconfigured)'}
          </span>
        </div>
      </div>

      {!aiConfigured && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/35 bg-amber-950/25 p-4 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <span className="font-semibold">Gemini API Key Not Configured:</span> You can preview the
            11-section diagnostic report workflow using clearly labeled Demo Diagnostic Previews, or
            configure <span className="font-mono">GEMINI_API_KEY</span> in Settings &gt; Secrets to run live Gemini Vision inspections.
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Image Input, Inspection Type & Telemetry Snapshot */}
        <div className="space-y-5 lg:col-span-5">
          <div className="panel-surface rounded-lg p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Inspection Image Preview</h2>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-cyan-500/50">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Photo</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            <div className="mt-3 overflow-hidden rounded-md border border-slate-800 bg-[#0b0e14]">
              <img
                src={selectedImageUrl}
                alt="Motor inspection preview"
                referrerPolicy="no-referrer"
                className="h-60 w-full object-cover"
              />
            </div>

            <div className="mt-3">
              <div className="text-xs text-slate-400">Sample Prototype Camera Captures</div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {SAMPLE_FRAMES.map((frame) => (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => setSelectedImageUrl(frame.url)}
                    className={`overflow-hidden rounded border text-left transition-colors ${
                      selectedImageUrl === frame.url
                        ? 'border-cyan-500 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#0b0e14] hover:border-slate-700'
                    }`}
                  >
                    <img
                      src={frame.url}
                      alt={frame.label}
                      referrerPolicy="no-referrer"
                      className="h-14 w-full object-cover"
                    />
                    <div className="truncate px-1.5 py-1 text-[11px] text-slate-300">{frame.label}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-3 border-t border-slate-800 pt-4">
              <div>
                <label className="block text-xs font-medium text-slate-300">Inspection Type</label>
                <select
                  value={inspectionType}
                  onChange={(e) => setInspectionType(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
                >
                  {INSPECTION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">Operator Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={operatorNotes}
                  onChange={(e) => setOperatorNotes(e.target.value)}
                  placeholder="e.g., Audible rattle near drive-end base foot during run..."
                  className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Available Sensor Snapshot */}
            <div className="mt-4 rounded-md border border-slate-800 bg-[#0b0e14] p-3">
              <div className="text-xs font-semibold text-slate-300">Attached Sensor Snapshot</div>
              <div className="mt-2 grid grid-cols-2 gap-y-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                <div>MPU6050 RMS: <span className="text-slate-200">{state.mpu6050.vibRms ?? 'N/A'} m/s²</span></div>
                <div>DHT11 Amb: <span className="text-slate-200">{state.dht11.ambientTempC ?? 'N/A'} °C</span></div>
                <div>Humidity: <span className="text-slate-200">{state.dht11.humidityPct ?? 'N/A'} %RH</span></div>
                <div>BMP280 Pres: <span className="text-slate-200">{state.bmp280.pressureHpa ?? 'N/A'} hPa</span></div>
                <div>MQ-2 Raw ADC: <span className="text-slate-200">{state.mq2.rawAdc ?? 'N/A'}</span></div>
                <div>Relay Cmd: <span className="text-slate-200">{state.relayCommandState}</span></div>
              </div>
            </div>

            {errorMsg && (
              <div className="mt-3 rounded border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {aiConfigured ? (
                <button
                  type="button"
                  onClick={runLiveInspection}
                  disabled={isRunning}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{isRunning ? 'Running Gemini Inspection...' : 'Start AI Inspection'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={runDemoPreviewInspection}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-amber-500/50 bg-amber-500/20 px-4 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Run Demo Diagnostic Preview</span>
                </button>
              )}
            </div>
          </div>

          {/* Inspection History Quick Picker */}
          <div className="panel-surface rounded-lg p-5">
            <h3 className="text-sm font-semibold text-white">Recent Inspection History</h3>
            <div className="mt-3 space-y-2">
              {reports.slice(0, 4).map((rep) => (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => {
                    setActiveReport(rep.report);
                    setSelectedImageUrl(rep.imageUrl);
                    setReportSource(rep.source === 'gemini_live' ? 'gemini_live' : 'demo_preview');
                    setChatHistory([]);
                  }}
                  className="flex w-full items-center justify-between rounded-md border border-slate-800 bg-[#0b0e14] px-3 py-2 text-left text-xs hover:border-cyan-500/40"
                >
                  <div>
                    <div className="font-mono font-semibold text-slate-200">{rep.id}</div>
                    <div className="text-[11px] text-slate-400">{rep.inspectionType}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium text-cyan-400">{rep.severity}</div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(rep.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Structured 11-Section Report + Follow-up Chat */}
        <div className="space-y-5 lg:col-span-7">
          {activeReport ? (
            <div className="panel-surface rounded-lg p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-cyan-400">
                      {reportSource === 'gemini_live'
                        ? 'Live Gemini Vision Diagnostic Report'
                        : 'Demo Diagnostic Preview (Simulated Report)'}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-400">Severity: <strong className="text-white">{activeReport.severity}</strong></span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-semibold text-white">
                    {activeReport.overallCondition}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleSaveCurrentReport}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#151c2c] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
                >
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  <span>Save Report</span>
                </button>
              </div>

              {savedBanner && (
                <div className="mt-4 flex items-center gap-2 rounded border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{savedBanner}</span>
                </div>
              )}

              <div className="mt-5 grid gap-5 text-xs leading-relaxed">
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <h3 className="font-semibold text-cyan-300">3. Sensor-Based Observations (Measured)</h3>
                    <ul className="mt-2 space-y-1.5 text-slate-300">
                      {activeReport.sensorObservations.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold text-cyan-300">4. Camera-Based Observations (Visual)</h3>
                    <ul className="mt-2 space-y-1.5 text-slate-300">
                      {activeReport.cameraObservations.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="grid gap-5 border-t border-slate-800/80 pt-4 md:grid-cols-2">
                  <div>
                    <h3 className="font-semibold text-amber-300">5. Possible Causes (Unconfirmed Hypotheses)</h3>
                    <ul className="mt-2 space-y-1.5 text-slate-300">
                      {activeReport.possibleCauses.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-200">6. Supporting Evidence</h3>
                    <ul className="mt-2 space-y-1.5 text-slate-300">
                      {activeReport.supportingEvidence.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="grid gap-5 border-t border-slate-800/80 pt-4 md:grid-cols-2">
                  <div>
                    <h3 className="font-semibold text-emerald-300">7. Recommended Actions</h3>
                    <ul className="mt-2 space-y-1.5 text-slate-300">
                      {activeReport.recommendedActions.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-200">8. Maintenance Recommendations</h3>
                    <ul className="mt-2 space-y-1.5 text-slate-300">
                      {activeReport.maintenanceRecommendations.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="grid gap-5 border-t border-slate-800/80 pt-4 md:grid-cols-2">
                  <div>
                    <h3 className="font-semibold text-rose-300">9. Missing Information</h3>
                    <ul className="mt-2 space-y-1.5 text-slate-400">
                      {activeReport.missingInformation.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-200">
                      10. Confidence & Limitations ({activeReport.confidenceAndLimitations.confidenceLevel})
                    </h3>
                    <p className="mt-1.5 text-slate-300">{activeReport.confidenceAndLimitations.rationale}</p>
                    <ul className="mt-1.5 space-y-1 text-slate-400">
                      {activeReport.confidenceAndLimitations.limitations.map((lim, i) => (
                        <li key={i}>• {lim}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-md border border-slate-800 bg-[#0b0e14] p-4">
                  <div className="font-semibold text-white">11. Final Engineering Summary</div>
                  <p className="mt-1 text-slate-300">{activeReport.finalSummary}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="panel-surface rounded-lg p-10 text-center text-xs text-slate-400">
              Select a motor image and run an inspection to view the structured 11-part report.
            </div>
          )}

          {/* Follow-up Engineering Conversation Panel */}
          <div className="panel-surface rounded-lg p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <MessageSquare className="h-4 w-4 text-cyan-400" />
              <span>Follow-Up Engineering Questions</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Ask clarifying questions grounded in the active inspection report and hardware scope.
            </p>

            {chatHistory.length > 0 && (
              <div className="mt-4 max-h-64 space-y-3 overflow-y-auto rounded-md border border-slate-800 bg-[#0b0e14] p-3">
                {chatHistory.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`rounded-md p-3 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-8 bg-cyan-500/15 text-cyan-100'
                        : 'mr-8 border border-slate-800 bg-[#111622] text-slate-200'
                    }`}
                  >
                    <div className="mb-1 font-mono text-[10px] text-slate-400">
                      {msg.role === 'user' ? 'Engineer' : 'MOTORGUARD Diagnostic AI'}
                    </div>
                    <div className="whitespace-pre-wrap">{msg.text}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleAskFollowup();
                }}
                placeholder="Ask about vibration threshold, cooling fins, or missing sensors..."
                className="flex-1 rounded-md border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleAskFollowup()}
                disabled={isAsking || !questionInput.trim() || !activeReport}
                className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{isAsking ? 'Sending...' : 'Ask'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
