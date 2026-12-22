import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

export function databaseOptions() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required.');
  const url = new URL(connectionString);
  const schema = url.searchParams.get('schema') ?? 'slooze';
  const encodedCa = process.env.DATABASE_CA_CERT_BASE64;
  if (encodedCa) {
    // Connection-string SSL settings override the pg SSL options.
    for (const key of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey']) {
      url.searchParams.delete(key);
    }
  }
  const ssl = encodedCa ? { ca: Buffer.from(encodedCa, 'base64').toString('utf8'), rejectUnauthorized: true } : undefined;
  return {
    adapter: new PrismaPg({ connectionString: url.toString(), ssl, max: 5, connectionTimeoutMillis: 5_000 }, { schema }),
  };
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
