import {Alert, Box, Divider, IconButton, Tab, Tabs, Typography} from "@mui/material";
import {ModalWrapper} from "../common/ModalWrapper.tsx";
import {useState} from "react";
import {AddRounded} from "@mui/icons-material";
import {useGetTestCases} from "../../utils/queries.tsx";
import {TabPanel} from "./TabPanel.tsx";

type TestSnippetModalProps = {
    snippetId: string
    readOnly: boolean
    open: boolean
    onClose: () => void
}

const NEW_TEST = "new";

export const TestSnippetModal = ({snippetId, readOnly, open, onClose}: TestSnippetModalProps) => {
    // el id del test elegido, o NEW_TEST. Sin eleccion se muestra el primero
    const [chosen, setChosen] = useState<string>();

    const {data: testCases, error, isLoading} = useGetTestCases(snippetId, open);

    const exists = testCases?.some((testCase) => testCase.id === chosen);
    const selected = chosen === NEW_TEST || exists ? chosen : testCases?.[0]?.id ?? NEW_TEST;
    const test = testCases?.find((testCase) => testCase.id === selected);

    return (
        <ModalWrapper open={open} onClose={onClose}>
            <Typography variant={"h5"}>Test snippet</Typography>
            <Typography variant={"caption"}>Tests run against the last saved version of the snippet.</Typography>
            <Divider/>
            {error && <Alert severity={"error"}>Could not load the tests: {error.message}</Alert>}
            {isLoading && <Typography>Loading tests...</Typography>}
            {testCases && (
                <Box mt={2} display="flex" maxHeight={"65vh"} overflow={"auto"}>
                    <Box display="flex" flexDirection="column" sx={{borderRight: 1, borderColor: 'divider'}}>
                        <Tabs
                            orientation="vertical"
                            variant="scrollable"
                            value={test ? test.id : false}
                            onChange={(_, id: string) => setChosen(id)}
                            aria-label="Snippet tests"
                        >
                            {testCases.map((testCase) => (
                                <Tab key={testCase.id} value={testCase.id} label={testCase.name}/>
                            ))}
                        </Tabs>
                        <IconButton aria-label={"New test"} disableRipple onClick={() => setChosen(NEW_TEST)}>
                            <AddRounded/>
                        </IconButton>
                    </Box>
                    {/* la key hace que el formulario arranque de nuevo al cambiar de test */}
                    <TabPanel key={selected} snippetId={snippetId} readOnly={readOnly} test={test} onSaved={setChosen}/>
                </Box>
            )}
        </ModalWrapper>
    )
}
