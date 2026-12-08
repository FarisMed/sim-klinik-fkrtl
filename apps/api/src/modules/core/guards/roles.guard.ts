import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PUBLIC_KEY, ROLES_KEY, RoleCode } from '../decorators/roles.decorator';
import { AuthenticatedRequest } from './jwt-auth.guard';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [context.getHandler(), context.getClass()])) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<RoleCode[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      throw new ForbiddenException('Kebijakan akses endpoint belum ditetapkan');
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userRole = req.user?.role;

    if (!userRole || !requiredRoles.includes(userRole as RoleCode)) {
      throw new ForbiddenException('Akses ditolak untuk peran pengguna saat ini');
    }

    return true;
  }
}
