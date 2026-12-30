import type { InjectionToken, Provider } from '@nestjs/common';

/** Dependência declarada com o tipo que o token entrega. */
export interface Dep<T> {
  token: InjectionToken;
  readonly type?: T;
}

export const dep = <T>(token: InjectionToken): Dep<T> => ({ token });

type Values<D extends Dep<unknown>[]> = {
  [K in keyof D]: D[K] extends Dep<infer T> ? T : never;
};

/** Monta classes sem decorators, como casos de uso e adapters. */
export function provide<D extends Dep<unknown>[]>(
  token: InjectionToken,
  deps: [...D],
  build: (...values: Values<D>) => unknown,
): Provider {
  return {
    provide: token,
    inject: deps.map((d) => d.token),
    useFactory: build,
  };
}

export function construct<D extends Dep<unknown>[]>(
  Type: new (...values: Values<D>) => unknown,
  ...deps: [...D]
): Provider {
  return provide(Type, deps, (...values) => new Type(...values));
}
