import type {
  ComplianceEnum, CreateSnippet, DownloadVersion, PaginatedSnippets, Snippet, SnippetFile, UpdateSnippet
} from './snippet.ts';
import type {PaginatedUsers} from "./users.ts";
import type {TestCase, TestRunResult} from "../types/TestCase.ts";
import type {FileType} from "../types/FileType.ts";
import type {Rule} from "../types/Rule.ts";
import {apiClient, apiRequest, HttpError} from "./apiClient.ts";
import autoBind from "auto-bind";

export interface SnippetOperations {
  listSnippetDescriptors(page: number, pageSize: number, snippetName?: string): Promise<PaginatedSnippets>;

  createSnippet(createSnippet: CreateSnippet): Promise<Snippet>;

  getSnippetById(id: string): Promise<Snippet | undefined>;

  updateSnippetById(id: string, updateSnippet: UpdateSnippet): Promise<Snippet>;

  getUserFriends(name?: string, page?: number, pageSize?: number): Promise<PaginatedUsers>;

  shareSnippet(snippetId: string, userId: string): Promise<Snippet>;

  getFormatRules(): Promise<Rule[]>;

  getLintingRules(): Promise<Rule[]>;

  getTestCases(snippetId: string): Promise<TestCase[]>;

  formatSnippet(snippet: string): Promise<string>;

  postTestCase(snippetId: string, testCase: Partial<TestCase>): Promise<TestCase>;

  removeTestCase(snippetId: string, testId: string): Promise<string>;

  deleteSnippet(id: string): Promise<string>;

  downloadSnippet(snippetId: string, version: DownloadVersion): Promise<SnippetFile>;

  testSnippet(snippetId: string, testCase: Partial<TestCase>): Promise<TestRunResult>;

  getFileTypes(): Promise<FileType[]>;

  modifyFormatRule(newRules: Rule[]): Promise<Rule[]>;

  modifyLintingRule(newRules: Rule[]): Promise<Rule[]>;
}

export interface SnippetSummaryDto {
  id: string;
  name: string;
  description?: string;
  language: string;
  version?: string;
  ownerId?: string;
  lintStatus?: string;
  author?: string;
}

export interface SnippetResponseDto {
  id: string;
  name: string;
  description?: string;
  language: string;
  version?: string;
  ownerId?: string;
  content: string;
  lintStatus?: string;
  author?: string;
}

export interface CreateSnippetRequestDto {
  name: string;
  description: string;
  language: string;
  version: string;
  content: string;
}

export interface UpdateSnippetRequestDto {
  name?: string;
  description?: string;
  language?: string;
  version?: string;
  content?: string;
}

const INITIAL_FORMATTING_RULES: Rule[] = [
  {
    id: '1',
    name: "indentation",
    isActive: true,
    value: 3,
  },
  {
    id: '2',
    name: "open-if-block-on-same-line",
    isActive: false,
  },
  {
    id: '3',
    name: "max-line-length",
    isActive: true,
    value: 100,
  },
  {
    id: '4',
    name: "no-trailing-spaces",
    isActive: false,
    value: null,
  },
  {
    id: '5',
    name: "no-multiple-empty-lines",
    isActive: false,
    value: null,
  },
];

const INITIAL_LINTING_RULES: Rule[] = [
  {
    id: '1',
    name: "no-expressions-in-print-line",
    isActive: true,
    value: null,
  },
  {
    id: '2',
    name: "no-unused-vars",
    isActive: true,
    value: null,
  },
  {
    id: '3',
    name: "no-undef-vars",
    isActive: false,
    value: null,
  },
  {
    id: '4',
    name: "no-unused-params",
    isActive: false,
    value: null,
  },
];

const DEFAULT_USERS: PaginatedUsers = {
  count: 5,
  page: 1,
  page_size: 10,
  users: [
    {
      name: "Chona",
      id: "1",
    },
    {
      name: "Fede",
      id: "2",
    },
    {
      name: "Mateo",
      id: "3",
    },
    {
      name: "Tomi",
      id: "4",
    },
    {
      name: "Berrets",
      id: "5",
    },
  ],
};

