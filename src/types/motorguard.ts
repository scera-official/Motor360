export type AppPage =
  | 'home'
  | 'monitoring'
  | 'motor-lab'
  | 'diagnostics'
  | 'sensors'
  | 'analytics'
  | 'reports'
  | 'architecture'
  | 'hardware-setup'
  | 'specs'
  | 'about';

export type OperatingMode = 'demo' | 'live';

export type SensorHealthState =
  | 'Operational'
  | 'Initializing'
  | 'Warming Up'
  | 'Attention Required'
  | 'Data Unavailable'
  | 'Recovering';

export type DiagnosticSeverity =
  | 'Nominal'
  | 'Advisory'
  | 'Warning'
  | 'Critical'
  | 'Indeterminate';

export interface SensorDiagnosticRecord {
  sensorId: string;
  name: string;
  board: 'Board 1 (ESP32-S3)' | 'Board 2 (ESP32-S3-CAM)' | 'Board 3 (ESP32 DevKit V1)';
  interfaceType: string;
  measurement: string;
  unit: string;
  healthState: SensorHealthState;
  lastValidReading: string;
  lastCommTime: string;
  consecutiveFailures: number;
  faultCategory: string;
  recoveryAttempts: number;
  correctiveAction: string;
}

export interface SystemStateSnapshot {
  timestamp: string;
  uptimeSeconds: number;
  inspectionId: string;
  motorCondition: 'Nominal' | 'Advisory' | 'Attention Required' | 'Fault Alert' | 'Unknown';
  systemStatus: 'Nominal' | 'Degraded' | 'Offline' | 'Warming Up';
  relayCommandState: 'ON' | 'OFF';
  relayFeedbackNote: string;
  board1Online: boolean;
  board2Online: boolean;
  board3Online: boolean;
  mpu6050: {
    health: SensorHealthState;
    vibRms: number | null; // m/s^2 or g RMS
    accX: number | null;
    accY: number | null;
    accZ: number | null;
    statusLabel: string;
  };
  bmp280: {
    health: SensorHealthState;
    pressureHpa: number | null;
    sensorTempC: number | null; // Explicitly BMP280 PCB/air sensor temp, NOT motor surface
  };
  dht11: {
    health: SensorHealthState;
    ambientTempC: number | null; // Explicitly ambient temperature
    humidityPct: number | null;
  };
  mq2: {
    health: SensorHealthState;
    rawAdc: number | null; // 0-4095 raw ADC count, NOT calibrated ppm
    warmUpComplete: boolean;
    warmUpRemainingSec: number;
    warningStatus: 'Normal' | 'Elevated Baseline' | 'Warning Threshold' | 'Warming Up' | 'Unavailable';
  };
  flame: {
    health: SensorHealthState;
    detected: boolean | null;
    rawDigital: number | null;
  };
  pir: {
    health: SensorHealthState;
    motionDetected: boolean | null;
    lastMotionIso: string | null;
  };
  camera: {
    health: SensorHealthState;
    available: boolean;
    latestImageUrl: string | null;
    latestCaptureId: number | null;
    resolution: string;
  };
  gemini: {
    apiConfigured: boolean;
    latestInspectionStatus: 'Ready' | 'Completed' | 'Demo Only' | 'Error';
    lastInspectionAt: string | null;
  };
  diagnostics: SensorDiagnosticRecord[];
}

export interface TelemetryPoint {
  timeLabel: string;
  timestamp: string;
  vibRms: number | null;
  ambientTempC: number | null;
  bmpTempC: number | null;
  humidityPct: number | null;
  pressureHpa: number | null;
  mq2RawAdc: number | null;
  alertCount: number;
  inspectionCount: number;
}

export interface GeminiDiagnosticReport {
  overallCondition: string;
  severity: DiagnosticSeverity;
  sensorObservations: string[];
  cameraObservations: string[];
  possibleCauses: string[];
  supportingEvidence: string[];
  recommendedActions: string[];
  maintenanceRecommendations: string[];
  missingInformation: string[];
  confidenceAndLimitations: {
    confidenceLevel: string;
    rationale: string;
    limitations: string[];
  };
  finalSummary: string;
}

export interface InspectionReportRecord {
  id: string;
  createdAt: string;
  inspectionType: string;
  motorStatus: string;
  severity: DiagnosticSeverity;
  source: 'gemini_live' | 'demo_preview' | 'board2_stored';
  imageUrl: string;
  sensorAvailabilitySummary: string;
  sensorSummary: {
    vibRms: number | null;
    ambientTempC: number | null;
    humidityPct: number | null;
    pressureHpa: number | null;
    mq2RawAdc: number | null;
    flameDetected: boolean | null;
    pirMotion: boolean | null;
    relayCommand: 'ON' | 'OFF';
  };
  report: GeminiDiagnosticReport;
}

export interface HardwareConfig {
  board2Url: string;
  pollIntervalMs: number;
  vibAlertThreshold: number;
  mq2AlertAdc: number;
  autoCaptureIntervalMin: number;
  hotspotSsid: string;
}

export interface MotorComponentSpec {
  id:
    | 'housing'
    | 'cooling-fins'
    | 'shaft'
    | 'bearings'
    | 'fan-cover'
    | 'terminal-box'
    | 'mounting-base';
  name: string;
  category: 'Structural' | 'Rotating' | 'Thermal' | 'Electrical';
  functionDesc: string;
  monitoringRelevance: string;
  inspectionConsiderations: string[];
  associatedSensors: string[];
  sensorDisclaimer?: string;
}
