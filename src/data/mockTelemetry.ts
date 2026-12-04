import type {
  InspectionReportRecord,
  SystemStateSnapshot,
  TelemetryPoint,
} from '../types/motorguard';

export const DEMO_IMAGES = {
  nominal: '/src/assets/images/motor_inspection_nominal_1796286799882.jpg',
  warning: '/src/assets/images/motor_inspection_warning_1796286799967.jpg',
  ventBuildup: '/src/assets/images/motor_inspection_vent_buildup_1796286801758.jpg',
  esp32Bench: '/src/assets/images/esp32_prototype_bench_1796286801765.jpg',
};

export type DemoScenario = 'nominal' | 'elevated_vibration' | 'mq2_warming' | 'sensor_degraded';

export function buildDemoState(
  scenario: DemoScenario,
  relayOn: boolean,
  apiConfigured: boolean,
  tickOffset = 0,
): SystemStateSnapshot {
  const now = new Date();
  const jitter = (amp: number, phase = 0) =>
    Number((Math.sin(tickOffset * 0.7 + phase) * amp).toFixed(2));

  const baseVib = !relayOn
    ? 0.08 + Math.abs(jitter(0.02, 1))
    : scenario === 'elevated_vibration'
      ? 2.84 + jitter(0.25, 0.5)
      : 0.72 + jitter(0.07, 0.5);

  const mq2Warming = scenario === 'mq2_warming';
  const degraded = scenario === 'sensor_degraded';

  const vibStatus =
    baseVib > 2.2
      ? 'Elevated Vibration — Inspection Recommended'
      : relayOn
        ? 'Within Demonstration Baseline'
        : 'Idle / Ambient Floor';

  const mq2Adc = mq2Warming
    ? 1180 + Math.round(jitter(35, 2) * 10)
    : scenario === 'elevated_vibration'
      ? 612 + Math.round(jitter(12, 1))
      : 428 + Math.round(jitter(9, 1));

  return {
    timestamp: now.toISOString(),
    uptimeSeconds: 14820 + tickOffset * 2,
    inspectionId: 'INSP-2026-0418',
    motorCondition:
      scenario === 'elevated_vibration'
        ? 'Attention Required'
        : degraded
          ? 'Advisory'
          : 'Nominal',
    systemStatus: degraded ? 'Degraded' : mq2Warming ? 'Warming Up' : 'Nominal',
    relayCommandState: relayOn ? 'ON' : 'OFF',
    relayFeedbackNote: relayOn
      ? 'Commanded ON (Demo Simulation — physical rotation not independently verified by encoder)'
      : 'Commanded OFF (Demo Simulation)',
    board1Online: true,
    board2Online: true,
    board3Online: !degraded,
    mpu6050: {
      health: scenario === 'elevated_vibration' ? 'Attention Required' : 'Operational',
      vibRms: Number(baseVib.toFixed(2)),
      accX: Number(((relayOn ? 0.41 : 0.03) + jitter(0.06, 0.3)).toFixed(2)),
      accY: Number(((relayOn ? 0.36 : 0.02) + jitter(0.05, 1.4)).toFixed(2)),
      accZ: Number((9.81 + (relayOn ? jitter(0.18, 2.2) : jitter(0.02, 2.2))).toFixed(2)),
      statusLabel: vibStatus,
    },
    bmp280: {
      health: degraded ? 'Data Unavailable' : 'Operational',
      pressureHpa: degraded ? null : Number((1012.4 + jitter(0.2, 0.8)).toFixed(1)),
      sensorTempC: degraded ? null : Number((29.4 + jitter(0.1, 1.1)).toFixed(1)),
    },
    dht11: {
      health: 'Operational',
      ambientTempC: Number((26.8 + jitter(0.2, 0.4)).toFixed(1)),
      humidityPct: Number((48.0 + jitter(0.8, 1.9)).toFixed(1)),
    },
    mq2: {
      health: mq2Warming ? 'Warming Up' : degraded ? 'Recovering' : 'Operational',
      rawAdc: mq2Adc,
      warmUpComplete: !mq2Warming,
      warmUpRemainingSec: mq2Warming ? Math.max(0, 95 - (tickOffset % 90)) : 0,
      warningStatus: mq2Warming
        ? 'Warming Up'
        : scenario === 'elevated_vibration'
          ? 'Elevated Baseline'
          : 'Normal',
    },
    flame: {
      health: degraded ? 'Data Unavailable' : 'Operational',
      detected: degraded ? null : false,
      rawDigital: degraded ? null : 1,
    },
    pir: {
      health: 'Operational',
      motionDetected: tickOffset % 9 === 0,
      lastMotionIso: new Date(now.getTime() - 42000).toISOString(),
    },
    camera: {
      health: 'Operational',
      available: true,
      latestImageUrl:
        scenario === 'elevated_vibration' ? DEMO_IMAGES.warning : DEMO_IMAGES.nominal,
      latestCaptureId: 418,
      resolution: '1024x768 (OV2640 JPEG)',
    },
    gemini: {
      apiConfigured,
      latestInspectionStatus: apiConfigured ? 'Ready' : 'Demo Only',
      lastInspectionAt: new Date(now.getTime() - 1800000).toISOString(),
    },
    diagnostics: [
      {
        sensorId: 'mpu6050',
        name: 'MPU6050 6-Axis Accelerometer',
        board: 'Board 1 (ESP32-S3)',
        interfaceType: 'I2C (0x68)',
        measurement: 'RMS Vibration & X/Y/Z Acceleration',
        unit: 'm/s²',
        healthState: scenario === 'elevated_vibration' ? 'Attention Required' : 'Operational',
        lastValidReading: `${baseVib.toFixed(2)} m/s² RMS`,
        lastCommTime: now.toLocaleTimeString(),
        consecutiveFailures: 0,
        faultCategory: scenario === 'elevated_vibration' ? 'Threshold Exceedance' : 'None',
        recoveryAttempts: 0,
        correctiveAction:
          scenario === 'elevated_vibration'
            ? 'Inspect mounting feet bolts, coupling alignment, and run Gemini visual inspection.'
            : 'Nominal operation.',
      },
      {
        sensorId: 'bmp280',
        name: 'BMP280 Barometric & Sensor Temp',
        board: 'Board 1 (ESP32-S3)',
        interfaceType: 'I2C (0x76)',
        measurement: 'Atmospheric Pressure & PCB Sensor Temp',
        unit: 'hPa / °C',
        healthState: degraded ? 'Data Unavailable' : 'Operational',
        lastValidReading: degraded ? '1012.3 hPa (stale)' : '1012.4 hPa / 29.4 °C',
        lastCommTime: degraded ? '2m 14s ago' : now.toLocaleTimeString(),
        consecutiveFailures: degraded ? 4 : 0,
        faultCategory: degraded ? 'I2C NACK Timeout' : 'None',
        recoveryAttempts: degraded ? 2 : 0,
        correctiveAction: degraded
          ? 'Verify 3.3V rail and SDA/SCL (GPIO 8/9) pull-up integrity on Board 1.'
          : 'Nominal operation.',
      },
      {
        sensorId: 'dht11',
        name: 'DHT11 Ambient Temp & Humidity',
        board: 'Board 1 (ESP32-S3)',
        interfaceType: 'Single-Wire (GPIO 4)',
        measurement: 'Ambient Air Temperature & Relative Humidity',
        unit: '°C / %RH',
        healthState: 'Operational',
        lastValidReading: '26.8 °C / 48.0 %RH',
        lastCommTime: now.toLocaleTimeString(),
        consecutiveFailures: 0,
        faultCategory: 'None',
        recoveryAttempts: 0,
        correctiveAction: 'Nominal operation.',
      },
      {
        sensorId: 'mq2',
        name: 'MQ-2 Gas & Smoke Sensor',
        board: 'Board 3 (ESP32 DevKit V1)',
        interfaceType: 'ADC1_CH6 (GPIO 34)',
        measurement: 'Uncalibrated Raw ADC Response',
        unit: 'ADC counts (0–4095)',
        healthState: mq2Warming ? 'Warming Up' : degraded ? 'Recovering' : 'Operational',
        lastValidReading: `${mq2Adc} raw ADC`,
        lastCommTime: now.toLocaleTimeString(),
        consecutiveFailures: degraded ? 1 : 0,
        faultCategory: mq2Warming ? 'Heater Pre-Heat Active' : degraded ? 'Wi-Fi Packet Jitter' : 'None',
        recoveryAttempts: degraded ? 1 : 0,
        correctiveAction: mq2Warming
          ? 'Wait for 120s SnO2 heater thermal stabilization before evaluating baseline.'
          : 'Nominal operation.',
      },
      {
        sensorId: 'flame',
        name: 'IR Flame Sensor Module',
        board: 'Board 3 (ESP32 DevKit V1)',
        interfaceType: 'Digital GPIO 27',
        measurement: 'IR Flame Presence (760–1100 nm)',
        unit: 'Boolean State',
        healthState: degraded ? 'Data Unavailable' : 'Operational',
        lastValidReading: degraded ? 'Clear (stale)' : 'Clear (No IR Flame)',
        lastCommTime: degraded ? '1m 48s ago' : now.toLocaleTimeString(),
        consecutiveFailures: degraded ? 3 : 0,
        faultCategory: degraded ? 'Board 3 Link Drop' : 'None',
        recoveryAttempts: degraded ? 2 : 0,
        correctiveAction: degraded
          ? 'Check Board 3 Wi-Fi STA connection to 192.168.4.1.'
          : 'Nominal operation.',
      },
      {
        sensorId: 'pir',
        name: 'HC-SR501 PIR Motion Sensor',
        board: 'Board 3 (ESP32 DevKit V1)',
        interfaceType: 'Digital GPIO 26',
        measurement: 'Personnel Proximity Motion',
        unit: 'Motion Event',
        healthState: 'Operational',
        lastValidReading: 'Standby (Last motion 42s ago)',
        lastCommTime: now.toLocaleTimeString(),
        consecutiveFailures: 0,
        faultCategory: 'None',
        recoveryAttempts: 0,
        correctiveAction: 'Nominal operation.',
      },
      {
        sensorId: 'camera',
        name: 'OV2640 Inspection Camera',
        board: 'Board 2 (ESP32-S3-CAM)',
        interfaceType: '8-bit DVP + PSRAM',
        measurement: 'Visual Motor Inspection Frames',
        unit: 'JPEG Frame',
        healthState: 'Operational',
        lastValidReading: 'Frame #418 (1024x768)',
        lastCommTime: now.toLocaleTimeString(),
        consecutiveFailures: 0,
        faultCategory: 'None',
        correctiveAction: 'Nominal operation.',
        recoveryAttempts: 0,
      },
    ],
  };
}

