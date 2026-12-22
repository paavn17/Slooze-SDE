import 'dotenv/config';
import 'reflect-metadata';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { Auth, AuthResolver, SessionGuard } from './auth.js';
import { CatalogResolver } from './catalog.js';
import { Database } from './db.js';
import { Orders, OrdersResolver } from './orders.js';
import { Payments, PaymentsResolver } from './payments.js';

@Controller()
class HealthController {
  constructor(private readonly db: Database) {}

  @Get('health')
  async health() {
    await this.db.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
}

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: true,
      introspection: process.env.NODE_ENV !== 'production',
      allowBatchedHttpRequests: false,
      includeStacktraceInErrorResponses: false,
    }),
  ],
  controllers: [HealthController],
  providers: [
    Database, Auth, SessionGuard, AuthResolver, CatalogResolver,
    Orders, OrdersResolver, Payments, PaymentsResolver,
  ],
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    allowedHeaders: ['Authorization', 'Content-Type'],
  });
  app.enableShutdownHooks();
  const localDemo = process.env.AUTH_MODE === 'demo';
  await app.listen(Number(process.env.PORT ?? 4000), localDemo ? '127.0.0.1' : '0.0.0.0');
}

void bootstrap();
