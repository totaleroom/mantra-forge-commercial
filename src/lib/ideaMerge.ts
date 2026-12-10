import type { TagGroupDef } from '../data/configConstants.js';

export const AYU_SECTION_MARKER = '\n\n---\n## Architecture Blueprint (Ayu Architect)\n';

export interface StructuredBlueprint {
  blueprintText: string;
  recommendedTags: Record<string, string[] | string>;
  entities: string[];
}

export function cleanAyuBlueprint(raw = ''): string {
  let text = String(raw);
  text = text.replace(/\[STATE_TRACKER:[\s\S]*?\]/gi, '');
  text = text.replace(/```json[\s\S]*?```/gi, '');
  text = text.replace(/🧠 \*\*Analisis Arsitektur[\s\S]*?\n\n/gi, '');
  return text.trim();
}

export function extractBlueprintAddendum(raw = ''): string {
  const cleaned = cleanAyuBlueprint(raw);
  if (!cleaned) return '';

  const markers = [
    /master blueprint/i,
    /blueprint teknis/i,
    /🔒 blueprint/i,
    /arsitektur data/i,
    /skema database/i,
  ];

  for (const marker of markers) {
    const match = cleaned.match(marker);
    if (match?.index != null) {
      return cleaned.slice(match.index).trim();
    }
  }

  const lines = cleaned.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length > 12) {
    return lines.slice(-Math.min(40, lines.length)).join('\n').trim();
  }

  return cleaned;
}

export function hasAyuSection(idea = ''): boolean {
  return String(idea).includes(AYU_SECTION_MARKER.trim());
}

export function parseAyuBlueprintJson(raw = ''): StructuredBlueprint | null {
  const text = String(raw);
  const matches = [...text.matchAll(/```json\s*([\s\S]*?)```/gi)];
  for (const match of matches) {
    try {
      const parsed = JSON.parse(match[1].trim()) as {
        blueprint?: string | { entities?: unknown[] };
        entities?: unknown[];
        recommendedTags?: Record<string, string[] | string>;
        recommended_tags?: Record<string, string[] | string>;
      };
      if (parsed?.blueprint || parsed?.recommendedTags || parsed?.recommended_tags) {
        const bpObj =
          typeof parsed.blueprint === 'object' && parsed.blueprint ? parsed.blueprint : null;
        const rawEntities = parsed.entities || bpObj?.entities || [];
        const entities = Array.isArray(rawEntities)
          ? rawEntities
              .map((e) =>
                typeof e === 'string'
                  ? e.trim()
                  : String((e as { name?: string })?.name || '').trim()
              )
              .filter(Boolean)
          : [];
        return {
          blueprintText:
            typeof parsed.blueprint === 'string'
              ? parsed.blueprint
              : parsed.blueprint
                ? JSON.stringify(parsed.blueprint, null, 2)
                : '',
          recommendedTags: parsed.recommendedTags || parsed.recommended_tags || {},
          entities,
        };
      }
    } catch {
      // continue scanning
    }
  }
  return null;
}

export function tagsFromBlueprintJson(
  structured: { recommendedTags?: Record<string, string[] | string> } | null | undefined,
  tagGroups: TagGroupDef[] = []
): Record<string, string[]> {
  if (!structured?.recommendedTags) return {};
  const detected: Record<string, string[]> = {};
  const source = structured.recommendedTags;

  Object.entries(source).forEach(([groupId, vals]) => {
    const values = (Array.isArray(vals) ? vals : [vals]).map(String);
    const grp = tagGroups.find((g) => g.id === groupId);
    if (!grp) return;
    const matched = values.filter((v) =>
      grp.opts.some((o) => o.toLowerCase() === String(v).toLowerCase())
    );
    if (matched.length) {
      detected[groupId] = grp.multi ? matched : [matched[0]];
    }
  });

  return detected;
}

export function validateAyuBlueprint(
  rawOrParsed: string | Partial<StructuredBlueprint> | null | undefined,
  tagGroups: TagGroupDef[] = []
) {
  const structured =
    typeof rawOrParsed === 'string' ? parseAyuBlueprintJson(rawOrParsed) : rawOrParsed;

  if (!structured || typeof structured !== 'object') {
    return {
      valid: false,
      structured: null,
      errors: ['Blueprint JSON tidak ditemukan atau format JSON tidak valid.'],
      warnings: [] as string[],
      matchedTagCount: 0,
    };
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  const blueprintText = String(structured.blueprintText || '').trim();
  const entities = Array.isArray(structured.entities) ? structured.entities.filter(Boolean) : [];
  const recommendedTags =
    structured.recommendedTags && typeof structured.recommendedTags === 'object'
      ? structured.recommendedTags
      : {};

  if (blueprintText.length < 30) {
    errors.push('Ringkasan blueprint terlalu singkat (minimal 30 karakter).');
  }
  if (entities.length === 0) {
    errors.push('Daftar entities kosong; minimal 1 entitas domain diperlukan.');
  }

  let matchedTagCount: number;
  if (Array.isArray(tagGroups) && tagGroups.length > 0) {
    const matched = tagsFromBlueprintJson({ recommendedTags }, tagGroups);
    matchedTagCount = Object.values(matched).flat().length;
    if (matchedTagCount === 0) {
      warnings.push('recommendedTags belum cocok dengan opsi katalog stack.');
    }
  } else {
    matchedTagCount = Object.values(recommendedTags).flat().filter(Boolean).length;
  }

  return {
    valid: errors.length === 0,
    structured: {
      ...structured,
      blueprintText,
      entities,
      recommendedTags,
    },
    errors,
    warnings,
    matchedTagCount,
  };
}

export function mergeIdeaWithBlueprint(originalIdea = '', blueprintRaw = ''): string {
  const addendum = extractBlueprintAddendum(blueprintRaw);
  if (!addendum) return originalIdea || '';

  const base = String(originalIdea || '')
    .split(AYU_SECTION_MARKER)[0]
    .trim();
  if (!base) return `${AYU_SECTION_MARKER.trim()}\n${addendum}`;

  return `${base}${AYU_SECTION_MARKER}${addendum}`;
}
