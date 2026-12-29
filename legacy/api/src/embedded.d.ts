import type { RequestListener } from "node:http";

declare const embedded: {
  app: RequestListener;
  warmUp(): Promise<void>;
  close(): Promise<void>;
  evaluateStockAlerts(userId: string): Promise<void>;
  useIntakeDrafts(
    drafts:
      | ((
          userId: string,
          text: string,
        ) => Promise<
          | { intake: object }
          | { error: { message: string; status: number; details?: object } }
        >)
      | null,
  ): void;
  useStockOutDrafts(
    drafts:
      | ((
          userId: string,
          text: string,
        ) => Promise<
          | { stockOut: object }
          | { error: { message: string; status: number; details?: object } }
        >)
      | null,
  ): void;
};
export = embedded;
