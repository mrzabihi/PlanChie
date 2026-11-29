/**
 * ID helpers. Public entities use UUID v4 (gen_random_uuid in Postgres).
 */

import { randomUUID } from "node:crypto";

export const newId = (): string => randomUUID();

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isUuid = (value: string): boolean => UUID_RE.test(value);
