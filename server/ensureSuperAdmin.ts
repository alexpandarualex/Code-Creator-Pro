import { storage } from "./storage";
import { authService } from "./auth";

export async function ensureSuperAdmin() {
  const superAdminEmail = "superadmin@platform.ro";
  const superAdminPassword = "superadmin123";

  try {
    const existingUser = await storage.getUserByEmail(superAdminEmail);
    if (existingUser) {
      console.log("[seed] Super admin already exists");
      return;
    }

    const tenants = await storage.getTenants();
    if (tenants.length === 0) {
      console.log("[seed] No tenant found, cannot create super admin");
      return;
    }

    const tenantId = tenants[0].id;
    const passwordHash = await authService.hashPassword(superAdminPassword);

    await storage.createUser({
      tenantId,
      domainId: null,
      email: superAdminEmail,
      passwordHash,
      name: "Super Administrator",
      role: "super_admin",
      isActive: true,
    });

    console.log(`[seed] Super admin created: ${superAdminEmail}`);
  } catch (error) {
    console.log(`[seed] Error creating super admin: ${error}`);
  }
}
