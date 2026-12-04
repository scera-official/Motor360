import type { HardwareConfig, SystemStateSnapshot, TelemetryPoint } from '../types/motorguard';

export const DEFAULT_HARDWARE_CONFIG: HardwareConfig = {
  board2Url: 'http://192.168.4.1',
  pollIntervalMs: 3000,
  vibAlertThreshold: 2.2,
  mq2AlertAdc: 1400,
  autoCaptureIntervalMin: 15,
  hotspotSsid: 'MOTORGUARD_AP',
};

export interface HardwareApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 3500,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export class Esp32HardwareClient {
  private baseUrl: string;

  constructor(baseUrl: string = DEFAULT_HARDWARE_CONFIG.board2Url) {
    this.baseUrl = normalizeBaseUrl(baseUrl);
  }

  setBaseUrl(url: string) {
    this.baseUrl = normalizeBaseUrl(url);
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  getCameraImageUrl(captureId: number | string): string {
    return `${this.baseUrl}/cam?id=${encodeURIComponent(String(captureId))}`;
  }

  getExportCsvUrl(): string {
    return `${this.baseUrl}/api/export.csv`;
  }

  getExportTrendCsvUrl(): string {
    return `${this.baseUrl}/api/export_trend.csv`;
  }

  async getState(): Promise<HardwareApiResponse<SystemStateSnapshot>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/state`);
      if (!res.ok) {
        return { ok: false, error: `Board 2 HTTP ${res.status}` };
      }
      const raw = await res.json();
      return { ok: true, data: mapBoard2StatePayload(raw, this.baseUrl) };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error && err.name === 'AbortError'
            ? `Connection timeout reaching Board 2 (${this.baseUrl})`
            : `Unable to reach Board 2 at ${this.baseUrl}. Connect to Wi-Fi "${DEFAULT_HARDWARE_CONFIG.hotspotSsid}" or switch to Demo Mode.`,
      };
    }
  }

  async getHistory(): Promise<HardwareApiResponse<unknown[]>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/hist`);
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const raw = await res.json();
      return { ok: true, data: Array.isArray(raw) ? raw : raw.items ?? [] };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'History fetch failed' };
    }
  }

  async getTrend(): Promise<HardwareApiResponse<TelemetryPoint[]>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/trend`);
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const raw = await res.json();
      const arr = Array.isArray(raw) ? raw : raw.points ?? [];
      const mapped: TelemetryPoint[] = arr.map((pt: Record<string, unknown>, idx: number) => ({
        timeLabel: String(pt.t ?? pt.time ?? `#${idx + 1}`),
        timestamp: String(pt.ts ?? pt.timestamp ?? new Date().toISOString()),
        vibRms: typeof pt.vib_rms === 'number' ? pt.vib_rms : typeof pt.vibRms === 'number' ? pt.vibRms : null,
        ambientTempC: typeof pt.dht_temp === 'number' ? pt.dht_temp : typeof pt.ambientTempC === 'number' ? pt.ambientTempC : null,
        bmpTempC: typeof pt.bmp_temp === 'number' ? pt.bmp_temp : typeof pt.bmpTempC === 'number' ? pt.bmpTempC : null,
        humidityPct: typeof pt.dht_hum === 'number' ? pt.dht_hum : typeof pt.humidityPct === 'number' ? pt.humidityPct : null,
        pressureHpa: typeof pt.bmp_pres === 'number' ? pt.bmp_pres : typeof pt.pressureHpa === 'number' ? pt.pressureHpa : null,
        mq2RawAdc: typeof pt.mq2_adc === 'number' ? pt.mq2_adc : typeof pt.mq2RawAdc === 'number' ? pt.mq2RawAdc : null,
        alertCount: typeof pt.alerts === 'number' ? pt.alerts : 0,
        inspectionCount: typeof pt.inspections === 'number' ? pt.inspections : 0,
      }));
      return { ok: true, data: mapped };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Trend fetch failed' };
    }
  }

  async getConfig(): Promise<HardwareApiResponse<Partial<HardwareConfig>>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/cfg`);
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      return { ok: true, data: await res.json() };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Config read failed' };
    }
  }

  async updateConfig(cfg: Partial<HardwareConfig>): Promise<HardwareApiResponse<unknown>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/cfg`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      return { ok: true, data: await res.json().catch(() => ({})) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Config update failed' };
    }
  }

  async commandMotor(state: 'ON' | 'OFF'): Promise<HardwareApiResponse<unknown>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/motor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state, cmd: state === 'ON' ? 1 : 0 }),
      });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      return { ok: true, data: await res.json().catch(() => ({ state })) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Motor relay command failed' };
    }
  }

  async triggerCapture(): Promise<HardwareApiResponse<{ captureId?: number }>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/capture`, { method: 'POST' }, 6000);
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      return { ok: true, data: await res.json().catch(() => ({})) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Capture request failed' };
    }
  }

  async syncTime(epochSec = Math.floor(Date.now() / 1000)): Promise<HardwareApiResponse<unknown>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/time`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ epoch: epochSec, iso: new Date().toISOString() }),
      });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      return { ok: true, data: await res.json().catch(() => ({})) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Time sync failed' };
    }
  }

  async clearLogs(): Promise<HardwareApiResponse<unknown>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/clear`, { method: 'POST' });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      return { ok: true, data: await res.json().catch(() => ({})) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Clear logs failed' };
    }
  }

  async rebootBoard2(): Promise<HardwareApiResponse<unknown>> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/reboot`, { method: 'POST' });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      return { ok: true, data: await res.json().catch(() => ({})) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Reboot request failed' };
    }
  }
}

