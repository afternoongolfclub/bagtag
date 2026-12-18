import { AIScanResult } from "../types.ts";
import { auth } from "../lib/firebase.ts";

// AI lookups run in a Netlify function (netlify/functions/ai.mts) that calls
// the Claude API, so the API key never reaches the browser. Errors carry a
// user-facing message.

async function callAI<T>(action: string, payload: Record<string, unknown>): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to use AI lookups.');
  const token = await user.getIdToken();

  let res: Response;
  try {
    res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action, ...payload }),
    });
  } catch {
    throw new Error("Couldn't reach the AI service. Check your connection.");
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || 'The AI lookup failed. Try again.');
  return data as T;
}

export const analyzeClubImage = (base64Data: string, mimeType: string): Promise<AIScanResult> =>
  callAI('analyzeClub', { data: base64Data, mimeType });

export const analyzeReceiptImage = (base64Data: string, mimeType: string): Promise<AIScanResult> =>
  callAI('analyzeReceipt', { data: base64Data, mimeType });

export const searchClubDatabase = (query: string): Promise<AIScanResult> =>
  callAI('search', { query });

export const getTradeInEstimate = async (brand: string, model: string, type: string, composition?: string[]): Promise<{ low: number; high: number }> => {
  const parsed = await callAI<{ low?: number; high?: number }>('tradeIn', { brand, model, type, composition });
  if (!parsed?.low || !parsed?.high) throw new Error("Couldn't get a trade-in value for this club.");
  return { low: parsed.low, high: parsed.high };
};
