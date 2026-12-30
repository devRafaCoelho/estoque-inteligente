export * from "../shared/api-client";
import { api as client } from "../shared/api-client";
import { z } from "zod";
const any = z.unknown();
export const api = {
  get: (p) => client.get(p, any),
  post: (p, b) => client.post(p, any, b),
  patch: (p, b) => client.patch(p, any, b),
  delete: (p) => client.delete(p, any),
};
