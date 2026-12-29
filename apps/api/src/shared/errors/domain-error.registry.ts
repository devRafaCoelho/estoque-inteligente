import { Injectable } from '@nestjs/common';
import type { Problem } from './problem.js';

type ErrorClass<T extends Error> = abstract new (...args: never[]) => T;
type Mapper = (error: Error) => Problem;

/**
 * Liga erros de domínio a respostas HTTP, para o domínio não conhecer HTTP.
 * Cada módulo registra os seus erros ao iniciar.
 */
@Injectable()
export class DomainErrorRegistry {
  private readonly entries: { type: ErrorClass<Error>; map: Mapper }[] = [];

  register<T extends Error>(
    type: ErrorClass<T>,
    map: (error: T) => Problem,
  ): void {
    this.entries.push({ type, map: (error) => map(error as T) });
  }

  resolve(error: unknown): Problem | undefined {
    if (!(error instanceof Error)) return undefined;
    return this.entries.find(({ type }) => error instanceof type)?.map(error);
  }
}
