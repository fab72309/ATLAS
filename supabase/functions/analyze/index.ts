import knowledge from './knowledge.json' with { type: 'json' };
import { generateOperational, OperationalError, CONTRACT_VERSION, PROMPT_VERSION } from './operational.mjs';

type AnalysisType = 'group' | 'column' | 'site' | 'communication';

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY') ?? '';
const OPENAI_MODEL = Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o-mini';
const OPENAI_COMMUNICATION_MODEL = Deno.env.get('OPENAI_COMMUNICATION_MODEL') ?? OPENAI_MODEL;
const OPENAI_OPERATIONAL_PROMPT_ID = Deno.env.get('OPENAI_OPERATIONAL_PROMPT_ID') ?? '';
const OPENAI_OPERATIONAL_PROMPT_VERSION = Deno.env.get('OPENAI_OPERATIONAL_PROMPT_VERSION') ?? '';
const OPENAI_OPERATIONAL_VECTOR_STORE_ID = Deno.env.get('OPENAI_OPERATIONAL_VECTOR_STORE_ID') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const REQUIRE_AUTH = /^(1|true|yes)$/i.test(Deno.env.get('AI_PROXY_REQUIRE_AUTH') ?? '');

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

const SUPPORTED_TYPES = new Set<AnalysisType>(['group', 'column', 'site', 'communication']);

const normalizeText = (value: unknown, fallback = ''): string => (
  typeof value === 'string' ? value.trim() : fallback
);

const normalizeTextList = (value: unknown): string[] => (
  Array.isArray(value)
    ? value.map((item) => normalizeText(item)).filter(Boolean)
    : []
);

const isPlainObject = (value: unknown): value is Record<string, unknown> => (
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)
);

const buildJsonResponse = (status: number, payload: unknown) => (
  new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS })
);

const extractBearerToken = (authorizationHeader: string | null) => {
  if (typeof authorizationHeader !== 'string') return null;
  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
};

const verifySupabaseToken = async (authorizationHeader: string | null) => {
  const token = extractBearerToken(authorizationHeader);
  if (!token) {
    return {
      ok: !REQUIRE_AUTH,
      mode: 'missing',
      userId: null,
      error: REQUIRE_AUTH ? 'Jeton Supabase manquant.' : null,
    };
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return {
      ok: !REQUIRE_AUTH,
      mode: 'skipped',
      userId: null,
      error: REQUIRE_AUTH ? 'SUPABASE_URL ou SUPABASE_ANON_KEY manquante(s).' : null,
    };
  }

  const response = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    return {
      ok: false,
      mode: 'rejected',
      userId: null,
      error: `Jeton Supabase refusé (${response.status}): ${errorText || response.statusText}`,
    };
  }

  const user = await response.json();
  return {
    ok: true,
    mode: 'verified',
    userId: typeof user?.id === 'string' ? user.id : null,
    error: null,
  };
};

const buildCommunicationPrompt = (payload: Record<string, unknown>) => {
  const secondaryRisks = normalizeTextList(payload.secondaryRisks);

  return [
    'Tu aides un officier de secours a reformuler un message de situation.',
    'Redige en francais, sous forme de sections courtes en Markdown.',
    'Sections attendues:',
    '- Engagement des secours',
    '- Situation a l appel',
    '- Situation a l arrivee',
    '- Nombre de victimes',
    '- Moyens engages',
    '- Actions de secours',
    '- Conseils a la population',
    'Sois factuel et prudent quand une information manque.',
    '',
    `Dominante: ${normalizeText(payload.dominante, 'Non precisee')}`,
    `Risques secondaires: ${secondaryRisks.length ? secondaryRisks.join(', ') : 'Aucun'}`,
    payload.extraContext ? `Contexte complementaire: ${normalizeText(payload.extraContext)}` : null,
    '',
    'Situation brute:',
    normalizeText(payload.situation),
  ].filter(Boolean).join('\n');
};

const callOpenAI = async (body: Record<string, unknown>) => {
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    signal: AbortSignal.timeout(45_000),
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const rawText = await response.text();
  const payload = rawText ? JSON.parse(rawText) : {};
  if (!response.ok) {
    const message = typeof payload?.error?.message === 'string'
      ? payload.error.message
      : rawText || response.statusText;
    throw new Error(`OpenAI ${response.status}: ${message}`);
  }

  return payload;
};

