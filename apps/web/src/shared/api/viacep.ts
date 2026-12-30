import { z } from 'zod';

const text = z.string().optional().catch(undefined);

// `erro` vem como `true` ou `"true"`, conforme a versão da ViaCEP.
const ViaCepResponseSchema = z.object({
  erro: z.union([z.boolean(), z.string()]).optional().catch(undefined),
  logradouro: text,
  complemento: text,
  bairro: text,
  localidade: text,
  uf: text,
});

export interface ViaCepAddress {
  zipCode: string;
  street: string;
  complement: string;
  neighborhood: string;
  city: string;
  defaultState: string;
}

/** Busca o endereço na ViaCEP; `null` quando o CEP não existe. */
export async function lookupAddressByZipCode(
  zipCode: string,
): Promise<ViaCepAddress | null> {
  const cep = zipCode.replace(/\D/g, '');
  if (cep.length !== 8) return null;

  // Chamada direta para não enviar o token da sessão a um terceiro.
  const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
  if (!response.ok) throw new Error('Falha ao consultar CEP');
  const data = ViaCepResponseSchema.parse(await response.json());
  if (data.erro) return null;

  return {
    zipCode: cep,
    street: data.logradouro || '',
    complement: data.complemento || '',
    neighborhood: data.bairro || '',
    city: data.localidade || '',
    defaultState: data.uf || '',
  };
}
