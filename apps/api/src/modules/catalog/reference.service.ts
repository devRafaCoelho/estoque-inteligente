import type {
  BrazilianStateListResponse,
  CategoryListResponse,
  StockUnitListResponse,
} from '@estoque/contracts';
import { Injectable } from '@nestjs/common';
import { ReferenceRepository } from './reference.repository.js';

@Injectable()
export class ReferenceService {
  constructor(private readonly references: ReferenceRepository) {}

  async categories(): Promise<CategoryListResponse> {
    return { categories: await this.references.listCategories() };
  }

  async units(): Promise<StockUnitListResponse> {
    return { units: await this.references.listUnits() };
  }

  async states(): Promise<BrazilianStateListResponse> {
    return { states: await this.references.listStates() };
  }
}
