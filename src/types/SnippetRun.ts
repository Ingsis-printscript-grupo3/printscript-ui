import {TestRunError} from "./TestCase.ts";

// lo que devuelve POST /snippets/{id}/executions. waitingForInput: el snippet se freno en un readInput y
// espera el siguiente input; inputPrompt es el texto de ese readInput, que puede ser "". Por eso hay un
// booleano aparte: un prompt vacio no quiere decir que termino
export type SnippetRun = {
    outputs: string[];
    errors: TestRunError[];
    waitingForInput: boolean;
    inputPrompt?: string | null;
};
