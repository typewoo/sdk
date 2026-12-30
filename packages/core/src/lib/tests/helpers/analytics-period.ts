const DAY = 24 * 60 * 60 * 1000;
const isoDate = (time: number) => new Date(time).toISOString().slice(0, 19);

/** Contains the orders of a store that was just set up, in any timezone. */
export const PAST_YEAR = {
  after: isoDate(Date.now() - 365 * DAY),
  before: isoDate(Date.now() + DAY),
};
