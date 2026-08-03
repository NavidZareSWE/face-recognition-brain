// Suppress application-level logging during tests.
// Controllers intentionally log on error paths (e.g. [Register Error],
// [SignIn Error]) — those logs are correct production behaviour but add
// noise to the test output. Spy-and-silence here globally; restore after
// each test so spies never bleed across test boundaries.

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});
