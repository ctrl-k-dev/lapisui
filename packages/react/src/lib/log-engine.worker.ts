/**
 * The shipped LogViewer engine worker. `log-store.ts` starts it as a module
 * worker; bundlers emit it as its own asset.
 */
import { attachLogEngine, type LogEngineScope } from "@ctrl-k/lapis-react/lib/log-engine";

attachLogEngine(self as unknown as LogEngineScope);
