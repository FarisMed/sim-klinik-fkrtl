import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export type RoleCode =
  | 'ADMIN'
  | 'REGISTRATION'
  | 'DOCTOR'
  | 'NURSE'
  | 'PHARMACY'
  | 'CASHIER'
  | 'MANAGEMENT';

export const Roles = (...roles: RoleCode[]) => SetMetadata(ROLES_KEY, roles);

export const PUBLIC_KEY = 'public-route';
export const Public = () => SetMetadata(PUBLIC_KEY, true);
