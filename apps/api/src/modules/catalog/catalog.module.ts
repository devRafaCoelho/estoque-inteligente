import {
  Module,
  type DynamicModule,
  type OnModuleInit,
  type Type,
} from '@nestjs/common';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import { AliasRepository } from './alias.repository.js';
import { AliasService } from './alias.service.js';
import { AliasesController } from './aliases.controller.js';
import { CatalogDirectoryService } from './catalog-directory.service.js';
import { registerCatalogErrors } from './catalog.errors.js';
import { ProductRepository } from './product.repository.js';
import { ProductService } from './product.service.js';
import { ProductsController } from './products.controller.js';
import { ReferenceController } from './reference.controller.js';
import { ReferenceRepository } from './reference.repository.js';
import { ReferenceService } from './reference.service.js';

@Module({
  controllers: [ReferenceController, ProductsController, AliasesController],
  providers: [
    ReferenceRepository,
    ReferenceService,
    ProductRepository,
    AliasRepository,
    CatalogDirectoryService,
    ProductService,
    AliasService,
  ],
  exports: [CatalogDirectoryService],
})
export class CatalogModule implements OnModuleInit {
  /** `imports` traz os módulos que fornecem os colaboradores. */
  static withDeps(deps: { imports: (Type | DynamicModule)[] }): DynamicModule {
    return { module: CatalogModule, imports: deps.imports };
  }

  constructor(private readonly errors: DomainErrorRegistry) {}

  onModuleInit(): void {
    registerCatalogErrors(this.errors);
  }
}
