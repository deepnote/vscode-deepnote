import { findSyncManifestRoot } from '@deepnote/cloud-sync';
import { assert } from 'chai';
import * as fs from 'fs';
import * as os from 'os';
import * as sinon from 'sinon';
import { anything, instance, mock, when } from 'ts-mockito';
import {
    EventEmitter,
    FileSystemWatcher,
    NotebookEditor,
    Uri,
    WorkspaceFolder,
    WorkspaceFoldersChangeEvent
} from 'vscode';

import { IExtensionContext } from '../../../platform/common/types';
import { logger } from '../../../platform/logging';
import * as path from '../../../platform/vscode-path/path';
import { waitForCondition } from '../../../test/common';
import { mockedVSCodeNamespaces, resetVSCodeMocks } from '../../../test/vscode-mock';
import { createMockNotebook } from '../deepnoteTestHelpers';
import { DeepnoteSyncedFolders } from './deepnoteSyncedFolders.node';

const CONTEXT_KEY = 'deepnote.notebooksInSyncedFolders';
const WAIT_TIMEOUT = 1_000;

suite('DeepnoteSyncedFolders', () => {
    let tmp: string;
    let syncedFolders: DeepnoteSyncedFolders;
    let subscriptions: { dispose(): unknown }[];
    let watcherEvents: Record<'onDidCreate' | 'onDidChange' | 'onDidDelete', EventEmitter<Uri>>;
    let visibleEditorsEvents: EventEmitter<readonly NotebookEditor[]>;
    let workspaceFolderEvents: EventEmitter<WorkspaceFoldersChangeEvent>;
    let executeCommand: sinon.SinonStub<[string, string, Uri[]], Promise<void>>;

    async function addSyncedFolder(folder: string, projectIds: string[]): Promise<void> {
        const dir = path.join(tmp, folder);
        await fs.promises.mkdir(dir, { recursive: true });
        const projects = Object.fromEntries(projectIds.map((id) => [id, { dir: id, notebooks: [], contentHash: id }]));
        await fs.promises.writeFile(path.join(dir, '.deepnote-sync.json'), JSON.stringify({ version: 1, projects }));
    }

    async function addSymlinkManifest(folder: string): Promise<void> {
        await fs.promises.mkdir(path.join(tmp, folder), { recursive: true });
        await fs.promises.writeFile(path.join(tmp, 'real-manifest.json'), '{"version":1,"projects":{}}');
        await fs.promises.symlink(path.join(tmp, 'real-manifest.json'), path.join(tmp, folder, '.deepnote-sync.json'));
    }

    function stubWorkspaceFolder(dir: string): void {
        const folder: WorkspaceFolder = { uri: Uri.file(dir), name: 'ws', index: 0 };
        when(mockedVSCodeNamespaces.workspace.getWorkspaceFolder(anything())).thenCall((uri: Uri) =>
            uri.fsPath === dir || uri.fsPath.startsWith(dir + path.sep) ? folder : undefined
        );
    }

    function file(relativePath: string): Uri {
        return Uri.file(path.join(tmp, relativePath));
    }

    function notebookEditor(uri: Uri): NotebookEditor {
        const editor = mock<NotebookEditor>();
        when(editor.notebook).thenReturn(createMockNotebook({ uri: uri.with({ query: 'notebook=n1' }) }));

        return instance(editor);
    }

    function showNotebooks(...editors: NotebookEditor[]): void {
        when(mockedVSCodeNamespaces.window.visibleNotebookEditors).thenReturn(editors);
        visibleEditorsEvents.fire(editors);
    }

    function contextKeyValues(): string[][] {
        return executeCommand.args
            .filter(([, key]) => key === CONTEXT_KEY)
            .map(([, , notebooks]) => notebooks.map((notebook) => notebook.toString()));
    }

    async function waitForContextKey(notebooks: Uri[]): Promise<void> {
        const expected = JSON.stringify(
            notebooks.map((notebook) => notebook.with({ query: 'notebook=n1' }).toString())
        );
        await waitForCondition(
            () => JSON.stringify(contextKeyValues().at(-1)) === expected,
            WAIT_TIMEOUT,
            () =>
                `expected the last value of ${CONTEXT_KEY} to be ${expected}; its values were ${JSON.stringify(contextKeyValues())}`
        );
    }

    setup(async () => {
        resetVSCodeMocks();
        tmp = Uri.file(await fs.promises.mkdtemp(path.join(os.tmpdir(), 'deepnote-synced-folders-'))).fsPath;
        assert.isUndefined(
            await findSyncManifestRoot(tmp),
            'A .deepnote-sync.json above the temp dir would put every file in a synced folder'
        );
        stubWorkspaceFolder(tmp);

        watcherEvents = {
            onDidCreate: new EventEmitter<Uri>(),
            onDidChange: new EventEmitter<Uri>(),
            onDidDelete: new EventEmitter<Uri>()
        };
        const watcher = mock<FileSystemWatcher>();
        when(watcher.onDidCreate).thenReturn(watcherEvents.onDidCreate.event);
        when(watcher.onDidChange).thenReturn(watcherEvents.onDidChange.event);
        when(watcher.onDidDelete).thenReturn(watcherEvents.onDidDelete.event);
        when(mockedVSCodeNamespaces.workspace.createFileSystemWatcher(anything())).thenReturn(instance(watcher));

        visibleEditorsEvents = new EventEmitter<readonly NotebookEditor[]>();
        when(mockedVSCodeNamespaces.window.onDidChangeVisibleNotebookEditors).thenReturn(visibleEditorsEvents.event);
        workspaceFolderEvents = new EventEmitter<WorkspaceFoldersChangeEvent>();
        when(mockedVSCodeNamespaces.workspace.onDidChangeWorkspaceFolders).thenReturn(workspaceFolderEvents.event);

        executeCommand = sinon.stub<[string, string, Uri[]], Promise<void>>().resolves();
        when(mockedVSCodeNamespaces.commands.executeCommand(anything(), anything(), anything())).thenCall(
            executeCommand
        );

        subscriptions = [];
        const context = mock<IExtensionContext>();
        when(context.subscriptions).thenReturn(subscriptions);
        syncedFolders = new DeepnoteSyncedFolders(instance(context));
    });

    teardown(async () => {
        subscriptions.forEach((subscription) => subscription.dispose());
        Object.values(watcherEvents).forEach((emitter) => emitter.dispose());
        visibleEditorsEvents.dispose();
        workspaceFolderEvents.dispose();
        sinon.restore();
        resetVSCodeMocks();
        await fs.promises.rm(tmp, { recursive: true, force: true });
    });

    suite('findProjectSyncRoots', () => {
        test('maps each project to the synced folder above one of its files whose manifest lists it', async () => {
            await addSyncedFolder('synced', ['listed', 'listed-second-file']);

            const roots = await syncedFolders.findProjectSyncRoots([
                { projectId: 'listed', files: [file('synced/Listed/a.deepnote')] },
                { projectId: 'not-listed', files: [file('synced/Other/b.deepnote')] },
                {
                    projectId: 'listed-second-file',
                    files: [file('elsewhere/c.deepnote'), file('synced/Second/c.deepnote')]
                },
                { projectId: 'not-synced', files: [file('elsewhere/d.deepnote')] }
            ]);

            assert.deepStrictEqual([...roots].map(([projectId, root]) => [projectId, root.fsPath]).sort(), [
                ['listed', path.join(tmp, 'synced')],
                ['listed-second-file', path.join(tmp, 'synced')]
            ]);
        });

        test('leaves out a project listed by the sync manifests of two folders that hold its files', async () => {
            await addSyncedFolder('alpha', ['in-both', 'listed-by-alpha']);
            await addSyncedFolder('beta', ['in-both']);

            const roots = await syncedFolders.findProjectSyncRoots([
                { projectId: 'in-both', files: [file('alpha/Both/a.deepnote'), file('beta/Both/a.deepnote')] },
                {
                    projectId: 'listed-by-alpha',
                    files: [file('alpha/Own/b.deepnote'), file('alpha/Own/c.deepnote'), file('beta/Own/b.deepnote')]
                }
            ]);

            assert.deepStrictEqual(
                [...roots].map(([projectId, root]) => [projectId, root.fsPath]),
                [['listed-by-alpha', path.join(tmp, 'alpha')]]
            );
        });

        test('leaves out the projects of a manifest it cannot read, and logs it once', async () => {
            await fs.promises.mkdir(path.join(tmp, 'broken'));
            await fs.promises.writeFile(path.join(tmp, 'broken', '.deepnote-sync.json'), 'not json');
            const warn = sinon.stub(logger, 'warn');

            const roots = await syncedFolders.findProjectSyncRoots([
                { projectId: 'a', files: [file('broken/A/a.deepnote')] },
                { projectId: 'b', files: [file('broken/B/b.deepnote')] }
            ]);

            assert.strictEqual(roots.size, 0);
            assert.isTrue(warn.calledOnce, `logged ${warn.callCount} warnings`);
        });

        test('still maps the other projects when the sync manifest above one project is a symbolic link', async () => {
            await addSyncedFolder('synced', ['readable']);
            await addSymlinkManifest('linked');

            const roots = await syncedFolders.findProjectSyncRoots([
                { projectId: 'linked', files: [file('linked/L/a.deepnote')] },
                { projectId: 'readable', files: [file('synced/R/b.deepnote')] }
            ]);

            assert.deepStrictEqual(
                [...roots].map(([projectId, root]) => [projectId, root.fsPath]),
                [['readable', path.join(tmp, 'synced')]]
            );
        });
    });

    suite('the context key of the visible notebooks in synced folders', () => {
        test('lists each visible Deepnote notebook in a synced folder, with its notebook query, and only those', async () => {
            await addSyncedFolder('synced', []);
            const synced = notebookEditor(file('synced/P/notebook.deepnote'));
            const otherSynced = notebookEditor(file('synced/Q/other.deepnote'));
            const outside = notebookEditor(file('outside/notebook.deepnote'));
            when(mockedVSCodeNamespaces.window.visibleNotebookEditors).thenReturn([synced, otherSynced, outside]);
            syncedFolders.activate();
            await waitForContextKey([file('synced/P/notebook.deepnote'), file('synced/Q/other.deepnote')]);

            showNotebooks(outside);

            await waitForContextKey([]);
        });

        const manifestEdits = [
            {
                event: 'onDidCreate',
                arrange: async () => undefined,
                edit: () => addSyncedFolder('later', []),
                listedBefore: false,
                listedAfter: true
            },
            {
                event: 'onDidChange',
                arrange: () => addSyncedFolder('later', []),
                edit: () => addSyncedFolder('later', ['p1']),
                listedBefore: true,
                listedAfter: true
            },
            {
                event: 'onDidDelete',
                arrange: () => addSyncedFolder('later', []),
                edit: () => fs.promises.rm(path.join(tmp, 'later', '.deepnote-sync.json')),
                listedBefore: true,
                listedAfter: false
            }
        ] as const;

        for (const { event, arrange, edit, listedBefore, listedAfter } of manifestEdits) {
            test(`fires onDidChange and ${listedAfter ? 'lists' : 'drops'} the notebook on ${event} of the manifest above it`, async () => {
                await arrange();
                const notebook = file('later/P/notebook.deepnote');
                when(mockedVSCodeNamespaces.window.visibleNotebookEditors).thenReturn([notebookEditor(notebook)]);
                const onDidChange = sinon.spy();
                subscriptions.push(syncedFolders.onDidChange(onDidChange));
                syncedFolders.activate();
                await waitForContextKey(listedBefore ? [notebook] : []);

                await edit();
                watcherEvents[event].fire(file('later/.deepnote-sync.json'));

                await waitForContextKey(listedAfter ? [notebook] : []);
                assert.strictEqual(onDidChange.callCount, 1);
            });
        }

        test('fires onDidChange and drops the notebook when its synced folder leaves the workspace', async () => {
            await addSyncedFolder('synced', []);
            const notebook = file('synced/P/notebook.deepnote');
            when(mockedVSCodeNamespaces.window.visibleNotebookEditors).thenReturn([notebookEditor(notebook)]);
            const onDidChange = sinon.spy();
            subscriptions.push(syncedFolders.onDidChange(onDidChange));
            syncedFolders.activate();
            await waitForContextKey([notebook]);

            stubWorkspaceFolder(path.join(tmp, 'other'));
            workspaceFolderEvents.fire({ added: [], removed: [{ uri: Uri.file(tmp), name: 'ws', index: 0 }] });

            await waitForContextKey([]);
            assert.strictEqual(onDidChange.callCount, 1);
        });

        const notebooksOutsideLocalSyncedFolders = [
            {
                name: 'is not a local file, though its path is in a synced folder',
                arrange: () => addSyncedFolder('synced', []),
                notebook: () => file('synced/P/notebook.deepnote').with({ scheme: 'vscode-vfs' })
            },
            {
                name: 'is in a workspace folder inside a synced folder',
                arrange: async () => {
                    await addSyncedFolder('synced', []);
                    stubWorkspaceFolder(path.join(tmp, 'synced', 'P'));
                },
                notebook: () => file('synced/P/notebook.deepnote')
            },
            {
                name: 'is below a sync manifest that is a symbolic link',
                arrange: () => addSymlinkManifest('linked'),
                notebook: () => file('linked/P/notebook.deepnote')
            }
        ];

        for (const { name, arrange, notebook } of notebooksOutsideLocalSyncedFolders) {
            test(`leaves out a notebook that ${name}`, async () => {
                await arrange();
                when(mockedVSCodeNamespaces.window.visibleNotebookEditors).thenReturn([notebookEditor(notebook())]);

                syncedFolders.activate();

                await waitForContextKey([]);
            });
        }

        test('ends on the newest notebook when the lookup of the one shown before it is slower', async () => {
            await addSyncedFolder('synced', []);
            // This lookup walks up to the filesystem root, while the synced notebook's stops at its own folder.
            when(mockedVSCodeNamespaces.window.visibleNotebookEditors).thenReturn([
                notebookEditor(file('outside/notebook.deepnote'))
            ]);

            syncedFolders.activate();
            showNotebooks(notebookEditor(file('synced/notebook.deepnote')));

            await waitForCondition(
                () => contextKeyValues().length === 2,
                WAIT_TIMEOUT,
                () => `expected two values of ${CONTEXT_KEY}; got ${JSON.stringify(contextKeyValues())}`
            );
            await waitForContextKey([file('synced/notebook.deepnote')]);
        });
    });
});
