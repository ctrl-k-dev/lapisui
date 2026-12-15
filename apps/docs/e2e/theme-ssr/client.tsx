import { hydrateRoot } from "react-dom/client"

import { Document, readSetup } from "./app"

// Default error reporting on purpose: React logs hydration mismatches and
// recoverable errors to the console, which the spec collects.
hydrateRoot(document, <Document {...readSetup(location.search)} />)
