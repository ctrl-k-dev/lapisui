/** Short, correct samples for the Code docs. Each has comments, strings, numbers, functions and types where its language does. */
export const SAMPLES = {
  tsx: {
    title: "save-button.tsx",
    code: `import { useState } from "react"
import { Button } from "@ctrl-k/lapis"

type SaveButtonProps = { onSave: () => Promise<Date>; retries?: number }

/** Saves, then shows when. */
export function SaveButton({ onSave, retries = 2 }: SaveButtonProps) {
  const [savedAt, setSavedAt] = useState<Date | null>(null)

  async function save(attempt = 0) {
    try {
      setSavedAt(await onSave())
    } catch (error) {
      if (attempt >= retries) throw error
      await save(attempt + 1) // try again
    }
  }

  return (
    <Button variant="outline" onClick={() => save()}>
      {savedAt ? \`Saved at \${savedAt.toLocaleTimeString()}\` : "Save"}
    </Button>
  )
}`,
  },
  python: {
    title: "retry.py",
    code: `import time
from collections.abc import Callable
from typing import TypeVar

T = TypeVar("T")


def retry(call: Callable[[], T], attempts: int = 3, delay: float = 0.5) -> T:
    """Call until it succeeds, waiting twice as long after each failure."""
    for attempt in range(attempts):
        try:
            return call()
        except ConnectionError as error:
            if attempt == attempts - 1:
                raise
            wait = delay * 2**attempt  # 0.5, 1, 2, ...
            print(f"{error}, trying again in {wait:.1f} s")
            time.sleep(wait)
    raise ValueError("attempts must be at least 1")`,
  },
  go: {
    title: "main.go",
    code: `package main

import (
	"encoding/json"
	"log"
	"net/http"
	"time"
)

type Health struct {
	Status string  \`json:"status"\`
	Uptime float64 \`json:"uptimeSeconds"\`
}

var started = time.Now()

// health reports how long the server has been up.
func health(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	body := Health{Status: "ok", Uptime: time.Since(started).Seconds()}
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Printf("health: %v", err)
	}
}

func main() {
	http.HandleFunc("/health", health)
	log.Fatal(http.ListenAndServe(":8080", nil))
}`,
  },
  rust: {
    title: "main.rs",
    code: `use std::collections::HashMap;

/// A word and how often it occurs.
#[derive(Debug, PartialEq)]
struct Count<'a> {
    word: &'a str,
    times: usize,
}

fn top_words(text: &str, limit: usize) -> Vec<Count<'_>> {
    let mut counts: HashMap<&str, usize> = HashMap::new();
    for word in text.split_whitespace() {
        *counts.entry(word).or_insert(0) += 1;
    }
    let mut words: Vec<_> = counts
        .into_iter()
        .map(|(word, times)| Count { word, times })
        .collect();
    // Most frequent first, then by name.
    words.sort_by(|a, b| b.times.cmp(&a.times).then(a.word.cmp(b.word)));
    words.truncate(limit);
    words
}

fn main() {
    for count in top_words("the cat and the hat", 3) {
        println!("{:>3}  {}", count.times, count.word);
    }
}`,
  },
  sql: {
    title: "top-customers.sql",
    code: `-- Customers who spent the most in the last 90 days.
WITH recent AS (
  SELECT customer_id, SUM(total_cents) / 100.0 AS spent, COUNT(*) AS orders
  FROM orders
  WHERE status = 'paid'
    AND created_at >= NOW() - INTERVAL '90 days'
  GROUP BY customer_id
)
SELECT c.name, c.email, r.orders, ROUND(r.spent, 2) AS spent
FROM recent AS r
JOIN customers AS c ON c.id = r.customer_id
WHERE c.deleted_at IS NULL AND r.spent > 500
ORDER BY r.spent DESC
LIMIT 20;`,
  },
  shell: {
    title: "backup.sh",
    code: `#!/usr/bin/env bash
# Backs up a database and keeps the newest 7 copies.
set -euo pipefail

database="\${1:?usage: backup.sh <database>}"
dir="\${BACKUP_DIR:-$HOME/backups}"
file="$dir/$database-$(date +%Y%m%d-%H%M%S).sql.gz"

prune() {
  ls -1t "$dir/$database"-*.sql.gz | tail -n +8 | xargs rm -f --
}

mkdir -p "$dir"
pg_dump --no-owner "$database" | gzip > "$file"
prune
echo "Saved $file ($(du -h "$file" | cut -f1))"`,
  },
  yaml: {
    title: ".github/workflows/test.yml",
    code: `# Runs the tests on every pull request.
name: Test
on:
  pull_request:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    strategy:
      fail-fast: false
      matrix:
        node: [22, 24]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: \${{ matrix.node }}
      - run: |
          npm ci
          npm test -- --coverage`,
  },
  json: {
    title: "package.json",
    code: `{
  "name": "invoice-service",
  "version": "2.4.1",
  "private": true,
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "dev": "vite --port 4000",
    "test": "vitest run"
  },
  "config": {
    "retries": 3,
    "timeoutSeconds": 7.5,
    "proxy": null,
    "regions": ["ca-central-1", "eu-west-1"]
  }
}`,
  },
  css: {
    title: "card.css",
    code: `/* A card that lifts on hover. */
.card {
  --lift: 4px;
  padding: 1.5rem;
  border: 1px solid #e4e4e7;
  border-radius: 12px;
  background: url("/noise.png") repeat, white;
  transition: transform 150ms ease-out;
}

.card:hover,
.card:focus-within {
  transform: translateY(calc(-1 * var(--lift)));
}

@media (prefers-reduced-motion: reduce) {
  .card {
    transition: none;
  }
}`,
  },
  html: {
    title: "index.html",
    code: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Sign in</title>
    <style>
      form { max-width: 24rem; margin: 4rem auto; }
    </style>
  </head>
  <body>
    <!-- Posts to the session endpoint. -->
    <form action="/session" method="post">
      <label for="email">Email</label>
      <input id="email" name="email" type="email" maxlength="254" required />
      <button type="submit">Send link</button>
    </form>
    <script>
      document.querySelector("#email").focus()
    </script>
  </body>
</html>`,
  },
  diff: {
    title: "price.patch",
    code: `diff --git a/src/price.ts b/src/price.ts
index 4f1c2ab..9d03e7f 100644
--- a/src/price.ts
+++ b/src/price.ts
@@ -1,6 +1,8 @@
 export function formatPrice(cents: number) {
-  return "$" + (cents / 100).toFixed(2)
+  return new Intl.NumberFormat("en-CA", {
+    style: "currency", currency: "CAD",
+  }).format(cents / 100)
 }
 
 // Prices are stored in cents.
 export const SHIPPING = 995`,
  },
} satisfies Record<string, { title: string; code: string }>

export type SampleLanguage = keyof typeof SAMPLES
