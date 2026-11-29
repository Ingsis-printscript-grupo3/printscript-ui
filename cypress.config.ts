// el .env se carga antes que todo: los imports se evaluan antes que el cuerpo del archivo, y constants.ts lee
// FRONTEND_URL al cargarse. Con dotenv.config() abajo, baseUrl quedaba en el valor por defecto (5173)
import 'dotenv/config'
import { defineConfig } from "cypress";
import {FRONTEND_URL} from "./src/utils/constants";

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
