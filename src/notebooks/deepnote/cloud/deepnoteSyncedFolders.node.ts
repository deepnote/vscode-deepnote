import {
    findSyncManifestRoot,
    loadSyncManifest,
    SYNC_MANIFEST_FILENAME,
    type SyncManifest
} from '@deepnote/cloud-sync';
import { inject, injectable } from 'inversify';
import { commands, Event, EventEmitter, Uri, window, workspace } from 'vscode';

import { IExtensionSyncActivationService } from '../../../platform/activation/types';
import { getFilePath } from '../../../platform/common/platform/fs-paths';
import { IExtensionContext } from '../../../platform/common/types';
import { Throttler } from '../../../platform/common/utils/async';
import { logger } from '../../../platform/logging';
import { dirname } from '../../../platform/vscode-path/resources';
import { IDeepnoteSyncedFolders } from './types';

const NOTEBOOKS_IN_SYNCED_FOLDERS = 'deepnote.notebooksInSyncedFolders';

/**
 * The folder of the nearest sync manifest at or above the folder holding `file`, or `undefined` for a non-local file
 * or when that folder is outside every workspace folder, which sync refuses. Rejects when a manifest on the way cannot
 * be checked, such as one that is a symbolic link.
 */
export async function findSyncRootOfFile(file: Uri): Promise<Uri | undefined> {
    if (file.scheme !== 'file') {
        return undefined;
    }

    const root = await findSyncManifestRoot(getFilePath(dirname(file)));
    const rootUri = root ? Uri.file(root) : undefined;

    return rootUri && workspace.getWorkspaceFolder(rootUri) ? rootUri : undefined;
}

@injectable()
export class DeepnoteSyncedFolders implements IDeepnoteSyncedFolders, IExtensionSyncActivationService {
    public readonly onDidChange: Event<void>;

    private readonly changeEmitter = new EventEmitter<void>();
    private readonly contextKeyUpdates = new Throttler();

    constructor(@inject(IExtensionContext) private readonly extensionContext: IExtensionContext) {
        this.onDidChange = this.changeEmitter.event;
    }

    public activate(): void {
        const watcher = workspace.createFileSystemWatcher(`**/${SYNC_MANIFEST_FILENAME}`);
        const onSyncFoldersChange = () => {
            this.changeEmitter.fire();
            void this.updateContextKey();
        };

        this.extensionContext.subscriptions.push(
            this.changeEmitter,
            watcher,
            watcher.onDidCreate(onSyncFoldersChange),
            watcher.onDidChange(onSyncFoldersChange),
            watcher.onDidDelete(onSyncFoldersChange),
            workspace.onDidChangeWorkspaceFolders(onSyncFoldersChange),
            window.onDidChangeVisibleNotebookEditors(() => {
                void this.updateContextKey();
            })
        );
        void this.updateContextKey();
    }

    public async findProjectSyncRoots(
        projects: readonly { projectId: string; files: readonly Uri[] }[]
    ): Promise<Map<string, Uri>> {
        const manifests = new Map<string, Promise<SyncManifest | undefined>>();
        const loadManifest = (root: Uri) => {
            let manifest = manifests.get(root.toString());
            if (!manifest) {
                manifest = loadSyncManifest(getFilePath(root)).catch((error) => {
                    logger.warn(`Could not read the sync manifest in ${getFilePath(root)}`, error);

                    return undefined;
                });
                manifests.set(root.toString(), manifest);
            }

            return manifest;
        };

        const syncRoots = new Map<string, Uri>();
        await Promise.all(
            projects.map(async ({ projectId, files }) => {
                const roots = new Map<string, Uri>();
                for (const file of files) {
                    const root = await findSyncRootOfFile(file).catch((error) => {
                        logger.warn(`Could not look up the sync manifest above ${getFilePath(file)}`, error);

                        return undefined;
                    });
                    const manifest = root && (await loadManifest(root));
                    if (root && manifest && Object.hasOwn(manifest.projects, projectId)) {
                        roots.set(root.toString(), root);
                    }
                }

                const [root, ...otherRoots] = roots.values();
                if (root && otherRoots.length === 0) {
                    syncRoots.set(projectId, root);
                }
            })
        );

        return syncRoots;
    }

    private async findVisibleNotebooksInSyncedFolders(): Promise<Uri[]> {
        const notebooks = window.visibleNotebookEditors
            .map((editor) => editor.notebook)
            .filter((notebook) => notebook.notebookType === 'deepnote');
        const inSyncedFolder = await Promise.all(
            notebooks.map((notebook) =>
                findSyncRootOfFile(notebook.uri).then(
                    (root) => root !== undefined,
                    (error) => {
                        logger.warn(`Could not look up the sync manifest above ${getFilePath(notebook.uri)}`, error);

                        return false;
                    }
                )
            )
        );

        return notebooks.filter((_, index) => inSyncedFolder[index]).map((notebook) => notebook.uri);
    }

    private async updateContextKey(): Promise<void> {
        // Lookups that overlap can finish out of order and leave the key at an outdated value.
        await this.contextKeyUpdates.queue(async () => {
            try {
                const notebooks = await this.findVisibleNotebooksInSyncedFolders();

                // A notebook toolbar's `resource` is its notebook's URI, so each toolbar matches only its own notebook.
                await commands.executeCommand('setContext', NOTEBOOKS_IN_SYNCED_FOLDERS, notebooks);
            } catch (error) {
                logger.warn(`Could not update the context key ${NOTEBOOKS_IN_SYNCED_FOLDERS}`, error);
            }
        });
    }
}
