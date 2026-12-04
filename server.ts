import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const SYSTEM_INSTRUCTION = `You are the MOTORGUARD 360 Industrial Motor Diagnostic Engine.
You analyze multi-sensor telemetry from a three-board ESP32 monitoring prototype alongside visual inspection imagery from an OV2640 or uploaded inspection camera.

STRICT ENGINEERING INTEGRITY RULES:
1. Clearly separate MEASURED VALUES, VISUAL OBSERVATIONS, POSSIBLE CAUSES, and UNCONFIRMED HYPOTHESES.
2. NEVER label BMP280 sensor temperature or DHT11 ambient temperature as motor winding or motor surface temperature. They measure ambient air / PCB sensor temperature only.
3. NEVER interpret raw MQ-2 ADC counts (0-4095) as calibrated gas concentration in ppm or ppb. Describe them strictly as raw uncalibrated gas/smoke sensor ADC response and delta from baseline.
4. NEVER claim that time-domain MPU6050 vibration RMS or X/Y/Z acceleration establishes a specific bearing defect, rotor bar fault, or shaft misalignment with certainty. Frame mechanical anomalies as possible causes requiring physical/FFT verification.
5. NEVER fabricate missing sensor readings. If any sensor is marked "Data Unavailable", "Initializing", or "Warming Up", explicitly list it under missingInformation and account for it in confidenceAndLimitations.
6. The motor relay command state (ON/OFF) indicates only the commanded relay state unless physical rotation or current feedback is explicitly confirmed.
7. Maintain a precise, objective, engineering-report tone suitable for industrial reliability engineers.`;

