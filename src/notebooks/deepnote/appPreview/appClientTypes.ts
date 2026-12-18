// Vendored: copies of the types `@deepnote/app-client` exports under the same names from its release after 0.1.0,
// since 0.1.0 lacks most of them and declares the rest stricter than its client reads them; once the extension
// depends on that release, import them from the package and delete this file.

export interface DeepnoteInput {
    blockId: string;
    label?: string;
    max?: number;
    min?: number;
    multiple?: boolean;
    name: string;
    options?: string[];
    step?: number;
    type: string;
    value?: unknown;
}

export interface DeepnoteSnapshotBlock {
    id: string;
    metadata: Record<string, unknown>;
    outputs: unknown[];
    type: string;
}

export interface DeepnoteRun {
    completedAt?: string | null;
    createdAt: string;
    error?: string | null;
    notebookId: string;
    runId: string;
    snapshotBlocks?: DeepnoteSnapshotBlock[] | null;
    snapshotStatus?: 'pending' | 'available' | 'unavailable';
    status: string;
}

/** The 200 body of `POST /__deepnote/api-token`. */
export interface DeepnoteTokenReply {
    apiOrigin: string;
    expiresAtSeconds: number;
    notebookId: string | null;
    projectId: string | null;
    token: string;
}

/** The body of `GET /v2/notebooks/{notebookId}`. */
export interface DeepnoteNotebookResponse {
    notebook: { inputs?: DeepnoteInput[] };
}

/** The response body of `POST /v2/runs`. */
export interface DeepnoteCreateRunResponse {
    runId: string;
}

/** The body of `GET /v2/runs/{runId}`. */
export interface DeepnoteRunResponse {
    run: DeepnoteRun;
}
