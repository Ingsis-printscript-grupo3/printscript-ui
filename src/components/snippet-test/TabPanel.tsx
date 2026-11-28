import {useState} from "react";
import {TestCase, TestRunResult, TestStatus} from "../../types/TestCase.ts";
import {Alert, Autocomplete, Box, Button, Chip, TextField, Typography} from "@mui/material";
import {BugReport, Delete, Save} from "@mui/icons-material";
import {usePostTestCase, useRemoveTestCase, useTestSnippet} from "../../utils/queries.tsx";
import {useSnackbarContext} from "../../contexts/snackbarContext.tsx";

type TabPanelProps = {
    snippetId: string;
    // con lectura se pueden correr, pero no guardar ni borrar
    readOnly: boolean;
    test?: TestCase;
    onSaved: (testId: string) => void;
}

const RESULTS: Record<TestStatus, { label: string, color: "success" | "error" | "warning" | "default" }> = {
    PASSED: {label: "Pass", color: "success"},
    FAILED: {label: "Fail", color: "error"},
    ERROR: {label: "Error", color: "warning"},
    PENDING: {label: "Not run", color: "default"},
};

type ValuesFieldProps = {
    label: string;
    values: string[];
    onChange: (values: string[]) => void;
}

// una lista ordenada de textos: cada Enter agrega uno
const ValuesField = ({label, values, onChange}: ValuesFieldProps) => (
    <Box display="flex" flexDirection="column" gap={1}>
        <Typography fontWeight="bold">{label}</Typography>
        <Autocomplete
            multiple
            freeSolo
            autoSelect
            size="small"
            options={[]}
            value={values}
            // sin esto MUI descarta un valor repetido, y un programa puede imprimir dos veces lo mismo
            isOptionEqualToValue={() => false}
            onChange={(_, next) => onChange(next)}
            renderTags={(tags: readonly string[], getTagProps) =>
                tags.map((option, index) => (
                    <Chip variant="outlined" label={option} {...getTagProps({index})} key={index}/>
                ))
            }
            renderInput={(params) => <TextField {...params} inputProps={{...params.inputProps, "aria-label": label}}/>}
        />
    </Box>
)

const RunResult = ({result}: { result: TestRunResult }) => (
    <Box display="flex" flexDirection="column" gap={1}>
        <Box><Chip label={RESULTS[result.status].label} color={RESULTS[result.status].color}/></Box>
        {result.status !== "PASSED" && (
            <Typography variant={"body2"} whiteSpace={"pre-wrap"}>
                {result.outputs.length > 0 ? `Printed:\n${result.outputs.join("\n")}` : "Nothing was printed."}
            </Typography>
        )}
        {result.errors.map((error, index) => (
            <Alert key={index} severity={"error"}>
                {error.message}{error.line ? ` (line ${error.line}, column ${error.column})` : ""}
            </Alert>
        ))}
    </Box>
)

export const TabPanel = ({snippetId, readOnly, test, onSaved}: TabPanelProps) => {
    const [testData, setTestData] = useState<Partial<TestCase>>(test ?? {});

    const {createSnackbar} = useSnackbarContext();
    const {mutate: saveTest, isLoading: isSaving} = usePostTestCase(snippetId);
    const {mutate: removeTest, isLoading: isRemoving} = useRemoveTestCase(snippetId);
    const {mutate: runTest, isLoading: isRunning, data: result, reset} = useTestSnippet(snippetId);

    // al editar un campo, el resultado que se veia ya no corresponde
    const edit = (changes: Partial<TestCase>) => {
        setTestData({...testData, ...changes});
        reset();
    };

    const showError = (action: string) => (error: Error) => createSnackbar('error', `${action}: ${error.message}`);

    const save = () => saveTest(testData, {
        onSuccess: (saved) => {
            setTestData(saved);
            onSaved(saved.id);
            createSnackbar('success', "Test saved");
        },
        onError: showError("Could not save the test"),
    });

    return (
        <Box role="tabpanel" sx={{px: 3}} width={"100%"} display="flex" flexDirection="column" gap={2}>
            <Box display="flex" flexDirection="column" gap={1}>
                <Typography fontWeight="bold">Name</Typography>
                <TextField size="small" value={testData.name ?? ""} inputProps={{"aria-label": "Name"}}
                           onChange={(e) => edit({name: e.target.value})}/>
            </Box>
            <ValuesField label={"Input"} values={testData.input ?? []} onChange={(input) => edit({input})}/>
            <ValuesField label={"Output"} values={testData.output ?? []} onChange={(output) => edit({output})}/>
            {test?.status && test.status !== "PENDING" && (
                <Typography variant={"body2"} component={"div"}>
                    Last automatic run: <Chip size={"small"} label={RESULTS[test.status].label}
                                              color={RESULTS[test.status].color}/>
                </Typography>
            )}
            <Box display="flex" flexDirection="row" gap={1}>
                {test && !readOnly && (
                    <Button disabled={isRemoving} variant={"outlined"} color={"error"} startIcon={<Delete/>}
                            onClick={() => removeTest(test.id, {
                                onSuccess: () => createSnackbar('success', "Test removed"),
                                onError: showError("Could not remove the test"),
                            })}>
                        Remove
                    </Button>
                )}
                {!readOnly && (
                    <Button disabled={!testData.name?.trim() || isSaving} onClick={save} variant={"outlined"}
                            startIcon={<Save/>}>
                        Save
                    </Button>
                )}
                <Button disabled={isRunning} variant={"contained"} startIcon={<BugReport/>} disableElevation
                        onClick={() => runTest(testData, {onError: showError("Could not run the test")})}>
                    Test
                </Button>
            </Box>
            {result && <RunResult result={result}/>}
        </Box>
    );
}
