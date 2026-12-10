import { ChildProcess, spawn } from 'child_process';
import * as crypto from 'crypto';
import { once } from 'events';
import * as fs from 'fs';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';

import { venvPython } from './venv';

/**
 * A real Jupyter server the e2e suite uses as the "existing server". The extest runner is plain Node, so it
 * cannot reuse the extension-host helper in `src/test/common.node.ts`; this starts `jupyter_server` from the
 * pre-baked venv instead. It only ever listens on the loopback address.
 */
const LISTEN_HOST = '127.0.0.1';
const READY_TIMEOUT = 60_000;
const READY_POLL_INTERVAL = 500;
const STOP_TIMEOUT = 10_000;

/** Set only in the environment of the server started here, so its kernels can prove where a cell ran. */
export const REMOTE_MARKER_ENV = 'DEEPNOTE_E2E_REMOTE_MARKER';

export interface LocalJupyterServer {
    /** Value of `REMOTE_MARKER_ENV` in the server's kernels. */
    marker: string;
    /** Base URL, e.g. `http://127.0.0.1:53124/`. */
    url: string;
    token: string;
    /** Stops the server process and removes its root directory. */
    dispose(): Promise<void>;
}

/** Asks the OS for an unused loopback port. The port is released before the server binds it. */
async function findFreePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const probe = net.createServer();
        probe.on('error', reject);
        probe.listen(0, LISTEN_HOST, () => {
            const address = probe.address();
            probe.close(() => {
                if (typeof address === 'object' && address) {
                    resolve(address.port);
                } else {
                    reject(new Error('Could not determine a free loopback port'));
                }
            });
        });
    });
}

async function waitForServer(url: string, token: string, child: ChildProcess): Promise<void> {
    const deadline = Date.now() + READY_TIMEOUT;
    while (Date.now() < deadline) {
        if (child.exitCode !== null) {
            throw new Error(`Jupyter server exited early with code ${child.exitCode}`);
        }
        try {
            const response = await fetch(`${url}api/status`, { headers: { Authorization: `token ${token}` } });
            if (response.ok) {
                return;
            }
        } catch {
            // Not listening yet.
        }
        await new Promise((resolve) => setTimeout(resolve, READY_POLL_INTERVAL));
    }
    throw new Error(`Jupyter server at ${url} did not become ready within ${READY_TIMEOUT}ms`);
}

export async function startLocalJupyterServer(): Promise<LocalJupyterServer> {
    const port = await findFreePort();
    const token = crypto.randomBytes(24).toString('hex');
    const marker = crypto.randomBytes(8).toString('hex');
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deepnote-e2e-jupyter-'));
    const url = `http://${LISTEN_HOST}:${port}/`;

    const child = spawn(
        venvPython(),
        [
            '-m',
            'jupyter_server',
            `--ServerApp.ip=${LISTEN_HOST}`,
            `--ServerApp.port=${port}`,
            '--ServerApp.port_retries=0',
            `--IdentityProvider.token=${token}`,
            `--ServerApp.root_dir=${rootDir}`,
            '--ServerApp.open_browser=False',
            '--no-browser'
        ],
        { env: { ...process.env, [REMOTE_MARKER_ENV]: marker }, stdio: 'ignore' }
    );

    const dispose = async () => {
        if (child.exitCode === null) {
            const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
            child.kill('SIGTERM');
            const timer = setTimeout(() => child.kill('SIGKILL'), STOP_TIMEOUT);
            await exited;
            clearTimeout(timer);
        }
        fs.rmSync(rootDir, { recursive: true, force: true });
    };

    try {
        // Rejects with the spawn error (ENOENT for a missing venv) instead of leaving it unhandled.
        await once(child, 'spawn');
        await waitForServer(url, token, child);
    } catch (error) {
        await dispose();
        throw error;
    }

    return { dispose, marker, token, url };
}
