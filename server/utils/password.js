import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';

const ROUNDS = 12;

export const hashPassword = (password) => bcrypt.hash(password, ROUNDS);

// Unknown emails are compared with this hash, so that the response time
// does not reveal whether an account exists.
const placeholderHash = await hashPassword(randomUUID());

export const verifyPassword = (password, hash) => bcrypt.compare(password, hash ?? placeholderHash);
