import {
  Module,
  type DynamicModule,
  type OnModuleInit,
  type Type,
} from '@nestjs/common';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import { AliasRepository } from './alias.repository.js';
import { CatalogDirectoryService } from './catalog-directory.service.js';
import { registerCatalogErrors } from './catalog.errors.js';
import { ProductRepository } from './product.repository.js';
import { ProductService } from './product.service.js';
import { ProductsController } from './products.controller.js';
import { ReferenceController } from './reference.controller.js';
import { ReferenceRepository } from './reference.repository.js';
import { ReferenceService } from './reference.service.js';

@Module({
  controllers: [ReferenceController, ProductsController],
  providers: [
    ReferenceRepository,
    ReferenceService,
    ProductRepository,
    AliasRepository,
    CatalogDirectoryService,
    ProductService,
  ],
  exports: [CatalogDirectoryService],
})
export class CatalogModule implements OnModuleInit {
  /** `compat` fornece as implementações dos colaboradores. */
  static withCompat(compat: Type): DynamicModule {
    return { module: CatalogModule, imports: [compat] };
  }

  constructor(private readonly errors: DomainErrorRegistry) {}

  onModuleInit(): void {
    registerCatalogErrors(this.errors);
  }
}
