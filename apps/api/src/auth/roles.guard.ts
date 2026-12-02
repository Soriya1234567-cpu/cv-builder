import {
  HttpStatus,
  Inject,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import type { RequestWithAuth } from './current-user.decorator.js';

export const ROLES_METADATA_KEY = 'cvb_roles';

/** Restricts an endpoint to authenticated users holding one of the required roles. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_METADATA_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[] | undefined>(
      ROLES_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    if (!request.auth) {
      throw new CodedHttpException(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Authentication required');
    }

    if (!requiredRoles.includes(request.auth.user.role)) {
      throw new CodedHttpException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN_ADMIN_ONLY',
        'Administrator privileges required',
      );
    }
    return true;
  }
}
