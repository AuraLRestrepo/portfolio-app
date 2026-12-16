import { toVercelHandler } from '../lib/vercelAdapter.js';
import { handleContent } from '../lib/handlers.js';

export default toVercelHandler((context) => handleContent(context), { methods: ['GET'] });
