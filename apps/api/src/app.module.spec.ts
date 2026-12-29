import { Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { testConfig } from '../test/test-config.js';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';

@Injectable()
class Dependency {}

@Injectable()
class Consumer {
  constructor(readonly dependency: Dependency) {}
}

describe('AppModule', () => {
  it('injects a provider by type [CA-01]', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [Dependency, Consumer],
    }).compile();

    const consumer = moduleRef.get(Consumer);

    expect(consumer.dependency).toBeInstanceOf(Dependency);
  });

  it('starts the application [CA-01]', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(testConfig())],
    }).compile();
    const app = setupApp(moduleRef.createNestApplication({ logger: false }));

    await app.init();

    expect(app.get(AppModule)).toBeInstanceOf(AppModule);
    await app.close();
  });
});
