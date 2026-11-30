import {useEffect, useState} from "react";
import Editor from "react-simple-code-editor";
import {highlight, languages} from "prismjs";
import "prismjs/components/prism-clike";
import "prismjs/components/prism-javascript";
import "prismjs/themes/prism-okaidia.css";
import {Alert, Box, Chip, CircularProgress, IconButton, Tooltip, Typography} from "@mui/material";
import CloseIcon from '@mui/icons-material/Close';
import {
  useUpdateSnippetById
} from "../utils/queries.tsx";
import {useFormatSnippet, useGetSnippetById, useIsSharedWithMe, useShareSnippet} from "../utils/queries.tsx";
import {useSnackbarContext} from "../contexts/snackbarContext.tsx";
import {Bòx} from "../components/snippet-table/SnippetBox.tsx";
import {BugReport, Delete, PlayArrow, Save, Share, StopRounded} from "@mui/icons-material";
import {ShareSnippetModal} from "../components/snippet-detail/ShareSnippetModal.tsx";
import {TestSnippetModal} from "../components/snippet-test/TestSnippetModal.tsx";
import {DownloadButton} from "../components/snippet-detail/DownloadButton.tsx";
import {SnippetExecution} from "./SnippetExecution.tsx";
import {useSnippetRun} from "../hooks/useSnippetRun.ts";
import ReadMoreIcon from '@mui/icons-material/ReadMore';
import {queryClient} from "../App.tsx";
import {DeleteConfirmationModal} from "../components/snippet-detail/DeleteConfirmationModal.tsx";

type SnippetDetailProps = {
  id: string;
  handleCloseModal: () => void;
}

