import { Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../test/test-app.js';
import { AppModule } from './app.module.js';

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
    const t = await createTestApp();

    expect(t.app.get(AppModule)).toBeInstanceOf(AppModule);
    await t.close();
  });
});
