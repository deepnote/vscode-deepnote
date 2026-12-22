/**
 * E2E (ExTester): "New Project" writes the files of the chosen project type: the `.deepnote` file with its
 * `project.type` and first block, plus, for an app type, a folder of its own holding the app file.
 */

import { deserializeDeepnoteFile, type ProjectType } from '@deepnote/blocks';
import { expect } from 'chai';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { EditorView, InputBox, VSBrowser, WebView, Workbench } from 'vscode-extension-tester';

import {
    EDITOR_ACTIVE_TIMEOUT,
    QUICK_PICK_TIMEOUT,
    SUITE_TIMEOUT,
    WORKBENCH_TIMEOUT,
    emptyDir,
    openFolderViaDialog,
    pickQuickPickItem,
    waitForNotification
} from '../../helpers';

interface NewProjectCase {
    files: string[];
    firstBlock: { content: string; metadata: Record<string, unknown>; type: string };
    label: string;
    name: string;
    notebookName: string;
    projectFile: string;
    seeds: { includes: string; path: string }[];
    type: ProjectType;
}

const EMPTY_CODE_BLOCK = { content: '', metadata: {}, type: 'code' };

const CASES: NewProjectCase[] = [
    {
        files: ['quarterly-report.deepnote'],
        firstBlock: EMPTY_CODE_BLOCK,
        label: 'Project',
        name: 'Quarterly Report',
        notebookName: 'Notebook 1',
        projectFile: 'quarterly-report.deepnote',
        seeds: [],
        type: 'standard'
    },
    {
        files: ['scratch-pad.deepnote'],
        firstBlock: EMPTY_CODE_BLOCK,
        label: 'Notebook',
        name: 'Scratch Pad',
        notebookName: 'Scratch Pad',
        projectFile: 'scratch-pad.deepnote',
        seeds: [],
        type: 'notebook'
    },
    {
        files: ['research-agent.deepnote'],
        firstBlock: { content: '', metadata: { deepnote_agent_model: 'auto' }, type: 'agent' },
        label: 'Agent',
        name: 'Research Agent',
        notebookName: 'Notebook 1',
        projectFile: 'research-agent.deepnote',
        seeds: [],
        type: 'agent'
    },
    {
        files: [
            'sales-dashboard',
            'sales-dashboard/_deepnote_static',
            'sales-dashboard/_deepnote_static/index.html',
            'sales-dashboard/sales-dashboard.deepnote'
        ],
        firstBlock: EMPTY_CODE_BLOCK,
        label: 'Data app',
        name: 'Sales Dashboard',
        notebookName: 'Notebook 1',
        projectFile: 'sales-dashboard/sales-dashboard.deepnote',
        seeds: [{ includes: '<h1>Untitled data app</h1>', path: 'sales-dashboard/_deepnote_static/index.html' }],
        type: 'data_app'
    },
    {
        files: ['churn-explorer', 'churn-explorer/app.py', 'churn-explorer/churn-explorer.deepnote'],
        firstBlock: EMPTY_CODE_BLOCK,
        label: 'Streamlit app',
        name: 'Churn Explorer',
        notebookName: 'Notebook 1',
        projectFile: 'churn-explorer/churn-explorer.deepnote',
        seeds: [{ includes: 'st.title("Untitled Streamlit app")', path: 'churn-explorer/app.py' }],
        type: 'streamlit_app'
    }
];

function listWorkspace(dir: string): string[] {
    return fs.readdirSync(dir, { encoding: 'utf8', recursive: true }).sort();
}

async function createProject(name: string, typeLabel: string, projectFile: string): Promise<void> {
    const driver = VSBrowser.instance.driver;

    await new Workbench().executeCommand('Deepnote: New Project');
    const nameInput = await InputBox.create(QUICK_PICK_TIMEOUT);
    // The command palette's widget is reused, so typing before the name prompt shows would filter commands instead.
    await driver.wait(
        async () => (await nameInput.getPlaceHolder().catch(() => '')) === 'My Project',
        QUICK_PICK_TIMEOUT,
        'the project name prompt did not open'
    );
    await nameInput.setText(name);
    await nameInput.confirm();

    await pickQuickPickItem('Choose what kind of project to create', typeLabel);

    const fileName = path.basename(projectFile);
    await driver.wait(
        async () => {
            const title = await new EditorView()
                .getActiveTab()
                .then((tab) => tab?.getTitle())
                .catch(() => undefined);

            return title?.includes(fileName) === true;
        },
        EDITOR_ACTIVE_TIMEOUT,
        `the new project's notebook "${fileName}" did not open`
    );
}

describe('Deepnote — New Project writes the files of each project type', function () {
    this.timeout(SUITE_TIMEOUT);

    let tempDir = '';

    before(async function () {
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deepnote-e2e-'));

        await VSBrowser.instance.waitForWorkbench(WORKBENCH_TIMEOUT);
        await openFolderViaDialog(tempDir);
        await VSBrowser.instance.waitForWorkbench(WORKBENCH_TIMEOUT);
    });

    beforeEach(async function () {
        await new EditorView().closeAllEditors().catch(() => undefined);
        emptyDir(tempDir);
    });

    after(async function () {
        await new WebView().switchBack().catch(() => undefined);
        await new EditorView().closeAllEditors().catch(() => undefined);
        try {
            fs.rmSync(tempDir, { recursive: true, force: true });
        } catch (error) {
            console.warn('[new-project] remove temp workspace dir during cleanup:', error);
        }
    });

    for (const testCase of CASES) {
        it(`writes the files of a new "${testCase.label}" project`, async function () {
            await createProject(testCase.name, testCase.label, testCase.projectFile);

            expect(listWorkspace(tempDir), 'files in the workspace folder').to.deep.equal(testCase.files);

            const { project } = deserializeDeepnoteFile(
                fs.readFileSync(path.join(tempDir, testCase.projectFile), 'utf8')
            );
            expect({
                name: project.name,
                notebooks: project.notebooks.map((notebook) => ({
                    blocks: notebook.blocks.map((block) => ({
                        content: block.content,
                        metadata: block.metadata,
                        type: block.type
                    })),
                    name: notebook.name
                })),
                type: project.type
            }).to.deep.equal({
                name: testCase.name,
                notebooks: [{ blocks: [testCase.firstBlock], name: testCase.notebookName }],
                type: testCase.type
            });

            for (const seed of testCase.seeds) {
                expect(fs.readFileSync(path.join(tempDir, seed.path), 'utf8'), seed.path).to.include(seed.includes);
            }
        });
    }

    it('refuses "New Notebook" in a Notebook project and writes no file', async function () {
        await createProject('Scratch Pad', 'Notebook', 'scratch-pad.deepnote');

        await new Workbench().executeCommand('Deepnote: New Notebook');

        await waitForNotification(/Notebook projects hold exactly one notebook\./, WORKBENCH_TIMEOUT, true);
        expect(listWorkspace(tempDir), 'files in the workspace folder').to.deep.equal(['scratch-pad.deepnote']);
    });
});
