import bcrypt from "bcrypt";
import { Request, Response, NextFunction } from "express";
import { storage } from "./storage";

const SALT_ROUNDS = 10;

export const authService = {
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  },

  async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  },

  async createUser(email: string, password: string, name: string, tenantId: string, domainId: string, role: "admin" | "operator" | "viewer" = "admin") {
    const passwordHash = await this.hashPassword(password);
    return storage.createUser({
      email,
      passwordHash,
      name,
      role,
      tenantId,
      domainId,
      isActive: true,
    });
  },

  async authenticateUser(email: string, password: string) {
    const user = await storage.getUserByEmail(email);
    if (!user || !user.isActive) {
      return null;
    }

    const isValid = await this.comparePassword(password, user.passwordHash);
    if (!isValid) {
      return null;
    }

    await storage.updateUserLastLogin(user.id);
    return user;
  },
};

declare module "express-session" {
  interface SessionData {
    userId: string;
    domainId: string;
    tenantId: string;
    userRole: string;
    userEmail: string;
    userName: string;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Autentificare necesară" });
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Autentificare necesară" });
  }
  if (req.session.userRole !== "admin" && req.session.userRole !== "super_admin") {
    return res.status(403).json({ error: "Acces interzis - doar administratori" });
  }
  next();
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Autentificare necesară" });
  }
  if (req.session.userRole !== "super_admin") {
    return res.status(403).json({ error: "Acces interzis - doar super-administratori" });
  }
  next();
}
