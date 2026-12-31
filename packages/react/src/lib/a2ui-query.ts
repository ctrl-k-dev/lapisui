export type A2uiChartQuery = {
  source: string
  filters: { field: string; operator: "==" | ">="; value: string }[]
  partition: { kind: "bucket"; field: string; interval: string } | { kind: "group"; field: string }
  aggregate: { name: string; field?: string }
}

/** Parses a bounded query expression. The host authorizes the resulting plan before execution. */
export function parseA2uiChartQuery(expression: string): A2uiChartQuery {
  if (expression.length > 360) throw new Error("Use a chart query of at most 360 characters.")
  let index = 0

  function error(expected: string): never {
    throw new Error(`Expected ${expected} at column ${index + 1}.`)
  }

  function space() {
    while (" \t\r\n".includes(expression[index] ?? "\0")) index++
  }

  function consume(token: string) {
    space()
    if (!expression.startsWith(token, index)) return false
    index += token.length
    return true
  }

  function expect(token: string) {
    if (!consume(token)) error(token)
  }

  function identifier() {
    space()
    const start = index
    const letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_"
    if (!letters.includes(expression[index] ?? "\0")) error("an identifier")
    index++
    while ((letters + "0123456789").includes(expression[index] ?? "\0")) index++
    return expression.slice(start, index)
  }

  function string() {
    expect('"')
    const start = index
    while (index < expression.length && expression[index] !== '"') {
      if (expression[index] === "\\" || expression.charCodeAt(index) < 32) error("a plain string character")
      index++
    }
    if (index === expression.length) error("a closing quote")
    return expression.slice(start, index++)
  }

  if (identifier() !== "select") error("select")
  expect("(")
  const source = identifier()
  expect(")")
  expect(".")
  let stage = identifier()
  const filters: A2uiChartQuery["filters"] = []
  while (stage === "filter") {
    expect("(")
    const field = identifier()
    const operator = consume("==") ? "==" : consume(">=") ? ">=" : error("== or >=")
    filters.push({ field, operator, value: string() })
    expect(")")
    expect(".")
    stage = identifier()
  }

  if (stage !== "group" && stage !== "bucket") error("group or bucket")
  expect("(")
  const field = identifier()
  let partition: A2uiChartQuery["partition"] = { kind: "group", field }
  if (stage === "bucket") {
    expect(",")
    partition = { kind: "bucket", field, interval: identifier() }
  }
  expect(")")
  expect(".")
  if (identifier() !== "aggregate") error("aggregate")
  expect("(")
  const name = identifier()
  expect("(")
  const aggregate = consume(")") ? { name } : { name, field: identifier() }
  if (aggregate.field !== undefined) expect(")")
  expect(")")
  space()
  if (index !== expression.length) error("end of query")
  return { source, filters, partition, aggregate }
}
