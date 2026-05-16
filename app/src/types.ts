export interface NotebookMeta {
  notebook: string;
  exportedAt: string;
  pageCount: number;
  sectionCount: number;
  includesContent: boolean;
  maxContentChars: number;
}

export interface Section {
  id: string;
  name: string;
  path: string;
  color: string | null;
  order: number;
  groupPath: string[];
}

export interface Page {
  sectionId: string;
  pageId: string;
  name: string;
  level: 1 | 2 | 3;
  order: number;
  deepLink: string;
  contentText?: string;
}

export interface NotebookData {
  meta: NotebookMeta;
  sections: Section[];
  pages: Page[];
}

export const emptyNotebook: NotebookData = {
  meta: {
    notebook: "(kein Notebook geladen)",
    exportedAt: "",
    pageCount: 0,
    sectionCount: 0,
    includesContent: false,
    maxContentChars: 0,
  },
  sections: [],
  pages: [],
};
