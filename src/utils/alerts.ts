import type { WorkPlacementOpportunity } from '../data/ugandaCareerDataset.ts';

export function isValidAlertEmail(email: string): boolean {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function matchPlacementsToAspirations(
  aspirations: string,
  placements: WorkPlacementOpportunity[],
): WorkPlacementOpportunity[] {
  const tokens = aspirations
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  if (tokens.length === 0) return placements;

  return placements.filter((wp) => {
    const haystack = [
      wp.title,
      wp.organization,
      wp.sector,
      wp.summary,
      ...wp.requiredSkills,
    ]
      .join(' ')
      .toLowerCase();
    return tokens.some((tok) => haystack.includes(tok));
  });
}