function numOrNull(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function mapBoard2StatePayload(raw: Record<string, unknown>, baseUrl: string): SystemStateSnapshot {
  const mpu = (raw.mpu6050 ?? raw.mpu ?? {}) as Record<string, unknown>;
  const bmp = (raw.bmp280 ?? raw.bmp ?? {}) as Record<string, unknown>;
  const dht = (raw.dht11 ?? raw.dht ?? {}) as Record<string, unknown>;
  const mq2 = (raw.mq2 ?? {}) as Record<string, unknown>;
  const flame = (raw.flame ?? {}) as Record<string, unknown>;
  const pir = (raw.pir ?? {}) as Record<string, unknown>;
  const cam = (raw.cam ?? raw.camera ?? {}) as Record<string, unknown>;

  const vibRms = numOrNull(mpu.vib_rms ?? mpu.rms ?? raw.vib_rms);
  const captureId = numOrNull(cam.id ?? cam.latest_id ?? raw.cam_id);
  const relayOn = raw.relay === 1 || raw.relay === true || raw.motor === 'ON' || raw.relayCommandState === 'ON';

  return {
    timestamp: typeof raw.ts === 'string' ? raw.ts : new Date().toISOString(),
    uptimeSeconds: typeof raw.uptime_s === 'number' ? raw.uptime_s : 0,
    inspectionId: typeof raw.insp_id === 'string' ? raw.insp_id : 'LIVE-BOARD2',
    motorCondition: vibRms === null ? 'Unknown' : vibRms > 2.2 ? 'Attention Required' : 'Nominal',
    systemStatus: 'Nominal',
    relayCommandState: relayOn ? 'ON' : 'OFF',
    relayFeedbackNote: `Commanded ${relayOn ? 'ON' : 'OFF'} via Board 2 relay endpoint`,
    board1Online: raw.b1_ok !== false,
    board2Online: true,
    board3Online: raw.b3_ok !== false,
    mpu6050: {
      health: vibRms !== null ? (vibRms > 2.2 ? 'Attention Required' : 'Operational') : 'Data Unavailable',
      vibRms,
      accX: numOrNull(mpu.ax ?? mpu.x),
      accY: numOrNull(mpu.ay ?? mpu.y),
      accZ: numOrNull(mpu.az ?? mpu.z),
      statusLabel: vibRms === null ? 'Data Unavailable' : vibRms > 2.2 ? 'Elevated Vibration' : 'Nominal',
    },
    bmp280: {
      health: numOrNull(bmp.pres ?? bmp.pressure) !== null ? 'Operational' : 'Data Unavailable',
      pressureHpa: numOrNull(bmp.pres ?? bmp.pressure),
      sensorTempC: numOrNull(bmp.temp ?? bmp.sensor_temp),
    },
    dht11: {
      health: numOrNull(dht.temp) !== null ? 'Operational' : 'Data Unavailable',
      ambientTempC: numOrNull(dht.temp),
      humidityPct: numOrNull(dht.hum ?? dht.humidity),
    },
    mq2: {
      health: mq2.warming ? 'Warming Up' : numOrNull(mq2.adc ?? mq2.raw) !== null ? 'Operational' : 'Data Unavailable',
      rawAdc: numOrNull(mq2.adc ?? mq2.raw),
      warmUpComplete: !mq2.warming,
      warmUpRemainingSec: typeof mq2.warmup_s === 'number' ? mq2.warmup_s : 0,
      warningStatus: mq2.warming ? 'Warming Up' : numOrNull(mq2.adc) === null ? 'Unavailable' : 'Normal',
    },
    flame: {
      health: typeof flame.detected === 'boolean' ? 'Operational' : 'Data Unavailable',
      detected: typeof flame.detected === 'boolean' ? flame.detected : null,
      rawDigital: numOrNull(flame.raw),
    },
    pir: {
      health: typeof pir.motion === 'boolean' ? 'Operational' : 'Data Unavailable',
      motionDetected: typeof pir.motion === 'boolean' ? pir.motion : null,
      lastMotionIso: typeof pir.last_iso === 'string' ? pir.last_iso : null,
    },
    camera: {
      health: cam.ok === false ? 'Data Unavailable' : 'Operational',
      available: cam.ok !== false,
      latestImageUrl: captureId !== null ? `${baseUrl}/cam?id=${captureId}` : null,
      latestCaptureId: captureId,
      resolution: typeof cam.res === 'string' ? cam.res : 'OV2640 JPEG',
    },
    gemini: {
      apiConfigured: true,
      latestInspectionStatus: 'Ready',
      lastInspectionAt: null,
    },
    diagnostics: [],
  };
}
