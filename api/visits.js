import { toVercelHandler } from '../lib/vercelAdapter.js';
import { handleVisits } from '../lib/handlers.js';

export default toVercelHandler(handleVisits, { methods: ['GET', 'POST'] });
