import { assert } from 'chai';
import * as sinon from 'sinon';
import { anything, capture, instance, mock, when } from 'ts-mockito';
import { env, EventEmitter, NotebookDocument, NotebookEditor, TextDocument, TextEditor, Uri } from 'vscode';

import { Commands } from '../../../platform/common/constants';
import { IExtensionContext } from '../../../platform/common/types';
import { MockStatusBarItem } from '../../../test/mockClasses';
import { MockMemento } from '../../../test/mocks/mementos';
import { mockedVSCodeNamespaces, resetVSCodeMocks } from '../../../test/vscode-mock';
import { PublishAppSettings, PublishAppSettingsStore } from './publishAppSettingsStore';
import { PublishedAppStatusBar } from './publishedAppStatusBar.node';

const SITE = { projectId: 'p-site', projectName: 'Site', appUrl: 'https://deepnote.com/app/site' };
const BLOG = { projectId: 'p-blog', projectName: 'Blog', appUrl: 'https://deepnote.com/app/blog' };
const DOCS = { projectId: 'p-docs', projectName: 'Docs', appUrl: 'https://deepnote.com/app/docs' };
const SITE_ITEM = {
    text: '$(rocket) Site',
    tooltip: 'Published app: https://deepnote.com/app/site',
    command: Commands.ShowPublishedApp
};

suite('PublishedAppStatusBar', () => {
    let item: MockStatusBarItem;
    let visible: boolean;
    let textEditorChanged: EventEmitter<TextEditor | undefined>;
    let notebookEditorChanged: EventEmitter<NotebookEditor | undefined>;

    const win = () => mockedVSCodeNamespaces.window;

    setup(() => {
        resetVSCodeMocks();
        item = new MockStatusBarItem();
        visible = false;
        sinon.stub(item, 'show').callsFake(() => (visible = true));
        sinon.stub(item, 'hide').callsFake(() => (visible = false));
        when(win().createStatusBarItem(anything(), anything(), anything())).thenReturn(item);

        textEditorChanged = new EventEmitter();
        notebookEditorChanged = new EventEmitter();
        when(win().onDidChangeActiveTextEditor).thenReturn(textEditorChanged.event);
        when(win().onDidChangeActiveNotebookEditor).thenReturn(notebookEditorChanged.event);
    });

    teardown(() => resetVSCodeMocks());

    async function activate(savedByFolder: Record<string, PublishAppSettings>): Promise<void> {
        const workspaceState = new MockMemento();
        await workspaceState.update('deepnote.publishApp.folderSettings', savedByFolder);
        const context = mock<IExtensionContext>();
        when(context.subscriptions).thenReturn([]);
        when(context.workspaceState).thenReturn(workspaceState);

        new PublishedAppStatusBar([], new PublishAppSettingsStore(instance(context))).activate();
    }

    function shownItem() {
        return visible ? { text: item.text, tooltip: item.tooltip, command: item.command } : undefined;
    }

    function openText(uri: Uri) {
        const document = mock<TextDocument>();
        when(document.uri).thenReturn(uri);
        const editor = mock<TextEditor>();
        when(editor.document).thenReturn(instance(document));
        when(win().activeTextEditor).thenReturn(instance(editor));
        textEditorChanged.fire(instance(editor));

        return shownItem();
    }

    function closeEditors() {
        when(win().activeTextEditor).thenReturn(undefined);
        textEditorChanged.fire(undefined);

        return shownItem();
    }

    function openNotebook(uri: Uri) {
        const notebook = mock<NotebookDocument>();
        when(notebook.uri).thenReturn(uri);
        const editor = mock<NotebookEditor>();
        when(editor.notebook).thenReturn(instance(notebook));
        when(win().activeNotebookEditor).thenReturn(instance(editor));
        notebookEditorChanged.fire(instance(editor));

        return shownItem();
    }

    async function click(): Promise<void> {
        const [command, run] = capture(mockedVSCodeNamespaces.commands.registerCommand).last();
        assert.strictEqual(command, item.command);

        await run();
    }

    test('shows the app of the innermost published folder that holds the active text file, from activation on, and hides elsewhere', async () => {
        openText(Uri.file('/w/site/index.html'));
        // The outer folder sits between the nested ones, so picking the first or the last match fails too.
        await activate({
            'file:///w/site/blog': BLOG,
            'file:///w/site': SITE,
            'file:///w/site/docs': DOCS,
            'file:///w/site/draft': { projectId: 'p-draft', projectName: 'Draft' }
        });

        assert.deepStrictEqual(
            {
                'site, on activation': shownItem(),
                'site/blog': openText(Uri.file('/w/site/blog/index.html')),
                'site-old, beside site': openText(Uri.file('/w/site-old/index.html')),
                'site/docs/guide': openText(Uri.file('/w/site/docs/guide/index.html')),
                'no editor': closeEditors(),
                'site/draft, saved without a URL': openText(Uri.file('/w/site/draft/index.html'))
            },
            {
                'site, on activation': SITE_ITEM,
                'site/blog': {
                    text: '$(rocket) Blog',
                    tooltip: 'Published app: https://deepnote.com/app/blog',
                    command: Commands.ShowPublishedApp
                },
                'site-old, beside site': undefined,
                'site/docs/guide': {
                    text: '$(rocket) Docs',
                    tooltip: 'Published app: https://deepnote.com/app/docs',
                    command: Commands.ShowPublishedApp
                },
                'no editor': undefined,
                'site/draft, saved without a URL': SITE_ITEM
            }
        );
    });

    test('follows the active Deepnote notebook, not the text editor of its focused cell', async () => {
        await activate({ 'file:///w/site': SITE });
        openText(Uri.parse('vscode-notebook-cell:/w/site/report.deepnote#W0'));

        assert.deepStrictEqual(openNotebook(Uri.file('/w/site/report.deepnote')), SITE_ITEM);
        assert.isUndefined(openNotebook(Uri.file('/w/other/report.deepnote')));
    });

    test('offers Open and Copy for the app shown when clicked, after the active file moved to another published folder', async () => {
        openText(Uri.file('/w/site/index.html'));
        await activate({ 'file:///w/site': SITE, 'file:///w/blog': BLOG });
        when(win().showInformationMessage('Published app: https://deepnote.com/app/blog', 'Open', 'Copy')).thenCall(
            async () => 'Copy'
        );
        when(win().showInformationMessage('Published app: https://deepnote.com/app/site', 'Open', 'Copy')).thenCall(
            async () => 'Open'
        );

        openText(Uri.file('/w/blog/index.html'));
        await click();
        openText(Uri.file('/w/site/index.html'));
        await click();

        assert.strictEqual(await env.clipboard.readText(), 'https://deepnote.com/app/blog');
        const [opened] = capture(mockedVSCodeNamespaces.env.openExternal).last();
        assert.strictEqual(opened.toString(), 'https://deepnote.com/app/site');
    });
});