// el nombre lo decide el backend. filename* es el que conserva los acentos (RFC 5987)
function fileNameOf(disposition: string | null): string {
  const encoded = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (encoded) return decodeURIComponent(encoded);
  return disposition?.match(/filename="([^"]*)"/i)?.[1] || 'snippet';
}

function getDefaultVersionForLanguage(language?: string): string {
  if (!language) return '1.1';
  if (language.toLowerCase() === 'printscript') return '1.1';
  return '1.0';
}

export function normalizeCompliance(val?: string): ComplianceEnum {
  if (!val) return 'pending';
  const lower = val.toLowerCase().replace(/_/g, '-');
  if (lower === 'non-compliant' || lower === 'not-compliant') return 'not-compliant';
  if (lower === 'compliant') return 'compliant';
  if (lower === 'failed') return 'failed';
  return 'pending';
}

function mapSummaryToSnippet(summary: SnippetSummaryDto): Snippet {
  return {
    id: String(summary.id),
    name: summary.name,
    content: '',
    language: summary.language || 'printscript',
    // el backend no la manda: solo se conoce la del archivo que se sube
    extension: '',
    author: summary.author || summary.ownerId || 'unknown',
    compliance: normalizeCompliance(summary.lintStatus),
  };
}

function mapResponseToSnippet(
  response: SnippetResponseDto,
  originalSnippet?: Partial<CreateSnippet>
): Snippet {
  return {
    id: String(response.id),
    name: response.name,
    content: response.content ?? originalSnippet?.content ?? '',
    language: response.language || originalSnippet?.language || 'printscript',
    extension: originalSnippet?.extension ?? '',
    author: response.author || response.ownerId || 'unknown',
    compliance: normalizeCompliance(response.lintStatus),
  };
}

export class HttpSnippetOperations implements SnippetOperations {
  private formattingRules: Rule[] = [...INITIAL_FORMATTING_RULES];
  private lintingRules: Rule[] = [...INITIAL_LINTING_RULES];

  constructor() {
    autoBind(this);
  }

  async listSnippetDescriptors(
    page: number,
    pageSize: number,
    snippetName?: string
  ): Promise<PaginatedSnippets> {
    const query = new URLSearchParams();
    if (snippetName && snippetName.trim() !== '') {
      query.append('name', snippetName.trim());
    }
    const queryString = query.toString() ? `?${query.toString()}` : '';
    const data = await apiClient.get<unknown>(
      `/snippets${queryString}`
    );

    if (Array.isArray(data)) {
      const allSnippets = (data as SnippetSummaryDto[]).map(mapSummaryToSnippet);
      const totalCount = allSnippets.length;
      const validPage = Math.max(0, page);
      const validSize = pageSize > 0 ? pageSize : totalCount;
      const pagedSnippets =
        validSize > 0
          ? allSnippets.slice(validPage * validSize, (validPage + 1) * validSize)
          : allSnippets;

      return {
        page: validPage,
        page_size: validSize,
        count: totalCount,
        snippets: pagedSnippets,
      };
    }

    if (
      data &&
      typeof data === 'object' &&
      'snippets' in data &&
      Array.isArray((data as Record<string, unknown>).snippets)
    ) {
      const paginated = data as PaginatedSnippets;
      return {
        page: paginated.page ?? page,
        page_size: paginated.page_size ?? pageSize,
        count: paginated.count ?? paginated.snippets.length,
        snippets: paginated.snippets.map((s) =>
          'ownerId' in (s as unknown as SnippetSummaryDto) && !('author' in s)
            ? mapSummaryToSnippet(s as unknown as SnippetSummaryDto)
            : {
                ...s,
                compliance: normalizeCompliance(s.compliance),
                extension: s.extension ?? '',
              }
        ),
      };
    }

    if (
      data &&
      typeof data === 'object' &&
      'content' in data &&
      Array.isArray((data as Record<string, unknown>).content)
    ) {
      const springPage = data as {
        content: SnippetSummaryDto[];
        totalElements?: number;
        size?: number;
        number?: number;
      };
      const items = springPage.content.map(mapSummaryToSnippet);
      return {
        page: springPage.number ?? page,
        page_size: springPage.size ?? pageSize,
        count: springPage.totalElements ?? items.length,
        snippets: items,
      };
    }

    return {
      page: Math.max(0, page),
      page_size: pageSize,
      count: 0,
      snippets: [],
    };
  }

