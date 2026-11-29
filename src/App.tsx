import './App.css';
import {RouterProvider} from "react-router";
import {createBrowserRouter} from "react-router-dom";
import HomeScreen from "./screens/Home.tsx";
import {QueryClient, QueryClientProvider} from "react-query";
import RulesScreen from "./screens/Rules.tsx";
import {useAuth0, withAuthenticationRequired} from "@auth0/auth0-react";
import {Alert, Box, Button} from "@mui/material";
import {useAccessToken} from "./utils/useAccessToken.ts";

const router = createBrowserRouter([
    {
        path: "/",
        element: <HomeScreen/>
    },
    {
        path: '/rules',
        element: <RulesScreen/>
    }
]);

export const queryClient = new QueryClient()
const App = () => {
    useAccessToken();

    return (
        <QueryClientProvider client={queryClient}>
            <RouterProvider router={router}/>
        </QueryClientProvider>
    );
}

// sin sesion manda al login de Auth0 y vuelve
const ProtectedApp = withAuthenticationRequired(App);

// si Auth0 contesta con un error hay que mostrarlo: volver a mandar al login lo repetiria sin fin
const AuthGate = () => {
    const {error, logout} = useAuth0();

    if (!error) return <ProtectedApp/>;
    return (
        <Box p={4} display={"flex"} flexDirection={"column"} gap={2} alignItems={"flex-start"}>
            <Alert severity={"error"}>Could not sign in: {error.message}</Alert>
            <Button variant={"contained"}
                    onClick={() => logout({logoutParams: {returnTo: window.location.origin}})}>
                Try again
            </Button>
        </Box>
    );
}

export default AuthGate;
