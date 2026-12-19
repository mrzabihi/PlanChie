import type { ProfileCompletion } from "@planchie/core";

/**
 * PR01 — «از زندگی من در یک نگاه کار بعدی را پیدا کنم».
 *
 * The completion contract can report several missing fields; the «زندگی من»
 * page must surface exactly ONE next action (the first missing field, with its
 * server-side allow-listed deep link) and only a count for the rest. This pure
 * helper keeps that rule testable without rendering the component.
 */
export interface NextCompletionAction {
  label: string;
  route: string;
  /** How many other fields are still missing after this one. */
  remaining: number;
}

export function nextCompletionAction(completion: ProfileCompletion): NextCompletionAction | null {
  const next = completion.missingFields[0];
  if (!next) return null;
  return {
    label: next.label,
    route: next.route,
    remaining: completion.missingFields.length - 1,
  };
}
