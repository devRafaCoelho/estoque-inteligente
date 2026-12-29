import { Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';

// Mesmo custo do legado, que também usava bcrypt.
const COST = 10;

@Injectable()
export class PasswordHasher {
  hash(password: string): Promise<string> {
    return bcrypt.hash(password, COST);
  }

  compare(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