export const SnippetDetail = (props: SnippetDetailProps) => {
  const {id, handleCloseModal} = props;
  const [code, setCode] = useState(
      ""
  );
  const [shareModalOppened, setShareModalOppened] = useState(false)
  const [deleteConfirmationModalOpen, setDeleteConfirmationModalOpen] = useState(false)
  const [testModalOpened, setTestModalOpened] = useState(false);

  const {data: snippet, isLoading} = useGetSnippetById(id);
  const {mutate: shareSnippet, isLoading: loadingShare} = useShareSnippet()
  const readOnly = useIsSharedWithMe(id)
  const {createSnackbar} = useSnackbarContext()
  const {mutate: formatSnippet, isLoading: isFormatLoading, data: formatSnippetData} = useFormatSnippet()
  const {mutate: updateSnippet, isLoading: isUpdateSnippetLoading} = useUpdateSnippetById({onSuccess: () => queryClient.invalidateQueries(['snippet', id])})
  const run = useSnippetRun(id, (error) => createSnackbar('error', `Could not run the snippet: ${error.message}`))

  useEffect(() => {
    if (snippet) {
      setCode(snippet.content);
    }
  }, [snippet]);

  useEffect(() => {
    if (formatSnippetData) {
      setCode(formatSnippetData)
    }
  }, [formatSnippetData])


  function handleShareSnippet(userId: string) {
    shareSnippet({snippetId: id, userId}, {
      onSuccess: () => {
        setShareModalOppened(false)
        createSnackbar('success', "Snippet shared")
      },
      onError: (error) => createSnackbar('error', `Could not share the snippet: ${error.message}`),
    })
  }

  // si el codigo no es valido, el mensaje dice que fallo y en que linea y columna. El editor conserva lo
  // escrito para corregirlo
  function handleSaveSnippet() {
    updateSnippet({id: id, updateSnippet: {content: code}}, {
      onSuccess: () => createSnackbar('success', "Snippet saved"),
      onError: (error) => createSnackbar('error', `Could not save the snippet: ${error.message}`),
    })
  }

  // igual que al guardar: si el back no puede formatear, avisa en que linea y columna y el editor no cambia
  function handleFormatSnippet() {
    formatSnippet(code, {
      onError: (error) => createSnackbar('error', `Could not format the snippet: ${error.message}`),
    })
  }

  return (
      <Box p={4} minWidth={'60vw'}>
        <Box width={'100%'} p={2} display={'flex'} justifyContent={'flex-end'}>
          <CloseIcon style={{cursor: "pointer"}} onClick={handleCloseModal}/>
        </Box>
        {
          isLoading ? (<>
            <Typography fontWeight={"bold"} mb={2} variant="h4">Loading...</Typography>
            <CircularProgress/>
          </>) : <>
            <Typography variant="h4" fontWeight={"bold"}>{snippet?.name ?? "Snippet"}</Typography>
            {readOnly && <Chip label={"Shared with you: read only"} size={"small"}/>}
            <Box display="flex" flexDirection="row" gap="8px" padding="8px">
              {!readOnly && <Tooltip title={"Share"}>
                <IconButton onClick={() => setShareModalOppened(true)}>
                  <Share/>
                </IconButton>
              </Tooltip>}
              <Tooltip title={"Test"}>
                <IconButton onClick={() => setTestModalOpened(true)}>
                  <BugReport/>
                </IconButton>
              </Tooltip>
              <DownloadButton snippetId={id}/>
              {/* US10: corre la ultima version guardada y pide los inputs a medida que hacen falta */}
              <Tooltip title={run.running ? "Stop run" : "Run"}>
                <IconButton onClick={run.running ? run.stop : run.start}>
                  {run.running ? <StopRounded/> : <PlayArrow/>}
                </IconButton>
              </Tooltip>
              {/* solo para quien puede editar, como Save: formatea con las reglas de quien lo pide, y las reglas
                  de un snippet son las de su owner */}
              {!readOnly && <Tooltip title={"Format"}>
                <IconButton onClick={handleFormatSnippet} disabled={isFormatLoading}>
                  <ReadMoreIcon />
                </IconButton>
              </Tooltip>}
              {!readOnly && <Tooltip title={"Save changes"}>
                <IconButton color={"primary"} onClick={handleSaveSnippet} disabled={isUpdateSnippetLoading || snippet?.content === code} >
                  <Save />
                </IconButton>
              </Tooltip>}
              {!readOnly && <Tooltip title={"Delete"}>
                <IconButton onClick={() => setDeleteConfirmationModalOpen(true)} >
                  <Delete color={"error"} />
                </IconButton>
              </Tooltip>}
            </Box>
            <Box display={"flex"} gap={2}>
              <Bòx flex={1} height={"fit-content"} overflow={"none"} minHeight={"500px"} bgcolor={'black'} color={'white'} code={code}>
                <Editor
                    value={code}
                    padding={10}
                    onValueChange={(code) => setCode(code)}
                    highlight={(code) => highlight(code, languages.js, "javascript")}
                    maxLength={1000}
                    style={{
                      minHeight: "500px",
                      fontFamily: "monospace",
                      fontSize: 17,
                    }}
                />
              </Bòx>
            </Box>
            <Box pt={1} flex={1} marginTop={2}>
              <Alert severity="info">Output</Alert>
              <Typography variant={"caption"}>Run executes the last saved version of the snippet.</Typography>
              <SnippetExecution result={run.result} inputs={run.inputs} waitingForInput={run.waitingForInput}
                                isLoading={run.isLoading} onInput={run.send}/>
            </Box>
          </>
        }
        <ShareSnippetModal loading={loadingShare || isLoading} open={shareModalOppened}
                           onClose={() => setShareModalOppened(false)}
                           onShare={handleShareSnippet}/>
        <TestSnippetModal key={id} snippetId={id} readOnly={readOnly} open={testModalOpened} onClose={() => setTestModalOpened(false)}/>
        <DeleteConfirmationModal open={deleteConfirmationModalOpen} onClose={() => setDeleteConfirmationModalOpen(false)} id={snippet?.id ?? ""} setCloseDetails={handleCloseModal} />
      </Box>
  );
}

