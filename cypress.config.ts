import { defineConfig } from "cypress";
import dotenv from 'dotenv'
import {FRONTEND_URL} from "./src/utils/constants";
dotenv.config()

export default defineConfig({
  e2e: {
    setupNodeEvents(_, config) {
      config.env = process.env
      return config
    },
    experimentalStudio: true,
    // el login ocurre en el dominio de Auth0 y los tests de rutas protegidas miran esa pagina. Sin esto
    // Cypress no puede leer otro origen. Solo afecta al navegador de pruebas
    chromeWebSecurity: false,
    baseUrl: FRONTEND_URL,
  },
});
