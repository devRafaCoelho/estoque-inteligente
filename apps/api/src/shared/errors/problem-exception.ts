import { HttpException } from '@nestjs/common';
import type { Problem } from './problem.js';

/** Exceção HTTP que também carrega `errors` e extensões. */
export class ProblemException extends HttpException {
  constructor(readonly problem: Problem & { detail: string }) {
    super(problem.detail, problem.status);
  }
}