const extractOutputText = (responsePayload: Record<string, unknown>) => {
  if (typeof responsePayload.output_text === 'string' && responsePayload.output_text.trim()) {
    return responsePayload.output_text.trim();
  }

  const fragments: string[] = [];
  const outputItems = Array.isArray(responsePayload.output) ? responsePayload.output : [];
  for (const item of outputItems) {
    const contentItems = isPlainObject(item) && Array.isArray(item.content) ? item.content : [];
    for (const content of contentItems) {
      if (isPlainObject(content) && content.type === 'output_text' && typeof content.text === 'string') {
        fragments.push(content.text);
      }
    }
  }

  return fragments.join('\n').trim();
};

const analyzeOperational = (payload: Record<string, unknown>) => (
  generateOperational(payload, knowledge, OPENAI_MODEL, callOpenAI)
);

const analyzeCommunication = async (payload: Record<string, unknown>) => {
  const responsePayload = await callOpenAI({
    model: OPENAI_COMMUNICATION_MODEL,
    input: [
      {
        role: 'system',
        content: 'Tu assistes la redaction d un message operationnel de secours. Reponds en Markdown clair et compact.',
      },
      {
        role: 'user',
        content: buildCommunicationPrompt(payload),
      },
    ],
  });

  const outputText = extractOutputText(responsePayload);
  if (!outputText) {
    throw new Error('OpenAI a retourne une reponse vide.');
  }

  return {
    result: outputText,
    model: typeof responsePayload.model === 'string' ? responsePayload.model : OPENAI_COMMUNICATION_MODEL,
    source: 'supabase-edge-function',
  };
};

Deno.serve(async (request) => {
  try {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: JSON_HEADERS });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && (url.pathname.endsWith('/health') || url.pathname.endsWith('/analyze/health'))) {
      const auth = await verifySupabaseToken(request.headers.get('authorization'));
      const hasOpenAIKey = Boolean(OPENAI_API_KEY);
      const status = hasOpenAIKey ? 200 : 503;

      return buildJsonResponse(status, {
        ok: hasOpenAIKey && auth.ok,
        message: hasOpenAIKey ? 'Proxy pret.' : 'OPENAI_API_KEY manquante.',
        service: 'atlas-ai-proxy',
        auth: auth.mode,
        auth_required: REQUIRE_AUTH,
        auth_error: auth.error,
        openai_configured: hasOpenAIKey,
        supabase_auth_configured: Boolean(SUPABASE_URL && SUPABASE_ANON_KEY),
        model: OPENAI_MODEL,
        communication_model: OPENAI_COMMUNICATION_MODEL,
        operational_contract_version: CONTRACT_VERSION,
        operational_prompt_runtime_version: PROMPT_VERSION,
        hosted_operational_prompt_active: false,
        operational_prompt_configured: Boolean(OPENAI_OPERATIONAL_PROMPT_ID),
        operational_vector_store_configured: Boolean(OPENAI_OPERATIONAL_VECTOR_STORE_ID),
        operational_prompt_id: OPENAI_OPERATIONAL_PROMPT_ID || null,
        operational_prompt_version: OPENAI_OPERATIONAL_PROMPT_VERSION || null,
        timestamp: new Date().toISOString(),
      });
    }

    if (request.method === 'POST' && url.pathname.endsWith('/analyze')) {
      if (!OPENAI_API_KEY) {
        return buildJsonResponse(503, {
          error: 'OPENAI_API_KEY manquante sur le proxy.',
        });
      }

      const auth = await verifySupabaseToken(request.headers.get('authorization'));
      if (!auth.ok) {
        return buildJsonResponse(401, {
          error: auth.error || 'Authentification invalide.',
        });
      }

      const payload = await request.json().catch(() => ({})) as Record<string, unknown>;
      const type = normalizeText(payload.type) as AnalysisType;
      const situation = normalizeText(payload.situation);

      if (!SUPPORTED_TYPES.has(type)) {
        return buildJsonResponse(400, {
          error: 'Type d analyse invalide.',
        });
      }

      if (!situation) {
        return buildJsonResponse(400, {
          error: 'Le champ situation est requis.',
        });
      }

      const analysis = type === 'communication'
        ? await analyzeCommunication(payload)
        : await analyzeOperational(payload);

      return buildJsonResponse(200, {
        result: analysis.result,
        meta: {
          model: analysis.model,
          source: analysis.source,
          auth: auth.mode,
          user_id: auth.userId,
          proxy: 'supabase-edge-function',
        },
      });
    }

    return buildJsonResponse(404, {
      error: 'Route introuvable.',
    });
  } catch (error) {
    if (error instanceof OperationalError) {
      return buildJsonResponse(error.status, { error: error.message, code: error.code, issues: error.issues });
    }
    console.error('[atlas-ai-proxy] fatal error', error);
    const message = error instanceof Error ? error.message : 'Erreur interne du proxy.';
    return buildJsonResponse(500, {
      error: message,
    });
  }
});
