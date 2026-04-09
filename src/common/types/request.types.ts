import { Request } from 'express';

export interface AuthenticatedUser {
  id: number;
  email: string;
  roleId?: string | null;
  roleName?: string | null;
  role?: {
    id: string;
    name: string;
  } | null;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
