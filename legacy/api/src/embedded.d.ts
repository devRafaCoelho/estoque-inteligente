import type { RequestListener } from "node:http";

declare const embedded: {
  app: RequestListener;
  warmUp(): Promise<void>;
  close(): Promise<void>;
};
export = embedded;
