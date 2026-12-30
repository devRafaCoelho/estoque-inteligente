export * from "../shared/api/catalog";
import { api } from "./apiClient";
export const consumeProduct = (id, b) => api.post(`/api/products/${id}/consume`, b);
export const markProductOut = (id) => api.post(`/api/products/${id}/mark-out`, {});