export function buildDemoTelemetrySeries(
  range: '15m' | '1h' | '24h' | '7d',
  scenario: DemoScenario,
): TelemetryPoint[] {
  const count = range === '15m' ? 18 : range === '1h' ? 24 : range === '24h' ? 24 : 21;
  const now = Date.now();
  const stepMs =
    range === '15m'
      ? 50 * 1000
      : range === '1h'
        ? 150 * 1000
        : range === '24h'
          ? 3600 * 1000
          : 8 * 3600 * 1000;

  return Array.from({ length: count }, (_, idx) => {
    const t = new Date(now - (count - 1 - idx) * stepMs);
    const wave = Math.sin(idx * 0.45);
    const spike = scenario === 'elevated_vibration' && idx > count - 6 ? 1.85 : 0;
    const degradedGap = scenario === 'sensor_degraded' && idx >= count - 4;

    const timeLabel =
      range === '7d'
        ? `${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}h`
        : `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;

    return {
      timeLabel,
      timestamp: t.toISOString(),
      vibRms: Number((0.68 + Math.abs(wave) * 0.22 + spike).toFixed(2)),
      ambientTempC: Number((26.2 + wave * 0.8 + (idx / count) * 0.6).toFixed(1)),
      bmpTempC: degradedGap ? null : Number((28.8 + wave * 0.7 + (idx / count) * 0.5).toFixed(1)),
      humidityPct: Number((47.5 - wave * 2.1).toFixed(1)),
      pressureHpa: degradedGap ? null : Number((1012.2 + Math.cos(idx * 0.3) * 0.9).toFixed(1)),
      mq2RawAdc:
        scenario === 'mq2_warming' && idx > count - 5
          ? 1140 + idx * 8
          : Math.round(420 + wave * 18 + (spike > 0 ? 180 : 0)),
      alertCount: spike > 0 || degradedGap ? 1 : 0,
      inspectionCount: idx % 6 === 0 ? 1 : 0,
    };
  });
}

export const INITIAL_DEMO_REPORTS: InspectionReportRecord[] = [
  {
    id: 'INSP-2026-0418',
    createdAt: '2026-12-02T14:22:00Z',
    inspectionType: 'Routine Scheduled Inspection',
    motorStatus: 'Nominal',
    severity: 'Nominal',
    source: 'demo_preview',
    imageUrl: DEMO_IMAGES.nominal,
    sensorAvailabilitySummary: '7 / 7 sensors Operational',
    sensorSummary: {
      vibRms: 0.71,
      ambientTempC: 26.5,
      humidityPct: 47.2,
      pressureHpa: 1012.6,
      mq2RawAdc: 422,
      flameDetected: false,
      pirMotion: false,
      relayCommand: 'ON',
    },
    report: {
      overallCondition:
        'Induction motor test unit and surrounding environment appear within demonstration baseline limits.',
      severity: 'Nominal',
      sensorObservations: [
        'MPU6050 RMS vibration measured at 0.71 m/s² (within baseline threshold < 2.20 m/s²).',
        'DHT11 ambient air temperature is 26.5 °C with 47.2 %RH; BMP280 barometric pressure is 1012.6 hPa.',
        'MQ-2 raw ADC response is 422 counts (stable relative to warmed-up baseline); IR flame sensor reports clear.',
      ],
      cameraObservations: [
        'Cast stator housing and axial cooling fins are clean with no visible particulate bridging.',
        'Drive-end shaft extension and coupling guard hardware appear seated without visible corrosion.',
        'Terminal box lid and cable gland appear properly sealed.',
      ],
      possibleCauses: [
        'No active fault hypotheses indicated by current visual or scalar telemetry inputs.',
      ],
      supportingEvidence: [
        'Low RMS vibration correlates with visually aligned test-bench mounting.',
        'Steady MQ-2 raw ADC and clear flame sensor indicate absence of smoke or thermal arcing signatures.',
      ],
      recommendedActions: [
        'Continue periodic automated monitoring.',
        'Keep fan intake clearance unobstructed around test bench.',
      ],
      maintenanceRecommendations: [
        'Log next routine visual and vibration baseline check after 40 operating hours.',
      ],
      missingInformation: [
        'Motor stator surface or winding temperature is NOT measured (prototype has ambient DHT11 and PCB BMP280 only).',
        'Motor phase current, supply voltage, and shaft RPM encoder feedback are unavailable.',
        'Frequency-domain FFT vibration spectrum is not captured by current scalar RMS telemetry.',
      ],
      confidenceAndLimitations: {
        confidenceLevel: 'Moderate',
        rationale:
          'All seven prototype sensors are operational and camera framing is sharp, but electrical load and direct motor temperature are unmeasured.',
        limitations: [
          'MQ-2 ADC counts are uncalibrated and cannot quantify gas concentration in ppm.',
          'Time-domain MPU6050 RMS cannot rule out early-stage localized bearing micro-spalling.',
        ],
      },
      finalSummary:
        'Demo baseline inspection shows nominal visual condition and steady low-amplitude vibration. No immediate corrective intervention indicated.',
    },
  },
  {
    id: 'INSP-2026-0415',
    createdAt: '2026-12-01T18:05:00Z',
    inspectionType: 'Vibration Anomaly Follow-Up',
    motorStatus: 'Attention Required',
    severity: 'Warning',
    source: 'demo_preview',
    imageUrl: DEMO_IMAGES.warning,
    sensorAvailabilitySummary: '7 / 7 sensors Operational',
    sensorSummary: {
      vibRms: 2.84,
      ambientTempC: 27.9,
      humidityPct: 51.0,
      pressureHpa: 1011.8,
      mq2RawAdc: 598,
      flameDetected: false,
      pirMotion: true,
      relayCommand: 'ON',
    },
    report: {
      overallCondition:
        'Elevated housing vibration accompanied by visible dust accumulation on cooling fins and base fastener oxidation.',
      severity: 'Warning',
      sensorObservations: [
        'MPU6050 RMS vibration rose to 2.84 m/s², exceeding the 2.20 m/s² advisory threshold.',
        'MQ-2 raw ADC response measured 598 counts (modest upward drift from 420 baseline, uncalibrated).',
        'DHT11 ambient air temperature is 27.9 °C at 51.0 %RH; PIR motion detected near bench.',
      ],
      cameraObservations: [
        'Fine particulate dust coating visible across lower stator cooling fins.',
        'Surface oxidation/discoloration observed around cast mounting base anchor bolts and washers.',
      ],
      possibleCauses: [
        'Unconfirmed hypothesis: Mounting foot looseness or soft-foot condition amplifying structural vibration.',
        'Unconfirmed hypothesis: Shaft/coupling misalignment or early rotor unbalance.',
        'Unconfirmed hypothesis: Elevated MQ-2 baseline could reflect airborne shop dust during test run rather than insulation off-gassing.',
      ],
      supportingEvidence: [
        'Elevated RMS vibration coincides with visual rust/fretting cues near base hold-down bolts.',
      ],
      recommendedActions: [
        'Command motor relay OFF before physical inspection and verify zero motion.',
        'Check torque on all four mounting base anchor bolts.',
      ],
      maintenanceRecommendations: [
        'Brush and vacuum accumulated dust from stator cooling fins.',
        'Perform dial-indicator shaft alignment check and inspect elastomer coupling insert.',
      ],
      missingInformation: [
        'Direct motor housing/winding temperature is unknown (no surface thermal sensor installed).',
        'FFT frequency breakdown is unavailable to distinguish 1x unbalance from bearing defect frequencies.',
      ],
      confidenceAndLimitations: {
        confidenceLevel: 'Moderate',
        rationale:
          'Strong correlation between elevated MPU6050 RMS and base bolt visual wear, though root cause requires mechanical check.',
        limitations: [
          'Cannot diagnose a specific bearing fault from scalar MPU6050 RMS alone.',
          'MQ-2 shift is uncalibrated and non-selective across smoke, VOCs, and dust.',
        ],
      },
      finalSummary:
        'Warning issued due to 2.84 m/s² vibration and mounting-foot oxidation cues. Recommend safe shutdown and mechanical fastener/alignment verification.',
    },
  },
  {
    id: 'INSP-2026-0411',
    createdAt: '2026-11-30T10:40:00Z',
    inspectionType: 'Cooling & Airflow Audit',
    motorStatus: 'Advisory',
    severity: 'Advisory',
    source: 'demo_preview',
    imageUrl: DEMO_IMAGES.ventBuildup,
    sensorAvailabilitySummary: '6 / 7 sensors Operational (BMP280 recovering)',
    sensorSummary: {
      vibRms: 0.94,
      ambientTempC: 28.4,
      humidityPct: 49.5,
      pressureHpa: null,
      mq2RawAdc: 445,
      flameDetected: false,
      pirMotion: false,
      relayCommand: 'ON',
    },
    report: {
      overallCondition:
        'Partial airflow obstruction detected on TEFC rear fan shroud; barometric sensor temporarily unavailable.',
      severity: 'Advisory',
      sensorObservations: [
        'MPU6050 RMS vibration at 0.94 m/s² (nominal mechanical range).',
        'BMP280 pressure and sensor temperature unavailable during snapshot.',
        'DHT11 ambient air temperature is 28.4 °C; MQ-2 raw ADC is 445.',
      ],
      cameraObservations: [
        'Noticeable lint and fibrous debris accumulated across the rear fan cover intake grille slots.',
        'Minor surface oxidation along cowl perimeter lip.',
      ],
      possibleCauses: [
        'Unconfirmed hypothesis: Reduced cooling airflow across stator fins may elevate winding temperature during sustained duty.',
      ],
      supportingEvidence: [
        'Direct visual evidence of grille slot occlusion in OV2640 rear-angle frame.',
      ],
      recommendedActions: [
        'Schedule safe downtime to clear intake shroud debris with dry compressed air or soft brush.',
        'Verify Board 1 I2C wiring for BMP280 recovery.',
      ],
      maintenanceRecommendations: [
        'Increase visual fan-cowl cleaning cadence in dusty bench environments.',
      ],
      missingInformation: [
        'Motor winding/frame surface temperature is not instrumented on the prototype.',
        'BMP280 barometric reading missing for this cycle.',
      ],
      confidenceAndLimitations: {
        confidenceLevel: 'Moderate',
        rationale:
          'Visual obstruction is clearly confirmed by camera frame; thermal impact cannot be quantified without surface temperature sensing.',
        limitations: [
          'Thermal restriction risk is inferred visually rather than measured directly on motor casing.',
        ],
      },
      finalSummary:
        'Advisory notice: mechanical vibration remains nominal, but fan intake lint buildup warrants cleaning to preserve motor cooling capacity.',
    },
  },
];
