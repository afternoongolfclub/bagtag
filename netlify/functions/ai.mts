import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { getStore } from '@netlify/blobs';
import { takeLookup } from '../lib/dailyLimit.mts';

// Server-side Claude proxy for BagTag's AI lookups. The API key lives only in
// Netlify's environment (ANTHROPIC_API_KEY), and each action has a fixed prompt
// so the endpoint can't be used as a general-purpose relay. Callers must send
// a Firebase ID token.

const FIREBASE_PROJECT_ID = 'bagtag-9bd42';
const MODEL = 'claude-opus-5-5';
const MAX_IMAGE_BASE64 = 7_000_000; // Claude accepts images up to 5 MB
const DEFAULT_DAILY_LIMIT = 30; // per user; override with the AI_DAILY_LIMIT env var
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;

const firebaseKeys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

const ClubSchema = z.object({
  brand: z.string().describe('The manufacturer, e.g. TaylorMade or Callaway'),
  model: z.string().describe('The specific model name, e.g. Qi10 or T200'),
  type: z.enum(['Driver', 'Fairway Wood', 'Hybrid', 'Iron', 'Wedge', 'Putter', 'Accessory', 'Other']),
  loft: z.string().optional().describe('Loft in degrees, e.g. 9.5 or 56'),
  shaftMakeModel: z.string().optional().describe('Shaft manufacturer and model'),
  shaftStiffness: z.string().optional().describe('Shaft flex, e.g. Stiff or Regular'),
});

const ReceiptSchema = z.object({
  price: z.number().describe('Total price paid, in USD'),
  purchaseDate: z.string().optional().describe('Purchase date in YYYY-MM-DD format'),
});

const TradeInSchema = z.object({
  low: z.number().describe('Low trade-in estimate in USD'),
  high: z.number().describe('High trade-in estimate in USD'),
});

type Job = {
  content: Anthropic.Beta.BetaContentBlockParam[] | string;
  schema: z.ZodType;
  effort: 'low' | 'medium';
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

// Returns the Firebase user id for a valid ID token, or null.
async function verifyUser(req: Request): Promise<string | null> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, firebaseKeys, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

// Builds the Claude request for each allowed action from the caller's inputs.
function buildJob(action: string, body: any): Job | null {
  switch (action) {
    case 'analyzeClub':
    case 'analyzeReceipt': {
      const data = str(body.data, MAX_IMAGE_BASE64);
      const mediaType = IMAGE_TYPES.find(t => t === body.mimeType);
      if (!data || !mediaType) return null;
      const isClub = action === 'analyzeClub';
      return {
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data } },
          {
            type: 'text',
            text: isClub
              ? 'Identify the golf equipment in this photo: brand, model, club type, and any visible loft or shaft details. Leave out details you cannot see or reliably infer.'
              : 'Read this golf equipment receipt and extract the total price paid and the purchase date.',
          },
        ],
        schema: isClub ? ClubSchema : ReceiptSchema,
        effort: 'low',
      };
    }
    case 'search': {
      const query = str(body.query);
      if (!query) return null;
      return {
        content: `Identify the golf equipment (released 2000 to present) that best matches this search: "${query}". Give its brand, model and club type, plus loft or stock shaft details if they are standard for that model.`,
        schema: ClubSchema,
        effort: 'low',
      };
    }
    case 'tradeIn': {
      const brand = str(body.brand), model = str(body.model), type = str(body.type, 40);
      if (!brand || !model) return null;
      const composition = Array.isArray(body.composition) ? body.composition.slice(0, 15).map((c: unknown) => str(c, 4)) : [];
      const setInfo = composition.length > 0 ? ` (set: ${composition.join(', ')})` : '';
      return {
        content: `You are a golf equipment valuation expert. Estimate the current trade-in value range for a used ${brand} ${model} ${type}${setInfo} in good condition, using PGA Value Guide trade-in pricing as your reference. Return low and high estimates in USD.`,
        schema: TradeInSchema,
        effort: 'medium',
      };
    }
    default:
      return null;
  }
}

export default async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  if (!process.env.ANTHROPIC_API_KEY) return json(503, { error: 'AI lookups are not configured.', code: 'not_configured' });

  const uid = await verifyUser(req);
  if (!uid) return json(401, { error: 'Sign in to use AI lookups.', code: 'unauthorized' });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Bad request' });
  }

  const job = buildJob(str(body?.action, 30), body ?? {});
  if (!job) return json(400, { error: 'Bad request' });

  const limit = Number(process.env.AI_DAILY_LIMIT) > 0 ? Number(process.env.AI_DAILY_LIMIT) : DEFAULT_DAILY_LIMIT;
  try {
    const usage = await takeLookup(getStore({ name: 'ai-usage', consistency: 'strong' }), uid, limit);
    if (!usage.allowed) {
      return json(429, { error: `You've used today's ${limit} AI lookups. The limit resets at midnight UTC.`, code: 'daily_limit' });
    }
  } catch (err) {
    // Fail closed: without a working counter, don't spend on the Claude key.
    console.error('Usage counter unavailable:', err);
    return json(503, { error: 'AI lookups are temporarily unavailable. Try again shortly.', code: 'limit_unavailable' });
  }

  try {
    const client = new Anthropic();
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // if a safety classifier declines, retry on a fallback model
      output_config: { effort: job.effort, format: betaZodOutputFormat(job.schema) },
      messages: [{ role: 'user', content: job.content }],
    });

    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      return json(502, { error: "The AI couldn't answer that one. Try again.", code: 'no_answer' });
    }
    return json(200, response.parsed_output);
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      console.error('Claude auth error:', err.message);
      return json(503, { error: 'AI lookups are not configured correctly (invalid API key).', code: 'bad_key' });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return json(503, { error: 'The AI service is busy. Try again in a minute.', code: 'rate_limited' });
    }
    if (err instanceof Anthropic.BadRequestError && /credit balance/i.test(err.message)) {
      console.error('Claude billing error:', err.message);
      return json(503, { error: 'AI lookups are unavailable: the Claude API account is out of credits.', code: 'no_credits' });
    }
    if (err instanceof Anthropic.APIError) {
      console.error(`Claude API error ${err.status}:`, err.message);
    } else {
      console.error('Claude request failed:', err);
    }
    return json(502, { error: 'The AI lookup failed. Try again.', code: 'ai_error' });
  }
};

export const config = { path: '/api/ai' };
