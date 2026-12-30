import { Inject, Injectable } from '@nestjs/common';
import type { ProductListCleanup } from '../catalog/catalog.collaborators.js';
import type { HouseholdDataAttacher } from '../household/household-data.attacher.js';
import { ShoppingListRepository } from './shopping-list.repository.js';

/** Efeitos atômicos que outros módulos pedem à lista (ADR-0022). */
@Injectable()
export class ShoppingDataService
  implements ProductListCleanup, HouseholdDataAttacher
{
  constructor(
    @Inject(ShoppingListRepository)
    private readonly lists: Pick<
      ShoppingListRepository,
      'removeProduct' | 'attachSoloTo'
    >,
  ) {}

  removeProduct(productId: string): Promise<void> {
    return this.lists.removeProduct(productId);
  }

  attachSoloData(userId: string, householdId: string): Promise<void> {
    return this.lists.attachSoloTo(userId, householdId);
  }
}
