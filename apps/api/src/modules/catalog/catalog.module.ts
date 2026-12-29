import { Module, type OnModuleInit } from '@nestjs/common';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import { AliasRepository } from './alias.repository.js';
import { CatalogDirectoryService } from './catalog-directory.service.js';
import { registerCatalogErrors } from './catalog.errors.js';
import { ProductRepository } from './product.repository.js';

@Module({
  providers: [ProductRepository, AliasRepository, CatalogDirectoryService],
  exports: [CatalogDirectoryService],
})
export class CatalogModule implements OnModuleInit {
  constructor(private readonly errors: DomainErrorRegistry) {}

  onModuleInit(): void {
    registerCatalogErrors(this.errors);
  }
}
