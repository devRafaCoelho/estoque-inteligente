import type { RequestListener } from "node:http";

declare const embedded: {
  app: RequestListener;
  warmUp(): Promise<void>;
  close(): Promise<void>;
  evaluateStockAlerts(userId: string): Promise<void>;
};
export = embedded;
