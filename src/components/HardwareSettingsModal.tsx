import { useState } from 'react';
import { Clock, RefreshCw, RotateCw, Save, Trash2, Wifi, X } from 'lucide-react';
import type { HardwareConfig, OperatingMode } from '../types/motorguard';

interface HardwareSettingsModalProps {
  open: boolean;
  onClose: () => void;
  mode: OperatingMode;
  onChangeMode: (m: OperatingMode) => void;
  config: HardwareConfig;
  onSaveConfig: (cfg: HardwareConfig) => Promise<void>;
  onSyncTime: () => Promise<string>;
  onClearLogs: () => Promise<string>;
  onRebootBoard2: () => Promise<string>;
}

export function HardwareSettingsModal({
  open,
  onClose,
  mode,
  onChangeMode,
  config,
  onSaveConfig,
  onSyncTime,
  onClearLogs,
  onRebootBoard2,
}: HardwareSettingsModalProps) {
  const [draft, setDraft] = useState<HardwareConfig>(config);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSave = async () => {
    setBusy(true);
    setActionMsg(null);
    await onSaveConfig(draft);
    setActionMsg(
      mode === 'live'
        ? 'Configuration saved locally and pushed to Board 2 (/api/cfg).'
        : 'Hardware settings saved for Live Hardware Mode.',
    );
    setBusy(false);
  };

  const runAction = async (fn: () => Promise<string>) => {
    setBusy(true);
    setActionMsg(null);
    const msg = await fn();
    setActionMsg(msg);
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-xl rounded-lg border border-slate-700 bg-[#111622] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Wifi className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">
              Hardware Connection & Operating Mode
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-xs">
          {/* Operating Mode Switch */}
          <div>
            <div className="font-semibold text-slate-200">Active Telemetry Mode</div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onChangeMode('demo')}
                className={`rounded-md border p-3 text-left transition-colors ${
                  mode === 'demo'
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                    : 'border-slate-800 bg-[#0b0e14] text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold">DEMO MODE</div>
                <div className="mt-1 text-[11px] opacity-80">
                  Labeled sample telemetry & simulation scenarios without hardware attached.
                </div>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('live')}
                className={`rounded-md border p-3 text-left transition-colors ${
                  mode === 'live'
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-[#0b0e14] text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold">LIVE HARDWARE MODE</div>
                <div className="mt-1 text-[11px] opacity-80">
                  Direct HTTP polling to ESP32 Board 2 API. Never fakes missing hardware data.
                </div>
              </button>
            </div>
          </div>

          {/* Board 2 Address & Thresholds */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-300">
                Board 2 Base URL (ESP32-S3-CAM)
              </label>
              <input
                type="url"
                value={draft.board2Url}
                onChange={(e) => setDraft({ ...draft, board2Url: e.target.value })}
                placeholder="http://192.168.4.1"
                className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-300">Polling Interval (ms)</label>
              <input
                type="number"
                min={1000}
                max={30000}
                step={500}
                value={draft.pollIntervalMs}
                onChange={(e) => setDraft({ ...draft, pollIntervalMs: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-300">Vibration Alert (m/s² RMS)</label>
              <input
                type="number"
                step={0.1}
                min={0.5}
                value={draft.vibAlertThreshold}
                onChange={(e) => setDraft({ ...draft, vibAlertThreshold: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Board 2 Firmware Maintenance Commands */}
          <div className="border-t border-slate-800 pt-4">
            <div className="font-semibold text-slate-200">Board 2 Firmware Commands</div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(onSyncTime)}
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-slate-200 hover:border-cyan-500/50 disabled:opacity-50"
              >
                <Clock className="h-3.5 w-3.5 text-cyan-400" />
                <span>Sync Time (/api/time)</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(onClearLogs)}
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-slate-200 hover:border-amber-500/50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5 text-amber-400" />
                <span>Clear Logs (/api/clear)</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(onRebootBoard2)}
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-slate-200 hover:border-rose-500/50 disabled:opacity-50"
              >
                <RotateCw className="h-3.5 w-3.5 text-rose-400" />
                <span>Reboot Board 2 (/api/reboot)</span>
              </button>
            </div>
          </div>

          {actionMsg && (
            <div className="rounded border border-cyan-500/40 bg-cyan-950/30 px-3 py-2 text-cyan-200">
              {actionMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-700 px-4 py-2 text-slate-300 hover:text-white"
            >
              Close
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {busy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Save Settings</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
