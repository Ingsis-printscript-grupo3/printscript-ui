import React from 'react';
import App from './App.tsx'
import './index.css'
import {createRoot} from "react-dom/client";
import {PaginationProvider} from "./contexts/paginationProvider.tsx";
import {SnackbarProvider} from "./contexts/snackbarProvider.tsx";
import {Auth0Provider} from "@auth0/auth0-react";

createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <Auth0Provider
            domain={import.meta.env.VITE_AUTH0_DOMAIN ?? ""}
            clientId={import.meta.env.VITE_AUTH0_CLIENT_ID ?? ""}
            authorizationParams={{
                redirect_uri: window.location.origin,
                // sin audience Auth0 entrega un token que el backend no puede validar
                audience: import.meta.env.VITE_AUTH0_AUDIENCE ?? "https://snippet-searcher-api"
            }}
            // el token guardado sobrevive a recargar la pagina. Cuando vence, renovarlo necesita cookies de
            // terceros: donde estan bloqueadas se vuelve a pasar por el login
            cacheLocation={"localstorage"}
        >
            <PaginationProvider>
                <SnackbarProvider>
                    <App/>
                </SnackbarProvider>
            </PaginationProvider>
        </Auth0Provider>
    </React.StrictMode>,
)
