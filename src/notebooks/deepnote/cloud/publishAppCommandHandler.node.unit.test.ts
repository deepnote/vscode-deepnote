import type { SyncProject } from '@deepnote/cloud';
import {
    findSyncManifestRoot,
    PublishDivergedError,
    PublishError,
    type ProjectSyncOutcome,
    type PublishAppOptions,
    type PublishAppResult,
    type WorkspaceSyncResult
} from '@deepnote/cloud-sync';
import { assert } from 'chai';
import * as fs from 'fs';
import * as os from 'os';
import * as sinon from 'sinon';
import { anything, capture, instance, mock, verify, when } from 'ts-mockito';
import { InputBoxOptions, MessageItem, QuickPickItem, TextDocument, TextEditor, Uri, WorkspaceFolder } from 'vscode';

import { Commands } from '../../../platform/common/constants';
import { IExtensionContext } from '../../../platform/common/types';
import { createDeferred } from '../../../platform/common/utils/async';
import * as path from '../../../platform/vscode-path/path';
import { MockStatusBarItem } from '../../../test/mockClasses';
import { MockMemento } from '../../../test/mocks/mementos';
import { mockedVSCodeNamespaces, resetVSCodeMocks } from '../../../test/vscode-mock';
import { DeepnoteCloudOperationLock } from './deepnoteCloudOperationLock';
import { PublishAppCommandHandler } from './publishAppCommandHandler.node';
import { PublishAppSettings, PublishAppSettingsStore } from './publishAppSettingsStore';
import { PublishedAppStatusBar } from './publishedAppStatusBar.node';
import { IDeepnoteApiTokenService } from './types';

class TestableHandler extends PublishAppCommandHandler {
    public readonly listProjectsStub = sinon.stub<[string, string], Promise<SyncProject[]>>();
    public readonly runPublishAppStub = sinon.stub<[PublishAppOptions], Promise<PublishAppResult>>();
    public readonly runUnpublishAppStub = sinon.stub<[string, string, string], Promise<void>>();

    protected override listProjects(baseUrl: string, token: string): Promise<SyncProject[]> {
        return this.listProjectsStub(baseUrl, token);
    }

    protected override runPublishApp(options: PublishAppOptions): Promise<PublishAppResult> {
        return this.runPublishAppStub(options);
    }

    protected override runUnpublishApp(baseUrl: string, token: string, projectId: string): Promise<void> {
        return this.runUnpublishAppStub(baseUrl, token, projectId);
    }
}

type Severity = 'Information' | 'Warning' | 'Error';
type Answer = string | undefined | (() => string | undefined);

const PROJECTS: SyncProject[] = [
    { id: 'p-ops', name: 'Ops', projectType: 'data_app', folder: null },
    { id: 'p-notebooks', name: 'Notebooks', projectType: 'standard' },
    { id: 'p-untyped', name: 'Untyped' },
    {
        id: 'p-sales',
        name: 'Sales',
        projectType: 'data_app',
        folder: {
            id: 'f-q3',
            name: 'Q3',
            path: [
                { id: 'f-team', name: 'Team' },
                { id: 'f-q3', name: 'Q3' }
            ]
        }
    },
    { id: 'p-alpha', name: 'Alpha', projectType: 'data_app' }
];

const SALES = Object.freeze({ projectId: 'p-sales', projectName: 'Sales', appUrl: 'https://deepnote.com/app/sales' });
const SALES_ITEM = {
    text: '$(rocket) Sales',
    tooltip: 'Published app: https://deepnote.com/app/sales',
    command: Commands.ShowPublishedApp
};

const CHOOSE_PROJECT = 'Choose the data app to publish to';
const NEW_DATA_APP = 'New Data App…';
const CONFIRM_SALES = 'Publish app to Sales?';
const CONFIRM_UNPUBLISH_SALES = 'Unpublish the app in Sales?';
const PARTIAL_FAILURE =
    '1 operation(s) failed while publishing the app. If it was already published, it now serves the files that uploaded, and the ones that failed may be missing or out of date. See the log for details.';
const DIVERGED = '1 app file(s) changed in Deepnote since the last sync: _deepnote_static/a.js';
const IN_FILES_DETAIL =
    "Sync First is not offered because this folder is in, or contains, a project's .files folder, where syncing would replace your files with Deepnote's versions. To merge Deepnote's changes, publish the app from a folder outside .files. Force overwrites the changed app files in Deepnote.";
const MISSED_APP_FILES =
    "The sync did not download Deepnote's changed app files for Sales, and nothing was published. Fix any errors or skipped conflicts the sync reported, then publish again and choose Sync First.";

function published(overrides: Partial<PublishAppResult> = {}): PublishAppResult {
    return {
        projectId: 'p',
        created: false,
        targetPath: '_deepnote_static',
        totalFiles: 1,
        uploaded: 1,
        pruned: 0,
        errors: [],
        mirrorUpdated: false,
        ...overrides
    };
}

