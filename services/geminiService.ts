
import { GoogleGenAI, Type } from "@google/genai";
import { Agent, Anomaly, SystemState } from '../types';

const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const status = error?.status || error?.error?.status || (error?.message?.includes('429') ? 429 : 500);
      const isRetryable = status === 429 || status === 'RESOURCE_EXHAUSTED' || (typeof status === 'number' && status >= 500);
      if (!isRetryable || i === maxRetries - 1) break;
      const waitTime = Math.pow(2, i) * 1000 + Math.random() * 1000;
      await delay(waitTime);
    }
  }
  throw lastError;
}

export const getNetworkInsights = async (
  agents: Agent[],
  anomalies: Anomaly[],
  systemState: SystemState
): Promise<string> => {
  try {
    const ai = getAI();
    const prompt = `
      Act as a senior Network AI Architect for EAI-PNC Control Center. 
      Analyze this system state for the Islamia University of Bahawalpur node:
      - Active Agents: ${systemState.activeAgents}
      - Total Power: ${systemState.totalPowerUsage}W
      - Global Temp: ${systemState.globalTemperature}°C
      - Recent Anomalies: ${anomalies.length}
      
      Agent Sample:
      ${agents.slice(0, 3).map(a => `${a.id} @ ${a.location}: Temp ${a.metrics.cpuTemperature}C`).join('\n')}
      
      Provide 3 high-priority strategic insights. Use technical, professional language.
    `;

    const response = await callWithRetry(() => ai.models.generateContent({
      model: 'gemini-flash-lite-latest',
      contents: prompt,
    }));

    return response.text || "No insights available.";
  } catch (error) {
    return "Neural Analysis Deferred: Capacity Limit Reached.";
  }
};

/**
 * Analyzes a group of anomalies to determine a potential root cause.
 */
export const analyzeAnomalyRootCause = async (
  anomalies: Anomaly[],
  affectedAgents: Agent[]
): Promise<{ rootCause: string; confidence: number }> => {
  try {
    const ai = getAI();
    const prompt = `
      Analyze these network anomalies and identify the potential root cause:
      Anomalies:
      ${anomalies.map(a => `- ${a.type}: ${a.description}`).join('\n')}
      
      Affected Agents:
      ${affectedAgents.map(a => `- ${a.id} (${a.type}) @ ${a.location}: Temp ${a.metrics.cpuTemperature}C, PoE ${a.metrics.poeUsage}W`).join('\n')}
      
      Provide a concise root cause analysis and a confidence score between 0 and 100.
    `;

    const response = await callWithRetry(() => ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rootCause: { type: Type.STRING, description: "Detailed root cause analysis" },
            confidence: { type: Type.NUMBER, description: "Confidence score (0-100)" }
          },
          required: ['rootCause', 'confidence']
        }
      }
    }));

    return JSON.parse(response.text || '{"rootCause": "Analysis failed", "confidence": 0}');
  } catch (error) {
    return { rootCause: "Neural analysis link failed. Diagnostics inconclusive.", confidence: 0 };
  }
};

export interface ChatParams {
  message: string;
  image?: { data: string; mimeType: string };
  useSearch?: boolean;
  useMaps?: boolean;
}

export const queryNeuralAssistant = async (params: ChatParams) => {
  const ai = getAI();
  const { message, image, useSearch, useMaps } = params;

  let modelName = 'gemini-3-pro-preview';
  const contents: any[] = [{ text: message }];
  const config: any = {};

  if (image) {
    contents.push({
      inlineData: {
        data: image.data,
        mimeType: image.mimeType
      }
    });
  }

  if (useSearch) {
    modelName = 'gemini-3-flash-preview';
    config.tools = [{ googleSearch: {} }];
  } else if (useMaps) {
    modelName = 'gemini-2.5-flash';
    config.tools = [{ googleMaps: {} }];
    try {
      const pos = await new Promise<GeolocationPosition>((res, rej) => 
        navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
      );
      config.toolConfig = {
        retrievalConfig: { latLng: { latitude: pos.coords.latitude, longitude: pos.coords.longitude } }
      };
    } catch (e) {}
  }

  try {
    const response = await callWithRetry(() => ai.models.generateContent({
      model: modelName,
      contents: { parts: contents },
      config: config
    }));

    const text = response.text || "";
    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    
    return { text, sources, model: modelName };
  } catch (error) {
    throw error;
  }
};
