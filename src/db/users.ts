import { count, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { roleInvitations, users } from './schema.ts';

export type InstitutionalRole = 'student' | 'counsellor' | 'academic_supervisor' | 'mentor';

export function isEmailInDirectorateAllowlist(email: string): boolean {
  const raw = process.env.DIRECTORATE_ADMIN_EMAILS || '';
  if (!raw.trim()) return false;
  const normalized = email.trim().toLowerCase();
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(normalized);
}

export async function countCounsellors(): Promise<number> {
  try {
    const rows = await db
      .select({ total: count() })
      .from(users)
      .where(eq(users.role, 'counsellor'));
    return Number(rows[0]?.total ?? 0);
  } catch (error) {
    console.error('Database counsellor count failed:', error);
    return 0;
  }
}

export async function getInvitedRoleForEmail(email: string): Promise<InstitutionalRole | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  try {
    const rows = await db
      .select({ role: roleInvitations.role })
      .from(roleInvitations)
      .where(eq(roleInvitations.email, normalized))
      .limit(1);
    const role = rows[0]?.role;
    if (
      role === 'counsellor' ||
      role === 'academic_supervisor' ||
      role === 'mentor' ||
      role === 'student'
    ) {
      return role;
    }
    return null;
  } catch {
    return null;
  }
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
) {
  try {
    const allowlisted = isEmailInDirectorateAllowlist(email);
    const invitedRole = allowlisted ? 'counsellor' : await getInvitedRoleForEmail(email);

    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        role: invitedRole ?? 'student',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
          ...(invitedRole ? { role: invitedRole } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account. Please try again later.', {
      cause: error,
    });
  }
}

export async function claimCounsellorRole(uid: string, email: string) {
  try {
    const existingCounsellors = await countCounsellors();
    const allowlisted = isEmailInDirectorateAllowlist(email);
    const invited = await getInvitedRoleForEmail(email);
    if (existingCounsellors > 0 && !allowlisted && invited !== 'counsellor') {
      return { granted: false, user: null, existingCounsellors };
    }

    const updated = await db
      .update(users)
      .set({ role: 'counsellor' })
      .where(eq(users.uid, uid))
      .returning();

    return {
      granted: Boolean(updated[0]),
      user: updated[0] ?? null,
      existingCounsellors,
    };
  } catch (error) {
    console.error('Database counsellor role claim failed:', error);
    throw new Error('Failed to verify Directorate access claim.', { cause: error });
  }
}

export async function updateUserPrivacyConsent(uid: string, consent: boolean) {
  try {
    const result = await db
      .update(users)
      .set({
        privacyConsent: consent,
        consentTimestamp: consent ? new Date() : null,
      })
      .where(eq(users.uid, uid))
      .returning();

    return result[0] ?? null;
  } catch (error) {
    console.error('Database privacy consent update failed:', error);
    throw new Error('Failed to update privacy consent. Please try again later.', {
      cause: error,
    });
  }
}

export async function listRoleInvitations() {
  try {
    return await db
      .select()
      .from(roleInvitations)
      .orderBy(desc(roleInvitations.createdAt));
  } catch (error) {
    console.error('Database role invitations read failed:', error);
    throw new Error('Failed to load role assignments.', { cause: error });
  }
}

export async function upsertRoleInvitation(payload: {
  email: string;
  role: InstitutionalRole;
  faculty: string;
  invitedByUserId: number;
}) {
  const normalizedEmail = payload.email.trim().toLowerCase();
  try {
    const rows = await db
      .insert(roleInvitations)
      .values({
        email: normalizedEmail,
        role: payload.role,
        faculty: payload.faculty,
        invitedByUserId: payload.invitedByUserId,
      })
      .onConflictDoUpdate({
        target: roleInvitations.email,
        set: {
          role: payload.role,
          faculty: payload.faculty,
          invitedByUserId: payload.invitedByUserId,
        },
      })
      .returning();

    // Also update any already-registered user immediately
    const existingUsers = await db
      .select({ id: users.id, email: users.email })
      .from(users);
    const matchedUser = existingUsers.find(
      (u) => u.email.trim().toLowerCase() === normalizedEmail,
    );
    if (matchedUser) {
      await db
        .update(users)
        .set({ role: payload.role })
        .where(eq(users.id, matchedUser.id));
    }

    return rows[0];
  } catch (error) {
    console.error('Database role invitation save failed:', error);
    throw new Error('Failed to assign institutional role.', { cause: error });
  }
}

export async function deleteRoleInvitation(id: number) {
  try {
    const existing = await db
      .select()
      .from(roleInvitations)
      .where(eq(roleInvitations.id, id))
      .limit(1);
    if (existing.length === 0) return { deleted: false };

    const targetEmail = existing[0].email.trim().toLowerCase();
    await db.delete(roleInvitations).where(eq(roleInvitations.id, id));

    const allUsers = await db.select({ id: users.id, email: users.email }).from(users);
    const matched = allUsers.find((u) => u.email.trim().toLowerCase() === targetEmail);
    if (matched && !isEmailInDirectorateAllowlist(targetEmail)) {
      await db.update(users).set({ role: 'student' }).where(eq(users.id, matched.id));
    }
    return { deleted: true };
  } catch (error) {
    console.error('Database role invitation removal failed:', error);
    throw new Error('Failed to remove role assignment.', { cause: error });
  }
}
