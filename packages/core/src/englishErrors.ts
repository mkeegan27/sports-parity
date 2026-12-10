/**
 * `zod/mini` ships without error messages, so a failed check reads "Invalid input". The web app
 * keeps it that way to stay small; Node scripts and the Worker import this module for readable ones.
 */
import { config } from 'zod/mini';
import { en } from 'zod/locales';

config(en());
