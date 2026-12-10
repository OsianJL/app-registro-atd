import { verifyAccessIdentity } from './access';
import { createWorker } from './application';

export default createWorker(verifyAccessIdentity);
