// configuracion de las pruebas. Dentro de Cypress los valores llegan por Cypress.env (que se llena con el
// .env en cypress.config.ts): ahi process.env esta vacio. En Node, como en cypress.config.ts, es al reves
type CypressGlobal = { Cypress?: { env: (name: string) => string | undefined } };

const read = (name: string): string | undefined =>
    (globalThis as CypressGlobal).Cypress?.env(name) ?? globalThis.process?.env?.[name];

export const FRONTEND_URL = (read("FRONTEND_URL") ?? "http://localhost:5173").replace(/\/+$/, "")
export const BACKEND_URL = (read("BACKEND_URL") ?? "http://localhost:8080").replace(/\/+$/, "")
export const AUTH0_USERNAME = read("AUTH0_USERNAME") ?? ""
export const AUTH0_PASSWORD = read("AUTH0_PASSWORD") ?? ""
