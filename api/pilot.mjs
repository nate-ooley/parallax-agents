import { servePreview } from '../pilot/preview.mjs';

export default { fetch(request) { return servePreview(request); } };
