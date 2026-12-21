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
import { logger } from '../../../platform/logging';
import { dirname } from '../../../platform/vscode-path/resources';
import { IDeepnoteSyncedFolders } from './types';

const ACTIVE_NOTEBOOK_IN_SYNCED_FOLDER = 'deepnote.activeNotebookInSyncedFolder';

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
    private latestContextKeyRequest = 0;

    constructor(@inject(IExtensionContext) private readonly extensionContext: IExtensionContext) {
        this.onDidChange = this.changeEmitter.event;
    }

    public activate(): void {
        const watcher = workspace.createFileSystemWatcher(`**/${SYNC_MANIFEST_FILENAME}`);
        const onManifestChange = () => {
            this.changeEmitter.fire();
            void this.updateContextKey();
        };

        this.extensionContext.subscriptions.push(
            this.changeEmitter,
            watcher,
            watcher.onDidCreate(onManifestChange),
            watcher.onDidChange(onManifestChange),
            watcher.onDidDelete(onManifestChange),
            window.onDidChangeActiveNotebookEditor(() => {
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
                for (const file of files) {
                    const root = await findSyncRootOfFile(file).catch((error) => {
                        logger.warn(`Could not look up the sync manifest above ${getFilePath(file)}`, error);

                        return undefined;
                    });
                    const manifest = root && (await loadManifest(root));
                    if (root && manifest && Object.hasOwn(manifest.projects, projectId)) {
                        syncRoots.set(projectId, root);

                        return;
                    }
                }
            })
        );

        return syncRoots;
    }

    private async isActiveNotebookInSyncedFolder(): Promise<boolean> {
        const notebook = window.activeNotebookEditor?.notebook;
        if (notebook?.notebookType !== 'deepnote') {
            return false;
        }

        try {
            return (await findSyncRootOfFile(notebook.uri)) !== undefined;
        } catch (error) {
            logger.warn(`Could not look up the sync manifest above ${getFilePath(notebook.uri)}`, error);

            return false;
        }
    }

    private async updateContextKey(): Promise<void> {
        const request = ++this.latestContextKeyRequest;
        const inSyncedFolder = await this.isActiveNotebookInSyncedFolder();

        if (request === this.latestContextKeyRequest) {
            await commands.executeCommand('setContext', ACTIVE_NOTEBOOK_IN_SYNCED_FOLDER, inSyncedFolder);
        }
    }
}
