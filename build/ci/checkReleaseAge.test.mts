import assert from 'node:assert/strict';
import { test } from 'node:test';

import { findReleaseAgeProblems } from './checkReleaseAge.mts';

const registry = 'https://registry.npmjs.org';

test('reports only the versions younger than the minimum age, under their real name', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-30T12:00:00Z') });
    const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
        Response.json({
            time: {
                '1.0.0': '2026-12-27T12:00:00Z',
                '1.0.1': '2026-12-27T12:00:01Z',
                '1.0.2': '2026-12-30T11:00:00Z'
            }
        })
    );

    const problems = await findReleaseAgeProblems(
        {
            packages: {
                'build/eslint-rules/node_modules/tar-alias': {
                    resolved: `${registry}/@scope/tar/-/tar-1.0.2.tgz`
                },
                'node_modules/@scope/tar': { resolved: `${registry}/@scope/tar/-/tar-1.0.0.tgz` },
                'node_modules/tar-alias': { resolved: `${registry}/@scope/tar/-/tar-1.0.1.tgz` }
            }
        },
        3
    );

    assert.deepStrictEqual(problems, [
        '@scope/tar@1.0.1 is younger than 3 days until 2026-12-30T12:00:01.000Z',
        '@scope/tar@1.0.2 is younger than 3 days until 2027-01-02T11:00:00.000Z'
    ]);
    assert.deepStrictEqual(
        fetchMock.mock.calls.map((call) => call.arguments[0]),
        [`${registry}/@scope/tar`]
    );
});

test('reports versions whose age it cannot verify', async (t) => {
    t.mock.method(globalThis, 'fetch', async (url: string) =>
        url.endsWith('/unreachable') ? new Response(null, { status: 503 }) : Response.json({ time: {} })
    );

    const problems = await findReleaseAgeProblems(
        {
            packages: {
                'node_modules/disguised': { resolved: `${registry}/@deepnote/x/../../tar/-/tar-1.0.0.tgz` },
                'node_modules/from-git': { resolved: 'git+ssh://git@github.com/a/from-git.git#abc' },
                'node_modules/unknown': { resolved: `${registry}/unknown/-/unknown-1.0.0.tgz` },
                'node_modules/unreachable': {
                    resolved: `${registry}/unreachable/-/unreachable-1.0.0.tgz`
                }
            }
        },
        3
    );

    assert.deepStrictEqual(problems, [
        'node_modules/disguised does not come from the npm registry, so its age cannot be verified',
        'node_modules/from-git does not come from the npm registry, so its age cannot be verified',
        'unknown@1.0.0 has no publish time in the npm registry',
        'unreachable could not be looked up in the npm registry: Error: HTTP 503'
    ]);
});

test('skips local folders, bundled packages and Deepnote packages', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ time: {} }));

    const problems = await findReleaseAgeProblems(
        {
            packages: {
                '': {},
                'build/eslint-rules': {},
                'node_modules/eslint-rules': { resolved: 'build/eslint-rules', link: true },
                'node_modules/a/node_modules/bundled': { inBundle: true },
                'node_modules/@deepnote/blocks': {
                    resolved: `${registry}/@deepnote/blocks/-/blocks-1.0.0.tgz`
                }
            }
        },
        3
    );

    assert.deepStrictEqual(problems, []);
});
