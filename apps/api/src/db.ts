import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

export function databaseOptions() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required.');
  const schema = new URL(connectionString).searchParams.get('schema') ?? 'slooze';
  return { adapter: new PrismaPg({ connectionString, max: 5, connectionTimeoutMillis: 5_000 }, { schema }) };
}

@Injectable()
export class Database extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super(databaseOptions());
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
