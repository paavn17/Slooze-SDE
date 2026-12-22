import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { Args, Context, Field, GqlExecutionContext, Mutation, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { JwtService } from '@nestjs/jwt';
import { UserProfile } from './generated/prisma/client.js';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { Database } from './db.js';

type Request = { headers: { authorization?: string }; actor?: UserProfile };

@ObjectType()
class Viewer {
  @Field() id!: string;
  @Field() name!: string;
  @Field() role!: string;
  @Field(() => String, { nullable: true }) country!: string | null;
}

@Injectable()
export class Auth {
  private readonly mode = process.env.AUTH_MODE;
  private readonly jwt?: JwtService;
  private readonly supabase?: SupabaseClient;

  constructor(private readonly db: Database) {
    if (this.mode === 'demo') {
      const secret = process.env.DEMO_JWT_SECRET;
      if (process.env.NODE_ENV === 'production' || !secret || secret.length < 32) {
        throw new Error('Local demo mode requires a development environment and a 32-character DEMO_JWT_SECRET.');
      }
      this.jwt = new JwtService({ secret, signOptions: { expiresIn: '8h', issuer: 'slooze-local' } });
      return;
    }

    const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
    if (this.mode !== 'supabase' || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
      throw new Error('Choose AUTH_MODE and configure its environment variables.');
    }
    this.supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  async demoSignIn(id: string) {
    if (!this.jwt) throw new UnauthorizedException();
    const profile = await this.db.userProfile.findFirst({ where: { id, authSubject: null } });
    if (!profile) throw new UnauthorizedException();
    return this.jwt.signAsync({ sub: profile.id });
  }

  async actor(request: Request) {
    const token = request.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new UnauthorizedException('Sign in to continue.');

    let where: { id: string; authSubject: null } | { authSubject: string };
    if (this.jwt) {
      const claims = await this.jwt.verifyAsync<{ sub: string }>(token, {
        issuer: 'slooze-local',
        algorithms: ['HS256'],
      }).catch(() => null);
      if (!claims?.sub) throw new UnauthorizedException('Your session has expired.');
      where = { id: claims.sub, authSubject: null };
    } else {
      const { data, error } = await this.supabase!.auth.getClaims(token);
      if (error || !data?.claims.sub) throw new UnauthorizedException('Your session has expired.');
      where = { authSubject: data.claims.sub };
    }

    const profile = await this.db.userProfile.findFirst({ where });
    if (!profile) throw new UnauthorizedException('This account has no ordering profile.');
    return profile;
  }
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: Auth) {}

  async canActivate(context: ExecutionContext) {
    const { req } = GqlExecutionContext.create(context).getContext<{ req: Request }>();
    req.actor ??= await this.auth.actor(req);
    return true;
  }
}

export const Actor = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  GqlExecutionContext.create(context).getContext<{ req: Request }>().req.actor,
);

@Resolver()
export class AuthResolver {
  constructor(private readonly auth: Auth) {}

  @Query(() => Viewer)
  me(@Context('req') req: Request) {
    return this.auth.actor(req);
  }

  @Mutation(() => String)
  demoSignIn(@Args('profileId') profileId: string) {
    return this.auth.demoSignIn(profileId);
  }
}
