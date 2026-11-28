// PASSED: imprimio justo lo esperado. FAILED: imprimio otra cosa. ERROR: el snippet fallo al correr
export type TestStatus = "PENDING" | "PASSED" | "FAILED" | "ERROR";

export type TestCase = {
    id: string;
    name: string;
    input?: string[];
    output?: string[];
    // resultado de la ultima corrida automatica, la que dispara guardar el snippet
    status?: TestStatus;
};

export type TestRunError = {
    message: string;
    line?: number;
    column?: number;
};

export type TestRunResult = {
    status: TestStatus;
    outputs: string[];
    errors: TestRunError[];
};
