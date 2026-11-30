import {OutlinedInput} from "@mui/material";
import {highlight, languages} from "prismjs";
import Editor from "react-simple-code-editor";
import {Bòx} from "../components/snippet-table/SnippetBox.tsx";
import {useEffect, useRef, useState} from "react";
import {SnippetRun} from "../types/SnippetRun.ts";

type SnippetExecutionProps = {
  result?: SnippetRun
  inputs: string[]
  waitingForInput: boolean
  isLoading: boolean
  onInput: (input: string) => void
}

// lo que se ve de una corrida: lo que imprimio, los inputs que se le dieron y, si se freno en un
// readInput, su mensaje. La logica de correr esta en useSnippetRun
const transcript = (result: SnippetRun | undefined, inputs: string[], waitingForInput: boolean): string => {
  if (!result) return ""
  const lines = [...result.outputs]
  result.errors.forEach((error) => lines.push(
      error.line ? `Error: ${error.message} (line ${error.line}, column ${error.column})` : `Error: ${error.message}`
  ))
  if (waitingForInput) lines.push(`> ${result.inputPrompt ?? ""}`)
  if (inputs.length > 0) lines.push("", `Inputs: ${inputs.join(", ")}`)
  return lines.join("\n")
}

export const SnippetExecution = ({result, inputs, waitingForInput, isLoading, onInput}: SnippetExecutionProps) => {
  const [input, setInput] = useState<string>("")
  // mientras corre queda lo que ya se imprimio: al re-ejecutar con un input mas, la salida anterior
  // no desaparece de golpe
  const shown = transcript(result, inputs, waitingForInput)
  const code = isLoading ? (shown ? `${shown}\nRunning...` : "Running...") : shown

  // el campo se deshabilita mientras corre y el navegador le saca el foco: se lo devolvemos en cada pregunta
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (waitingForInput) inputRef.current?.focus()
  }, [waitingForInput])

  const handleEnter = (event: { key: string }) => {
    if (event.key === 'Enter' && waitingForInput) {
      onInput(input)
      setInput("")
    }
  };

    return (
      <>
        <Bòx flex={1} overflow={"none"} minHeight={200} bgcolor={'black'} color={'white'} code={code}>
            <Editor
              value={code}
              padding={10}
              onValueChange={() => undefined}
              readOnly
              highlight={(code) => highlight(code, languages.js, 'javascript')}
              maxLength={1000}
              style={{
                  fontFamily: "monospace",
                  fontSize: 17,
              }}
            />
        </Bòx>
        <OutlinedInput inputRef={inputRef} onKeyDown={handleEnter} value={input} onChange={e => setInput(e.target.value)}
                       disabled={!waitingForInput}
                       placeholder={waitingForInput ? "Type the input and press Enter" : "Press Run to execute the snippet"}
                       fullWidth/>
      </>
    )
}