  async createSnippet(createSnippet: CreateSnippet): Promise<Snippet> {
    const customProps = createSnippet as unknown as {
      description?: string;
      version?: string;
    };
    const request: CreateSnippetRequestDto = {
      name: createSnippet.name,
      description: customProps.description ?? '',
      language: createSnippet.language || 'printscript',
      version:
        customProps.version ??
        getDefaultVersionForLanguage(createSnippet.language),
      content: createSnippet.content,
    };

    const response = await apiClient.post<SnippetResponseDto>('/snippets', request);
    if (!response) {
      throw new Error('Failed to create snippet: empty response from server');
    }
    return mapResponseToSnippet(response, createSnippet);
  }

  async getSnippetById(id: string): Promise<Snippet | undefined> {
    if (!id) return undefined;
    try {
      const response = await apiClient.get<SnippetResponseDto>(`/snippets/${id}`);
      if (!response) return undefined;
      return mapResponseToSnippet(response);
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) {
        return undefined;
      }
      throw error;
    }
  }

  async updateSnippetById(id: string, updateSnippet: UpdateSnippet): Promise<Snippet> {
    const customProps = updateSnippet as unknown as {
      name?: string;
      description?: string;
      language?: string;
      version?: string;
    };
    const request: UpdateSnippetRequestDto = {
      content: updateSnippet.content,
      ...(customProps.name && customProps.name.trim() !== '' ? { name: customProps.name } : {}),
      ...(customProps.description !== undefined ? { description: customProps.description } : {}),
      ...(customProps.language && customProps.language.trim() !== '' ? { language: customProps.language } : {}),
      ...(customProps.version && customProps.version.trim() !== '' ? { version: customProps.version } : {}),
    };

    const response = await apiClient.patch<SnippetResponseDto>(`/snippets/${id}`, request);
    if (!response) {
      const refreshed = await this.getSnippetById(id);
      if (refreshed) return refreshed;
      throw new Error(`Failed to update snippet ${id}`);
    }
    return mapResponseToSnippet(response);
  }

  async deleteSnippet(id: string): Promise<string> {
    await apiClient.delete(`/snippets/${id}`);
    return id;
  }

  // se pide con fetch y no con un link: un link no manda el header que dice quien es el usuario
  async downloadSnippet(snippetId: string, version: DownloadVersion): Promise<SnippetFile> {
    const response = await apiRequest(`/snippets/${snippetId}/download?version=${version}`);
    return {
      fileName: fileNameOf(response.headers.get('content-disposition')),
      content: await response.blob(),
    };
  }

  async getUserFriends(
    name: string = '',
    page: number = 0,
    pageSize: number = 10
  ): Promise<PaginatedUsers> {
    try {
      const query = new URLSearchParams();
      if (name && name.trim() !== '') query.append('search', name.trim());
      query.append('page', String(page));
      query.append('page_size', String(pageSize));
      const response = await apiClient.get<PaginatedUsers>(`/users?${query.toString()}`);
      if (response && Array.isArray(response.users)) {
        return {
          page: response.page ?? page,
          page_size: response.page_size ?? pageSize,
          count: response.count ?? response.users.length,
          users: response.users,
        };
      }
    } catch {
      // fallback when user endpoint is unavailable
    }

    const filtered = name
      ? DEFAULT_USERS.users.filter((u) => u.name.toLowerCase().includes(name.toLowerCase()))
      : DEFAULT_USERS.users;

    return {
      page,
      page_size: pageSize,
      count: filtered.length,
      users: filtered,
    };
  }

  async shareSnippet(snippetId: string, userId: string): Promise<Snippet> {
    try {
      const response = await apiClient.post<SnippetResponseDto>(
        `/snippets/${snippetId}/share`,
        { userId }
      );
      if (response && response.id) return mapResponseToSnippet(response);
    } catch {
      // fallback
    }

    const snippet = await this.getSnippetById(snippetId);
    if (!snippet) throw new Error(`Snippet with id ${snippetId} not found`);
    return snippet;
  }

  async getFormatRules(): Promise<Rule[]> {
    try {
      const response = await apiClient.get<Rule[]>('/rules/formatting');
      if (Array.isArray(response)) {
        this.formattingRules = response;
        return response;
      }
    } catch {
      // fallback
    }
    return this.formattingRules;
  }

  async modifyFormatRule(newRules: Rule[]): Promise<Rule[]> {
    try {
      const response = await apiClient.put<Rule[]>('/rules/formatting', newRules);
      if (Array.isArray(response)) {
        this.formattingRules = response;
        return response;
      }
    } catch {
      // fallback
    }
    this.formattingRules = newRules;
    return newRules;
  }

  async getLintingRules(): Promise<Rule[]> {
    try {
      const response = await apiClient.get<Rule[]>('/rules/linting');
      if (Array.isArray(response)) {
        this.lintingRules = response;
        return response;
      }
    } catch {
      // fallback
    }
    return this.lintingRules;
  }

  async modifyLintingRule(newRules: Rule[]): Promise<Rule[]> {
    try {
      const response = await apiClient.put<Rule[]>('/rules/linting', newRules);
      if (Array.isArray(response)) {
        this.lintingRules = response;
        return response;
      }
    } catch {
      // fallback
    }
    this.lintingRules = newRules;
    return newRules;
  }

  async formatSnippet(snippet: string): Promise<string> {
    try {
      const response = await apiClient.post<{ content?: string }>('/formattings', {
        language: 'printscript',
        version: '1.1',
        content: snippet,
      });
      if (response?.content) {
        return response.content;
      }
    } catch {
      // fallback
    }
    return `//Mocked format of snippet :) \n${snippet}`;
  }

  // los tests cuelgan de su snippet. Ninguno de estos pedidos tiene respaldo: un test que no se guardo
  // o no corrio se tiene que ver como error
  async getTestCases(snippetId: string): Promise<TestCase[]> {
    const response = await apiClient.get<TestCase[]>(`/snippets/${snippetId}/tests`);
    if (!Array.isArray(response)) throw new Error('Unexpected response when listing the tests');
    return response;
  }

  // sin id es un test nuevo; con id se reemplaza el que ya esta
  async postTestCase(snippetId: string, testCase: Partial<TestCase>): Promise<TestCase> {
    const body = {name: testCase.name ?? '', input: testCase.input ?? [], output: testCase.output ?? []};
    const response = testCase.id
      ? await apiClient.put<TestCase>(`/snippets/${snippetId}/tests/${testCase.id}`, body)
      : await apiClient.post<TestCase>(`/snippets/${snippetId}/tests`, body);
    if (!response?.id) throw new Error('Unexpected response when saving the test');
    return response;
  }

  async removeTestCase(snippetId: string, testId: string): Promise<string> {
    await apiClient.delete(`/snippets/${snippetId}/tests/${testId}`);
    return testId;
  }

  // corre lo que hay en el formulario, guardado o no, contra la version guardada del snippet
  async testSnippet(snippetId: string, testCase: Partial<TestCase>): Promise<TestRunResult> {
    const response = await apiClient.post<TestRunResult>(`/snippets/${snippetId}/tests/run`, {
      input: testCase.input ?? [],
      output: testCase.output ?? [],
    });
    if (!response?.status) throw new Error('Unexpected response when running the test');
    return response;
  }

  // que lenguajes hay lo decide el backend: sin respuesta no se inventa una lista
  async getFileTypes(): Promise<FileType[]> {
    const response = await apiClient.get<FileType[]>('/file-types');
    if (!Array.isArray(response)) throw new Error('Unexpected response from /file-types');
    return response;
  }
}
