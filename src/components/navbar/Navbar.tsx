import {AppBar, Box, Button, Container, Toolbar, Typography} from "@mui/material";
import {Code, Logout, Rule} from "@mui/icons-material";
import {useAuth0} from "@auth0/auth0-react";
import {ACCESS_TOKEN_KEY} from "../../utils/useAccessToken.ts";
import {ReactNode} from "react";
import {useLocation, useNavigate} from "react-router-dom";

type PageType = {
    title: string;
    path: string;
    icon: ReactNode;
}

const pages: PageType[] = [{
    title: 'Snippets',
    path: '/',
    icon: <Code/>
}, {
    title: 'Rules',
    path: '/rules',
    icon: <Rule/>
}];

export const Navbar = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const {user, logout} = useAuth0();

    const signOut = () => {
        localStorage.removeItem(ACCESS_TOKEN_KEY);
        logout({logoutParams: {returnTo: window.location.origin}});
    };
    return (
        <AppBar position="static" elevation={0}>
            <Container maxWidth="xl">
                <Toolbar disableGutters sx={{display: "flex", gap: "24px"}}>
                    <Typography
                        variant="h6"
                        noWrap
                        component="a"
                        sx={{
                            display: {xs: 'none', md: 'flex'},
                            fontWeight: 700,
                            color: 'inherit',
                            textDecoration: 'none',
                        }}
                    >
                        Printscript
                    </Typography>
                    <Box sx={{flexGrow: 1, display: {xs: 'none', md: 'flex'}, gap: '4px'}}>
                        {pages.map((page) => (
                            <Button
                                key={page.title}
                                onClick={() => navigate(`${page.path}`)}
                                sx={{
                                    my: 2,
                                    color: 'white',
                                    display: 'flex',
                                    justifyContent: "center",
                                    gap: "4px",
                                    backgroundColor: location.pathname === page.path ? 'primary.light' : 'transparent',
                                    "&:hover": {
                                        backgroundColor: 'primary.dark'
                                    }
                                }}
                            >
                                {page.icon}
                                <Typography>{page.title}</Typography>
                            </Button>
                        ))}
                    </Box>
                    <Box display={"flex"} alignItems={"center"} gap={"12px"} marginLeft={"auto"}>
                        <Typography variant={"body2"} noWrap>{user?.email ?? user?.name}</Typography>
                        <Button color={"inherit"} startIcon={<Logout/>} onClick={signOut}>Log out</Button>
                    </Box>
                </Toolbar>
            </Container>
        </AppBar>
    );
}
