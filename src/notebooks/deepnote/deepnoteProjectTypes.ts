import { getProjectType, isSingleNotebookProjectType, type DeepnoteFile, type ProjectType } from '@deepnote/blocks';

import { DeepnoteProjectTypes } from '../../platform/common/utils/localize';

const DATA_APP_PLACEHOLDER_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Untitled data app</title>
    <style>
      :root { color-scheme: light dark; }
      body { display: grid; min-height: 100vh; margin: 0; place-content: center; font-family: system-ui, sans-serif; text-align: center; }
    </style>
  </head>
  <body>
    <h1>Untitled data app</h1>
    <p>This app hasn't been built yet.</p>
  </body>
</html>
`;

const STREAMLIT_APP_PLACEHOLDER = 'import streamlit as st\n\nst.title("Untitled Streamlit app")\n';

/** The app file a new project of the type starts with. Types listed here get a folder of their own. */
export const APP_SEED_FILES: Partial<Record<ProjectType, { content: string; path: string }>> = {
    data_app: { content: DATA_APP_PLACEHOLDER_HTML, path: '_deepnote_static/index.html' },
    streamlit_app: { content: STREAMLIT_APP_PLACEHOLDER, path: 'app.py' }
};

/** How each project type appears in the UI; `icon` is a codicon id. */
export const PROJECT_TYPE_DISPLAY: Record<ProjectType, { detail: string; icon: string; label: string }> = {
    standard: { detail: DeepnoteProjectTypes.standardDetail, icon: 'folder', label: DeepnoteProjectTypes.standard },
    notebook: { detail: DeepnoteProjectTypes.notebookDetail, icon: 'notebook', label: DeepnoteProjectTypes.notebook },
    agent: { detail: DeepnoteProjectTypes.agentDetail, icon: 'sparkle', label: DeepnoteProjectTypes.agent },
    data_app: { detail: DeepnoteProjectTypes.dataAppDetail, icon: 'dashboard', label: DeepnoteProjectTypes.dataApp },
    streamlit_app: {
        detail: DeepnoteProjectTypes.streamlitAppDetail,
        icon: 'browser',
        label: DeepnoteProjectTypes.streamlitApp
    }
};

/** Whether the file's project type allows exactly one notebook. */
export function isSingleNotebookProject(file: DeepnoteFile): boolean {
    return isSingleNotebookProjectType(getProjectType(file.project));
}
