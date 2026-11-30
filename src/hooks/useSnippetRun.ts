import {useRef, useState} from "react";
import {useRunSnippet} from "../utils/queries.tsx";

// US10 sin streaming (ADR-012): cada input nuevo vuelve a correr el snippet desde cero con todos los
// inputs juntos. Con los mismos inputs PrintScript imprime siempre lo mismo (no tiene loops y corre con
// un entorno vacio), asi que se ve lo mismo que si la ejecucion se hubiera quedado esperando
export const useSnippetRun = (snippetId: string, onError: (error: Error) => void) => {
  const {mutateAsync, data: result, isLoading, reset} = useRunSnippet(snippetId)
  const [inputs, setInputs] = useState<string[]>([])
  const [running, setRunning] = useState(false)
  // cada corrida tiene un numero: si el usuario la frena o arranca otra, la respuesta vieja se ignora.
  // Se usa la promesa de cada llamada y no callbacks en mutate: react-query le avisa al ultimo mutate que
  // se hizo, asi que la respuesta de una corrida frenada le llegaria a la corrida nueva
  const generation = useRef(0)

  const runWith = (all: string[]) => {
    const current = ++generation.current
    setInputs(all)
    setRunning(true)
    mutateAsync(all)
        .then((run) => {
          if (current === generation.current) setRunning(run.waitingForInput)
        })
        .catch((error: Error) => {
          if (current !== generation.current) return
          setRunning(false)
          onError(error)
        })
  }

  return {
    running,
    isLoading,
    inputs,
    result,
    waitingForInput: running && !isLoading && result?.waitingForInput === true,
    start: () => {
      reset()
      runWith([])
    },
    stop: () => {
      generation.current++
      setRunning(false)
      // frenada a mitad de un pedido, su respuesta ya no se muestra
      if (isLoading) reset()
    },
    send: (input: string) => runWith([...inputs, input]),
  }
}
