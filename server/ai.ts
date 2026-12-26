import { GoogleGenAI } from '@google/genai';
import { ALL_CITIES, ALL_PROVINCE_NAMES } from './pakistan.ts';
import type {
  EventExtractionResult,
  PlayerProfile,
  SportEvent,
  TrainingExtractionResult,
} from './types.ts';

const VALID_SPORTS = [
  'Futsal',
  'Cricket',
  'Padel',
  'Badminton',
  'Basketball',
  'Tennis',
] as const;

const VALID_SKILLS = [
  'Beginner',
  'Intermediate',
  'Competitive',
  'All levels',
] as const;

const CITY_NAMES = ALL_CITIES.map((c) => c.name);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please check Settings > Secrets.'
    );
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getPakistanToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export interface ExtractInput {
  kind: 'event' | 'training';
  message?: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export async function extractListingFromInput(
  params: ExtractInput
): Promise<EventExtractionResult | TrainingExtractionResult> {
  const ai = getGeminiClient();
  const todayIso = getPakistanToday();
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    weekday: 'long',
  }).format(new Date());

  const contentBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [];

  if (params.imageBase64 && params.imageMimeType) {
    contentBlocks.push({
      type: 'image',
      mime_type: params.imageMimeType,
      data: params.imageBase64,
    });
  }
  if (params.message && params.message.trim()) {
    contentBlocks.push({
      type: 'text',
      text: params.message.trim(),
    });
  } else if (params.imageBase64) {
    contentBlocks.push({
      type: 'text',
      text: `Extract all ${params.kind} details visible on this Pakistan sports poster.`,
    });
  }

  if (params.kind === 'event') {
    const systemInstruction = `You extract Pakistan sports EVENT details (tournaments, pickup matches, multi-sport cups) from WhatsApp messages (English, Roman Urdu, or mixed) or uploaded event posters.

Today's date in Pakistan (Asia/Karachi) is ${todayIso} (${weekday}).

CRITICAL ACCURACY RULES — NEVER GUESS PRICES OR MISSING DETAILS:
1. Extract ONLY fields explicitly stated or clearly visible in the text/poster.
2. Allowed sports: ${VALID_SPORTS.join(', ')}. Map "football"/"soccer"/"5v5 turf" -> "Futsal", "tapeball"/"hardball" -> "Cricket", "shuttle" -> "Badminton", "hoops" -> "Basketball".
3. An event can include MULTIPLE sports — return one row per sport mentioned.
4. Detect Pakistan Province & City if mentioned:
   - Provinces: ${ALL_PROVINCE_NAMES.join(', ')}.
   - Cities: ${CITY_NAMES.join(', ')}.
   - Also extract the local area/sector (e.g. "F-7", "Gulberg", "Clifton", "Hayatabad", "Jinnah Town", "Jutial", "Chattar"). If city/province/area is not stated, return null.
5. Resolve clear relative dates ("aaj"/"today" = ${todayIso}, "kal"/"tomorrow" = next day, explicit weekday names). Normalize clear Roman Urdu times ("raat 9 baje" = "21:00", "subah 8 baje" = "08:00"). If AM/PM is unclear, return null.
6. NEVER GUESS PRICES. For each sport row, set minFee/maxFee to 0 ONLY if explicitly stated free/muft. If a fee is not stated, set minFee and maxFee to null!
7. Set feeBasis to "per player" or "per team" only if stated/clear; otherwise null.
8. For womenOnly: return true only if explicitly stated women-only/girls/ladies/khawateen. Otherwise null.
9. In missingFields, list any missing core details (e.g. "province", "city", "venue", "area", "date", "time", "fee", "spotsLeft", "registrationDeadline").
10. In questions, write one short plain-English question per missing item so the user can fill it in (never guess).
11. detectedSource: e.g. "English WhatsApp", "Roman Urdu WhatsApp", "Mixed WhatsApp", "Uploaded poster", or "Poster + message".`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: contentBlocks,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: ['string', 'null'] },
            organiser: { type: ['string', 'null'] },
            province: { type: ['string', 'null'] },
            city: { type: ['string', 'null'] },
            venue: { type: ['string', 'null'] },
            area: { type: ['string', 'null'] },
            date: { type: ['string', 'null'] },
            time: { type: ['string', 'null'] },
            registrationDeadline: { type: ['string', 'null'] },
            prizes: { type: ['string', 'null'] },
            rules: { type: 'array', items: { type: 'string' } },
            skillLevel: { type: ['string', 'null'], enum: [...VALID_SKILLS, null] },
            womenOnly: { type: ['boolean', 'null'] },
            sports: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sport: { type: 'string', enum: [...VALID_SPORTS] },
                  format: { type: ['string', 'null'] },
                  minFee: { type: ['number', 'null'] },
                  maxFee: { type: ['number', 'null'] },
                  feeBasis: {
                    type: ['string', 'null'],
                    enum: ['per player', 'per team', null],
                  },
                  spotsLeft: { type: ['integer', 'null'] },
                },
                required: [
                  'sport',
                  'format',
                  'minFee',
                  'maxFee',
                  'feeBasis',
                  'spotsLeft',
                ],
              },
            },
            notes: { type: ['string', 'null'] },
            missingFields: { type: 'array', items: { type: 'string' } },
            questions: { type: 'array', items: { type: 'string' } },
            detectedSource: { type: 'string' },
          },
          required: [
            'title',
            'organiser',
            'province',
            'city',
            'venue',
            'area',
            'date',
            'time',
            'registrationDeadline',
            'prizes',
            'rules',
            'skillLevel',
            'womenOnly',
            'sports',
            'notes',
            'missingFields',
            'questions',
            'detectedSource',
          ],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) throw new Error('Empty response from Gemini extraction model.');
    const parsed = JSON.parse(text) as Omit<EventExtractionResult, 'kind'>;
    return { kind: 'event', ...parsed };
  }

  // Training extraction
  const systemInstruction = `You extract Pakistan sports TRAINING ACADEMY / COACHING details from WhatsApp messages (English, Roman Urdu, or mixed) or uploaded posters.

CRITICAL ACCURACY RULES — NEVER GUESS PRICES OR MISSING DETAILS:
1. Extract ONLY fields explicitly stated or clearly visible in the text/poster.
2. Allowed sports: ${VALID_SPORTS.join(', ')}. Map "football"/"soccer" -> "Futsal", "shuttle" -> "Badminton", "hoops" -> "Basketball".
3. A training academy can offer MULTIPLE sports — return one row per sport mentioned.
4. Detect Pakistan Province & City if mentioned:
   - Provinces: ${ALL_PROVINCE_NAMES.join(', ')}.
   - Cities: ${CITY_NAMES.join(', ')}.
   - Also extract the local area/sector if mentioned. If missing, return null.
5. NEVER GUESS PRICES. For each sport row, set costPerSession, monthlyPrice, and registrationFee to 0 ONLY if explicitly free/muft; otherwise null if not stated!
6. Extract sessionsPerMonth and batchSpotsLeft only if explicitly stated; otherwise null.
7. Extract days using short names like ["Mon", "Wed", "Fri"] only if mentioned.
8. For womenOnly: true only if explicitly stated women-only/girls/ladies/khawateen; otherwise null.
9. In missingFields, list missing core items (e.g. "province", "city", "academy", "venue", "area", "ageGroup", "days", "timeRange", "monthlyPrice", "costPerSession").
10. In questions, write one short plain-English question per missing item so the user can fill it in.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: contentBlocks,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: ['string', 'null'] },
          academy: { type: ['string', 'null'] },
          coachName: { type: ['string', 'null'] },
          coachExperience: { type: ['string', 'null'] },
          province: { type: ['string', 'null'] },
          city: { type: ['string', 'null'] },
          venue: { type: ['string', 'null'] },
          area: { type: ['string', 'null'] },
          ageGroup: { type: ['string', 'null'] },
          skillLevel: { type: ['string', 'null'], enum: [...VALID_SKILLS, null] },
          days: { type: 'array', items: { type: 'string' } },
          timeRange: { type: ['string', 'null'] },
          womenOnly: { type: ['boolean', 'null'] },
          facilities: { type: 'array', items: { type: 'string' } },
          drillsCovered: { type: 'array', items: { type: 'string' } },
          sports: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                sport: { type: 'string', enum: [...VALID_SPORTS] },
                costPerSession: { type: ['number', 'null'] },
                monthlyPrice: { type: ['number', 'null'] },
                registrationFee: { type: ['number', 'null'] },
                sessionsPerMonth: { type: ['integer', 'null'] },
                batchSpotsLeft: { type: ['integer', 'null'] },
              },
              required: [
                'sport',
                'costPerSession',
                'monthlyPrice',
                'registrationFee',
                'sessionsPerMonth',
                'batchSpotsLeft',
              ],
            },
          },
          notes: { type: ['string', 'null'] },
          missingFields: { type: 'array', items: { type: 'string' } },
          questions: { type: 'array', items: { type: 'string' } },
          detectedSource: { type: 'string' },
        },
        required: [
          'title',
          'academy',
          'coachName',
          'coachExperience',
          'province',
          'city',
          'venue',
          'area',
          'ageGroup',
          'skillLevel',
          'days',
          'timeRange',
          'womenOnly',
          'facilities',
          'drillsCovered',
          'sports',
          'notes',
          'missingFields',
          'questions',
          'detectedSource',
        ],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) throw new Error('Empty response from Gemini extraction model.');
  const parsed = JSON.parse(text) as Omit<TrainingExtractionResult, 'kind'>;
  return { kind: 'training', ...parsed };
}

export interface SpotMatchResult {
  playerId: string;
  rank: number;
  fitScore: number;
  explanation: string;
}

export function rankPlayersDeterministic(
  event: SportEvent,
  candidates: PlayerProfile[]
): SpotMatchResult[] {
  const eventSports = event.sports.map((s) => s.sport);
  const scored = candidates.map((p) => {
    let score = 0;
    const reasons: string[] = [];

    const matchedSports = p.sports.filter((sp) => eventSports.includes(sp));
    if (matchedSports.length > 0) {
      score += 36;
      const pos = p.positions[matchedSports[0]];
      reasons.push(pos ? `plays ${matchedSports[0]} (${pos})` : `plays ${matchedSports[0]}`);
    } else {
      reasons.push('multi-sport player');
    }

    if (p.city === event.city) {
      score += 20;
      if (p.area === event.area) {
        score += 10;
        reasons.push(`based in ${p.area}`);
      } else {
        reasons.push(`in ${p.city}`);
      }
    } else if (p.province === event.province) {
      score += 8;
      reasons.push(`same province (${p.city})`);
    } else {
      reasons.push(`from ${p.city}`);
    }

    if (event.skillLevel === 'All levels' || p.skillLevel === event.skillLevel) {
      score += 18;
      reasons.push(`${p.skillLevel.toLowerCase()} level`);
    } else {
      score += 8;
    }

    const showUpBonus = Math.round(((p.showUpScore || 85) / 100) * 16);
    score += showUpBonus;
    if (p.showUpScore >= 92) {
      reasons.push(`${p.showUpScore}% show-up`);
    }

    return {
      playerId: p.id,
      fitScore: Math.min(99, score),
      explanation: reasons.slice(0, 3).join(', ') + '.',
    };
  });

  return scored
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, 6)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export async function rankPlayersForSpot(
  event: SportEvent,
  candidates: PlayerProfile[]
): Promise<SpotMatchResult[]> {
  if (candidates.length === 0) return [];
  const fallback = rankPlayersDeterministic(event, candidates);
  if (!process.env.GEMINI_API_KEY) return fallback;

  try {
    const ai = getGeminiClient();
    const compactCandidates = candidates.slice(0, 12).map((p) => ({
      id: p.id,
      name: p.name,
      city: p.city,
      province: p.province,
      area: p.area,
      sports: p.sports,
      positions: p.positions,
      skillLevel: p.skillLevel,
      availability: p.availability,
      showUpScore: p.showUpScore,
    }));

    const prompt = `Event: ${event.title} (${event.sports.map((s) => `${s.sport} ${s.format}`).join(', ')}) in ${event.venue}, ${event.area}, ${event.city}, ${event.province} on ${event.date} at ${event.time}. Skill: ${event.skillLevel}. Women-only: ${event.womenOnly}.
Candidates (no phone numbers): ${JSON.stringify(compactCandidates)}

Rank the top 6 best-fitting candidates. For each, give a short, plain one-line explanation (max 14 words) mentioning sport/position, city/area, or show-up score.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            matches: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  playerId: { type: 'string' },
                  fitScore: { type: 'integer' },
                  explanation: { type: 'string' },
                },
                required: ['playerId', 'fitScore', 'explanation'],
              },
            },
          },
          required: ['matches'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { matches: Array<{ playerId: string; fitScore: number; explanation: string }> };
    const validIds = new Set(candidates.map((c) => c.id));
    const filtered = parsed.matches
      .filter((m) => validIds.has(m.playerId))
      .slice(0, 6)
      .map((m, idx) => ({
        playerId: m.playerId,
        rank: idx + 1,
        fitScore: Math.max(45, Math.min(99, m.fitScore)),
        explanation: m.explanation,
      }));
    return filtered.length > 0 ? filtered : fallback;
  } catch {
    return fallback;
  }
}
