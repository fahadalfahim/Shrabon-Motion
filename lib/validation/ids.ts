import { z } from 'zod';

/**
 * Matches PostgreSQL UUIDs, SQLite/D1 32-hex IDs, and deterministic seed IDs
 * (e.g. 'veh-axio-hybrid-2021', 'role-super-admin').
 */
export const entityIdSchema = z
  .string()
  .trim()
  .min(2, 'Invalid identifier')
  .max(80, 'Identifier too long')
  .regex(/^[A-Za-z0-9_-]+$/, 'Invalid identifier format');
