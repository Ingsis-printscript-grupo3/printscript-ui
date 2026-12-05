import {useMutation, UseMutationResult, useQuery, useQueryClient} from 'react-query';
import {CreateSnippet, DownloadVersion, PaginatedSnippets, Snippet, SnippetFile, UpdateSnippet} from './snippet.ts';
import {HttpSnippetOperations, SnippetOperations} from "./snippetOperations.ts";
import {PaginatedUsers} from "./users.ts";
import {TestCase, TestRunResult} from "../types/TestCase.ts";
import {SnippetRun} from "../types/SnippetRun.ts";
import {FileType} from "../types/FileType.ts";
import {Rule} from "../types/Rule.ts";

const httpSnippetOperations: SnippetOperations = new HttpSnippetOperations();

export const useSnippetsOperations = () => {
  const snippetOperations: SnippetOperations = httpSnippetOperations;

  return snippetOperations;
}

export const useGetSnippets = (page: number = 0, pageSize: number = 10, snippetName?: string) => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<PaginatedSnippets, Error>(['listSnippets', page,pageSize,snippetName], () => snippetOperations.listSnippetDescriptors(page, pageSize,snippetName));
};

export const useGetSnippetById = (id: string) => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<Snippet | undefined, Error>(['snippet', id], () => snippetOperations.getSnippetById(id), {
    enabled: !!id, // This query will not execute until the id is provided
  });
};

export const useCreateSnippet = ({onSuccess}: {onSuccess: () => void}): UseMutationResult<Snippet, Error, CreateSnippet> => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Snippet, Error, CreateSnippet>(createSnippet => snippetOperations.createSnippet(createSnippet), {onSuccess});
};

export const useUpdateSnippetById = ({onSuccess}: {onSuccess: () => void}): UseMutationResult<Snippet, Error, {
  id: string;
  updateSnippet: UpdateSnippet
}> => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Snippet, Error, { id: string; updateSnippet: UpdateSnippet }>(
      ({id, updateSnippet}) => snippetOperations.updateSnippetById(id, updateSnippet),{
        onSuccess,
    }
  );
};

export const useGetUsers = (name: string = "", page: number = 0, pageSize: number = 10, enabled: boolean = true) => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<PaginatedUsers, Error>(['users',name,page,pageSize], () => snippetOperations.getUserFriends(name,page, pageSize), {enabled, retry: false});
};

// se vuelve a pedir cada vez que se abre un snippet: otro puede haberlo compartido recien
export const useIsSharedWithMe = (snippetId: string) => {
  const snippetOperations = useSnippetsOperations()

  const {data} = useQuery<string[], Error>(['sharedSnippetIds'], () => snippetOperations.getSharedSnippetIds());
  // sin respuesta se muestran todas las acciones: el que las niega de verdad es el backend
  return data?.includes(snippetId) ?? false;
};

export const useShareSnippet = () => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Snippet, Error, { snippetId: string; userId: string }>(
      ({snippetId, userId}) => snippetOperations.shareSnippet(snippetId, userId)
  );
};


export const useGetTestCases = (snippetId: string, enabled: boolean) => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<TestCase[], Error>(['testCases', snippetId], () => snippetOperations.getTestCases(snippetId), {enabled});
};

// la lista se vuelve a pedir antes de que la mutacion se de por terminada
export const usePostTestCase = (snippetId: string) => {
  const snippetOperations = useSnippetsOperations()
  const queryClient = useQueryClient()

  return useMutation<TestCase, Error, Partial<TestCase>>(
      (tc) => snippetOperations.postTestCase(snippetId, tc),
      {onSuccess: () => queryClient.invalidateQueries(['testCases', snippetId])}
  );
};

export const useRemoveTestCase = (snippetId: string) => {
  const snippetOperations = useSnippetsOperations()
  const queryClient = useQueryClient()

  return useMutation<string, Error, string>(
      (testId) => snippetOperations.removeTestCase(snippetId, testId),
      {onSuccess: () => queryClient.invalidateQueries(['testCases', snippetId])}
  );
};

export const useRunSnippet = (snippetId: string) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<SnippetRun, Error, string[]>(
      (inputs) => snippetOperations.runSnippet(snippetId, inputs)
  )
}

export const useTestSnippet = (snippetId: string) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<TestRunResult, Error, Partial<TestCase>>(
      (tc) => snippetOperations.testSnippet(snippetId, tc)
  )
}


export const useGetFormatRules = () => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<Rule[], Error>('formatRules', () => snippetOperations.getFormatRules());
}

export const useModifyFormatRules = ({onSuccess, onError}: {onSuccess: () => void, onError?: (error: Error) => void}) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Rule[], Error, Rule[]>(
      rule => snippetOperations.modifyFormatRule(rule),
      {onSuccess, onError}
  );
}


export const useGetLintingRules = () => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<Rule[], Error>('lintingRules', () => snippetOperations.getLintingRules());
}


export const useModifyLintingRules = ({onSuccess, onError}: {onSuccess: () => void, onError?: (error: Error) => void}) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Rule[], Error, Rule[]>(
      rule => snippetOperations.modifyLintingRule(rule),
      {onSuccess, onError}
  );
}

export const useFormatSnippet = () => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<string, Error, string>(
      snippetContent => snippetOperations.formatSnippet(snippetContent)
  );
}

export const useDeleteSnippet = ({onSuccess}: {onSuccess: () => void}) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<string, Error, string>(
      id => snippetOperations.deleteSnippet(id),
      {
        onSuccess,
      }
  );
}


export const useDownloadSnippet = (snippetId: string) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<SnippetFile, Error, DownloadVersion>(
      version => snippetOperations.downloadSnippet(snippetId, version)
  );
}

export const useGetFileTypes = () => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<FileType[], Error>('fileTypes', () => snippetOperations.getFileTypes());
}