import { TreeItem, TreeItemCollapsibleState, ThemeIcon, type Uri } from 'vscode';
import type { DeepnoteNotebook } from '../../platform/deepnote/deepnoteTypes';
import { DeepnoteFile, getProjectType, isSingleNotebookProjectType } from '@deepnote/blocks';

import { DeepnoteProjectTypes } from '../../platform/common/utils/localize';
import { isSingleNotebookProject, PROJECT_TYPE_DISPLAY } from './deepnoteProjectTypes';

/**
 * Tree item types: `ProjectGroup` (one per `project.id`) → `ProjectFile` (one `.deepnote` file,
 * a leaf when it has a single non-init notebook) → `Notebook` (legacy multi-notebook child).
 */
export enum DeepnoteTreeItemType {
    ProjectGroup = 'projectGroup',
    ProjectFile = 'projectFile',
    Notebook = 'notebook',
    Loading = 'loading'
}

/**
 * Context data for Deepnote tree items
 */
export interface DeepnoteTreeItemContext {
    readonly filePath: string;
    readonly projectId: string;
    readonly notebookId?: string;
}

/**
 * Data backing a `ProjectGroup` node: all sibling `.deepnote` files that share one `project.id`.
 */
export interface ProjectGroupData {
    readonly projectId: string;
    readonly projectName: string;
    // `filePath` is the native path (for `Uri.file`); `cacheKey` is the opaque `Uri.toString()` cache key.
    readonly files: Array<{ filePath: string; cacheKey: string; project: DeepnoteFile }>;
    /** The only synced folder whose sync manifest lists this project. */
    readonly syncRoot?: Uri;
}

export type DeepnoteTreeItemExtra =
    | { type: DeepnoteTreeItemType.Loading; data: null }
    | { type: DeepnoteTreeItemType.ProjectGroup; data: ProjectGroupData }
    | { type: DeepnoteTreeItemType.ProjectFile; data: DeepnoteFile }
    | { type: DeepnoteTreeItemType.Notebook; data: DeepnoteNotebook };

/**
 * Notebooks of a project excluding the init notebook (`project.initNotebookId`).
 */
export function getNonInitNotebooks(project: DeepnoteFile): DeepnoteNotebook[] {
    const notebooks = project.project.notebooks ?? [];
    const initNotebookId = project.project.initNotebookId;

    return notebooks.filter((notebook) => notebook.id !== initNotebookId);
}

/**
 * True when a file renders as a single-notebook leaf: one non-init notebook, or an init-only file
 * whose sole notebook is the init notebook.
 */
export function isSingleNotebookFile(project: DeepnoteFile): boolean {
    const nonInit = getNonInitNotebooks(project);

    if (nonInit.length === 1) {
        return true;
    }

    return nonInit.length === 0 && (project.project.notebooks?.length ?? 0) === 1;
}

/**
 * The single notebook to render for a leaf file: first non-init notebook, falling back to the
 * first notebook when the only notebook IS the init notebook.
 */
export function resolveLeafNotebook(project: DeepnoteFile): DeepnoteNotebook | undefined {
    const nonInit = getNonInitNotebooks(project);

    if (nonInit.length > 0) {
        return nonInit[0];
    }

    return project.project.notebooks?.[0];
}

/**
 * Tree item representing a Deepnote project group, project file, or in-file notebook in the
 * explorer view.
 */
export class DeepnoteTreeItem extends TreeItem {
    constructor(
        public readonly context: DeepnoteTreeItemContext,
        public extra: DeepnoteTreeItemExtra,
        collapsibleState: TreeItemCollapsibleState
    ) {
        super('', collapsibleState);

        applyVisualFields(this);
    }

    /**
     * Re-applies the visual fields; call after mutating `extra.data` to reflect changes in the tree.
     */
    public updateVisualFields(): void {
        applyVisualFields(this);
    }
}

/**
 * Sets the item's visual fields from its type/data. A free function, not a method: calling a
 * subclass method from a `TreeItem` constructor is unsafe in transpiled ES-module output.
 */
export function applyVisualFields(item: DeepnoteTreeItem): void {
    if (item.extra.type === DeepnoteTreeItemType.Loading) {
        item.contextValue = 'loading';
        item.label = 'Loading…';
        item.tooltip = 'Loading…';
        item.description = '';
        item.iconPath = new ThemeIcon('loading~spin');

        return;
    }

    if (item.extra.type === DeepnoteTreeItemType.ProjectGroup) {
        const group = item.extra.data;
        const fileCountText = DeepnoteProjectTypes.fileCount(group.files?.length ?? 0);
        const projectType = getProjectType(group.files?.[0]?.project.project ?? {});
        const { icon, label: typeLabel } = PROJECT_TYPE_DISPLAY[projectType];
        const isSingleNotebook = isSingleNotebookProjectType(projectType);

        item.contextValue = isSingleNotebook ? 'projectGroup.singleNotebook' : 'projectGroup';
        if (group.syncRoot) {
            item.contextValue += '.synced';
        }
        item.label = group.projectName || 'Untitled Project';
        item.tooltip = isSingleNotebook
            ? DeepnoteProjectTypes.typedGroupTooltip(group.projectName, typeLabel)
            : DeepnoteProjectTypes.groupTooltip(group.projectName);
        item.description = isSingleNotebook
            ? DeepnoteProjectTypes.typedFileCount(typeLabel, fileCountText)
            : fileCountText;
        item.iconPath = new ThemeIcon(icon);
        item.command = undefined;

        return;
    }

    if (item.extra.type === DeepnoteTreeItemType.ProjectFile) {
        const project = item.extra.data;
        const nonInitNotebooks = getNonInitNotebooks(project);

        if (isSingleNotebookFile(project)) {
            const notebook = resolveLeafNotebook(project);
            const blockCount = notebook?.blocks?.length ?? 0;

            item.contextValue = isSingleNotebookProject(project) ? 'notebookFile.singleNotebook' : 'notebookFile';
            item.label = notebook?.name || 'Untitled Notebook';
            item.tooltip = `Notebook: ${notebook?.name ?? ''}\nFile: ${item.context.filePath}`;
            item.description = `${blockCount} cell${blockCount !== 1 ? 's' : ''}`;
            item.iconPath = new ThemeIcon('file-code');
            item.command = {
                command: 'deepnote.openNotebook',
                title: 'Open Notebook',
                arguments: [
                    {
                        filePath: item.context.filePath,
                        projectId: item.context.projectId,
                        notebookId: notebook?.id
                    } satisfies DeepnoteTreeItemContext
                ]
            };

            return;
        }

        item.contextValue = 'projectFile';
        item.label = project.project.name || 'Untitled Project';
        item.tooltip = `Deepnote Project: ${project.project.name} (legacy)\nFile: ${item.context.filePath}`;
        item.description = `${nonInitNotebooks.length} notebook${nonInitNotebooks.length !== 1 ? 's' : ''}`;
        item.iconPath = new ThemeIcon('book');
        item.command = undefined;

        return;
    }

    const notebook = item.extra.data;
    const blockCount = notebook.blocks?.length ?? 0;

    item.contextValue = 'notebook';
    item.label = notebook.name || 'Untitled Notebook';
    item.tooltip = `Notebook: ${notebook.name}\nExecution Mode: ${notebook.executionMode}`;
    item.description = `${blockCount} cell${blockCount !== 1 ? 's' : ''}`;
    item.iconPath = new ThemeIcon('file-code');
    item.command = {
        command: 'deepnote.openNotebook',
        title: 'Open Notebook',
        arguments: [item.context]
    };
}
