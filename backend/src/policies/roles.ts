export type Role = "OWNER" | "ADMIN" | "MEMBER";

// Semakin besar angka → semakin tinggi hak
export const ROLE_LEVEL: Record<Role, number> = {
  MEMBER: 1,
  ADMIN:  2,
  OWNER:  3,
};

export function hasAtLeast(userRole: Role, required: Role) {
  return ROLE_LEVEL[userRole] >= ROLE_LEVEL[required];
}
