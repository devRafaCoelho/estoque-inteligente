import { Module, type DynamicModule, type Type } from '@nestjs/common';

@Module({})
export class HouseholdScopeModule {
  /** Torna global o módulo que exporta `HOUSEHOLD_SCOPE_RESOLVER`. */
  static forRoot(implementation: Type | DynamicModule): DynamicModule {
    return {
      module: HouseholdScopeModule,
      global: true,
      imports: [implementation],
      exports: [implementation],
    };
  }
}
