import { prepare, startApi } from './bootstrap.js';

const { config, logger } = prepare();
await startApi(config, logger);
