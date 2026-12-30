export type EvidenceKind = 'certificate' | 'project' | 'endorsement';

export interface EvidenceItem {
  url: string;
  label: string;
  kind: EvidenceKind;
  addedAt: string;
}

const VALID_KINDS: EvidenceKind[] = ['certificate', 'project', 'endorsement'];

export function validateEvidenceItem(input: {
  url: string;
  label: string;
  kind: string;
}): { valid: boolean; error?: string; normalized?: EvidenceItem } {
  const label = (input.label ?? '').trim();
  const rawUrl = (input.url ?? '').trim();
  const kind = input.kind as EvidenceKind;

  if (label.length < 3 || label.length > 80) {
    return {
      valid: false,
      error: 'Provide a proof title between 3 and 80 characters (e.g. GitHub API Project).',
    };
  }
  if (!VALID_KINDS.includes(kind)) {
    return { valid: false, error: 'Select Certificate, Project Repo/Demo, or Endorsement.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, error: 'Enter a valid URL starting with https:// or http://.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Evidence links must use https:// or http://.' };
  }

  return {
    valid: true,
    normalized: {
      url: parsed.toString(),
      label,
      kind,
      addedAt: new Date().toISOString(),
    },
  };
}

export function summarizeVerifiedEvidence(
  evidenceById: Record<string, EvidenceItem> | undefined | null,
): Array<EvidenceItem & { targetId: string }> {
  if (!evidenceById || typeof evidenceById !== 'object') return [];
  return Object.entries(evidenceById)
    .filter(([, item]) => item && typeof item.url === 'string' && typeof item.label === 'string')
    .map(([targetId, item]) => ({
      targetId,
      url: item.url,
      label: item.label,
      kind: VALID_KINDS.includes(item.kind) ? item.kind : 'project',
      addedAt: item.addedAt || '',
    }));
}