const DIAGNOSTIC_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overallCondition: {
      type: Type.STRING,
      description: 'Concise overall engineering condition statement.',
    },
    severity: {
      type: Type.STRING,
      description: 'One of: Nominal, Advisory, Warning, Critical, Indeterminate',
    },
    sensorObservations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Strictly factual observations derived from the supplied sensor readings with exact units.',
    },
    cameraObservations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Visual observations strictly from the provided motor image (cleanliness, dust, alignment, obstructions, corrosion, wiring).',
    },
    possibleCauses: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Unconfirmed engineering hypotheses explaining observed anomalies, never stated as proven fact.',
    },
    supportingEvidence: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Correlations linking specific measured sensor values and visual cues.',
    },
    recommendedActions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Immediate operational checks or safety actions for the operator.',
    },
    maintenanceRecommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Scheduled preventive or corrective maintenance tasks.',
    },
    missingInformation: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Explicit list of unmeasured parameters (e.g., motor surface/winding temp, phase current, RPM, FFT spectrum, calibrated gas ppm) and any unavailable sensors.',
    },
    confidenceAndLimitations: {
      type: Type.OBJECT,
      properties: {
        confidenceLevel: {
          type: Type.STRING,
          description: 'High, Moderate, or Low based on sensor completeness and image clarity.',
        },
        rationale: {
          type: Type.STRING,
          description: 'Explanation of confidence level given available inputs.',
        },
        limitations: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Specific hardware and diagnostic scope limitations.',
        },
      },
      required: ['confidenceLevel', 'rationale', 'limitations'],
    },
    finalSummary: {
      type: Type.STRING,
      description: 'Executive engineering conclusion summarizing status and next step.',
    },
  },
  required: [
    'overallCondition',
    'severity',
    'sensorObservations',
    'cameraObservations',
    'possibleCauses',
    'supportingEvidence',
    'recommendedActions',
    'maintenanceRecommendations',
    'missingInformation',
    'confidenceAndLimitations',
    'finalSummary',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'motorguard-360' });
  });

  app.get('/api/ai/status', (_req, res) => {
    const apiKey = getConfiguredApiKey();
    res.json({
      configured: Boolean(apiKey),
      model: 'gemini-4-hydrogen',
      mode: apiKey ? 'live_gemini_api' : 'demo_unconfigured',
    });
  });

  app.post('/api/ai/inspect', async (req, res) => {
    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        message: 'Gemini API key is not configured on the server. Use Demo Diagnostic Preview or configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { imageBase64, mimeType, inspectionType, sensorSnapshot, notes } = req.body ?? {};

    if (!inspectionType || typeof inspectionType !== 'string') {
      res.status(400).json({ error: 'INVALID_REQUEST', message: 'inspectionType is required.' });
      return;
    }

    if (!sensorSnapshot || typeof sensorSnapshot !== 'object') {
      res.status(400).json({ error: 'INVALID_REQUEST', message: 'sensorSnapshot object is required.' });
      return;
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (typeof imageBase64 === 'string' && imageBase64.length > 0) {
      const normalizedMime = typeof mimeType === 'string' ? mimeType.toLowerCase() : 'image/jpeg';
      if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
        res.status(400).json({ error: 'INVALID_IMAGE_TYPE', message: 'Supported image formats: JPEG, PNG, WebP.' });
        return;
      }
      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      if (cleanBase64.length > 8 * 1024 * 1024) {
        res.status(413).json({ error: 'IMAGE_TOO_LARGE', message: 'Image payload exceeds 8MB limit.' });
        return;
      }
      parts.push({
        inlineData: {
          mimeType: normalizedMime,
          data: cleanBase64,
        },
      });
    }

    const promptText = `Perform a structured MOTORGUARD 360 industrial motor inspection.
Inspection Type: ${inspectionType}
Operator Notes: ${typeof notes === 'string' && notes.trim() ? notes.trim() : 'None provided'}

Measured Telemetry Snapshot (JSON):
${JSON.stringify(sensorSnapshot, null, 2)}

Remember:
- Do not fabricate missing readings.
- Do not treat BMP280/DHT11 temperature as motor surface temperature.
- Do not treat raw MQ-2 ADC counts as calibrated gas ppm.
- Separate measured facts, visual observations, and unconfirmed hypotheses.`;

    parts.push({ text: promptText });

    try {
      const ai = createGeminiClient(apiKey);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: DIAGNOSTIC_SCHEMA,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'EMPTY_RESPONSE', message: 'Gemini returned an empty diagnostic response.' });
        return;
      }

      const report = JSON.parse(rawText);
      res.json({
        source: 'gemini_live',
        model: 'gemini-4-hydrogen',
        generatedAt: new Date().toISOString(),
        report,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected Gemini API error';
      console.error('Gemini inspection error:', message);
      res.status(502).json({
        error: 'GEMINI_API_ERROR',
        message: `Gemini inspection failed: ${message}`,
      });
    }
  });

  app.post('/api/ai/followup', async (req, res) => {
    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        message: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const { reportContext, history, question } = req.body ?? {};
    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'INVALID_REQUEST', message: 'A non-empty follow-up question is required.' });
      return;
    }

    const sanitizedHistory = Array.isArray(history)
      ? history.slice(-10).map((m: { role?: string; text?: string }) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          text: String(m.text ?? '').slice(0, 2000),
        }))
      : [];

    const contextPrompt = `Current Inspection Report Context:
${JSON.stringify(reportContext ?? {}, null, 2)}

Conversation History:
${sanitizedHistory.map((h) => `${h.role.toUpperCase()}: ${h.text}`).join('\n')}

Engineer Question:
${question.trim().slice(0, 1500)}`;

    try {
      const ai = createGeminiClient(apiKey);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: contextPrompt,
        config: {
          systemInstruction:
            SYSTEM_INSTRUCTION +
            '\nAnswer the engineer follow-up concisely in plain technical prose or structured bullet points. Never fabricate readings not present in the report context.',
        },
      });

      res.json({
        source: 'gemini_live',
        answer: (response.text ?? '').trim() || 'No response text generated.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected Gemini API error';
      console.error('Gemini follow-up error:', message);
      res.status(502).json({
        error: 'GEMINI_API_ERROR',
        message: `Gemini follow-up failed: ${message}`,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MOTORGUARD 360 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