suite('PublishAppCommandHandler', () => {
    let tmp: string;
    let appFolder: string;
    let syncedAppFolder: string;
    let handler: TestableHandler;
    let tokenService: IDeepnoteApiTokenService;
    let lock: DeepnoteCloudOperationLock;
    let workspaceState: MockMemento;
    let settingsStore: PublishAppSettingsStore;
    let commandHandlers: Map<string, (...args: unknown[]) => Promise<unknown>>;
    let shown: { severity: Severity; args: unknown[] }[];
    let answers: Map<string, Answer>;
    let picks: Map<string, string | undefined>;
    let quickPicks: { items: QuickPickItem[]; placeHolder: string }[];
    let inputBoxes: InputBoxOptions[];
    let enteredName: string | undefined;
    let syncResult: WorkspaceSyncResult | undefined;
    let syncTargets: unknown[];

    const win = () => mockedVSCodeNamespaces.window;

    function messages(severity: Severity): unknown[] {
        return shown.filter((message) => message.severity === severity).map((message) => message.args[0]);
    }

    function respond([message, ...items]: unknown[]): unknown {
        const answer = answers.get(message as string);
        const choice = typeof answer === 'function' ? answer() : answer;

        return items.find((item) => item === choice || (item as MessageItem | undefined)?.title === choice);
    }

    function quickPick(placeHolder: string): QuickPickItem[] {
        const found = quickPicks.find((entry) => entry.placeHolder === placeHolder);
        assert.isDefined(found, `no quick pick "${placeHolder}" was shown`);

        return found!.items;
    }

    function publishCalls(): PublishAppOptions[] {
        return handler.runPublishAppStub.getCalls().map((call) => call.args[0]);
    }

    function publish(folder?: string): Promise<unknown> {
        return commandHandlers.get(Commands.PublishApp)!(folder === undefined ? undefined : Uri.file(folder));
    }

    function unpublish(folder?: string): Promise<unknown> {
        return commandHandlers.get(Commands.UnpublishApp)!(folder === undefined ? undefined : Uri.file(folder));
    }

    function saveSettings(folder: string, settings: PublishAppSettings) {
        return workspaceState.update('deepnote.publishApp.folderSettings', { [Uri.file(folder).toString()]: settings });
    }

    function startStatusBar(activeFile: string) {
        const document = mock<TextDocument>();
        when(document.uri).thenReturn(Uri.file(activeFile));
        const editor = mock<TextEditor>();
        when(editor.document).thenReturn(instance(document));
        when(win().activeTextEditor).thenReturn(instance(editor));

        const item = new MockStatusBarItem();
        let visible = false;
        sinon.stub(item, 'show').callsFake(() => (visible = true));
        sinon.stub(item, 'hide').callsFake(() => (visible = false));
        when(win().createStatusBarItem(anything(), anything(), anything())).thenReturn(item);
        new PublishedAppStatusBar([], settingsStore).activate();

        return () => ({
            saved: workspaceState.get('deepnote.publishApp.folderSettings'),
            item: visible ? { text: item.text, tooltip: item.tooltip, command: item.command } : undefined
        });
    }

    function syncFirstWith(projects: ProjectSyncOutcome[], success = true): void {
        handler.runPublishAppStub
            .onFirstCall()
            .rejects(new PublishDivergedError(path.join(tmp, 'root'), ['_deepnote_static/a.js']));
        answers.set(DIVERGED, 'Sync First');
        syncResult = { success, root: path.join(tmp, 'root'), dryRun: false, projects, untrackedFiles: [] };
    }

    setup(async () => {
        resetVSCodeMocks();
        tmp = Uri.file(await fs.promises.mkdtemp(path.join(os.tmpdir(), 'deepnote-publish-'))).fsPath;
        assert.isUndefined(
            await findSyncManifestRoot(tmp),
            'A .deepnote-sync.json above the temp dir would make every folder synced'
        );
        appFolder = path.join(tmp, 'app');
        syncedAppFolder = path.join(tmp, 'root', 'Team', 'Sales', 'app');
        await fs.promises.mkdir(syncedAppFolder, { recursive: true });
        await fs.promises.writeFile(
            path.join(tmp, 'root', '.deepnote-sync.json'),
            JSON.stringify({ version: 1, projects: { p1: { dir: 'Team/Sales', notebooks: [], contentHash: 'x' } } })
        );

        const folder: WorkspaceFolder = { uri: Uri.file(tmp), name: 'tmp', index: 0 };
        when(mockedVSCodeNamespaces.workspace.workspaceFolders).thenReturn([folder]);
        when(mockedVSCodeNamespaces.workspace.asRelativePath(anything())).thenCall((uri: Uri) =>
            path.relative(tmp, uri.fsPath).split(path.sep).join('/')
        );
        when(mockedVSCodeNamespaces.workspace.getConfiguration('deepnote', anything())).thenReturn({
            get: (_key: string, fallback: unknown) => fallback
        } as any);
        when(mockedVSCodeNamespaces.workspace.getConfiguration('deepnote', undefined)).thenThrow(
            new Error('The API URL was read without the app folder')
        );

        shown = [];
        answers = new Map();
        for (const severity of ['Information', 'Warning', 'Error'] as const) {
            for (let arity = 1; arity <= 4; arity++) {
                const matchers = Array.from({ length: arity }, () => anything());
                when((win() as any)[`show${severity}Message`](...matchers)).thenCall(async (...args: unknown[]) => {
                    shown.push({ severity, args });

                    return respond(args);
                });
            }
        }

        picks = new Map([[CHOOSE_PROJECT, 'Sales']]);
        quickPicks = [];
        when(win().showQuickPick(anything(), anything())).thenCall(
            async (items: QuickPickItem[], options: { placeHolder: string }) => {
                quickPicks.push({ items, placeHolder: options.placeHolder });
                const label = picks.get(options.placeHolder);

                return items.find((item) => item.label === label);
            }
        );

        inputBoxes = [];
        enteredName = undefined;
        when(win().showInputBox(anything())).thenCall(async (options: InputBoxOptions) => {
            inputBoxes.push(options);

            return enteredName;
        });

        commandHandlers = new Map();
        when(mockedVSCodeNamespaces.commands.registerCommand(anything(), anything())).thenCall(
            (id: string, commandHandler: (...args: unknown[]) => Promise<unknown>) => {
                commandHandlers.set(id, commandHandler);

                return { dispose: () => undefined };
            }
        );
        syncResult = undefined;
        syncTargets = [];
        when(mockedVSCodeNamespaces.commands.executeCommand(Commands.SyncWithDeepnoteCloud, anything())).thenCall(
            async (_command: string, target: unknown) => {
                syncTargets.push(target);

                return syncResult;
            }
        );

        tokenService = mock<IDeepnoteApiTokenService>();
        when(tokenService.getOrPromptToken(anything())).thenResolve('tok');

        lock = new DeepnoteCloudOperationLock();
        workspaceState = new MockMemento();
        const context = { subscriptions: [], workspaceState } as unknown as IExtensionContext;
        settingsStore = new PublishAppSettingsStore(context);
        handler = new TestableHandler(instance(tokenService), lock, context, settingsStore);
        handler.listProjectsStub.resolves(PROJECTS);
        handler.runPublishAppStub.resolves(published());
        handler.runUnpublishAppStub.resolves();
        handler.activate();
    });

    teardown(async () => {
        resetVSCodeMocks();
        await fs.promises.rm(tmp, { recursive: true, force: true });
    });

    suite('choosing the folder and the settings', () => {
        test('asks for the folder when the command has none', async () => {
            when(win().showOpenDialog(anything())).thenCall(async () => [Uri.file(appFolder)]);

            await publish();

            const dialog = capture(win().showOpenDialog).last()[0];
            assert.deepStrictEqual(
                { ...dialog, defaultUri: dialog?.defaultUri?.fsPath },
                {
                    canSelectFolders: true,
                    canSelectFiles: false,
                    canSelectMany: false,
                    defaultUri: Uri.file(tmp).fsPath,
                    title: 'Choose the app folder to publish',
                    openLabel: 'Publish'
                }
            );
            assert.strictEqual(publishCalls()[0].dir, appFolder);
        });

        test('does nothing when the folder dialog is dismissed', async () => {
            await publish();

            verify(tokenService.getOrPromptToken(anything())).never();
            assert.isTrue(handler.runPublishAppStub.notCalled);
        });

        test('publishes nothing when no token is available', async () => {
            when(tokenService.getOrPromptToken(anything())).thenResolve(undefined);

            await publish(appFolder);

            assert.deepStrictEqual(quickPicks, []);
            assert.isTrue(handler.runPublishAppStub.notCalled);
        });

        test('offers New Data App… and the data apps on a first publish, saves the pick and publishes the folder', async () => {
            await publish(appFolder);

            assert.strictEqual(handler.listProjectsStub.lastCall.args[0], 'https://api.deepnote.com');
            assert.deepStrictEqual(
                quickPick(CHOOSE_PROJECT).map(({ label, description, detail }) => ({ label, description, detail })),
                [
                    {
                        label: NEW_DATA_APP,
                        description: 'Create a data app project and publish to it',
                        detail: undefined
                    },
                    { label: 'Alpha', description: undefined, detail: undefined },
                    { label: 'Ops', description: undefined, detail: undefined },
                    { label: 'Sales', description: 'Team / Q3', detail: undefined }
                ]
            );
            const { onEvent, ...options } = publishCalls()[0];
            assert.deepStrictEqual(options, {
                dir: appFolder,
                projectId: 'p-sales',
                baseUrl: 'https://api.deepnote.com',
                token: 'tok',
                force: false
            });
            assert.isFunction(onEvent);
            assert.deepStrictEqual(workspaceState.get('deepnote.publishApp.folderSettings'), {
                [Uri.file(appFolder).toString()]: { projectId: 'p-sales', projectName: 'Sales' }
            });
        });

        test('asks for no name, saves nothing and publishes nothing when the project pick is dismissed', async () => {
            picks.set(CHOOSE_PROJECT, undefined);

            await publish(appFolder);

            assert.deepStrictEqual(inputBoxes, []);
            assert.isUndefined(workspaceState.get('deepnote.publishApp.folderSettings'));
            assert.isTrue(handler.runPublishAppStub.notCalled);
        });

        test('reports a failed project listing and publishes nothing', async () => {
            handler.listProjectsStub.rejects(new Error('boom'));

            await publish(appFolder);

            assert.deepStrictEqual(messages('Error'), ['Could not load Deepnote projects: boom']);
            assert.isTrue(handler.runPublishAppStub.notCalled);
        });

        test('publishes to the synced project that holds the folder after one confirmation, and saves and shows its app URL', async () => {
            answers.set(CONFIRM_SALES, 'Publish');
            handler.runPublishAppStub.resolves(published({ projectId: 'p1', appUrl: SALES.appUrl }));
            const outcome = startStatusBar(path.join(syncedAppFolder, 'index.html'));

            await publish(syncedAppFolder);

            assert.deepStrictEqual(shown[0].args, [CONFIRM_SALES, { modal: true }, 'Publish']);
            assert.isTrue(handler.listProjectsStub.notCalled);
            assert.strictEqual(publishCalls()[0].projectId, 'p1');
            assert.deepStrictEqual(outcome(), {
                saved: { [Uri.file(syncedAppFolder).toString()]: { ...SALES, projectId: 'p1' } },
                item: SALES_ITEM
            });
        });

        test('publishes nothing when the synced-folder confirmation is dismissed', async () => {
            await publish(syncedAppFolder);

            assert.isTrue(handler.runPublishAppStub.notCalled);
        });

        test('publishes a synced folder to its synced project, not to a project saved for the folder', async () => {
            await saveSettings(syncedAppFolder, { projectId: 'p-ops', projectName: 'Ops' });
            answers.set(CONFIRM_SALES, 'Publish');

            await publish(syncedAppFolder);

            assert.deepStrictEqual(shown[0].args, [CONFIRM_SALES, { modal: true }, 'Publish']);
            assert.strictEqual(publishCalls()[0].projectId, 'p1');
        });

        test('lists the projects for a folder in Team/SalesArchive, beside the synced Team/Sales', async () => {
            const besideSynced = path.join(tmp, 'root', 'Team', 'SalesArchive', 'app');
            await fs.promises.mkdir(besideSynced, { recursive: true });

            await publish(besideSynced);

            assert.isTrue(handler.listProjectsStub.calledOnce);
            assert.strictEqual(publishCalls()[0].projectId, 'p-sales');
        });

        test('lists the projects when the sync manifest above the folder cannot be read', async () => {
            await fs.promises.writeFile(path.join(tmp, 'root', '.deepnote-sync.json'), '{');

            await publish(syncedAppFolder);

            assert.isTrue(handler.listProjectsStub.calledOnce);
            assert.strictEqual(publishCalls()[0].projectId, 'p-sales');
        });

        test('republishes with the saved settings after one confirmation, and replaces the saved and shown app URL', async () => {
            await saveSettings(appFolder, { ...SALES, appUrl: 'https://deepnote.com/app/old' });
            answers.set(CONFIRM_SALES, 'Publish');
            handler.runPublishAppStub.resolves(published({ projectId: 'p-sales', appUrl: SALES.appUrl }));
            const outcome = startStatusBar(path.join(appFolder, 'index.html'));

            await publish(appFolder);

            assert.deepStrictEqual(shown[0].args, [CONFIRM_SALES, { modal: true }, 'Publish', 'Change Settings…']);
            assert.deepStrictEqual(quickPicks, []);
            assert.isTrue(handler.runPublishAppStub.calledOnce);
            assert.strictEqual(publishCalls()[0].projectId, 'p-sales');
            assert.deepStrictEqual(outcome(), { saved: { [Uri.file(appFolder).toString()]: SALES }, item: SALES_ITEM });
        });

        test('lists the current data app first when changing the saved settings', async () => {
            await saveSettings(appFolder, { projectId: 'p-sales', projectName: 'Sales' });
            answers.set(CONFIRM_SALES, 'Change Settings…');
            picks.set(CHOOSE_PROJECT, 'Ops');

            await publish(appFolder);

            assert.deepStrictEqual(
                quickPick(CHOOSE_PROJECT).map(({ label, detail }) => ({ label, detail })),
                [
                    { label: 'Sales', detail: 'Current choice' },
                    { label: NEW_DATA_APP, detail: undefined },
                    { label: 'Alpha', detail: undefined },
                    { label: 'Ops', detail: undefined }
                ]
            );
            assert.deepStrictEqual(workspaceState.get('deepnote.publishApp.folderSettings'), {
                [Uri.file(appFolder).toString()]: { projectId: 'p-ops', projectName: 'Ops' }
            });
            assert.strictEqual(publishCalls()[0].projectId, 'p-ops');
        });

        test('publishes nothing when the saved-settings confirmation is dismissed', async () => {
            await saveSettings(appFolder, { projectId: 'p-sales', projectName: 'Sales' });

            await publish(appFolder);

            assert.deepStrictEqual(quickPicks, []);
            assert.isTrue(handler.runPublishAppStub.notCalled);
        });
    });

    suite('creating a data app', () => {
        setup(() => {
            picks.set(CHOOSE_PROJECT, NEW_DATA_APP);
            enteredName = '  Revenue review  ';
        });

        test("creates a data app with the trimmed name, and saves and shows the project it created, keeping other folders' settings", async () => {
            const otherFolder = path.join(tmp, 'other');
            await saveSettings(otherFolder, { projectId: 'p-ops', projectName: 'Ops' });
            handler.runPublishAppStub.callsFake(async ({ onEvent }) => {
                onEvent?.({ kind: 'project-created', projectId: 'p-new', name: 'Revenue review' });

                return published({ projectId: 'p-new', created: true, appUrl: 'https://deepnote.com/app/new' });
            });
            const outcome = startStatusBar(path.join(appFolder, 'index.html'));

            await publish(appFolder);

            const { onEvent: _onEvent, ...options } = publishCalls()[0];
            assert.deepStrictEqual(options, {
                dir: appFolder,
                create: { name: 'Revenue review' },
                baseUrl: 'https://api.deepnote.com',
                token: 'tok',
                force: false
            });
            assert.deepStrictEqual(outcome(), {
                saved: {
                    [Uri.file(otherFolder).toString()]: { projectId: 'p-ops', projectName: 'Ops' },
                    [Uri.file(appFolder).toString()]: {
                        projectId: 'p-new',
                        projectName: 'Revenue review',
                        appUrl: 'https://deepnote.com/app/new'
                    }
                },
                item: {
                    text: '$(rocket) Revenue review',
                    tooltip: 'Published app: https://deepnote.com/app/new',
                    command: Commands.ShowPublishedApp
                }
            });
        });

        test('creates a data app instead of publishing to the saved one when Change Settings… picks New Data App…', async () => {
            await saveSettings(appFolder, { projectId: 'p-sales', projectName: 'Sales' });
            answers.set(CONFIRM_SALES, 'Change Settings…');

            await publish(appFolder);

            const { onEvent: _onEvent, ...options } = publishCalls()[0];
            assert.deepStrictEqual(options, {
                dir: appFolder,
                create: { name: 'Revenue review' },
                baseUrl: 'https://api.deepnote.com',
                token: 'tok',
                force: false
            });
        });

        test('saves the created project when a later step fails, so publishing again does not create another', async () => {
            handler.runPublishAppStub.callsFake(async ({ onEvent }) => {
                onEvent?.({ kind: 'project-created', projectId: 'p-new', name: 'Revenue review' });

                throw new PublishError('project-unavailable', 'Could not load project p-new: boom');
            });

            await publish(appFolder);

            assert.deepStrictEqual(messages('Error'), [
                'Publishing the app failed: Could not load project p-new: boom'
            ]);
            assert.deepStrictEqual(workspaceState.get('deepnote.publishApp.folderSettings'), {
                [Uri.file(appFolder).toString()]: { projectId: 'p-new', projectName: 'Revenue review' }
            });
        });

        test('saves the created project while the files are still uploading', async () => {
            let savedDuringUpload: unknown;
            handler.runPublishAppStub.callsFake(async ({ onEvent }) => {
                onEvent?.({ kind: 'project-created', projectId: 'p-new', name: 'Revenue review' });
                savedDuringUpload = workspaceState.get('deepnote.publishApp.folderSettings');

                return published({ projectId: 'p-new', created: true });
            });

            await publish(appFolder);

            assert.deepStrictEqual(savedDuringUpload, {
                [Uri.file(appFolder).toString()]: { projectId: 'p-new', projectName: 'Revenue review' }
            });
        });

        test('refuses a blank name', async () => {
            enteredName = undefined;

            await publish(appFolder);

            const validate = inputBoxes[0].validateInput!;
            assert.strictEqual(validate('   '), 'Enter a name for the data app.');
            assert.isUndefined(validate('Revenue review'));
        });

        test('publishes nothing and saves nothing when the name prompt is dismissed', async () => {
            enteredName = undefined;

            await publish(appFolder);

            assert.isTrue(handler.runPublishAppStub.notCalled);
            assert.isUndefined(workspaceState.get('deepnote.publishApp.folderSettings'));
        });
    });

    suite('one operation at a time', () => {
        setup(() => {
            answers.set(CONFIRM_SALES, 'Publish');
        });

        test('publishes a folder outside any sync root while the lock is held', async () => {
            void lock.tryRunExclusive(() => new Promise<never>(() => undefined));

            await publish(appFolder);

            assert.isTrue(handler.runPublishAppStub.calledOnce);
        });

        test('refuses to publish into a synced folder while the lock is held', async () => {
            void lock.tryRunExclusive(() => new Promise<never>(() => undefined));

            await publish(syncedAppFolder);

            assert.deepStrictEqual(messages('Information'), [
                CONFIRM_SALES,
                'A sync or app publish with Deepnote Cloud is already in progress.'
            ]);
            assert.isTrue(handler.runPublishAppStub.notCalled);
        });

        test('holds the lock while publishing into a synced folder', async () => {
            let lockHeldDuringPublish = false;
            handler.runPublishAppStub.callsFake(async () => {
                await lock.tryRunExclusive(
                    async () => undefined,
                    () => (lockHeldDuringPublish = true)
                );

                return published();
            });

            await publish(syncedAppFolder);

            assert.isTrue(lockHeldDuringPublish, 'the lock must be held while publishing');
        });
    });

    suite('results', () => {
        test('reports upload progress', async () => {
            const reports: unknown[] = [];
            when(win().withProgress(anything(), anything())).thenCall((_options, task) =>
                task({ report: (value: unknown) => reports.push(value) }, undefined)
            );
            handler.runPublishAppStub.callsFake(async ({ onEvent }) => {
                onEvent?.({ kind: 'publishing', fileCount: 2, targetPath: '_deepnote_static', projectId: 'p' });
                onEvent?.({ kind: 'file-uploaded', path: 'index.html' });
                onEvent?.({ kind: 'file-uploaded', path: 'main.js' });

                return published();
            });

            await publish(appFolder);

            assert.deepStrictEqual(reports, [
                { message: '1 of 2 files uploaded', increment: 50 },
                { message: '2 of 2 files uploaded', increment: 50 }
            ]);
        });

        test('shows the app URL with Open and Copy, and Copy copies it', async () => {
            const url = 'https://deepnote.com/app/x';
            handler.runPublishAppStub.resolves(published({ appUrl: url }));
            const copied = createDeferred<string>();
            when(mockedVSCodeNamespaces.env.clipboard).thenReturn({
                writeText: async (text: string) => copied.resolve(text)
            } as any);
            answers.set(`App published: ${url}`, 'Copy');

            await publish(appFolder);

            assert.deepStrictEqual(shown[shown.length - 1].args, [`App published: ${url}`, 'Open', 'Copy']);
            assert.strictEqual(await copied.promise, url);
            verify(win().setStatusBarMessage('App URL copied', 3000)).once();
        });

        test('opens the app URL in the browser', async () => {
            const url = 'https://deepnote.com/app/x';
            handler.runPublishAppStub.resolves(published({ appUrl: url }));
            const opened = createDeferred<Uri>();
            when(mockedVSCodeNamespaces.env.openExternal(anything())).thenCall(async (uri: Uri) => {
                opened.resolve(uri);

                return true;
            });
            answers.set(`App published: ${url}`, 'Open');

            await publish(appFolder);

            assert.strictEqual((await opened.promise).toString(), url);
        });

        test('reports failed file operations with Show Log and no URL', async () => {
            handler.runPublishAppStub.resolves(
                published({ errors: [{ path: 'index.html', message: 'upload failed' }], appUrl: undefined })
            );
            answers.set(PARTIAL_FAILURE, 'Show Log');
            const logShown = createDeferred<void>();
            when(mockedVSCodeNamespaces.commands.executeCommand(Commands.ViewJupyterOutput)).thenCall(async () =>
                logShown.resolve()
            );

            await publish(appFolder);

            assert.deepStrictEqual(shown[shown.length - 1], {
                severity: 'Warning',
                args: [PARTIAL_FAILURE, 'Show Log']
            });
            assert.deepStrictEqual(messages('Information'), []);
            await logShown.promise;
        });

        test('keeps the earlier app URL when publishing to the same data app fails, or partly fails after picking it again', async () => {
            const unchanged = { saved: { [Uri.file(appFolder).toString()]: SALES }, item: SALES_ITEM };
            await saveSettings(appFolder, SALES);
            const outcome = startStatusBar(path.join(appFolder, 'index.html'));

            answers.set(CONFIRM_SALES, 'Publish');
            handler.runPublishAppStub.rejects(new Error('boom'));
            await publish(appFolder);

            assert.deepStrictEqual(outcome(), unchanged);

            answers.set(CONFIRM_SALES, 'Change Settings…');
            picks.set(CHOOSE_PROJECT, 'Sales');
            handler.runPublishAppStub.resolves(published({ errors: [{ path: 'index.html', message: 'boom' }] }));
            await publish(appFolder);

            assert.deepStrictEqual(outcome(), unchanged);
            assert.strictEqual(handler.runPublishAppStub.callCount, 2);
        });

        test('drops the earlier app URL when another data app is picked and publishing to it fails', async () => {
            await saveSettings(appFolder, SALES);
            answers.set(CONFIRM_SALES, 'Change Settings…');
            picks.set(CHOOSE_PROJECT, 'Ops');
            handler.runPublishAppStub.rejects(new Error('boom'));
            const outcome = startStatusBar(path.join(appFolder, 'index.html'));

            await publish(appFolder);

            assert.deepStrictEqual(outcome(), {
                saved: { [Uri.file(appFolder).toString()]: { projectId: 'p-ops', projectName: 'Ops' } },
                item: undefined
            });
        });

        test('warns after the URL when the synced copy could not be fully updated', async () => {
            handler.runPublishAppStub.callsFake(async ({ onEvent }) => {
                onEvent?.({ kind: 'mirror-incomplete', syncRoot: '/sync', failures: ['index.html — EACCES'] });

                return published({ appUrl: 'https://deepnote.com/app/x' });
            });

            await publish(appFolder);

            assert.deepStrictEqual(
                shown.map(({ severity, args }) => [severity, args[0]]),
                [
                    ['Information', 'App published: https://deepnote.com/app/x'],
                    [
                        'Warning',
                        'The app was published, but the synced copy in /sync could not be fully updated. Sync again to refresh it.'
                    ]
                ]
            );
        });

        test('reports a refused publish', async () => {
            handler.runPublishAppStub.rejects(new PublishError('invalid-input', 'Refusing to publish ".env"'));

            await publish(appFolder);

            assert.deepStrictEqual(messages('Error'), ['Publishing the app failed: Refusing to publish ".env"']);
            assert.deepStrictEqual(messages('Information'), []);
        });
    });

    suite('app files changed in Deepnote', () => {
        setup(() => {
            answers.set(CONFIRM_SALES, 'Publish');
            handler.runPublishAppStub
                .onFirstCall()
                .rejects(new PublishDivergedError(path.join(tmp, 'root'), ['_deepnote_static/a.js']));
        });

        test('asks once the lock is released, and Force publishes again with force', async () => {
            let lockFreeDuringModal = false;
            answers.set(DIVERGED, () => {
                // The probe holds the lock until its run settles, which is before Force publishes again.
                void lock.tryRunExclusive(async () => (lockFreeDuringModal = true));

                return 'Force';
            });

            await publish(syncedAppFolder);

            assert.deepStrictEqual(shown[1], {
                severity: 'Warning',
                args: [
                    DIVERGED,
                    {
                        modal: true,
                        detail: "Sync First syncs the whole synced folder, including the working files of every project, so you can merge Deepnote's versions into your app. It replaces the local copy of every working file that changed in Deepnote. Force overwrites the changed app files in Deepnote."
                    },
                    'Sync First',
                    'Force'
                ]
            });
            assert.isTrue(lockFreeDuringModal);
            assert.deepStrictEqual(
                publishCalls().map(({ force }) => force),
                [false, true]
            );
        });

        for (const { name, folder, confirmation } of [
            {
                name: "offers only Force for the project's own .files/_deepnote_static, which syncing would overwrite",
                folder: ['Team', 'Sales', '.files', '_deepnote_static'],
                confirmation: 'Publish _deepnote_static to Sales?'
            },
            {
                name: "offers only Force for a project folder, which contains the project's .files",
                folder: ['Team', 'Sales'],
                confirmation: 'Publish Sales to Sales?'
            }
        ]) {
            test(name, async () => {
                // Ops comes first and does not overlap the folder, so a check that stops at the first project fails.
                await fs.promises.writeFile(
                    path.join(tmp, 'root', '.deepnote-sync.json'),
                    JSON.stringify({
                        version: 1,
                        projects: {
                            p0: { dir: 'Ops', notebooks: [], contentHash: 'x' },
                            p1: { dir: 'Team/Sales', notebooks: [], contentHash: 'x' }
                        }
                    })
                );
                const app = path.join(tmp, 'root', ...folder);
                await fs.promises.mkdir(app, { recursive: true });
                answers.set(confirmation, 'Publish');
                answers.set(DIVERGED, 'Sync First');

                await publish(app);

                assert.deepStrictEqual(shown[1], {
                    severity: 'Warning',
                    args: [DIVERGED, { modal: true, detail: IN_FILES_DETAIL }, 'Force']
                });
                assert.deepStrictEqual(syncTargets, []);
                assert.isTrue(handler.runPublishAppStub.calledOnce);
            });
        }

        test('offers only Force when the sync manifest cannot be read to check the app folder', async () => {
            handler.runPublishAppStub.onFirstCall().callsFake(async () => {
                await fs.promises.writeFile(path.join(tmp, 'root', '.deepnote-sync.json'), '{');
                throw new PublishDivergedError(path.join(tmp, 'root'), ['_deepnote_static/a.js']);
            });

            await publish(syncedAppFolder);

            assert.deepStrictEqual(shown[1], {
                severity: 'Warning',
                args: [DIVERGED, { modal: true, detail: IN_FILES_DETAIL }, 'Force']
            });
        });

        for (const { name, count, message } of [
            {
                name: 'lists all of ten changed paths',
                count: 10,
                message:
                    '10 app file(s) changed in Deepnote since the last sync: f0, f1, f2, f3, f4, f5, f6, f7, f8, f9'
            },
            {
                name: 'lists ten of twelve changed paths and counts the rest',
                count: 12,
                message:
                    '12 app file(s) changed in Deepnote since the last sync: f0, f1, f2, f3, f4, f5, f6, f7, f8, f9 …and 2 more'
            }
        ]) {
            test(name, async () => {
                const paths = Array.from({ length: count }, (_, i) => `f${i}`);
                handler.runPublishAppStub
                    .onFirstCall()
                    .rejects(new PublishDivergedError(path.join(tmp, 'root'), paths));

                await publish(syncedAppFolder);

                assert.strictEqual(messages('Warning')[0], message);
            });
        }

        test('leaves everything as it is when the question is dismissed', async () => {
            await publish(syncedAppFolder);

            assert.isTrue(handler.runPublishAppStub.calledOnce);
            assert.deepStrictEqual(syncTargets, []);
        });

        test('Sync First syncs the root with working files and names where the app files landed', async () => {
            syncFirstWith([
                { projectId: 'p1', name: 'Sales', path: 'Team/Sales', action: 'unchanged', filesDownloaded: 1 }
            ]);

            await publish(syncedAppFolder);

            const [target] = syncTargets as { root: Uri; allFiles: boolean }[];
            assert.deepStrictEqual(
                { ...target, root: target.root.fsPath },
                { root: path.join(tmp, 'root'), allFiles: true }
            );
            assert.isTrue(handler.runPublishAppStub.calledOnce);
            assert.deepStrictEqual(messages('Information'), [
                CONFIRM_SALES,
                "Deepnote's versions of the changed app files are now in root/Team/Sales/.files/_deepnote_static. Merge them into your app, then publish again."
            ]);
        });

        test('Sync First warns when the project failed, even though another project downloaded files', async () => {
            syncFirstWith(
                [
                    { projectId: 'p1', name: 'Sales', path: 'Team/Sales', action: 'error', detail: 'export failed' },
                    { projectId: 'p2', name: 'Ops', path: 'Ops', action: 'pulled', filesDownloaded: 2 }
                ],
                false
            );

            await publish(syncedAppFolder);

            assert.deepStrictEqual(messages('Warning').slice(1), [MISSED_APP_FILES]);
            assert.deepStrictEqual(messages('Information'), [CONFIRM_SALES]);
        });

        test('Sync First warns when the sync succeeded but pushed the project instead of downloading it', async () => {
            syncFirstWith([{ projectId: 'p1', name: 'Sales', path: 'Team/Sales', action: 'pushed', filesUploaded: 0 }]);

            await publish(syncedAppFolder);

            assert.deepStrictEqual(messages('Warning').slice(1), [MISSED_APP_FILES]);
        });

        test('Sync First keeps a project name from Deepnote from becoming a link in its warning', async () => {
            const folder = path.join(tmp, 'root', 'site');
            handler.listProjectsStub.resolves([
                { id: 'p-x', name: 'X [Show Log](command:evil)', projectType: 'data_app' }
            ]);
            picks.set(CHOOSE_PROJECT, 'X [Show Log](command:evil)');
            syncFirstWith([{ projectId: 'p-x', name: 'X', path: 'X', action: 'pushed' }]);

            await publish(folder);

            assert.deepStrictEqual(messages('Warning').slice(1), [
                "The sync did not download Deepnote's changed app files for X [Show Log] (command:evil), and nothing was published. Fix any errors or skipped conflicts the sync reported, then publish again and choose Sync First."
            ]);
        });

        test('Sync First shows nothing more when the sync stopped', async () => {
            syncFirstWith([]);
            syncResult = undefined;

            await publish(syncedAppFolder);

            assert.deepStrictEqual(messages('Warning'), [DIVERGED]);
            assert.deepStrictEqual(messages('Information'), [CONFIRM_SALES]);
            assert.isTrue(handler.runPublishAppStub.calledOnce);
        });
    });

    suite('unpublishing', () => {
        test('asks for the folder when the command has none, and unpublishes its saved data app after one confirmation', async () => {
            when(win().showOpenDialog(anything())).thenCall(async () => [Uri.file(appFolder)]);
            await saveSettings(appFolder, { projectId: 'p-sales', projectName: 'Sales' });
            answers.set(CONFIRM_UNPUBLISH_SALES, 'Unpublish');

            await unpublish();

            const dialog = capture(win().showOpenDialog).last()[0];
            assert.strictEqual(dialog?.title, 'Choose the folder of the app to unpublish');
            assert.strictEqual(dialog?.openLabel, 'Unpublish');
            assert.deepStrictEqual(handler.runUnpublishAppStub.args, [['https://api.deepnote.com', 'tok', 'p-sales']]);
            assert.deepStrictEqual(messages('Information'), [
                'App unpublished. Only people who can edit the project can open it now.'
            ]);
        });

        test('hides the app for every folder published to the project, and publishing again still goes to it', async () => {
            const sameApp = path.join(tmp, 'same-app');
            const otherApp = path.join(tmp, 'other-app');
            const ops = { projectId: 'p-ops', projectName: 'Ops', appUrl: 'https://deepnote.com/app/ops' };
            await workspaceState.update('deepnote.publishApp.folderSettings', {
                [Uri.file(appFolder).toString()]: SALES,
                [Uri.file(sameApp).toString()]: SALES,
                [Uri.file(otherApp).toString()]: ops
            });
            answers.set(CONFIRM_UNPUBLISH_SALES, 'Unpublish');
            answers.set(CONFIRM_SALES, 'Publish');
            const outcome = startStatusBar(path.join(sameApp, 'index.html'));

            await unpublish(appFolder);

            assert.deepStrictEqual(outcome(), {
                saved: {
                    [Uri.file(appFolder).toString()]: { projectId: 'p-sales', projectName: 'Sales' },
                    [Uri.file(sameApp).toString()]: { projectId: 'p-sales', projectName: 'Sales' },
                    [Uri.file(otherApp).toString()]: ops
                },
                item: undefined
            });

            await publish(appFolder);

            assert.deepStrictEqual(quickPicks, []);
            assert.strictEqual(publishCalls()[0].projectId, 'p-sales');
        });

        test('does not wait for the success message to be dismissed', async () => {
            await saveSettings(appFolder, { projectId: 'p-sales', projectName: 'Sales' });
            answers.set(CONFIRM_UNPUBLISH_SALES, 'Unpublish');
            when(win().showInformationMessage(anything())).thenReturn(new Promise<never>(() => undefined));

            await unpublish(appFolder);

            verify(
                win().showInformationMessage('App unpublished. Only people who can edit the project can open it now.')
            ).once();
        });

        test('unpublishes the synced project that holds the folder, not a data app saved for the folder', async () => {
            await saveSettings(syncedAppFolder, { projectId: 'p-ops', projectName: 'Ops' });
            answers.set(CONFIRM_UNPUBLISH_SALES, 'Unpublish');

            await unpublish(syncedAppFolder);

            assert.deepStrictEqual(handler.runUnpublishAppStub.args, [['https://api.deepnote.com', 'tok', 'p1']]);
        });

        test('unpublishes nothing, not even a data app saved for the folder, when the sync manifest above it cannot be read', async () => {
            await fs.promises.writeFile(path.join(tmp, 'root', '.deepnote-sync.json'), '{');
            await saveSettings(syncedAppFolder, { projectId: 'p-sales', projectName: 'Sales' });
            answers.set(CONFIRM_UNPUBLISH_SALES, 'Unpublish');

            await unpublish(syncedAppFolder);

            assert.isTrue(handler.runUnpublishAppStub.notCalled);
            assert.match(String(messages('Error')[0]), /^Unpublishing the app failed: The sync manifest at /);
        });

        test('changes nothing when the confirmation is dismissed', async () => {
            await saveSettings(appFolder, { projectId: 'p-sales', projectName: 'Sales' });

            await unpublish(appFolder);

            assert.deepStrictEqual(shown, [
                {
                    severity: 'Warning',
                    args: [
                        CONFIRM_UNPUBLISH_SALES,
                        {
                            modal: true,
                            detail: 'Only people who can edit the project will be able to open the app. Its files stay in the project, and you can publish it again. If the app is public, it stops being public, and publishing it again does not make it public.'
                        },
                        'Unpublish'
                    ]
                }
            ]);
            assert.isTrue(handler.runUnpublishAppStub.notCalled);
        });

        test('says so, without asking for a token, when no app has been published from the folder', async () => {
            await unpublish(appFolder);

            assert.deepStrictEqual(messages('Information'), [
                'No app has been published from app in this workspace. If you published it another way, unpublish it in Deepnote.'
            ]);
            verify(tokenService.getOrPromptToken(anything())).never();
        });

        test('refuses to unpublish while a publish is running, and unpublishes once it ends', async () => {
            await saveSettings(appFolder, { projectId: 'p-sales', projectName: 'Sales' });
            answers.set(CONFIRM_SALES, 'Publish');
            answers.set(CONFIRM_UNPUBLISH_SALES, 'Unpublish');
            handler.runPublishAppStub.callsFake(async () => {
                await unpublish(appFolder);

                return published();
            });

            await publish(appFolder);
            await unpublish(appFolder);

            assert.isTrue(handler.runUnpublishAppStub.calledOnce);
            assert.deepStrictEqual(messages('Information'), [
                CONFIRM_SALES,
                'A sync or app publish with Deepnote Cloud is already in progress.',
                'App unpublished. Only people who can edit the project can open it now.'
            ]);
        });

        test('refuses to publish while an unpublish is running, and publishes once it ends', async () => {
            await saveSettings(appFolder, { projectId: 'p-sales', projectName: 'Sales' });
            answers.set(CONFIRM_SALES, 'Publish');
            answers.set(CONFIRM_UNPUBLISH_SALES, 'Unpublish');
            handler.runUnpublishAppStub.callsFake(async () => {
                await publish(appFolder);
            });

            await unpublish(appFolder);
            await publish(appFolder);

            assert.isTrue(handler.runPublishAppStub.calledOnce);
            assert.deepStrictEqual(messages('Information'), [
                CONFIRM_SALES,
                'A sync or app publish with Deepnote Cloud is already in progress.',
                'App unpublished. Only people who can edit the project can open it now.',
                CONFIRM_SALES
            ]);
        });

        test('unpublishes after a publish that failed', async () => {
            await saveSettings(appFolder, { projectId: 'p-sales', projectName: 'Sales' });
            answers.set(CONFIRM_SALES, 'Publish');
            answers.set(CONFIRM_UNPUBLISH_SALES, 'Unpublish');
            handler.runPublishAppStub.rejects(new Error('boom'));

            await publish(appFolder);
            await unpublish(appFolder);

            assert.isTrue(handler.runUnpublishAppStub.calledOnce);
        });

        test('reports a failure, does not claim the app is unpublished and keeps showing it', async () => {
            await saveSettings(appFolder, SALES);
            answers.set(CONFIRM_UNPUBLISH_SALES, 'Unpublish');
            handler.runUnpublishAppStub.rejects(new Error('boom'));
            const outcome = startStatusBar(path.join(appFolder, 'index.html'));

            await unpublish(appFolder);

            assert.deepStrictEqual(messages('Error'), ['Unpublishing the app failed: boom']);
            assert.deepStrictEqual(messages('Information'), []);
            assert.deepStrictEqual(outcome(), { saved: { [Uri.file(appFolder).toString()]: SALES }, item: SALES_ITEM });
        });
    });
});
