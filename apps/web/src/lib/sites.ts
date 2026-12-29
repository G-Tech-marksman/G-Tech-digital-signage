import { prisma } from "./prisma";

export type SessionUser = {
  id: string;
  role: string;
  email: string;
  name: string;
};

/** Admins access every site; operators only assigned sites. */
export async function accessibleSiteIds(user: SessionUser): Promise<string[] | "all"> {
  if (user.role === "admin") return "all";
  const rows = await prisma.userSite.findMany({
    where: { userId: user.id },
    select: { siteId: true },
  });
  return rows.map((r) => r.siteId);
}

export async function canAccessSite(user: SessionUser, siteId: string) {
  const ids = await accessibleSiteIds(user);
  if (ids === "all") return true;
  return ids.includes(siteId);
}

/** Screen access: admins always; operators only if screen belongs to an assigned site. */
export async function canAccessScreen(
  user: SessionUser,
  screen: { siteId: string | null }
) {
  if (user.role === "admin") return true;
  if (!screen.siteId) return false;
  return canAccessSite(user, screen.siteId);
}

export function siteWhere(ids: string[] | "all") {
  if (ids === "all") return {};
  return { id: { in: ids } };
}
