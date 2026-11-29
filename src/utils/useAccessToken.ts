import {useAuth0} from "@auth0/auth0-react";
import {setTokenProvider} from "./apiClient.ts";

// el test de Cypress de la catedra busca el token con esta clave para saber que la sesion sigue
export const ACCESS_TOKEN_KEY = "authAccessToken";

// errores que solo se arreglan volviendo a pasar por Auth0
const NEEDS_LOGIN = ["login_required", "consent_required", "missing_refresh_token"];

// le da al cliente HTTP la forma de pedir el token. Se registra durante el render y no en un efecto:
// las pantallas piden sus datos en sus efectos, que corren antes que los del componente que las contiene
export const useAccessToken = () => {
    const {getAccessTokenSilently, loginWithRedirect} = useAuth0();

    setTokenProvider(async () => {
        try {
            const token = await getAccessTokenSilently();
            localStorage.setItem(ACCESS_TOKEN_KEY, token);
            return token;
        } catch (error) {
            const code = (error as { error?: string }).error;
            if (code && NEEDS_LOGIN.includes(code)) await loginWithRedirect();
            throw error;
        }
    });
};
