import {Pagination} from "./pagination.ts";
import {FileType} from "../types/FileType.ts";

export type ComplianceEnum =
    'pending' |
    'failed' |
    'not-compliant' |
    'compliant'


export type CreateSnippet = {
  name: string;
  content: string;
  language: string;
  extension: string;
}

export type CreateSnippetWithLang = CreateSnippet & { language: string }

export type DownloadVersion = 'ORIGINAL' | 'FORMATTED'

export type SnippetFile = {
  fileName: string;
  content: Blob;
}

export type UpdateSnippet = {
  content: string
}

export type Snippet = CreateSnippet & {
  id: string
} & SnippetStatus

type SnippetStatus = {
  compliance: ComplianceEnum;
  author: string;
}
export type PaginatedSnippets = Pagination & {
  snippets: Snippet[]
}

export const getFileLanguage = (fileTypes: FileType[], fileExt?: string): FileType | undefined => {
  if (!fileExt) return undefined;
  const cleanExt = fileExt.toLowerCase().replace(/^\./, '');
  return fileTypes.find((x) => {
    const xExt = x.extension.toLowerCase().replace(/^\./, '');
    if (xExt === cleanExt) return true;
    // .prs tambien se usa para archivos PrintScript y /file-types declara una sola extension (ps):
    // sin este alias, subir un .prs daria lenguaje no soportado
    return (cleanExt === 'ps' || cleanExt === 'prs') && (xExt === 'ps' || xExt === 'prs');
  });
};