import { toVercelHandler } from '../lib/vercelAdapter.js';
import { handleContact } from '../lib/handlers.js';

export default toVercelHandler(handleContact, { methods: ['POST'] });
