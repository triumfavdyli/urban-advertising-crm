// Netlify, which forwards the requests of the website, gives up after 26 seconds, but the AI
// may need up to a minute. Slow answers are kept here until the browser collects them.
// They are only in memory: after a restart the user has to ask again.
import { randomUUID } from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';

export const timing = { wait: 20 * 1000, keep: 5 * 60 * 1000 };

const answers = new Map();

export async function sendAnswer(res, work, user) {
  if (await sendIfReady(res, work)) return;
  const id = randomUUID();
  answers.set(id, { work, userId: user.id });
  setTimeout(() => answers.delete(id), timing.keep).unref();
  sendPending(res, id);
}

export async function collectAnswer(req, res) {
  const id = req.params.answerId;
  const answer = answers.get(id);
  if (answer?.userId !== req.user.id) {
    throw new ApiError(404, 'AI_UNAVAILABLE', 'This answer is not available. Ask again.');
  }
  if (!(await sendIfReady(res, answer.work))) sendPending(res, id);
}

const sendPending = (res, id) => res.status(202).set('Cache-Control', 'no-store').json({ id });

// A failure of the work is thrown to whoever is waiting for it.
async function sendIfReady(res, work) {
  let timer;
  const late = new Promise((resolve) => {
    timer = setTimeout(resolve, timing.wait, null);
  });
  // Between two requests nobody is waiting; a failure then must not stop the server.
  work.catch(() => {});
  try {
    const result = await Promise.race([work, late]);
    if (result) res.set('Cache-Control', 'no-store').json(result);
    return Boolean(result);
  } finally {
    clearTimeout(timer);
  }
}
