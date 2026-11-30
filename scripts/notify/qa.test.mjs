import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  defaultReviewerFor,
  DONE,
  IN_PROGRESS,
  linkedIssues,
  mayMove,
  onChecks,
  READY_FOR_TESTING,
} from './qa.mjs';

const SHA = 'a'.repeat(40);
const OLD = 'b'.repeat(40);
const pr = (overrides = {}) => ({
  number: 500,
  state: 'open',
  draft: false,
  head: { sha: SHA },
  base: { ref: 'main' },
  user: { login: 'rmnskb' },
  requested_reviewers: [],
  ...overrides,
});
const checks = (overrides = {}) => ({
  pr: pr(),
  sha: SHA,
  passed: true,
  reviews: [],
  approvalSatisfied: false,
  ...overrides,
});

test('the default reviewer depends only on the PR author', () => {
  assert.equal(defaultReviewerFor('MatejKrones'), 'darebakdavca');
  for (const author of ['rmnskb', 'JakubHerr', 'darebakdavca'])
    assert.equal(defaultReviewerFor(author), 'MatejKrones');
});

test('passing checks ask Matej for a teammate PR and move the issue', () => {
  assert.deepEqual(onChecks(checks()), {
    request: 'MatejKrones',
    status: READY_FOR_TESTING,
    reason: 'asking MatejKrones to test',
  });
});

test('nobody is asked twice, and an approval given early is kept', () => {
  const asked = onChecks(
    checks({ pr: pr({ requested_reviewers: [{ login: 'MatejKrones' }] }) }),
  );
  assert.equal(asked.request, null);
  assert.equal(asked.status, READY_FOR_TESTING);
  const early = onChecks(checks({ approvalSatisfied: true }));
  assert.equal(early.request, null);
  assert.match(early.reason, /valid approval already satisfies/);
});

test('an approval of an older commit does not count for the new one', () => {
  const result = onChecks(
    checks({
      reviews: [
        { user: { login: 'darebakdavca' }, state: 'APPROVED', commit_id: OLD },
      ],
    }),
  );
  assert.equal(result.request, 'MatejKrones');
});

test('any GitHub-eligible approval of the current commit suppresses a request', () => {
  const result = onChecks(
    checks({
      approvalSatisfied: true,
      reviews: [
        {
          user: { login: 'outside-reviewer' },
          state: 'APPROVED',
          commit_id: SHA,
        },
      ],
    }),
  );
  assert.equal(result.request, null);
  assert.equal(result.status, READY_FOR_TESTING);
  assert.match(result.reason, /valid approval/);
});

test('drafts, closed PRs and outdated commits are left alone', () => {
  for (const input of [
    checks({ pr: pr({ draft: true }) }),
    checks({ pr: pr({ state: 'closed' }) }),
    checks({ sha: OLD }),
  ]) {
    assert.deepEqual(
      { request: onChecks(input).request, status: onChecks(input).status },
      { request: null, status: null },
    );
  }
});

test('documentation-only PRs use the same author-based reviewer', () => {
  const result = onChecks(
    checks({
      pr: pr({ user: { login: 'MatejKrones' } }),
      paths: ['docs/delivery-workflow.md'],
    }),
  );
  assert.equal(result.request, 'darebakdavca');
  assert.equal(result.status, READY_FOR_TESTING);
});

test('failed checks ask nobody and pull the issue back from testing', () => {
  const result = onChecks(checks({ passed: false }));
  assert.equal(result.request, null);
  assert.equal(result.status, IN_PROGRESS);
  assert.ok(mayMove(READY_FOR_TESTING, IN_PROGRESS));
  assert.ok(!mayMove('Sprint Backlog', IN_PROGRESS));
});

test('the board only moves forward from statuses before testing', () => {
  assert.ok(mayMove(IN_PROGRESS, READY_FOR_TESTING));
  assert.ok(mayMove('Ready for Code Review', READY_FOR_TESTING));
  assert.ok(!mayMove(DONE, READY_FOR_TESTING));
  assert.ok(!mayMove(READY_FOR_TESTING, READY_FOR_TESTING));
  assert.ok(mayMove(READY_FOR_TESTING, DONE));
  assert.ok(!mayMove(null, DONE));
});

test('linked issues split closing keywords from Refs, ignoring code and comments', () => {
  assert.deepEqual(
    linkedIssues(
      'Closes #12, refs #13\n<!-- Closes #99 -->\n`Fixes #98`\n```\nResolves #97\n```',
    ),
    { closes: [12], refs: [13] },
  );
  assert.deepEqual(linkedIssues('Refs #5\nFixes #5'), {
    closes: [5],
    refs: [],
  });
  assert.deepEqual(linkedIssues(undefined), { closes: [], refs: [] });
});

test('the author approving their own PR covers nothing', () => {
  const result = onChecks(
    checks({
      reviews: [
        { user: { login: 'rmnskb' }, state: 'APPROVED', commit_id: SHA },
      ],
    }),
  );
  assert.equal(result.request, 'MatejKrones');
});

test('after the tester reviewed this commit, a CI re-run asks nobody and moves nothing', () => {
  for (const state of ['CHANGES_REQUESTED', 'COMMENTED']) {
    const result = onChecks(
      checks({
        reviews: [{ user: { login: 'MatejKrones' }, state, commit_id: SHA }],
      }),
    );
    assert.deepEqual(
      { request: result.request, status: result.status },
      { request: null, status: null },
      state,
    );
  }
});

test('dependency updates and PRs not into main ask no tester', () => {
  for (const input of [
    checks({ pr: pr({ user: { login: 'dependabot[bot]' } }) }),
    checks({ pr: pr({ base: { ref: 'feature/x' } }) }),
  ]) {
    const result = onChecks(input);
    assert.deepEqual(
      { request: result.request, status: result.status },
      { request: null, status: null },
    );
  }
});
