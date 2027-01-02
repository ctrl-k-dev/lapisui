"use client"

import * as React from "react"

/**
 * Set by Markdown around its own code blocks: on a phone, untitled code has its
 * language and copy button in a bar above it, so the code gets the full width.
 */
export const CodeBarContext = React.createContext(false)
