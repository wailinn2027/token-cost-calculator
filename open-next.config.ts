import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental cache binding: pages are static or rendered per request, and
// the pricing service keeps its own in-memory cache of upstream prices.
export default defineCloudflareConfig({});
