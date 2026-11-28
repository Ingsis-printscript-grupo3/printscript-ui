import {useState} from "react";
import {IconButton, ListSubheader, Menu, MenuItem, Tooltip} from "@mui/material";
import {Download} from "@mui/icons-material";
import {useDownloadSnippet} from "../../utils/queries.tsx";
import {useSnackbarContext} from "../../contexts/snackbarContext.tsx";
import {DownloadVersion, SnippetFile} from "../../utils/snippet.ts";

// el navegador solo guarda archivos a traves de un link: se arma uno con lo que ya se bajo
const saveFile = ({fileName, content}: SnippetFile) => {
    const url = URL.createObjectURL(content);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    // se libera despues: no todos los navegadores terminan de leerlo dentro del click
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

// US13: se elige entre el codigo como se escribio o pasado por las reglas de formato
export const DownloadButton = ({snippetId}: { snippetId: string }) => {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const {createSnackbar} = useSnackbarContext();
    const {mutate: download, isLoading} = useDownloadSnippet(snippetId);

    const choose = (version: DownloadVersion) => {
        setAnchor(null);
        download(version, {
            onSuccess: saveFile,
            onError: (error) => createSnackbar('error', `Could not download the snippet: ${error.message}`),
        });
    }

    return (
        <>
            <Tooltip title={"Download"}>
                <IconButton aria-label={"Download"} disabled={isLoading}
                            onClick={(event) => setAnchor(event.currentTarget)}>
                    <Download/>
                </IconButton>
            </Tooltip>
            <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
                <ListSubheader>Last saved version</ListSubheader>
                <MenuItem onClick={() => choose("ORIGINAL")}>Original</MenuItem>
                <MenuItem onClick={() => choose("FORMATTED")}>Formatted</MenuItem>
            </Menu>
        </>
    )
}
