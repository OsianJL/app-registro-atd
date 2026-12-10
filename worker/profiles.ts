import { getOffice } from '../src/domain/agents.ts';
import type { ProfileChanges, ProfileInput } from '../src/domain/agents.ts';
import type { Agent } from '../src/domain/model.ts';

const profileColumns = `
  id, email, email_verified_at AS emailVerifiedAt, atd_code AS atdCode,
  office_id AS officeId, employment_office AS employmentOffice, role, created_at AS createdAt,
  CASE
    WHEN approved = 0 THEN 'pending'
    WHEN active = 1 THEN 'active'
    ELSE 'inactive'
  END AS status
`;

export function getProfile(db: D1Database, email: string): Promise<Agent | null> {
  return db.prepare(`SELECT ${profileColumns} FROM agents WHERE email = ?`)
    .bind(email)
    .first<Agent>();
}

export async function registerProfile(
  db: D1Database,
  email: string,
  input: ProfileInput,
): Promise<'created' | 'profile-exists' | 'code-in-use'> {
  const office = getOffice(input.officeId);
  if (!office) throw new TypeError('Oficina no válida.');

  const now = new Date().toISOString();
  const inserted = await db.prepare(`
    INSERT INTO agents (
      id, email, email_verified_at, atd_code, office_id, employment_office,
      role, approved, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'agent', 0, 0, ?)
    ON CONFLICT(email) DO NOTHING
    ON CONFLICT(atd_code) DO NOTHING
    RETURNING id
  `).bind(crypto.randomUUID(), email, now, input.atdCode, office.id, office.name, now)
    .first<string>('id');

  if (inserted) return 'created';
  return (await getProfile(db, email)) ? 'profile-exists' : 'code-in-use';
}

export async function listProfiles(db: D1Database): Promise<Agent[]> {
  const response = await db.prepare(`
    SELECT ${profileColumns} FROM agents ORDER BY approved, active DESC, created_at, id
  `).all<Agent>();
  return response.results;
}

export async function updateProfile(
  db: D1Database,
  actingAdminId: string,
  id: string,
  changes: ProfileChanges,
): Promise<'updated' | 'not-found' | 'code-in-use' | 'forbidden'> {
  const office = changes.officeId === undefined ? null : getOffice(changes.officeId);
  if (office === undefined) throw new TypeError('Oficina no válida.');

  const code = changes.atdCode ?? null;
  const approved = changes.status === undefined ? null : Number(changes.status !== 'pending');
  const active = changes.status === undefined ? null : Number(changes.status === 'active');
  const activeAdministrator = `
    SELECT 1 FROM agents AS actor
    WHERE actor.id = ? AND actor.id <> ?
      AND actor.role = 'admin' AND actor.approved = 1 AND actor.active = 1
  `;
  const update = db.prepare(`
    UPDATE agents SET
      atd_code = COALESCE(?, atd_code),
      office_id = COALESCE(?, office_id),
      employment_office = COALESCE(?, employment_office),
      approved = COALESCE(?, approved),
      active = COALESCE(?, active)
    WHERE id = ?
      AND EXISTS (${activeAdministrator})
      AND NOT EXISTS (
        SELECT 1 FROM agents AS other WHERE other.atd_code = ? AND other.id <> agents.id
      )
    RETURNING 1 AS authorized, 1 AS found
  `).bind(code, office?.id ?? null, office?.name ?? null, approved, active, id, actingAdminId, id, code);

  const check = db.prepare(`
    SELECT EXISTS (${activeAdministrator}) AS authorized,
           EXISTS (SELECT 1 FROM agents WHERE id = ?) AS found
  `).bind(actingAdminId, id, id);

  // Classify a rejected update against the same transactional view as the mutation.
  const [updated, checked] = await db.batch<{ authorized: number; found: number }>([update, check]);
  if (updated.results.length > 0) return 'updated';
  const result = checked.results[0];
  if (!result?.authorized) return 'forbidden';
  return result.found ? 'code-in-use' : 'not-found';
}
