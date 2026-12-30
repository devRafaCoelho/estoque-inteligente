import { Module } from '@nestjs/common';
import { PRODUCT_LIST_CLEANUP } from '../catalog/catalog.collaborators.js';
import { ShoppingDataService } from './shopping-data.service.js';
import { ShoppingListRepository } from './shopping-list.repository.js';

/** Persistência da lista, sem depender de `catalog` ou `household`. */
@Module({
  providers: [
    ShoppingListRepository,
    ShoppingDataService,
    { provide: PRODUCT_LIST_CLEANUP, useExisting: ShoppingDataService },
  ],
  exports: [ShoppingListRepository, ShoppingDataService, PRODUCT_LIST_CLEANUP],
})
export class ShoppingDataModule {}
